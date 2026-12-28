import { Injectable } from '@nestjs/common';
import {
  AnotarActividadRequestSchema,
  CodigoDeError,
  CorregirActividadRequestSchema,
  desdeDeMisActividades,
  diaDeActividadValido,
  DIAS_MAXIMOS_DE_OTRAS_ACTIVIDADES,
  evaluarAutorizacion,
  QuitarActividadRequestSchema,
  type Actividad,
  type ActividadesDeLaPersonaResponse,
  type AnotarActividadRequest,
  type ClaseDeActividad,
  type MiActividad,
  type MisActividadesResponse,
} from '@be/domain';
import type { ClaseDeOtraActividad, OtraActividad, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PdpService } from '../autorizacion/pdp.service';
import { profesionalesDeLaPersona } from '../formularios/habitos-de-la-persona';
import { inicioDe } from '../historia-anterior/autorizaciones';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { sinParametrosDeQuery } from '../http/validacion';
import { fechaLocalEn, ZONA_POR_DEFECTO } from '../nutricion/zona';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorDeEntrenamiento, esUuid, exigirA3Vigente } from './ejecutor';

type Tx = Prisma.TransactionClient;

const CASO_DE_USO = 'DL-265';
const RECURSO = 'OtraActividad';
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaDe = (d: Date): string => d.toISOString().slice(0, 10);
const comoFecha = (f: string): Date => new Date(`${f}T00:00:00.000Z`);
/** Una fecha civil que existe («2026-02-31» no se corre al mes siguiente). */
const fechaValida = (f: string): boolean => FECHA.test(f) && !Number.isNaN(comoFecha(f).getTime()) && fechaDe(comoFecha(f)) === f;
const token = (n: number): string => `v${n}`;

const CLASE_API: Readonly<Record<ClaseDeOtraActividad, ClaseDeActividad>> = {
  CAMINAR: 'WALK', CORRER: 'RUN', BICI: 'BIKE', NADAR: 'SWIM', YOGA: 'YOGA', FUTBOL: 'FOOTBALL', PADEL: 'PADEL', OTRA: 'OTHER',
};
const CLASE_DE_LA_BASE: Readonly<Record<ClaseDeActividad, ClaseDeOtraActividad>> = {
  WALK: 'CAMINAR', RUN: 'CORRER', BIKE: 'BICI', SWIM: 'NADAR', YOGA: 'YOGA', FOOTBALL: 'FUTBOL', PADEL: 'PADEL', OTHER: 'OTRA',
};

const actividadApi = (f: OtraActividad): Actividad => ({
  activityId: f.actividadId,
  date: fechaDe(f.fecha),
  kind: CLASE_API[f.clase],
  name: f.nombre,
  minutes: f.minutos,
  effort: f.esfuerzo,
  note: f.nota,
  corrected: f.version > 1,
  recordedAt: f.momentoDeRegistro.toISOString(),
});
const miActividadApi = (f: OtraActividad): MiActividad => ({ ...actividadApi(f), version: token(f.version) });

type Datos = Pick<OtraActividad, 'fecha' | 'clase' | 'nombre' | 'minutos' | 'esfuerzo' | 'nota'>;
const datosDe = (p: AnotarActividadRequest): Datos => ({ fecha: comoFecha(p.date), clase: CLASE_DE_LA_BASE[p.kind], nombre: p.name, minutos: p.minutes, esfuerzo: p.effort, nota: p.note });
const mismosDatos = (a: Datos, b: Datos): boolean =>
  a.fecha.getTime() === b.fecha.getTime() && a.clase === b.clase && a.nombre === b.nombre && a.minutos === b.minutos && a.esfuerzo === b.esfuerzo && a.nota === b.nota;

/**
 * DL-265 · API-ACT-01 a 05 — «Hice otra actividad». Lo que garantiza este servicio, con la base detrás:
 * - **es de la persona:** la anota, la corrige y la quita solo ella, con su A3 vigente. Nada se pisa ni se borra: cada cambio es
 *   una versión nueva, con la que se vio (`expectedVersion`) y la fila tomada. Volver a ponerla después de quitarla es otra más;
 * - **quien la acompaña en Entrenamiento** la lee con el PDP de esa área, desde el día en que empezó ese vínculo. Otra área u
 *   otro profesional: el 404 de lo inexistente. Lo que la persona quitó no se le muestra ni se le nombra;
 * - no es una sesión: no toca el plan, la agenda, las series ni la carga, y no genera avisos.
 */
@Injectable()
export class OtraActividadService {
  constructor(
    private readonly ejecutor: EjecutorDeEntrenamiento,
    private readonly pdp: PdpService,
  ) {}

