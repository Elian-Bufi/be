import { Injectable } from '@nestjs/common';
import {
  CancelarSuscripcionAdministrativaRequestSchema,
  CodigoDeError,
  ConsultarSuscripcionesRequestSchema,
  FijarTarifaRequestSchema,
  mesCivil,
  mismaTarifa,
  problemasDeLaTarifa,
  resumenComercial,
  type DetalleDeSuscripcionResponse,
  type ListaAdministrativaDeSuscripcionesResponse,
  type ResumenComercialResponse,
  type ResumenDeCuentasResponse,
  type SuscripcionAdministrativa,
  type TarifasResponse,
} from '@be/domain';
import { Prisma, type CobroDeSuscripcion, type SuscripcionProfesional, type TarifaDeSuscripcion } from '@prisma/client';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { leerConsultaDeLista, paginar } from '../http/paginacion';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { ProcesoService } from '../proceso/proceso.service';
import { conReintento } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAdministrativo } from '../administracion/sesion-administrativa.guard';
import { bloquearSuscripcion, cancelarConfirmado } from './estado-del-proveedor';
import {
  cobroApi,
  COBRO_EN_LA_API,
  columnasDeLaTarifa,
  ESTADO_EN_LA_API,
  ESTADO_EN_LA_BASE,
  NOTIFICACION_EN_LA_API,
  PERIODICIDAD_EN_LA_API,
  QUIEN_EN_LA_API,
  referenciaParaAdministracion,
  suscripcionApi,
  tarifaApi,
  tarifaDelPedido,
  tarifaDeLaFila,
} from './mapeo';
import { ProveedoresDePagos } from './proveedores.service';
import { tarifaVigente } from './suscripciones.service';

type Tx = Prisma.TransactionClient;
type Cliente = Tx | PrismaService;
const CASO_DE_USO = 'WP-SUSCRIPCIONES';
const esUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

type ConProfesional = SuscripcionProfesional & {
  profesional: { perfilProfesional: { nombreVisible: string } | null; metodosDeAcceso: { tipo: string; referencia: string; correo: string | null }[] };
  cobros: CobroDeSuscripcion[];
};
const INCLUIR = {
  profesional: { select: { perfilProfesional: { select: { nombreVisible: true } }, metodosDeAcceso: { select: { tipo: true, referencia: true, correo: true } } } },
  cobros: { orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }], take: 1 },
} satisfies Prisma.SuscripcionProfesionalInclude;

/**
 * La suscripción para Administración: sin el enlace de pago (B1: en el simulado es la autorización de su página) y con lo
 * que hay que revisar (SUS-D22).
 */
function administrativa(s: ConProfesional): SuscripcionAdministrativa {
  const m = s.profesional.metodosDeAcceso;
  return {
    ...suscripcionApi(s),
    paymentUrl: null,
    professional: {
      professionalId: s.profesionalId,
      displayName: s.profesional.perfilProfesional?.nombreVisible ?? 'Sin indicar',
      email: m.find((x) => x.tipo === 'LOCAL')?.referencia ?? m.find((x) => x.tipo === 'GOOGLE')?.correo ?? null,
    },
    lastPayment: s.cobros[0] ? cobroApi(s.cobros[0]) : null,
    providerMismatch: s.activaEnElProveedorDesde ? { since: s.activaEnElProveedorDesde.toISOString(), cancellationConfirmedAt: s.bajaConfirmadaEnElProveedor?.toISOString() ?? null } : null,
  };
}

/**
 * WP-SUSCRIPCIONES (DL-206) · lo comercial en la consola de Administración (API-SUS-09 a 15), con la autorización de
 * WP-ADMINISTRACION (la sesión administrativa con el segundo factor la exige el controlador):
 * - **Habilita, pero no mira:** cuentas, roles, suscripciones, cobros y la tarifa; ningún plan, registro ni dato de salud.
 *   De las personas que acompaña un profesional, solo cuántas están activas (la cuenta de la capacidad, REG-06-84).
 * - **Cancelar** pide el fundamento interno y la versión que se vio; **fijar la tarifa**, el fundamento y la versión vigente
 *   que se vio. Las dos con `Idempotency-Key`. Nada de esto toca habilitaciones ni permisos (SUS-D01).
 * - Cada lectura y cada decisión quedan auditadas, sin los textos.
 */
