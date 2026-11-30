import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { NotificacionDeMercadoPagoSchema } from '@be/domain';
import { Prisma, type ProveedorDePagos as ProveedorEnLaBase } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import type { ContextoDeSolicitud } from '../http/contexto';
import { errores } from '../http/errores';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { conReintento } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { aplicarLoQueDiceElProveedor, cancelarLaQueSigueAlla } from './estado-del-proveedor';
import { firmaValida, leerFirma } from './firma';
import { ProveedorDePagosNoDisponible, ProveedorDePagosRechazo, type CobroEnElProveedor } from './proveedor-de-pagos';
import { erroresDePagos, ProveedoresDePagos } from './proveedores.service';

/** Los tópicos que BE procesa; los demás se guardan como sin efecto. */
type Tema = 'SUSCRIPCION' | 'COBRO';
export function temaDe(tipo: string | null | undefined): Tema | null {
  switch ((tipo ?? '').trim().toLowerCase()) {
    case 'subscription_preapproval':
    case 'preapproval':
      return 'SUSCRIPCION';
    case 'subscription_authorized_payment':
    case 'authorized_payment':
      return 'COBRO';
    default:
      return null;
  }
}

/** Cuántas veces se reintenta sola una notificación si el proveedor no responde, y cada cuánto. */
const INTENTOS = 4;
const ESPERA_ENTRE_INTENTOS_MS = 30_000;
/** Cada cuánto se informan juntos los rechazos sin autenticar (A1). */
const VENTANA_DE_LOS_RECHAZOS_MS = 60_000;

const texto = (v: unknown, max: number): string | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v).slice(0, max);
  return typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, max) : null;
};

/** Los motivos de un rechazo sin autenticar: se cuentan, no se auditan uno por uno (A1). */
export type RechazoSinAutenticar = 'SIN_SECRETO' | 'SIN_DATA_ID' | 'SIN_FIRMA' | 'FIRMA_DISTINTA';

/**
 * A1 · los rechazos de una ruta pública, contados en memoria: cuántos por motivo, informados juntos en el registro técnico
 * una vez por ventana (sin la dirección ni el cuerpo). La auditoría es de solo agregar: si cada pedido sin firma escribiera
 * una fila, cualquiera la llenaría sin límite.
 */
class RechazosContados {
  private readonly enLaVentana = new Map<RechazoSinAutenticar, number>();
  private readonly desdeElArranque = new Map<RechazoSinAutenticar, number>();
  private temporizador: NodeJS.Timeout | null = null;

  constructor(private readonly registro: Logger) {}

  contar(motivo: RechazoSinAutenticar): void {
    this.enLaVentana.set(motivo, (this.enLaVentana.get(motivo) ?? 0) + 1);
    this.desdeElArranque.set(motivo, (this.desdeElArranque.get(motivo) ?? 0) + 1);
    if (this.temporizador) return;
    this.temporizador = setTimeout(() => this.informar(), VENTANA_DE_LOS_RECHAZOS_MS);
    this.temporizador.unref();
  }

  informar(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
    if (this.enLaVentana.size === 0) return;
    this.registro.warn(JSON.stringify({ evento: 'notificaciones_de_pagos_rechazadas', ventanaMs: VENTANA_DE_LOS_RECHAZOS_MS, ...Object.fromEntries(this.enLaVentana) }));
    this.enLaVentana.clear();
  }

  totales(): Readonly<Record<RechazoSinAutenticar, number>> {
    return { SIN_SECRETO: 0, SIN_DATA_ID: 0, SIN_FIRMA: 0, FIRMA_DISTINTA: 0, ...Object.fromEntries(this.desdeElArranque) };
  }
}

/**
 * WP-SUSCRIPCIONES (DL-206; SUS-D08) · las notificaciones del proveedor (API-SUS-06) y su proceso:
 * - **Cupo por red** al entrar (A1). Sin el secreto, sin `data.id` en la consulta (B8) o sin una firma que valga: se
 *   rechaza sin escribir nada; esos rechazos se cuentan (`RechazosContados`), no se auditan uno por uno.
 * - **Se verifica la firma** (`firma.ts`) antes de leer el cuerpo y de guardar nada.
 * - **Se guarda una vez** por clave (el `id` de la notificación o, sin él, el tópico, el recurso, la acción y el `ts`): la
 *   misma otra vez responde DUPLICATE. Si la guardada quedó sin procesar (recibida o fallida), el duplicado la vuelve a
 *   encolar siempre (M5): los reintentos de Mercado Pago son la forma de no perderla.
 * - **Se responde enseguida y después se procesa**: BE no le cree al cuerpo; consulta el recurso al proveedor y escribe lo
 *   que dice con `aplicarLoQueDiceElProveedor`. Si el proveedor no responde, se reintenta unas veces; al arrancar se retoma
 *   lo recibido y lo fallido (M5). Si dice activa una que BE ya dio de baja, se marca y se le vuelve a pedir la baja (M3).
 * - El pago simulado avisa por acá también (`delSimulado`), con el mismo proceso, y espera a que termine.
 */
