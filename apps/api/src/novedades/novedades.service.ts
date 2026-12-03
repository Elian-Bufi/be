import { Injectable } from '@nestjs/common';
import {
  MarcarNovedadesVistasRequestSchema,
  MarcarTodasLasNovedadesVistasRequestSchema,
  RegistrarSuscripcionPushRequestSchema,
  ReemplazarPreferenciasDeAvisosRequestSchema,
  textoDeNovedad,
  vistaDeNovedad,
  type Alcance,
  type ListaDeNovedadesResponse,
  type Novedad,
  type NovedadResponse,
  type NovedadesVistasResponse,
  type PreferenciasDeAvisosResponse,
  type SuscripcionPushResponse,
} from '@be/domain';
import type { Prisma, TipoDeRecordatorio } from '@prisma/client';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { errores } from '../http/errores';
import { despuesDelCursor, escribirCursor, leerConsultaDeLista } from '../http/paginacion';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import { conReintento, momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { puedeActuarComoProfesional } from '../sesion/sesion-de-la-solicitud';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { nombreDeProfesional, nombreDelPar, nombresDeAsesoradosPorPar } from '../vinculo/lectura';
import { TIPO_API } from './tipos';

type Tx = Prisma.TransactionClient;

const CASO_DE_USO_CENTRO = 'UC-P30';
const CASO_DE_USO_PUSH = 'UC-E08';

const SELECCION = {
  id: true,
  tipo: true,
  alcance: true,
  fuenteId: true,
  referenciaId: true,
  fechaLocal: true,
  momentoDeOcurrencia: true,
  momentoDeRegistro: true,
  lectura: { select: { momentoDeRegistro: true } },
} as const satisfies Prisma.NovedadSelect;
type FilaDeNovedad = Prisma.NovedadGetPayload<{ select: typeof SELECCION }>;

/**
 * El centro de novedades (RF-061; UC-P30) y lo propio de los avisos (RF-062; UC-E08): API-NOV-01 a 06 (DL-133), y
 * marcarlas como vistas sin abrirlas, API-NOV-07 y 08 (DL-213).
 * - **Solo lo propio.** Cada actor lee sus novedades, sus teléfonos y sus preferencias; no hay titular en la ruta y una
 *   novedad ajena es el mismo 404 que una inexistente. No son datos de salud: no decide el PDP (como el perfil propio).
 * - **El texto se arma al leer** (copy de @be/domain) con el nombre que este actor puede ver de quien la originó: el del
 *   perfil profesional, o el visible del asesorado solo con un vínculo vigente entre los dos (DL-040).
 * - **Abrir registra la primera lectura** (UC-P30, paso 6), una sola vez.
 * - Las escrituras (suscripción y preferencias) quedan en la auditoría de la misma transacción, sin el token.
 */
@Injectable()
export class NovedadesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ─── API-NOV-01 ──────────────────────────────────────────────────────────────────────────────
  async listar(actor: ActorAutenticado, query: Record<string, unknown>): Promise<ListaDeNovedadesResponse> {
    const consulta = leerConsultaDeLista(query, {});
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        // UF-11: sin el segundo factor de la sesión, solo lo que recibe como persona.
        const comoPersona = await soloComoPersona(tx, actor.identidadId);
        const filas = await tx.novedad.findMany({
          where: { destinatarioId: actor.identidadId, ...comoPersona, ...despuesDelCursor(consulta.cursor) },
          orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }],
          take: consulta.limit + 1,
          select: SELECCION,
        });
        const hayMas = filas.length > consulta.limit;
        const pagina = filas.slice(0, consulta.limit);
        const ultima = pagina[pagina.length - 1];
        const sinLeer = await tx.novedad.count({ where: { destinatarioId: actor.identidadId, ...comoPersona, lectura: { is: null } } });
        return {
          data: await componer(tx, actor.identidadId, pagina),
          page: { limit: consulta.limit, nextCursor: hayMas && ultima ? escribirCursor(ultima.momentoDeRegistro, ultima.id) : null, hasMore: hayMas },
          unreadCount: sinLeer,
        };
      }),
    );
  }

  // ─── API-NOV-02 ──────────────────────────────────────────────────────────────────────────────
  async abrir(actor: ActorAutenticado, newsId: string, ctx: ContextoDeSolicitud): Promise<NovedadResponse> {
    if (!esUuid(newsId)) throw errores.recursoNoEncontrado();
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        const fila = await tx.novedad.findFirst({ where: { id: newsId.toLowerCase(), destinatarioId: actor.identidadId, ...(await soloComoPersona(tx, actor.identidadId)) }, select: SELECCION });
        if (!fila) throw errores.recursoNoEncontrado();
        if (!fila.lectura) {
          // La primera lectura; dos aperturas simultáneas dejan una sola (la clave es la novedad).
          await tx.lecturaDeNovedad.createMany({
            data: [{ novedadId: fila.id, procedencia: procedenciaDe(ctx, CASO_DE_USO_CENTRO, 'API-NOV-02') as unknown as Prisma.InputJsonValue }],
            skipDuplicates: true,
          });
        }
        const leida = await tx.novedad.findUniqueOrThrow({ where: { id: fila.id }, select: SELECCION });
        const [item] = await componer(tx, actor.identidadId, [leida]);
        return { data: item! };
      }),
    );
  }

  // ─── API-NOV-07 (DL-213) ─────────────────────────────────────────────────────────────────────
  /**
   * Marcar como vistas algunas propias sin abrirlas: la misma primera lectura que NOV-02, con su procedencia. Las ajenas,
   * las inexistentes y las ya leídas se ignoran sin decirlo (como el 404 de NOV-02, no revela de quién es una novedad).
   */
  async marcarVistas(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<NovedadesVistasResponse> {
    const pedido = validarCuerpo(MarcarNovedadesVistasRequestSchema, cuerpo);
    const ids = pedido.newsIds.filter(esUuid).map((i) => i.toLowerCase());
    return this.marcar(actor, ctx, 'API-NOV-07', ids.length > 0 ? { id: { in: ids } } : null);
  }

  // ─── API-NOV-08 (DL-213) ─────────────────────────────────────────────────────────────────────
  /** «Marcar todas como vistas»: las propias sin leer registradas hasta `upTo`; una que llegó después no se marca sin verla. */
  async marcarTodasVistas(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<NovedadesVistasResponse> {
    const pedido = validarCuerpo(MarcarTodasLasNovedadesVistasRequestSchema, cuerpo);
    return this.marcar(actor, ctx, 'API-NOV-08', { momentoDeRegistro: { lte: new Date(pedido.upTo) } });
  }

  private marcar(actor: ActorAutenticado, ctx: ContextoDeSolicitud, operacion: 'API-NOV-07' | 'API-NOV-08', filtro: Prisma.NovedadWhereInput | null): Promise<NovedadesVistasResponse> {
    const procedencia = procedenciaDe(ctx, CASO_DE_USO_CENTRO, operacion) as unknown as Prisma.InputJsonValue;
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        // UF-11: sin el segundo factor de la sesión, solo lo que recibe como persona (como NOV-01 y 02).
        const comoPersona = await soloComoPersona(tx, actor.identidadId);
        const propias = { destinatarioId: actor.identidadId, ...comoPersona };
        let marcadas = 0;
        if (filtro) {
          const sinLeer = await tx.novedad.findMany({ where: { AND: [propias, filtro, { lectura: { is: null } }] }, select: { id: true } });
          if (sinLeer.length > 0) {
            // Dos pedidos simultáneos dejan una sola lectura por novedad (la clave es la novedad).
            const r = await tx.lecturaDeNovedad.createMany({ data: sinLeer.map((n) => ({ novedadId: n.id, procedencia })), skipDuplicates: true });
            marcadas = r.count;
          }
        }
        const quedan = await tx.novedad.count({ where: { ...propias, lectura: { is: null } } });
        return { data: { marked: marcadas, unreadCount: quedan } };
      }),
    );
  }

  // ─── API-NOV-03 ──────────────────────────────────────────────────────────────────────────────
  async registrarSuscripcion(actor: ActorAutenticado, deviceId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<SuscripcionPushResponse> {
    if (!esUuid(deviceId)) throw errores.solicitudInvalida([{ code: 'INVALID_DEVICE_ID', path: 'deviceId' }]);
    const pedido = validarCuerpo(RegistrarSuscripcionPushRequestSchema, cuerpo);
    const dispositivoId = deviceId.toLowerCase();
    const procedencia = procedenciaDe(ctx, CASO_DE_USO_PUSH, 'API-NOV-03') as unknown as Prisma.InputJsonValue;
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        // El teléfono, bloqueado: dos registros simultáneos del mismo teléfono se ordenan acá (y el índice parcial lo sostiene).
        const [vigente] = await tx.$queryRaw<{ id: string; identidadId: string; token: string; momentoDeAlta: Date }[]>`
          SELECT "id"::text AS "id", "identidad_id"::text AS "identidadId", "token", "momento_de_alta" AS "momentoDeAlta"
            FROM "suscripcion_push" WHERE "dispositivo_id" = ${dispositivoId}::uuid AND "momento_de_baja" IS NULL FOR UPDATE`;
        if (vigente && vigente.identidadId === actor.identidadId && vigente.token === pedido.expoPushToken) {
          return { data: { deviceId: dispositivoId, platform: 'ANDROID' as const, registeredAt: vigente.momentoDeAlta.toISOString() } };
        }
        // La baja se escribe con la hora de la base, tomada con el bloqueo ya hecho: `momento_de_alta` tiene el DEFAULT de la
        // base y el CHECK `momento_de_baja >= momento_de_alta` no admite que un reloj de Node atrasado la deje antes.
        const ahora = await momentoDeLaBase(tx);
        if (vigente) {
          const motivo = vigente.identidadId === actor.identidadId ? 'REEMPLAZADA' : 'OTRA_CUENTA';
          await tx.suscripcionPush.update({ where: { id: vigente.id }, data: { momentoDeBaja: ahora, motivoDeBaja: motivo } });
        }
        // El mismo token vigente en otro registro (la app se reinstaló con otro identificador): ese queda reemplazado,
        // así un teléfono no recibe dos veces el mismo aviso ni los de una cuenta que ya no usa.
        await tx.suscripcionPush.updateMany({
          where: { token: pedido.expoPushToken, momentoDeBaja: null },
          data: { momentoDeBaja: ahora, motivoDeBaja: 'REEMPLAZADA' },
        });
        const nueva = await tx.suscripcionPush.create({
          data: { identidadId: actor.identidadId, dispositivoId, token: pedido.expoPushToken, plataforma: 'ANDROID', procedencia },
        });
        await this.auditar(tx, 'API-NOV-03', actor, ctx, 'SuscripcionPush', nueva.id);
        return { data: { deviceId: dispositivoId, platform: 'ANDROID' as const, registeredAt: nueva.momentoDeAlta.toISOString() } };
      }),
    );
  }

  // ─── API-NOV-04 ──────────────────────────────────────────────────────────────────────────────
  async retirarSuscripcion(actor: ActorAutenticado, deviceId: string, ctx: ContextoDeSolicitud): Promise<void> {
    if (!esUuid(deviceId)) throw errores.solicitudInvalida([{ code: 'INVALID_DEVICE_ID', path: 'deviceId' }]);
    await conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        const vigentes = await tx.suscripcionPush.findMany({
          where: { dispositivoId: deviceId.toLowerCase(), identidadId: actor.identidadId, momentoDeBaja: null },
          select: { id: true },
        });
        // Idempotente por semántica: sin una vigente de esta cuenta en ese teléfono, no hay nada que retirar.
        // Hora de la base: ver el comentario de API-NOV-03 (`momento_de_baja >= momento_de_alta`).
        for (const s of vigentes) {
          await tx.suscripcionPush.update({ where: { id: s.id }, data: { momentoDeBaja: await momentoDeLaBase(tx), motivoDeBaja: 'RETIRADA' } });
          await this.auditar(tx, 'API-NOV-04', actor, ctx, 'SuscripcionPush', s.id);
        }
      }),
    );
  }

  // ─── API-NOV-05 ──────────────────────────────────────────────────────────────────────────────
  async preferencias(actor: ActorAutenticado): Promise<PreferenciasDeAvisosResponse> {
    return this.leerPreferencias(this.prisma, actor.identidadId);
  }

  // ─── API-NOV-06 ──────────────────────────────────────────────────────────────────────────────
  async reemplazarPreferencias(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<PreferenciasDeAvisosResponse> {
    const pedido = validarCuerpo(ReemplazarPreferenciasDeAvisosRequestSchema, cuerpo);
    const procedencia = procedenciaDe(ctx, CASO_DE_USO_PUSH, 'API-NOV-06') as unknown as Prisma.InputJsonValue;
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        const deseadas: [TipoDeRecordatorio, boolean][] = [
          ['COMIDAS', pedido.mealLogReminder],
          ['ENTRENAMIENTO', pedido.trainingLogReminder],
        ];
        let cambio = false;
        for (const [tipo, activa] of deseadas) {
          const estado = activa ? 'ACTIVA' : 'INACTIVA';
          const actual = await tx.preferenciaDeRecordatorio.findUnique({ where: { identidadId_tipo: { identidadId: actor.identidadId, tipo } } });
          // Sin fila es «apagado»: apagar algo que nunca se prendió no escribe nada.
          if ((actual?.estado ?? 'INACTIVA') === estado) continue;
          await tx.preferenciaDeRecordatorio.upsert({
            where: { identidadId_tipo: { identidadId: actor.identidadId, tipo } },
            create: { identidadId: actor.identidadId, tipo, estado, procedencia },
            update: { estado, procedencia, momentoDeActualizacion: new Date() },
          });
          cambio = true;
        }
        if (cambio) await this.auditar(tx, 'API-NOV-06', actor, ctx, 'PreferenciaDeRecordatorio', actor.identidadId);
        return this.leerPreferencias(tx, actor.identidadId);
      }),
    );
  }

  private async leerPreferencias(cliente: Tx | PrismaService, identidadId: string): Promise<PreferenciasDeAvisosResponse> {
    const filas = await cliente.preferenciaDeRecordatorio.findMany({ where: { identidadId } });
    const activa = (tipo: TipoDeRecordatorio) => filas.some((f) => f.tipo === tipo && f.estado === 'ACTIVA');
    const ultima = filas.reduce<Date | null>((m, f) => (m === null || f.momentoDeActualizacion > m ? f.momentoDeActualizacion : m), null);
    return { data: { mealLogReminder: activa('COMIDAS'), trainingLogReminder: activa('ENTRENAMIENTO'), updatedAt: ultima?.toISOString() ?? null } };
  }

  private auditar(tx: Tx, operacion: string, actor: ActorAutenticado, ctx: ContextoDeSolicitud, recursoTipo: string, recursoId: string): Promise<void> {
    return this.auditoria.registrar(
      {
        operacion,
        resultado: 'EXITO',
        actorId: actor.identidadId,
        sujetoId: actor.identidadId,
        recursoTipo,
        recursoId,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      },
      tx,
    );
  }
}