@Injectable()
export class ComercialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly proveedores: ProveedoresDePagos,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly limitador: LimitadorService,
    private readonly proceso: ProcesoService,
  ) {}

  // ─── API-SUS-09 ──────────────────────────────────────────────────────────────────────────────
  async resumen(actor: ActorAdministrativo, ctx: ContextoDeSolicitud): Promise<ResumenComercialResponse> {
    const ahora = new Date();
    const mes = mesCivil(ahora);
    const [suscripciones, cobros, tarifa, payments] = await Promise.all([
      this.prisma.suscripcionProfesional.findMany({
        select: { profesionalId: true, estado: true, areas: true, personas: true, periodicidad: true, montoPorPeriodo: true, momentoDeActivacion: true, momentoDeCancelacion: true, pagadaHasta: true, activaEnElProveedorDesde: true },
      }),
      this.prisma.cobroDeSuscripcion.findMany({ select: { estado: true, monto: true, momentoDelCobro: true, momentoDeRegistro: true } }),
      tarifaVigente(this.prisma),
      this.proveedores.configParaComercial(),
    ]);
    const r = resumenComercial(
      suscripciones.map((s) => ({
        estado: ESTADO_EN_LA_API[s.estado],
        areas: s.areas,
        personas: s.personas,
        periodicidad: PERIODICIDAD_EN_LA_API[s.periodicidad],
        montoPorPeriodo: s.montoPorPeriodo,
        activadaEn: s.momentoDeActivacion,
        canceladaEn: s.momentoDeCancelacion,
        paraRevisar: s.activaEnElProveedorDesde !== null,
      })),
      cobros.map((c) => ({ estado: COBRO_EN_LA_API[c.estado], monto: c.monto, fecha: c.momentoDelCobro ?? c.momentoDeRegistro })),
      mes,
    );
    // SUS-D13 y SUS-D21: fuera del gratuito, quien tiene una activa o pausada, o lo pagado de una baja todavía por delante.
    const cubiertos = suscripciones.filter((s) => s.estado === 'ACTIVA' || s.estado === 'PAUSADA' || (s.pagadaHasta !== null && s.pagadaHasta > ahora));
    const gratuito = await this.planGratuito(new Set(cubiertos.map((s) => s.profesionalId)), tarifa.topeGratuito);
    await this.auditar(this.prisma, 'API-SUS-09', 'EXITO', null, actor, null, ctx);
    const cym = (x: { cantidad: number; monto: number }) => ({ count: x.cantidad, amount: x.monto });
    return {
      data: {
        month: { from: mes.desde.toISOString(), to: mes.hasta.toISOString(), label: mes.nombre },
        activeByPlan: r.activasPorPlan.map((p) => ({ scopes: [...p.areas], fullPack: p.esPack, period: p.periodicidad, count: p.cantidad, people: p.personas, monthlyRecurring: p.mensualizado })),
        totals: {
          active: r.totales.activas,
          paused: r.totales.pausadas,
          pending: r.totales.pendientes,
          monthlyRecurringRevenue: r.totales.ingresoMensualRecurrente,
          newThisMonth: r.totales.altasDelMes,
          cancelledThisMonth: r.totales.bajasDelMes,
          toReview: r.totales.paraRevisar,
        },
        people: { contracted: r.personas.contratadas, byScope: { ...r.personas.porArea } },
        freeTier: { limit: tarifa.topeGratuito, professionals: gratuito.profesionales, exceeding: gratuito.exceden },
        payments: { approvedThisMonth: cym(r.cobros.aprobadosDelMes), rejectedThisMonth: cym(r.cobros.rechazadosDelMes), pending: cym(r.cobros.pendientes) },
      },
      // B6: sin pagos en el ambiente, `null` («Pagos no disponibles»), nunca «prueba» ni «simulado».
      payments,
    };
  }

  /**
   * SUS-D13: los profesionales en el plan gratuito (sin una activa ni pausada) y cuántos tienen más personas activas que el
   * tope. Las personas activas, con la cuenta de REG-06-84, en una sola lectura agrupada.
   */
  private async planGratuito(conPlan: ReadonlySet<string>, tope: number): Promise<{ profesionales: number; exceden: number }> {
    const [perfiles, activas] = await Promise.all([
      this.prisma.perfilProfesional.findMany({ where: { identidad: { estadoOperativoDeCuenta: { not: 'CERRADA' } } }, select: { identidadId: true } }),
      this.prisma.$queryRaw<{ profesionalId: string; personas: number }[]>`
        SELECT p."profesional_id"::text AS "profesionalId", count(DISTINCT p."asesorado_id")::int AS "personas"
          FROM "proceso_operativo" p
          JOIN "identidad" a ON a."id" = p."asesorado_id" AND a."estado_operativo_de_cuenta" <> 'CERRADA'
          JOIN "vinculo" vi ON vi."profesional_id" = p."profesional_id" AND vi."asesorado_id" = p."asesorado_id"
          JOIN "alcance_de_vinculo" av ON av."vinculo_id" = vi."id" AND av."alcance" = p."alcance" AND av."estado" = 'ACEPTADO'
          JOIN "consentimiento" c ON c."alcance_de_vinculo_id" = av."id" AND c."situacion" = 'VIGENTE'
         WHERE p."estado" = 'ABIERTO'
         GROUP BY p."profesional_id"`,
    ]);
    const porProfesional = new Map(activas.map((a) => [a.profesionalId, a.personas]));
    const gratuitos = perfiles.filter((p) => !conPlan.has(p.identidadId));
    return { profesionales: gratuitos.length, exceden: gratuitos.filter((p) => (porProfesional.get(p.identidadId) ?? 0) > tope).length };
  }

  // ─── API-SUS-10 ──────────────────────────────────────────────────────────────────────────────
  async consultar(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ListaAdministrativaDeSuscripcionesResponse> {
    this.limitador.consumir('consultaProtegida', null, actor.identidadId);
    const pedido = validarCuerpo(ConsultarSuscripcionesRequestSchema, cuerpo ?? {});
    const consulta = leerConsultaDeLista({ ...(pedido.cursor !== undefined ? { cursor: pedido.cursor } : {}), ...(pedido.limit !== undefined ? { limit: String(pedido.limit) } : {}) }, {});
    const texto = pedido.text?.trim() ?? '';
    const where: Prisma.SuscripcionProfesionalWhereInput = {
      ...(pedido.state ? { estado: ESTADO_EN_LA_BASE[pedido.state] } : {}),
      ...(pedido.scope ? { areas: { has: pedido.scope } } : {}),
      ...(pedido.professionalIds ? { profesionalId: { in: pedido.professionalIds.filter(esUuid).map((x) => x.toLowerCase()) } } : {}),
      ...(pedido.toReview ? { activaEnElProveedorDesde: { not: null } } : {}),
      ...(texto
        ? {
            profesional: {
              OR: [
                { perfilProfesional: { nombreVisible: { contains: texto, mode: 'insensitive' } } },
                { metodosDeAcceso: { some: { OR: [{ tipo: 'LOCAL', referencia: { contains: texto.toLowerCase() } }, { tipo: 'GOOGLE', correo: { contains: texto.toLowerCase() } }] } } },
              ],
            },
          }
        : {}),
    };
    const despues: Prisma.SuscripcionProfesionalWhereInput = consulta.cursor
      ? { OR: [{ momentoDeRegistro: { lt: consulta.cursor.momento } }, { momentoDeRegistro: consulta.cursor.momento, id: { lt: consulta.cursor.id } }] }
      : {};
    const [filas, coinciden] = await Promise.all([
      this.prisma.suscripcionProfesional.findMany({ where: { AND: [where, despues] }, include: INCLUIR, orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }], take: consulta.limit + 1 }),
      this.prisma.suscripcionProfesional.count({ where }),
    ]);
    const { pagina, page } = paginar(filas, consulta.limit);
    await this.auditar(this.prisma, 'API-SUS-10', 'EXITO', null, actor, null, ctx);
    return { data: pagina.map((s) => administrativa(s as ConProfesional)), page, totals: { matching: coinciden } };
  }

  // ─── API-SUS-11 ──────────────────────────────────────────────────────────────────────────────
  async detalle(actor: ActorAdministrativo, suscripcionId: string, ctx: ContextoDeSolicitud): Promise<DetalleDeSuscripcionResponse> {
    this.limitador.consumir('consultaProtegida', null, actor.identidadId);
    const r = await this.leerDetalle(this.prisma, suscripcionId);
    if (!r) {
      await this.auditar(this.prisma, 'API-SUS-11', 'RECHAZO', 'SUSCRIPCION_NO_ENCONTRADA', actor, null, ctx);
      throw errores.recursoNoEncontrado();
    }
    await this.auditar(this.prisma, 'API-SUS-11', 'EXITO', null, actor, suscripcionId, ctx);
    return r;
  }

  private async leerDetalle(cliente: Cliente, suscripcionId: string): Promise<DetalleDeSuscripcionResponse | null> {
    if (!esUuid(suscripcionId)) return null;
    const s = await cliente.suscripcionProfesional.findUnique({ where: { id: suscripcionId.toLowerCase() }, include: INCLUIR });
    if (!s) return null;
    const [cobros, eventos, activas, nombre] = await Promise.all([
      cliente.cobroDeSuscripcion.findMany({ where: { suscripcionId: s.id }, orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }], take: 100 }),
      cliente.notificacionDePagos.findMany({ where: { suscripcionId: s.id }, orderBy: [{ momentoDeRecepcion: 'desc' }, { id: 'desc' }], take: 100 }),
      this.proceso.asesoradosQueOcupan(cliente as Tx, s.profesionalId).then((l) => l.length),
      s.canceladaPor === 'ADMINISTRACION' && s.canceladaPorId ? this.nombreAdministrativo(cliente, s.canceladaPorId) : Promise.resolve(null),
    ]);
    return {
      data: {
        subscription: administrativa(s as ConProfesional),
        cancellation: s.canceladaPor && s.momentoDeCancelacion ? { by: QUIEN_EN_LA_API[s.canceladaPor], at: s.momentoDeCancelacion.toISOString(), administratorName: nombre, rationale: s.motivoDeCancelacion } : null,
        payments: cobros.map(cobroApi),
        events: eventos.map((e) => ({
          eventId: e.id,
          topic: e.tema,
          action: e.accion,
          resourceId: referenciaParaAdministracion(e.proveedor, e.idDelRecurso),
          state: NOTIFICACION_EN_LA_API[e.estado],
          receivedAt: e.momentoDeRecepcion.toISOString(),
          processedAt: e.momentoDeProceso?.toISOString() ?? null,
        })),
        activePeople: activas,
        // B1: la del simulado, abreviada (es la autorización de su página de pago).
        providerReference: referenciaParaAdministracion(s.proveedor, s.idDelProveedor),
      },
    };
  }

  // ─── API-SUS-12 ──────────────────────────────────────────────────────────────────────────────
  async cancelar(actor: ActorAdministrativo, suscripcionId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CancelarSuscripcionAdministrativaRequestSchema, cuerpo);
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    const fundamento = pedido.rationale.trim();
    const claveDeIdempotencia = { operacion: 'API-SUS-12', ambito: actor.identidadId, clave };
    const huella = IdempotenciaService.huella({ suscripcionId, pedido });
    try {
      if (await this.idempotencia.yaRegistrada(claveDeIdempotencia)) {
        return await this.idempotencia.ejecutar({ ...claveDeIdempotencia, huella }, async () => {
          throw errores.conflictoConcurrente();
        });
      }
      if (!fundamento) throw errores.fundamentoRequerido();
      const s = esUuid(suscripcionId) ? await this.prisma.suscripcionProfesional.findUnique({ where: { id: suscripcionId.toLowerCase() } }) : null;
      if (!s) throw new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'SUSCRIPCION_NO_ENCONTRADA');
      if (s.estado === 'CANCELADA' || s.estado === 'VENCIDA') throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'La suscripción ya terminó.', undefined, `YA_${s.estado}`);
      // La versión que se vio, antes de ir al proveedor: después de cancelar allá, BE refleja lo que pasó.
      if (s.version !== pedido.expectedVersion) throw errores.conflictoDeVersion();
      // M4: la baja vale solo si el proveedor la confirma; si no, 503 y BE no cambia nada.
      await this.proveedores.llamar('API-SUS-12', ctx.requestId, () => cancelarConfirmado(this.proveedores.de(s.proveedor), s.idDelProveedor));
      return await this.idempotencia.ejecutar({ ...claveDeIdempotencia, huella }, async (tx) => {
        const actual = await bloquearSuscripcion(tx, s.id);
        if (actual && actual.estado !== 'CANCELADA' && actual.estado !== 'VENCIDA') {
          const momento = new Date();
          await tx.suscripcionProfesional.update({
            where: { id: s.id },
            data: { estado: 'CANCELADA', version: actual.version + 1, momentoDeCancelacion: momento, canceladaPor: 'ADMINISTRACION', canceladaPorId: actor.identidadId, motivoDeCancelacion: fundamento, proximoCobro: null, momentoDeSincronizacion: momento, momentoDeActualizacion: momento },
          });
        }
        await this.auditar(tx, 'API-SUS-12', 'EXITO', actual ? `DESDE_${actual.estado}` : null, actor, s.id, ctx, s.profesionalId);
        return { estadoHttp: 200, cuerpo: (await this.leerDetalle(tx, s.id)) as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SUS-12', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor, null, ctx);
      throw e;
    }
  }

  // ─── API-SUS-13 ──────────────────────────────────────────────────────────────────────────────
  async tarifas(actor: ActorAdministrativo, ctx: ContextoDeSolicitud): Promise<TarifasResponse> {
    const r = await this.leerTarifas(this.prisma);
    await this.auditar(this.prisma, 'API-SUS-13', 'EXITO', null, actor, null, ctx);
    return r;
  }

  private async leerTarifas(cliente: Cliente): Promise<TarifasResponse> {
    const [filas, conteos] = await Promise.all([
      cliente.tarifaDeSuscripcion.findMany({ orderBy: { version: 'desc' } }),
      cliente.suscripcionProfesional.groupBy({ by: ['tarifaId'], _count: { _all: true } }),
    ]);
    const ids = [...new Set(filas.map((f) => f.administradorId).filter((x): x is string => x !== null))];
    const nombres = new Map<string, string>();
    if (ids.length > 0) {
      const roles = await cliente.rolAdministrativo.findMany({ where: { identidadId: { in: ids } }, orderBy: { momentoDeRegistro: 'desc' }, select: { identidadId: true, nombreVisible: true } });
      for (const r of roles) if (!nombres.has(r.identidadId)) nombres.set(r.identidadId, r.nombreVisible);
    }
    const cuantas = new Map(conteos.map((c) => [c.tarifaId, c._count._all]));
    const sucesoraDe = new Map(filas.filter((f) => f.predecesoraId).map((f) => [f.predecesoraId as string, f]));
    const version = (f: TarifaDeSuscripcion) => ({
      ...tarifaApi(f),
      validUntil: sucesoraDe.get(f.id)?.vigenteDesde.toISOString() ?? null,
      setBy: f.administradorId ? { kind: 'ADMINISTRATION' as const, administratorName: nombres.get(f.administradorId) ?? null } : { kind: 'SEED' as const, administratorName: null },
      rationale: f.fundamento,
      subscriptions: cuantas.get(f.id) ?? 0,
    });
    const vigente = filas.find((f) => !sucesoraDe.has(f.id));
    if (!vigente) throw new Error('BE: no hay una tarifa de suscripción (falta la semilla de DL-206)');
    return { data: { current: version(vigente), history: filas.map(version) } };
  }

  // ─── API-SUS-14 ──────────────────────────────────────────────────────────────────────────────
  async fijarTarifa(actor: ActorAdministrativo, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(FijarTarifaRequestSchema, cuerpo);
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    const fundamento = pedido.rationale.trim();
    const nueva = tarifaDelPedido(pedido);
    try {
      if (!fundamento) throw errores.fundamentoRequerido();
      const problemas = problemasDeLaTarifa(nueva);
      if (problemas.length > 0) throw errores.validacionFallida(problemas.map((p) => ({ code: p.codigo, path: p.campo })));
      return await this.idempotencia.ejecutar({ operacion: 'API-SUS-14', ambito: actor.identidadId, clave, huella: IdempotenciaService.huella({ pedido }) }, async (tx) => {
        // Las tarifas se ordenan: dos consolas a la vez no dejan dos sucesoras (el índice único tampoco).
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('tarifa-de-suscripcion', 0))`;
        const vigente = await tarifaVigente(tx);
        if (vigente.id !== pedido.expectedTariffVersionId) throw new ErrorDeApi(409, CodigoDeError.VERSION_CONFLICT, 'Otra consola fijó una tarifa. Volvé a leerla.', undefined, 'TARIFA_NO_VIGENTE');
        if (mismaTarifa(tarifaDeLaFila(vigente), nueva)) throw errores.validacionFallida([{ code: 'SAME_TARIFF', path: '(body)' }]);
        const creada = await tx.tarifaDeSuscripcion.create({
          data: {
            version: vigente.version + 1,
            ...columnasDeLaTarifa(nueva),
            predecesoraId: vigente.id,
            administradorId: actor.identidadId,
            fundamento,
            procedencia: procedenciaDe(ctx, CASO_DE_USO, 'API-SUS-14') as unknown as Prisma.InputJsonValue,
          },
        });
        await this.auditar(tx, 'API-SUS-14', 'EXITO', `VERSION_${creada.version}`, actor, creada.id, ctx);
        return { estadoHttp: 201, cuerpo: (await this.leerTarifas(tx)) as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SUS-14', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor, null, ctx);
      throw e;
    }
  }

  // ─── API-SUS-15 ──────────────────────────────────────────────────────────────────────────────
  async cuentas(actor: ActorAdministrativo, ctx: ContextoDeSolicitud): Promise<ResumenDeCuentasResponse> {
    const mes = mesCivil(new Date());
    const hace30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    // Una cuenta, un rol: Administración, si tiene el rol vigente; si no, profesional, si tiene perfil; si no, persona.
    const filas = await this.prisma.$queryRaw<{ rol: 'ADMINISTRATION' | 'PROFESSIONAL' | 'PERSON'; total: number; altas: number; activas: number; cerradas: number }[]>`
      WITH cuentas AS (
        SELECT i."id", i."momento_de_registro", i."estado_operativo_de_cuenta" = 'CERRADA' AS "cerrada",
               CASE WHEN EXISTS (SELECT 1 FROM "rol_administrativo" r WHERE r."identidad_id" = i."id" AND r."estado" = 'VIGENTE') THEN 'ADMINISTRATION'
                    WHEN EXISTS (SELECT 1 FROM "perfil_profesional" p WHERE p."identidad_id" = i."id") THEN 'PROFESSIONAL'
                    ELSE 'PERSON' END AS "rol",
               EXISTS (SELECT 1 FROM "sesion" s WHERE s."identidad_id" = i."id" AND s."momento_de_ocurrencia" >= ${hace30}) AS "activa"
          FROM "identidad" i)
      SELECT "rol",
             count(*) FILTER (WHERE NOT "cerrada")::int AS "total",
             count(*) FILTER (WHERE NOT "cerrada" AND "momento_de_registro" >= ${mes.desde} AND "momento_de_registro" < ${mes.hasta})::int AS "altas",
             count(*) FILTER (WHERE NOT "cerrada" AND "activa")::int AS "activas",
             count(*) FILTER (WHERE "cerrada")::int AS "cerradas"
        FROM cuentas GROUP BY "rol"`;
    const de = (rol: 'PROFESSIONAL' | 'PERSON' | 'ADMINISTRATION') => {
      const f = filas.find((x) => x.rol === rol);
      return { role: rol, total: f?.total ?? 0, newThisMonth: f?.altas ?? 0, activeLast30Days: f?.activas ?? 0 };
    };
    await this.auditar(this.prisma, 'API-SUS-15', 'EXITO', null, actor, null, ctx);
    return {
      data: {
        month: { from: mes.desde.toISOString(), to: mes.hasta.toISOString(), label: mes.nombre },
        roles: [de('PROFESSIONAL'), de('PERSON'), de('ADMINISTRATION')],
        closedAccounts: filas.reduce((t, f) => t + f.cerradas, 0),
      },
    };
  }

  private async nombreAdministrativo(cliente: Cliente, id: string): Promise<string | null> {
    const r = await cliente.rolAdministrativo.findFirst({ where: { identidadId: id }, orderBy: { momentoDeRegistro: 'desc' }, select: { nombreVisible: true } });
    return r?.nombreVisible ?? null;
  }

  private auditar(cliente: Cliente, operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, actor: ActorAdministrativo, recursoId: string | null, ctx: ContextoDeSolicitud, sujetoId: string | null = null): Promise<void> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId: actor.identidadId, sujetoId, recursoTipo: 'SuscripcionProfesional', recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      cliente as Tx,
    );
  }
}