@Injectable()
export class NotificacionesDePagosService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly registro = new Logger('NotificacionesDePagos');
  private readonly rechazos = new RechazosContados(this.registro);
  private readonly enCurso = new Set<Promise<void>>();
  private readonly procesando = new Set<string>();
  private readonly temporizadores = new Set<NodeJS.Timeout>();
  private cerrando = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly proveedores: ProveedoresDePagos,
    private readonly auditoria: AuditoriaService,
    private readonly limitador: LimitadorService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  // ─── API-SUS-06 ──────────────────────────────────────────────────────────────────────────────
  async recibir(query: Record<string, unknown>, encabezados: { readonly firma: string | undefined; readonly requestId: string | undefined }, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<{ data: { status: 'RECEIVED' | 'DUPLICATE' | 'IGNORED' } }> {
    // A1: una ruta pública, con cupo por red antes que nada.
    this.limitador.consumir('notificacionesDePagos', ctx.direccionIp);
    const secreto = this.entorno.pagos.secretoDeNotificaciones;
    if (!secreto || (!this.proveedores.mercadoPago && !this.proveedores.simulado)) {
      this.rechazos.contar('SIN_SECRETO');
      throw erroresDePagos.noDisponibles();
    }
    // B8: el recurso es el `data.id` de la consulta, el que firma Mercado Pago. Sin él no hay qué verificar ni qué consultar.
    const anidado = query.data && typeof query.data === 'object' ? (query.data as Record<string, unknown>).id : undefined;
    const recurso = texto(query['data.id'] ?? anidado, 200);
    if (!recurso) {
      this.rechazos.contar('SIN_DATA_ID');
      throw errores.solicitudInvalida([{ code: 'NOTIFICATION_DATA_ID_REQUIRED', path: 'data.id' }]);
    }
    const requestId = texto(encabezados.requestId, 200);
    if (!firmaValida({ encabezado: encabezados.firma, requestId, dataId: recurso, secreto })) {
      const motivo = encabezados.firma ? 'FIRMA_DISTINTA' : 'SIN_FIRMA';
      this.rechazos.contar(motivo);
      throw erroresDePagos.notificacionInvalida(motivo);
    }
    // Con la firma verificada, lo que sigue ya se audita: viene de quien tiene el secreto.
    const n = NotificacionDeMercadoPagoSchema.safeParse(cuerpo ?? {});
    if (!n.success) {
      await this.auditar('API-SUS-06', 'RECHAZO', 'CUERPO_ILEGIBLE', null, ctx);
      throw errores.solicitudInvalida([{ code: 'INVALID_NOTIFICATION', path: '(body)' }]);
    }
    const tipo = texto(n.data.type ?? query.type ?? n.data.topic ?? query.topic, 80) ?? 'desconocido';
    const accion = texto(n.data.action, 80);
    const ts = leerFirma(encabezados.firma)?.ts ?? '';
    const clave = (texto(n.data.id, 100) ? `id:${texto(n.data.id, 100)}` : `${tipo}:${recurso}:${accion ?? '-'}:${ts}`).slice(0, 300);
    // Un ambiente con el simulado verifica la firma igual (las pruebas), y sus notificaciones son del simulado.
    const proveedor: ProveedorEnLaBase = this.proveedores.mercadoPago ? 'MERCADO_PAGO' : 'SIMULADO';
    const r = await this.guardar(proveedor, clave, tipo, accion, recurso, { id: texto(n.data.id, 100), type: tipo, action: accion, liveMode: n.data.live_mode ?? null, dateCreated: texto(n.data.date_created, 60), resourceId: recurso });
    await this.auditar('API-SUS-06', 'EXITO', r.estado, r.id, ctx);
    return { data: { status: r.estado } };
  }

  /** Cuántos rechazos sin autenticar hubo desde el arranque, por motivo (las pruebas y el diagnóstico). */
  rechazosSinAutenticar(): Readonly<Record<RechazoSinAutenticar, number>> {
    return this.rechazos.totales();
  }

  /** El pago simulado avisa como Mercado Pago y espera a que BE procese (así la página del pago ya ve el cambio). */
  async delSimulado(notificaciones: readonly { readonly tema: string; readonly recurso: string }[]): Promise<void> {
    for (const n of notificaciones) {
      const r = await this.guardar('SIMULADO', `sim:${n.tema}:${n.recurso}:${randomUUID()}`, n.tema, 'created', n.recurso, { type: n.tema, resourceId: n.recurso, simulated: true }, false);
      if (r.id) await this.procesar(r.id);
    }
  }

  /** Espera a que termine lo que se está procesando (las pruebas y el apagado). */
  async esperarPendientes(): Promise<void> {
    while (this.enCurso.size > 0) await Promise.allSettled([...this.enCurso]);
  }

  /**
   * M5 · al arrancar, retoma lo que quedó sin terminar de los últimos siete días: lo recibido (un reinicio en el medio) y lo
   * fallido, aunque ya haya agotado sus reintentos automáticos, lo más nuevo primero (hasta 200). Cada vuelta suma un intento.
   */
  async onApplicationBootstrap(): Promise<void> {
    if (!this.proveedores.mercadoPago && !this.proveedores.simulado) return;
    try {
      const pendientes = await this.prisma.notificacionDePagos.findMany({
        where: { estado: { in: ['RECIBIDA', 'FALLIDA'] }, momentoDeRecepcion: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
        orderBy: [{ momentoDeRecepcion: 'desc' }, { id: 'desc' }],
        select: { id: true },
        take: 200,
      });
      for (const p of pendientes) this.encolar(p.id);
    } catch {
      // Sin la tabla todavía (una base sin migrar) no hay nada que retomar: el readiness gate lo dice aparte.
    }
  }

  async onApplicationShutdown(): Promise<void> {
    this.cerrando = true;
    for (const t of this.temporizadores) clearTimeout(t);
    this.temporizadores.clear();
    this.rechazos.informar();
    await this.esperarPendientes();
  }

  /**
   * Guarda la notificación si no estaba. `RECEIVED` si es nueva (y se encola), `DUPLICATE` si ya estaba (y, si quedó sin
   * terminar, recibida o fallida, se vuelve a encolar siempre: M5), `IGNORED` si no es de suscripciones.
   */
  private async guardar(
    proveedor: ProveedorEnLaBase,
    clave: string,
    tipo: string,
    accion: string | null,
    recurso: string,
    cuerpo: Record<string, unknown>,
    encolar = true,
  ): Promise<{ estado: 'RECEIVED' | 'DUPLICATE' | 'IGNORED'; id: string | null }> {
    const tema = temaDe(tipo);
    const sinEfecto = !tema;
    try {
      const fila = await this.prisma.notificacionDePagos.create({
        data: {
          proveedor,
          clave,
          tema: tipo.slice(0, 80),
          accion,
          idDelRecurso: recurso.slice(0, 200),
          estado: sinEfecto ? 'IGNORADA' : 'RECIBIDA',
          motivo: sinEfecto ? 'TOPICO_SIN_EFECTO' : null,
          momentoDeProceso: sinEfecto ? new Date() : null,
          cuerpo: cuerpo as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
      if (sinEfecto) return { estado: 'IGNORED', id: fila.id };
      if (encolar) this.encolar(fila.id);
      return { estado: 'RECEIVED', id: fila.id };
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      const previa = await this.prisma.notificacionDePagos.findUnique({ where: { proveedor_clave: { proveedor, clave } }, select: { id: true, estado: true } });
      if (previa && (previa.estado === 'RECIBIDA' || previa.estado === 'FALLIDA') && encolar) this.encolar(previa.id);
      return { estado: 'DUPLICATE', id: null };
    }
  }

  private encolar(id: string): void {
    if (this.cerrando) return;
    const p: Promise<void> = new Promise<void>((listo) => setImmediate(listo))
      .then(() => this.procesar(id))
      .catch((e: unknown) => this.registro.error(`notificación ${id}: ${e instanceof Error ? e.name : 'error'}`))
      .finally(() => this.enCurso.delete(p));
    this.enCurso.add(p);
  }

  /** Procesa una notificación: consulta al proveedor y escribe lo que dice. Termina en PROCESADA, IGNORADA o FALLIDA. */
  async procesar(id: string): Promise<void> {
    // Una notificación a la vez: la misma, repetida mientras se procesa, no se procesa dos veces en esta instancia.
    if (this.procesando.has(id)) return;
    this.procesando.add(id);
    try {
      await this.procesarUna(id);
    } finally {
      this.procesando.delete(id);
    }
  }

  private async procesarUna(id: string): Promise<void> {
    const ev = await this.prisma.notificacionDePagos.findUnique({ where: { id } });
    if (!ev || ev.estado === 'PROCESADA' || ev.estado === 'IGNORADA') return;
    // Solo termina la que sigue sin terminar: otra instancia que ya la procesó no se pisa.
    const terminar = (estado: 'PROCESADA' | 'IGNORADA' | 'FALLIDA', motivo: string | null, suscripcionId: string | null = null) =>
      this.prisma.notificacionDePagos.updateMany({ where: { id, estado: { in: ['RECIBIDA', 'FALLIDA'] } }, data: { estado, motivo, suscripcionId: suscripcionId ?? ev.suscripcionId, intentos: ev.intentos + 1, momentoDeProceso: new Date() } });
    try {
      const proveedor = this.proveedores.de(ev.proveedor);
      const tema = temaDe(ev.tema);
      if (!tema) return void (await terminar('IGNORADA', 'TOPICO_SIN_EFECTO'));
      // Qué suscripción: la del recurso (suscripción) o la del cobro.
      let idEnElProveedor = ev.idDelRecurso;
      const cobros: CobroEnElProveedor[] = [];
      if (tema === 'COBRO') {
        const cobro = await proveedor.consultarCobro(ev.idDelRecurso);
        if (!cobro || !cobro.suscripcionDelProveedor) return void (await terminar('IGNORADA', 'COBRO_DESCONOCIDO'));
        cobros.push(cobro);
        idEnElProveedor = cobro.suscripcionDelProveedor;
      }
      const enElProveedor = await proveedor.consultarSuscripcion(idEnElProveedor);
      const suscripcion = await this.prisma.suscripcionProfesional.findFirst({
        where: { proveedor: ev.proveedor, OR: [{ idDelProveedor: idEnElProveedor }, ...(enElProveedor?.referencia && /^[0-9a-f-]{36}$/.test(enElProveedor.referencia) ? [{ id: enElProveedor.referencia }] : [])] },
        select: { id: true, idDelProveedor: true },
      });
      if (!suscripcion || suscripcion.idDelProveedor !== idEnElProveedor) return void (await terminar('IGNORADA', 'SUSCRIPCION_DESCONOCIDA'));
      if (tema === 'SUSCRIPCION') cobros.push(...(await proveedor.cobrosDeLaSuscripcion(idEnElProveedor)));
      const r = await conReintento(() => this.prisma.$transaction((tx) => aplicarLoQueDiceElProveedor(tx, suscripcion.id, { suscripcion: enElProveedor, cobros, momento: new Date() })));
      // M3 (SUS-D22): BE la tiene terminada y el proveedor activa o pausada: queda marcada y se le vuelve a pedir la baja.
      if (r.cancelarEnElProveedor) {
        const confirmada = await cancelarLaQueSigueAlla(this.prisma, proveedor, suscripcion.id, idEnElProveedor);
        this.registro.warn(JSON.stringify({ evento: 'suscripcion_activa_en_el_proveedor_despues_de_la_baja', suscripcionId: suscripcion.id, bajaConfirmada: confirmada }));
        return void (await terminar('PROCESADA', confirmada ? 'ACTIVA_TRAS_LA_BAJA_CANCELADA_ALLA' : 'ACTIVA_TRAS_LA_BAJA_SIN_CONFIRMAR', suscripcion.id));
      }
      await terminar('PROCESADA', r.cambioElEstado ? `ESTADO_${r.suscripcion.estado}` : null, suscripcion.id);
    } catch (e) {
      const motivo =
        e instanceof ProveedorDePagosNoDisponible ? `PROVEEDOR_NO_DISPONIBLE:${e.motivo}`.slice(0, 200) : e instanceof ProveedorDePagosRechazo ? `PROVEEDOR_RECHAZO:${e.motivo}`.slice(0, 200) : 'ERROR_AL_PROCESAR';
      await terminar('FALLIDA', motivo).catch(() => undefined);
      if (ev.intentos + 1 < INTENTOS && !this.cerrando) {
        const t = setTimeout(() => {
          this.temporizadores.delete(t);
          this.encolar(id);
        }, ESPERA_ENTRE_INTENTOS_MS * (ev.intentos + 1));
        t.unref();
        this.temporizadores.add(t);
      }
    }
  }

  private auditar(operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, recursoId: string | null, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar({ operacion, resultado, motivo, actorId: null, sujetoId: null, recursoTipo: 'NotificacionDePagos', recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion });
  }
}