/**
 * Las novedades como las ve su destinatario. Quién originó cada una se nombra según la relación entre los dos: si el
 * lector tiene (o tuvo) a esa persona como asesorada, por la regla de DL-040; si no, esa persona es su profesional, y
 * va el nombre de su perfil profesional.
 */
/**
 * WP-ADMINISTRACION (D-6): las novedades de Administración. Su autoría (el administrador) queda en la base, pero se leen como
 * de BE (`source: null`): el profesional y las personas no reciben la identidad del administrador.
 */
const DE_ADMINISTRACION: ReadonlySet<string> = new Set(['DECISION_ADMINISTRATIVA', 'ACCESO_PROFESIONAL_SUSPENDIDO', 'ACCESO_PROFESIONAL_RESTABLECIDO']);

/**
 * UF-11 (DL-169; UF-D12): lo que la sesión ve como persona, si no puede actuar como profesional (sin su segundo factor).
 * Recibe como profesional: una nota de coordinación, una decisión de Administración y lo que originó una persona que
 * acompaña o acompañó (la misma regla de `componer`). Con el segundo factor, o sin perfil profesional, no filtra nada.
 */
async function soloComoPersona(tx: Tx, lectorId: string): Promise<Prisma.NovedadWhereInput> {
  if (puedeActuarComoProfesional(lectorId)) return {};
  const asesorados = await tx.$queryRaw<{ id: string }[]>`
    SELECT v."asesorado_id"::text AS "id" FROM "vinculo" v WHERE v."profesional_id" = ${lectorId}::uuid
     UNION SELECT s."asesorado_id"::text FROM "solicitud_de_vinculo" s WHERE s."profesional_id" = ${lectorId}::uuid`;
  return {
    AND: [
      { tipo: { notIn: ['NOTA_DE_COORDINACION_RECIBIDA', 'DECISION_ADMINISTRATIVA'] } },
      // Una novedad sin quien la originó, o de alguien que no es una persona suya, o el aviso a la persona de que su
      // profesional dejó de operar (o volvió a operar) un área: es de la persona.
      { OR: [{ fuenteId: null }, { fuenteId: { notIn: asesorados.map((a) => a.id) } }, { tipo: { in: ['ACCESO_PROFESIONAL_SUSPENDIDO', 'ACCESO_PROFESIONAL_RESTABLECIDO'] } }] },
    ],
  };
}