  // ─── API-ACT-01 ──────────────────────────────────────────────────────────
  mias(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<MisActividadesResponse> {
    return this.ejecutor.leer({
      operacion: 'API-ACT-01',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        const personaId = actor.identidadId;
        await exigirA3Vigente(tx, personaId);
        const hoy = fechaLocalEn(await momentoDeLaBase(tx));
        const desde = desdeDeMisActividades(hoy);
        const filas = await vigentes(tx, personaId, desde, hoy);
        return { data: { today: hoy, from: desde, activities: filas.reverse().map(miActividadApi), professionals: await this.quienesLasVen(tx, personaId) } };
      },
    });
  }

  // ─── API-ACT-02 ──────────────────────────────────────────────────────────
  anotar(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-ACT-02',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: AnotarActividadRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        await exigirA3Vigente(tx, personaId, { bloquear: true });
        const momento = await momentoDeLaBase(tx);
        exigirElDia(pedido.date, fechaLocalEn(momento), null);
        const fila = await tx.otraActividad.create({
          data: { ...datosDe(pedido), actividadId: randomUUID(), asesoradoId: personaId, version: 1, estado: 'ANOTADA', procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeRegistro: momento },
        });
        return { estadoHttp: 201, cuerpo: { data: miActividadApi(fila) }, sujetoId: personaId, recurso: { tipo: RECURSO, id: fila.id } };
      },
    });
  }

  // ─── API-ACT-03 ──────────────────────────────────────────────────────────
  corregir(actor: ActorAutenticado, activityId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-ACT-03',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: { tipo: RECURSO, id: activityId },
      clave,
      esquema: CorregirActividadRequestSchema,
      cuerpo,
      huellaExtra: { activityId },
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        const vigente = await this.laMia(tx, 'API-ACT-03', personaId, activityId, pedido.expectedVersion, ctx);
        const momento = await momentoDeLaBase(tx);
        exigirElDia(pedido.date, fechaLocalEn(momento), fechaDe(vigente.fecha));
        const datos = datosDe(pedido);
        // Guardar lo mismo no agrega nada.
        if (vigente.estado === 'ANOTADA' && mismosDatos(vigente, datos)) return { estadoHttp: 200, cuerpo: { data: miActividadApi(vigente) }, sujetoId: personaId, recurso: { tipo: RECURSO, id: vigente.id } };
        const fila = await tx.otraActividad.create({
          data: { ...datos, actividadId: vigente.actividadId, asesoradoId: personaId, version: vigente.version + 1, estado: 'ANOTADA', procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeRegistro: momento },
        });
        return { estadoHttp: 200, cuerpo: { data: miActividadApi(fila) }, sujetoId: personaId, recurso: { tipo: RECURSO, id: fila.id } };
      },
    });
  }

  // ─── API-ACT-04 ──────────────────────────────────────────────────────────
  quitar(actor: ActorAutenticado, activityId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-ACT-04',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: { tipo: RECURSO, id: activityId },
      clave,
      esquema: QuitarActividadRequestSchema,
      cuerpo,
      huellaExtra: { activityId },
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        const vigente = await this.laMia(tx, 'API-ACT-04', personaId, activityId, pedido.expectedVersion, ctx);
        const { fecha, clase, nombre, minutos, esfuerzo, nota, actividadId } = vigente;
        const fila =
          vigente.estado === 'QUITADA'
            ? vigente
            : await tx.otraActividad.create({
                data: { fecha, clase, nombre, minutos, esfuerzo, nota, actividadId, asesoradoId: personaId, version: vigente.version + 1, estado: 'QUITADA', procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeRegistro: await momentoDeLaBase(tx) },
              });
        return { estadoHttp: 200, cuerpo: { data: { activityId: actividadId, version: token(fila.version) } }, sujetoId: personaId, recurso: { tipo: RECURSO, id: fila.id } };
      },
    });
  }

  // ─── API-ACT-05 ──────────────────────────────────────────────────────────
  deLaPersona(actor: ActorAutenticado, adviseeId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<ActividadesDeLaPersonaResponse> {
    const { periodStart, periodEnd, ...resto } = query;
    sinParametrosDeQuery(resto);
    if (typeof periodStart !== 'string' || typeof periodEnd !== 'string') throw errores.solicitudInvalida([{ code: 'PERIOD_REQUIRED', path: 'periodStart' }]);
    for (const [path, f] of [['periodStart', periodStart], ['periodEnd', periodEnd]] as const) {
      if (!fechaValida(f)) throw errores.solicitudInvalida([{ code: 'INVALID_DATE', path }]);
    }
    const dias = (comoFecha(periodEnd).getTime() - comoFecha(periodStart).getTime()) / 86_400_000;
    if (dias < 0 || dias >= DIAS_MAXIMOS_DE_OTRAS_ACTIVIDADES) throw errores.solicitudInvalida([{ code: 'PERIOD_INVALID', path: 'periodEnd' }]);
    return this.ejecutor.leer({
      operacion: 'API-ACT-05',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      lectura: async (tx) => {
        const yo = actor.identidadId;
        if (!esUuid(adviseeId)) throw this.ejecutor.noRevelable({ operacion: 'API-ACT-05', actorId: yo, recurso: null }, ctx);
        const personaId = adviseeId.toLowerCase();
        const permitidos = await this.pdp.decidirAlgunAlcanceEnTransaccion(tx, { operacion: 'API-ACT-05', actorDeLaDecision: yo, profesionalId: yo, titularId: personaId, recurso: { tipo: 'Asesorado', id: personaId } }, ctx);
        const suyos = permitidos.filter((p) => p.alcance === 'ENTRENAMIENTO').map((p) => p.alcanceDeVinculoId);
        if (suyos.length === 0) throw new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'SIN_ENTRENAMIENTO');
        const componentes = await tx.alcanceDeVinculo.findMany({ where: { id: { in: suyos } }, select: { momentoDeOcurrencia: true, momentoDeRegistro: true } });
        const visibleDesde = fechaLocalEn(new Date(Math.min(...componentes.map((c) => inicioDe(c).getTime()))), ZONA_POR_DEFECTO);
        const inicio = periodStart < visibleDesde ? visibleDesde : periodStart;
        const filas = inicio > periodEnd ? [] : await vigentes(tx, personaId, inicio, periodEnd);
        return { data: { period: { start: periodStart, end: periodEnd, timeZone: ZONA_POR_DEFECTO }, visibleFrom: visibleDesde, activities: filas.map(actividadApi) } };
      },
    });
  }

  // ─── Lo común ──────────────────────────────────────────────────────────

  /** Lo último de una actividad propia, tomada: lo ajeno y lo inexistente, el mismo 404; si entró otra versión, no se pisa. */
  private async laMia(tx: Tx, operacion: string, personaId: string, activityId: string, esperada: string, ctx: ContextoDeSolicitud): Promise<OtraActividad> {
    await exigirA3Vigente(tx, personaId, { bloquear: true });
    const id = esUuid(activityId) ? activityId.toLowerCase() : null;
    if (id) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`otra-actividad|${id}`}, 0))`;
    const fila = id ? await tx.otraActividad.findFirst({ where: { actividadId: id, asesoradoId: personaId }, orderBy: { version: 'desc' } }) : null;
    if (!fila) throw this.ejecutor.noRevelable({ operacion, actorId: personaId, recurso: id ? { tipo: RECURSO, id } : null }, ctx);
    if (token(fila.version) !== esperada) throw errores.conflictoDeVersion();
    return fila;
  }

  /** Quienes hoy la acompañan en Entrenamiento con el PDP permitido: los que leen API-ACT-05. */
  private async quienesLasVen(tx: Tx, personaId: string): Promise<{ identityId: string; displayName: string }[]> {
    const suyos: { identityId: string; displayName: string }[] = [];
    for (const p of await profesionalesDeLaPersona(tx, personaId)) {
      const hechos = await this.pdp.leerHechos(tx, p.profesionalId, personaId);
      if (hechos.some((h) => h.operacion.alcance === 'ENTRENAMIENTO' && evaluarAutorizacion(h).permitida)) suyos.push({ identityId: p.profesionalId, displayName: p.nombre });
    }
    return suyos;
  }
}

function exigirElDia(fecha: string, hoy: string, elQueTenia: string | null): void {
  if (!diaDeActividadValido(fecha, hoy, elQueTenia)) throw errores.solicitudInvalida([{ code: 'DATE_OUT_OF_RANGE', path: 'date' }]);
}

/**
 * Lo vigente del período, de la más vieja a la más nueva. La última versión se elige antes de mirar la fecha y el estado: si la
 * persona la movió de día o la quitó, la versión anterior no reaparece.
 */
async function vigentes(tx: Tx, personaId: string, desde: string, hasta: string): Promise<OtraActividad[]> {
  const ultimas = await tx.otraActividad.findMany({ where: { asesoradoId: personaId }, distinct: ['actividadId'], orderBy: [{ actividadId: 'asc' }, { version: 'desc' }] });
  const [a, b] = [comoFecha(desde).getTime(), comoFecha(hasta).getTime()];
  return ultimas
    .filter((f) => f.estado === 'ANOTADA' && f.fecha.getTime() >= a && f.fecha.getTime() <= b)
    .sort((x, y) => x.fecha.getTime() - y.fecha.getTime() || x.momentoDeRegistro.getTime() - y.momentoDeRegistro.getTime());
}
