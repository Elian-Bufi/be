import { Injectable } from '@nestjs/common';
import {
  cotizar,
  estaEnElPlanGratuito,
  MESES_DE_LA_PERIODICIDAD,
  motivoDelCobro,
  PERIODICIDADES,
  personasPorEncima,
  SinCuerpoRequestSchema,
  SuscribirseRequestSchema,
  type MiSuscripcionResponse,
  type SuscripcionResponse,
  type TarifaVigenteResponse,
} from '@be/domain';
import type { Prisma, SuscripcionProfesional, TarifaDeSuscripcion } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { IdempotenciaService } from '../plataforma/idempotencia.service';
import { ProcesoService } from '../proceso/proceso.service';
import { conReintento } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { aplicarLoQueDiceElProveedor, bloquearSuscripcion } from './estado-del-proveedor';
import { cobroApi, desgloseDe, ESTADO_EN_LA_API, PERIODICIDAD_EN_LA_BASE, suscripcionApi, tarifaApi, tarifaDeLaFila } from './mapeo';
import { erroresDePagos, ProveedoresDePagos } from './proveedores.service';

type Tx = Prisma.TransactionClient;
type Cliente = Tx | PrismaService;

/** SUS no tiene un caso de uso del 05: la procedencia nombra la parte del paquete (WP-SUSCRIPCIONES, DL-206). */
const CASO_DE_USO = 'WP-SUSCRIPCIONES';
const RECURSO = 'SuscripcionProfesional';
const VIGENTES = ['PENDIENTE', 'ACTIVA', 'PAUSADA'] as const;

/** La tarifa vigente: la que no tiene sucesora. */
export async function tarifaVigente(cliente: Cliente): Promise<TarifaDeSuscripcion> {
  const t = await cliente.tarifaDeSuscripcion.findFirst({ where: { sucesora: { is: null } }, orderBy: { version: 'desc' } });
  if (!t) throw new Error('BE: no hay una tarifa de suscripción (falta la semilla de DL-206)');
  return t;
}

/** La vigente de un profesional o, si no tiene, la última; `null` si nunca se suscribió. */
export async function suscripcionDelProfesional(cliente: Cliente, profesionalId: string): Promise<SuscripcionProfesional | null> {
  const vigente = await cliente.suscripcionProfesional.findFirst({ where: { profesionalId, estado: { in: [...VIGENTES] } } });
  return vigente ?? cliente.suscripcionProfesional.findFirst({ where: { profesionalId }, orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }] });
}

/**
 * WP-SUSCRIPCIONES (DL-206) · la suscripción del profesional de la sesión (API-SUS-01 a 05):
 * - **Solo para profesionales** (con perfil profesional): una persona recibe 403. La ruta no tiene titular: se lee y se
 *   escribe con la identidad de la sesión. No decide el PDP: no hay datos de salud ni de una persona acompañada.
 * - **Sin pago no se bloquea nada** (SUS-D01): nada de acá toca habilitaciones, permisos, vínculos ni consentimientos.
 * - **El proveedor se consulta fuera de la transacción** (como WP-08): lo que dice se escribe después, con la suscripción
 *   bloqueada. Si no responde, 503 y no cambia nada en BE.
 * - **BE cotiza** con la tarifa que vio el profesional; nunca le cree un monto al cliente.
 * - Cada escritura queda auditada en su transacción.
 */