async function componer(tx: Tx, lectorId: string, filas: readonly FilaDeNovedad[]): Promise<Novedad[]> {
  const deAdministracion = await textosDeAdministracion(tx, lectorId, filas.filter((f) => DE_ADMINISTRACION.has(f.tipo)));
  const fuentes = [...new Set(filas.filter((f) => !DE_ADMINISTRACION.has(f.tipo)).map((f) => f.fuenteId).filter((x): x is string => x !== null))];
  // DL-140: quien escribió una nota de coordinación es siempre un profesional, y la nota es sobre una persona que el
  // lector acompaña (o acompañaba): se nombra por la regla de DL-040, con el vínculo de hoy entre los dos.
  const deNotas = filas.filter((f) => f.tipo === 'NOTA_DE_COORDINACION_RECIBIDA' && f.referenciaId !== null);
  const autoresDeNotas = new Set(deNotas.map((f) => f.fuenteId).filter((x): x is string => x !== null));
  const notas =
    deNotas.length > 0
      ? new Map((await tx.notaDeCoordinacion.findMany({ where: { id: { in: deNotas.map((f) => f.referenciaId as string) } }, select: { id: true, asesoradoId: true } })).map((n) => [n.id, n.asesoradoId]))
      : new Map<string, string>();
  // DL-163 D-13, ampliada (TB-56): el plan que se pide ver lo dice el pedido (el área desde la que se pide es la de la
  // novedad). Solo los pedidos a este lector, que es la persona.
  const dePlanes = filas.filter((f) => f.tipo === 'PEDIDO_DE_ACCESO_A_PLAN' && f.referenciaId !== null);
  const planesPedidos =
    dePlanes.length > 0
      ? new Map((await tx.pedidoDeAccesoAPlan.findMany({ where: { id: { in: dePlanes.map((f) => f.referenciaId as string) }, asesoradoId: lectorId }, select: { id: true, area: true } })).map((p) => [p.id, p.area]))
      : new Map<string, Alcance>();
  const asesoradosDelLector = new Set<string>();
  const nombresDeProfesionales = new Map<string, string>();
  let nombresDeAsesorados = new Map<string, string>();
  if (fuentes.length > 0) {
    const propios = await tx.$queryRaw<{ id: string }[]>`
      SELECT f."id"::text AS "id" FROM unnest(${fuentes}::uuid[]) AS f("id")
       WHERE EXISTS (SELECT 1 FROM "vinculo" v WHERE v."profesional_id" = ${lectorId}::uuid AND v."asesorado_id" = f."id")
          OR EXISTS (SELECT 1 FROM "solicitud_de_vinculo" s WHERE s."profesional_id" = ${lectorId}::uuid AND s."asesorado_id" = f."id")`;
    for (const p of propios) asesoradosDelLector.add(p.id);
    const profesionales = fuentes.filter((f) => !asesoradosDelLector.has(f) || autoresDeNotas.has(f));
    if (profesionales.length > 0) {
      const perfiles = await tx.perfilProfesional.findMany({ where: { identidadId: { in: profesionales } }, select: { identidadId: true, nombreVisible: true } });
      for (const p of perfiles) nombresDeProfesionales.set(p.identidadId, nombreDeProfesional(p));
    }
    const pares = [...asesoradosDelLector, ...notas.values()].map((a) => ({ profesionalId: lectorId, asesoradoId: a }));
    nombresDeAsesorados = await nombresDeAsesoradosPorPar(tx, pares);
  }
  return filas.map((f) => {
    const tipo = TIPO_API[f.tipo];
    if (DE_ADMINISTRACION.has(f.tipo)) {
      const texto = textoDeNovedad(tipo, { alcance: f.alcance, fuente: null, ...(deAdministracion.get(f.id) ?? {}) });
      return {
        newsId: f.id,
        kind: tipo,
        scope: f.alcance,
        source: null,
        title: texto.title,
        body: texto.body,
        date: null,
        occurredAt: f.momentoDeOcurrencia?.toISOString() ?? null,
        recordedAt: f.momentoDeRegistro.toISOString(),
        readAt: f.lectura?.momentoDeRegistro.toISOString() ?? null,
        open: { view: vistaDeNovedad(tipo, f.alcance, tipo === 'ADMINISTRATIVE_DECISION'), referenceId: null },
      };
    }
    const esNota = f.tipo === 'NOTA_DE_COORDINACION_RECIBIDA';
    const lectorEsProfesional = esNota || (f.fuenteId !== null && asesoradosDelLector.has(f.fuenteId));
    const fuente =
      f.fuenteId === null
        ? null
        : !esNota && lectorEsProfesional
          ? nombreDelPar(nombresDeAsesorados, { profesionalId: lectorId, asesoradoId: f.fuenteId })
          : (nombresDeProfesionales.get(f.fuenteId) ?? nombreDeProfesional(null));
    // La persona sobre la que trata la nota: la ficha que abre la novedad.
    const sujetoId = esNota && f.referenciaId ? (notas.get(f.referenciaId) ?? null) : null;
    const sujeto = sujetoId ? nombreDelPar(nombresDeAsesorados, { profesionalId: lectorId, asesoradoId: sujetoId }) : null;
    const fecha = f.fechaLocal ? f.fechaLocal.toISOString().slice(0, 10) : null;
    const planDe = f.tipo === 'PEDIDO_DE_ACCESO_A_PLAN' && f.referenciaId ? (planesPedidos.get(f.referenciaId) ?? null) : null;
    const texto = textoDeNovedad(tipo, { alcance: f.alcance, fuente, fecha, sujeto, planDe });
    const vista = vistaDeNovedad(tipo, f.alcance, lectorEsProfesional);
    const ficha = esNota ? sujetoId : f.fuenteId;
    return {
      newsId: f.id,
      kind: tipo,
      scope: f.alcance,
      source: f.fuenteId === null ? null : { identityId: f.fuenteId, displayName: fuente as string },
      title: texto.title,
      body: texto.body,
      date: fecha,
      occurredAt: f.momentoDeOcurrencia?.toISOString() ?? null,
      recordedAt: f.momentoDeRegistro.toISOString(),
      readAt: f.lectura?.momentoDeRegistro.toISOString() ?? null,
      // DL-164: `FORMS` abre la Solicitud que la persona tiene que confirmar; la referencia es esa Solicitud. DL-165 (ronda
      // 2.1): `MY_HABITS` abre «Mis hábitos» con el pedido de acceso que la referencia nombra.
      open: { view: vista, referenceId: vista === 'ADVISEE' ? ficha : vista === 'NUTRITION_REVIEW' || vista === 'TRAINING_REVIEW' || vista === 'FORMS' || vista === 'MY_HABITS' ? f.referenciaId : null },
    };
  });
}