@Injectable()
export class SuscripcionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly proveedores: ProveedoresDePagos,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly proceso: ProcesoService,
  ) {}

  // ─── API-SUS-01 ──────────────────────────────────────────────────────────────────────────────
  async tarifa(actor: ActorAutenticado): Promise<TarifaVigenteResponse> {
    await this.profesional(actor);
    const payments = this.proveedores.config();
    return { data: { tariff: tarifaApi(await tarifaVigente(this.prisma)), periods: PERIODICIDADES.map((period) => ({ period, months: MESES_DE_LA_PERIODICIDAD[period] })) }, payments };
  }

  // ─── API-SUS-02 ──────────────────────────────────────────────────────────────────────────────
  async mia(actor: ActorAutenticado): Promise<MiSuscripcionResponse> {
    await this.profesional(actor);
    const payments = this.proveedores.config();
    const [s, tarifa, activas] = await Promise.all([suscripcionDelProfesional(this.prisma, actor.identidadId), tarifaVigente(this.prisma), this.personasActivas(actor.identidadId)]);
    const cobros = s ? await this.prisma.cobroDeSuscripcion.findMany({ where: { suscripcionId: s.id }, orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }], take: 24 }) : [];
    const vigente = s && VIGENTES.includes(s.estado as (typeof VIGENTES)[number]) ? ESTADO_EN_LA_API[s.estado] : null;
    const gratuito = estaEnElPlanGratuito(vigente);
    return {
      data: {
        subscription: s ? suscripcionApi(s) : null,
        payments: cobros.map(cobroApi),
        activePeople: activas,
        freeTier: { limit: tarifa.topeGratuito, current: gratuito, peopleAbove: gratuito ? personasPorEncima(tarifa.topeGratuito, activas) : 0 },
      },
      payments,
    };
  }

  // ─── API-SUS-03 ──────────────────────────────────────────────────────────────────────────────
  async suscribirse(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<{ estadoHttp: number; cuerpo: Prisma.InputJsonValue }> {
    const pedido = validarCuerpo(SuscribirseRequestSchema, cuerpo);
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    const perfil = await this.profesional(actor);
    const claveDeIdempotencia = { operacion: 'API-SUS-03', ambito: actor.identidadId, clave };
    const huella = IdempotenciaService.huella({ pedido });
    try {
      // Un reintento con la misma clave responde lo guardado, sin volver a crear nada en el proveedor.
      if (await this.idempotencia.yaRegistrada(claveDeIdempotencia)) {
        return await this.idempotencia.ejecutar({ ...claveDeIdempotencia, huella }, async () => {
          throw errores.conflictoConcurrente();
        });
      }
      const proveedor = this.proveedores.actual();
      // Lo que se puede saber antes de ir al proveedor: la tarifa y que no tenga una activa o pausada.
      const tarifa = await tarifaVigente(this.prisma);
      if (tarifa.id !== pedido.tariffVersionId) throw erroresDePagos.tarifaCambio();
      const cotizacion = cotizar(tarifaDeLaFila(tarifa), { areas: pedido.scopes, personas: pedido.people, periodicidad: pedido.period });
      if (!cotizacion.ok) throw errores.validacionFallida(cotizacion.problemas.map((p) => ({ code: p, path: p === 'PERSONAS_FUERA_DEL_BLOQUE' || p === 'DEMASIADAS_PERSONAS' ? 'people' : p === 'MONTO_DEMASIADO_ALTO' ? '(body)' : 'scopes' })));
      const anterior = await this.prisma.suscripcionProfesional.findFirst({ where: { profesionalId: actor.identidadId, estado: { in: [...VIGENTES] } } });
      if (anterior && anterior.estado !== 'PENDIENTE') throw erroresDePagos.yaActiva();
      const correo = this.proveedores.compradorDePrueba ?? perfil.correo;
      if (proveedor.nombre === 'MERCADO_PAGO' && !correo) throw errores.validacionFallida([{ code: 'PAYER_EMAIL_REQUIRED', path: '(account)' }]);
      const c = cotizacion.cotizacion;
      const id = randomUUID();
      const enElProveedor = await this.proveedores.llamar('API-SUS-03', ctx.requestId, () =>
        proveedor.crearSuscripcion({
          referencia: id,
          motivo: motivoDelCobro({ scopes: c.areas, people: c.personas, period: c.periodicidad }),
          monto: c.totalPorPeriodo,
          mesesPorCobro: c.meses,
          correoDelPagador: proveedor.nombre === 'MERCADO_PAGO' ? correo : null,
          urlDeRetorno: this.proveedores.urlDelWebsite ? `${this.proveedores.urlDelWebsite}/pro/subscription?volver=1` : null,
        }),
      );
      let reemplazada: { readonly proveedor: 'MERCADO_PAGO' | 'SIMULADO'; readonly idDelProveedor: string } | null = null;
      let resultado: { estadoHttp: number; cuerpo: Prisma.InputJsonValue };
      try {
        resultado = await this.idempotencia.ejecutar({ ...claveDeIdempotencia, huella }, async (tx) => {
          // Las altas de un profesional se ordenan: dos a la vez no dejan dos vigentes (el índice parcial tampoco lo deja).
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`suscripcion|${actor.identidadId}`}, 0))`;
          const vigente = await tx.suscripcionProfesional.findFirst({ where: { profesionalId: actor.identidadId, estado: { in: [...VIGENTES] } } });
          if (vigente && vigente.estado !== 'PENDIENTE') throw erroresDePagos.yaActiva();
          if ((await tarifaVigente(tx)).id !== tarifa.id) throw erroresDePagos.tarifaCambio();
          const momento = new Date();
          if (vigente) {
            reemplazada = { proveedor: vigente.proveedor, idDelProveedor: vigente.idDelProveedor };
            await bloquearSuscripcion(tx, vigente.id);
            await tx.suscripcionProfesional.update({
              where: { id: vigente.id },
              data: { estado: 'CANCELADA', version: vigente.version + 1, momentoDeCancelacion: momento, canceladaPor: 'PROFESIONAL', canceladaPorId: actor.identidadId, motivoDeCancelacion: 'Reemplazada por otro plan antes de pagar.', proximoCobro: null, momentoDeActualizacion: momento },
            });
          }
          const creada = await tx.suscripcionProfesional.create({
            data: {
              id,
              profesionalId: actor.identidadId,
              tarifaId: tarifa.id,
              areas: [...c.areas],
              personas: c.personas,
              periodicidad: PERIODICIDAD_EN_LA_BASE[c.periodicidad],
              mesesPorCobro: c.meses,
              montoPorPeriodo: c.totalPorPeriodo,
              desglose: desgloseDe(c) as unknown as Prisma.InputJsonValue,
              proveedor: proveedor.nombre,
              idDelProveedor: enElProveedor.id,
              enlaceDePago: enElProveedor.enlaceDePago,
              momentoDeSincronizacion: momento,
              procedencia: procedenciaDe(ctx, CASO_DE_USO, 'API-SUS-03') as unknown as Prisma.InputJsonValue,
            },
          });
          await this.auditar(tx, 'API-SUS-03', 'EXITO', vigente ? 'REEMPLAZA_PENDIENTE' : null, actor.identidadId, creada.id, ctx);
          return { estadoHttp: 201, cuerpo: { data: suscripcionApi(creada) } as unknown as Prisma.InputJsonValue };
        });
      } catch (e) {
        // Lo creado en el proveedor no quedó en BE: se cancela allá, sin esperar a que responda bien.
        await this.proveedores.llamar('API-SUS-03', ctx.requestId, () => proveedor.cancelarSuscripcion(enElProveedor.id)).catch(() => undefined);
        throw e;
      }
      // La pendiente reemplazada (otro plan elegido antes de pagar) se cancela también en el proveedor, después de confirmar
      // la nueva y sin esperar a que responda bien: una pendiente sin pagar no cobra nada, su enlace ya no está en pantalla y,
      // si igual se pagara, la notificación no revive una cancelada (SUS-D08).
      const vieja = reemplazada as { readonly proveedor: 'MERCADO_PAGO' | 'SIMULADO'; readonly idDelProveedor: string } | null;
      if (vieja) await this.proveedores.llamar('API-SUS-03', ctx.requestId, () => this.proveedores.de(vieja.proveedor).cancelarSuscripcion(vieja.idDelProveedor)).catch(() => undefined);
      return resultado;
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SUS-03', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, null, ctx);
      throw e;
    }
  }

  // ─── API-SUS-04 ──────────────────────────────────────────────────────────────────────────────
  async sincronizar(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<SuscripcionResponse> {
    validarCuerpo(SinCuerpoRequestSchema, cuerpo ?? {});
    await this.profesional(actor);
    try {
      const s = await this.prisma.suscripcionProfesional.findFirst({ where: { profesionalId: actor.identidadId, estado: { in: [...VIGENTES] } } });
      if (!s) throw new ErrorDeApi(404, 'RESOURCE_NOT_FOUND', 'Recurso no encontrado.', undefined, 'SIN_SUSCRIPCION_VIGENTE');
      const proveedor = this.proveedores.de(s.proveedor);
      const [enElProveedor, cobros] = await this.proveedores.llamar('API-SUS-04', ctx.requestId, () => Promise.all([proveedor.consultarSuscripcion(s.idDelProveedor), proveedor.cobrosDeLaSuscripcion(s.idDelProveedor)]));
      const { suscripcion } = await conReintento(() =>
        this.prisma.$transaction(async (tx) => {
          const r = await aplicarLoQueDiceElProveedor(tx, s.id, { suscripcion: enElProveedor, cobros, momento: new Date() });
          await this.auditar(tx, 'API-SUS-04', 'EXITO', r.cambioElEstado ? `ESTADO_${r.suscripcion.estado}` : null, actor.identidadId, s.id, ctx);
          return r;
        }),
      );
      return { data: suscripcionApi(suscripcion) };
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SUS-04', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, null, ctx);
      throw e;
    }
  }

  // ─── API-SUS-05 ──────────────────────────────────────────────────────────────────────────────
  async darDeBaja(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<SuscripcionResponse> {
    validarCuerpo(SinCuerpoRequestSchema, cuerpo ?? {});
    await this.profesional(actor);
    try {
      const s = await suscripcionDelProfesional(this.prisma, actor.identidadId);
      if (!s) throw new ErrorDeApi(404, 'RESOURCE_NOT_FOUND', 'Recurso no encontrado.', undefined, 'SIN_SUSCRIPCION');
      // Ya terminada: responde la misma, sin cambiar nada (repetir la baja no cambia más).
      if (s.estado === 'CANCELADA' || s.estado === 'VENCIDA') return { data: suscripcionApi(s) };
      const proveedor = this.proveedores.de(s.proveedor);
      await this.proveedores.llamar('API-SUS-05', ctx.requestId, () => proveedor.cancelarSuscripcion(s.idDelProveedor));
      const cancelada = await conReintento(() =>
        this.prisma.$transaction(async (tx) => {
          const actual = await bloquearSuscripcion(tx, s.id);
          if (!actual || actual.estado === 'CANCELADA' || actual.estado === 'VENCIDA') return actual ?? s;
          const momento = new Date();
          const fila = await tx.suscripcionProfesional.update({
            where: { id: s.id },
            data: { estado: 'CANCELADA', version: actual.version + 1, momentoDeCancelacion: momento, canceladaPor: 'PROFESIONAL', canceladaPorId: actor.identidadId, proximoCobro: null, momentoDeSincronizacion: momento, momentoDeActualizacion: momento },
          });
          await this.auditar(tx, 'API-SUS-05', 'EXITO', `DESDE_${actual.estado}`, actor.identidadId, s.id, ctx);
          return fila;
        }),
      );
      return { data: suscripcionApi(cancelada) };
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SUS-05', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, null, ctx);
      throw e;
    }
  }

  /** El perfil profesional de la sesión y el correo de la cuenta. Sin perfil, 403: la prohibición se puede decir. */
  private async profesional(actor: ActorAutenticado): Promise<{ readonly nombreVisible: string; readonly correo: string | null }> {
    const perfil = await this.prisma.perfilProfesional.findUnique({
      where: { identidadId: actor.identidadId },
      select: { nombreVisible: true, identidad: { select: { metodosDeAcceso: { select: { tipo: true, referencia: true, correo: true } } } } },
    });
    if (!perfil) throw erroresDePagos.soloProfesionales();
    const metodos = perfil.identidad.metodosDeAcceso;
    const correo = metodos.find((m) => m.tipo === 'LOCAL')?.referencia ?? metodos.find((m) => m.tipo === 'GOOGLE')?.correo ?? null;
    return { nombreVisible: perfil.nombreVisible, correo };
  }

  /** Las personas activas del profesional (REG-06-84, la misma cuenta de la capacidad de B-05). Solo se cuentan. */
  personasActivas(profesionalId: string): Promise<number> {
    return this.proceso.asesoradosQueOcupan(this.prisma as unknown as Tx, profesionalId).then((l) => l.length);
  }

  private auditar(cliente: Cliente, operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, actorId: string, recursoId: string | null, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId, sujetoId: actorId, recursoTipo: RECURSO, recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      cliente as Tx,
    );
  }
}