/**
 * Lo que hace falta para escribir las novedades de Administración, leído al componer (el texto no se guarda):
 * - de una decisión, al profesional: el hecho, el texto que se le comunicó (nunca el fundamento interno) y si con esa
 *   decisión podía operar el área, según los hechos de su verificación y de su habilitación hasta ese momento (por su
 *   secuencia), no según el estado de hoy;
 * - del aviso a una persona: el nombre de su profesional, por el componente de vínculo que la novedad referencia.
 * Solo se resuelve lo del propio lector (el hecho es sobre él; el vínculo es suyo).
 */
async function textosDeAdministracion(
  tx: Tx,
  lectorId: string,
  filas: readonly FilaDeNovedad[],
): Promise<Map<string, { decision?: { hecho: string; mensaje: string | null; puedeOperar: boolean }; profesional?: string }>> {
  const datos = new Map<string, { decision?: { hecho: string; mensaje: string | null; puedeOperar: boolean }; profesional?: string }>();
  const decisiones = filas.filter((f) => f.tipo === 'DECISION_ADMINISTRATIVA' && f.referenciaId !== null);
  if (decisiones.length > 0) {
    const ids = decisiones.map((f) => f.referenciaId as string);
    const hechos = await tx.$queryRaw<{ id: string; tipo: string; mensaje: string | null; verificacion: string | null; habilitacion: string | null }[]>`
      SELECT e."id"::text AS "id", e."tipo"::text AS "tipo", e."mensaje_al_profesional" AS "mensaje",
             (SELECT v."estado_posterior" FROM "evento_de_verificacion" v
               WHERE v."identidad_id" = e."identidad_id" AND v."alcance" = e."alcance" AND v."secuencia" <= e."secuencia"
                 AND v."tipo"::text NOT LIKE 'Habilitacion%' AND v."estado_posterior" IS NOT NULL
               ORDER BY v."secuencia" DESC LIMIT 1) AS "verificacion",
             (SELECT h."estado_posterior" FROM "evento_de_verificacion" h
               WHERE h."identidad_id" = e."identidad_id" AND h."alcance" = e."alcance" AND h."secuencia" <= e."secuencia"
                 AND h."tipo"::text LIKE 'Habilitacion%'
               ORDER BY h."secuencia" DESC LIMIT 1) AS "habilitacion"
        FROM "evento_de_verificacion" e
       WHERE e."id" = ANY(${ids}::uuid[]) AND e."identidad_id" = ${lectorId}::uuid`;
    const porId = new Map(hechos.map((h) => [h.id, h]));
    for (const f of decisiones) {
      const h = porId.get(f.referenciaId as string);
      if (h) datos.set(f.id, { decision: { hecho: h.tipo, mensaje: h.mensaje, puedeOperar: h.verificacion === 'VERIFICADO' && h.habilitacion === 'CONCEDIDA' } });
    }
  }
  const avisos = filas.filter((f) => f.tipo !== 'DECISION_ADMINISTRATIVA' && f.referenciaId !== null);
  if (avisos.length > 0) {
    const componentes = await tx.alcanceDeVinculo.findMany({
      where: { id: { in: avisos.map((f) => f.referenciaId as string) }, vinculo: { asesoradoId: lectorId } },
      select: { id: true, vinculo: { select: { profesionalId: true } } },
    });
    const perfiles = await tx.perfilProfesional.findMany({
      where: { identidadId: { in: [...new Set(componentes.map((c) => c.vinculo.profesionalId))] } },
      select: { identidadId: true, nombreVisible: true },
    });
    const nombres = new Map(perfiles.map((p) => [p.identidadId, nombreDeProfesional(p)]));
    const profesionalDe = new Map(componentes.map((c) => [c.id, nombres.get(c.vinculo.profesionalId) ?? nombreDeProfesional(null)]));
    for (const f of avisos) {
      const nombre = profesionalDe.get(f.referenciaId as string);
      if (nombre) datos.set(f.id, { profesional: nombre });
    }
  }
  return datos;
}
