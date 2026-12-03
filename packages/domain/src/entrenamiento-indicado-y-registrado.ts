/**
 * DL-217 (Vista general de la ficha, 2026-12-03) · La derivación de `TRAINING_PRESCRIBED_VS_RECORDED` de API-PRJ-01: lo
 * indicado y lo registrado de Entrenamiento en el período, lado a lado y sin restar. Lógica pura: la API lee y esto arma.
 *
 * - **Las fechas previstas** salen de la agenda de cada versión activada (DL-137), en su vigencia y en el período, con las
 *   semanas de su fase (DL-196). Cada una se resuelve con la regla de la agenda (`resolverFechasPrevistas`, D-4 y D-5):
 *   hacerla otro día la resuelve; la ausencia de registro, nunca.
 * - **Las sesiones registradas** van con la fecha prevista que resuelven, o sin ninguna: se hizo fuera de lo previsto.
 * - **Las series por zona** siguen la regla de DL-196 (1 principal, ½ secundaria, sin el calentamiento): las del plan
 *   vigente al final del período, por semana y por los días de su agenda; y las registradas en el período, en las zonas
 *   del ejercicio que se hizo (el sustituto, si hubo sustitución). Contar por zona lo autorizó Dirección (DL-196); que la
 *   API lo dé para lo registrado es DL-217.
 *
 * Ningún porcentaje, puntaje ni juicio: cuentas, fechas y zonas.
 */
import type { ResultadoDeEntrenamientoIndicadoYRegistrado, SeriesSinZonasDelGrupo, VigenciaDePlan } from './contratos-analisis';
import { GRUPOS_MUSCULARES, type GrupoMuscular } from './clasificacion-de-ejercicios';
import { DIAS_DE_LA_SEMANA, type DiaDeLaSemana, type EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import { fechasPrevistas, resolverFechasPrevistas, type CondicionParaLaAgenda, type EjecucionParaLaAgenda } from './agenda-de-entrenamiento';
import { registroVigente } from './copy-entrenamiento';
import { distribucionPorMusculo, PESO_DEL_ROL, seriesEfectivasDe, type SesionParaDistribuir } from './distribucion-por-musculo';
import { ventanasDeLasSesiones } from './planificacion-del-plan';
import { sesionesDelPlan, type InstantaneaDeEntrenamiento } from './plan-de-entrenamiento';
import { registradasEfectivas } from './tipos-de-serie';
import { esZonaMuscular, ordenDeZona } from './zonas-musculares';

type Rol = 'PRIMARY' | 'SECONDARY';
type ZonasDeUnEjercicio = readonly { readonly zoneId: string; readonly role: Rol }[];

/** Una versión activada del plan, con su vigencia (`hasta` es el día del corte, que ya es de la siguiente). */
export interface VersionParaElCruce {
  readonly id: string;
  readonly desde: string;
  readonly hasta: string | null;
  /** La instantánea de la versión; `null` si no se pudo leer (no aporta fechas previstas ni series indicadas). */
  readonly instantanea: InstantaneaDeEntrenamiento | null;
}

export interface EntradaDelCruceDeEntrenamiento {
  readonly desde: string;
  readonly hasta: string;
  /** Las sesiones registradas del período, con la forma de API-TRN-19. */
  readonly ejecuciones: readonly EjecucionDeEntrenamiento[];
  readonly versiones: readonly VersionParaElCruce[];
  readonly vigencias: readonly VigenciaDePlan[];
  /** Las zonas vigentes de un ejercicio del catálogo (por su identidad); vacío si no tiene. */
  readonly zonasDe: (exerciseId: string) => ZonasDeUnEjercicio;
  /** El ejercicio del catálogo de una versión de ejercicio (para el sustituto); `null` si no se sabe. */
  readonly ejercicioDeLaVersion: (exerciseVersionId: string) => string | null;
  /**
   * Ampliación del 2026-12-03: el grupo general de un ejercicio (DL-197), para decir de qué grupo son las series de los
   * ejercicios sin zonas. Sin él, la respuesta no trae `setsWithoutZonesByGroup` (como antes).
   */
  readonly grupoDe?: (exerciseId: string) => GrupoMuscular | null;
}

/** Las series sin zonas por grupo general, en el orden del catálogo y con el «sin grupo» al final. */
function porGrupo(series: ReadonlyMap<GrupoMuscular | null, number>): SeriesSinZonasDelGrupo[] {
  return [...GRUPOS_MUSCULARES, null].flatMap((g) => {
    const sets = series.get(g) ?? 0;
    return sets > 0 ? [{ muscleGroup: g, sets }] : [];
  });
}

/** La versión que rige un día: activada ese día o antes, y sin un corte que ya llegó. */
export function versionQueRige<V extends { readonly desde: string; readonly hasta: string | null }>(versiones: readonly V[], dia: string): V | null {
  return [...versiones].reverse().find((v) => v.desde <= dia && (v.hasta === null || dia < v.hasta)) ?? null;
}

const restarUnDia = (fecha: string): string => new Date(Date.parse(`${fecha}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** El nombre de cada sesión de una instantánea, por su identificador. */
function nombresDeLasSesiones(i: InstantaneaDeEntrenamiento): Map<string, string> {
  return new Map(sesionesDelPlan(i.contenido).map(({ sesion }) => [sesion.sessionId, sesion.label]));
}

/** Las zonas de un ejercicio con su rol más fuerte, sin las que no son del catálogo. */
function zonasConocidas(zonas: ZonasDeUnEjercicio): Map<string, Rol> {
  const roles = new Map<string, Rol>();
  for (const z of zonas) if (esZonaMuscular(z.zoneId)) roles.set(z.zoneId, z.role === 'PRIMARY' || roles.get(z.zoneId) === 'PRIMARY' ? 'PRIMARY' : 'SECONDARY');
  return roles;
}

const enOrden = (series: ReadonlyMap<string, number>) =>
  [...series.entries()]
    .filter(([, sets]) => sets > 0)
    .sort(([a], [b]) => ordenDeZona(a) - ordenDeZona(b))
    .map(([zoneId, sets]) => ({ zoneId, sets }));

/** Las series por semana del plan de una versión, en las sesiones que rigen el día `dia` (las de su fase). */
export function seriesIndicadasPorZona(
  version: VersionParaElCruce,
  dia: string,
  zonasDe: (exerciseId: string) => ZonasDeUnEjercicio,
  grupoDe?: (exerciseId: string) => GrupoMuscular | null,
): NonNullable<ResultadoDeEntrenamientoIndicadoYRegistrado['setsByZone']['prescribed']> | null {
  const i = version.instantanea;
  if (!i) return null;
  const contenido = i.contenido;
  const ventanas = ventanasDeLasSesiones(contenido.planning, contenido.blocks);
  const agenda = contenido.agenda ?? null;
  const rigen = sesionesDelPlan(contenido)
    .map(({ sesion }) => sesion)
    .filter((s) => {
      const v = ventanas.get(s.sessionId);
      return v === undefined || (dia >= v.desde && dia <= v.hasta);
    });
  const sesiones: SesionParaDistribuir[] = rigen.map((s) => ({
    dias: agenda?.sessions.find((x) => x.sessionId === s.sessionId)?.weekdays ?? [],
    ejercicios: s.prescriptions.map((p) => {
      const exerciseId = i.ejercicios[p.exerciseVersionId]?.exerciseId ?? null;
      return { zonas: exerciseId ? zonasDe(exerciseId) : [], seriesEfectivas: seriesEfectivasDe(p) };
    }),
  }));
  const d = distribucionPorMusculo(sesiones);
  const dias = new Set<DiaDeLaSemana>(sesiones.filter((s) => s.ejercicios.length > 0).flatMap((s) => s.dias));
  // Las series por semana de los ejercicios sin zonas, por su grupo general: con la misma regla de días que las zonas.
  const sinZonas = new Map<GrupoMuscular | null, number>();
  if (grupoDe) {
    for (const s of rigen) {
      const veces = Math.max(1, agenda?.sessions.find((x) => x.sessionId === s.sessionId)?.weekdays.length ?? 0);
      for (const p of s.prescriptions) {
        const exerciseId = i.ejercicios[p.exerciseVersionId]?.exerciseId ?? null;
        if (exerciseId && zonasConocidas(zonasDe(exerciseId)).size > 0) continue;
        const grupo = exerciseId ? grupoDe(exerciseId) : null;
        sinZonas.set(grupo, (sinZonas.get(grupo) ?? 0) + seriesEfectivasDe(p) * veces);
      }
    }
  }
  return {
    planVersionId: version.id,
    weekdays: DIAS_DE_LA_SEMANA.filter((x) => dias.has(x)),
    sessionsPerWeek: sesiones.filter((s) => s.ejercicios.length > 0).reduce((n, s) => n + s.dias.length, 0),
    zones: d.zonas.map((z) => ({ zoneId: z.zoneId, sets: z.series })),
    sessionsWithoutDays: d.sesionesSinDias,
    exercisesWithoutZones: d.ejerciciosSinZonas,
    ...(grupoDe ? { setsWithoutZonesByGroup: porGrupo(sinZonas) } : {}),
  };
}

/** Las series efectivas registradas en el período, por zona del ejercicio realizado. */
export function seriesRegistradasPorZona(
  ejecuciones: readonly EjecucionDeEntrenamiento[],
  zonasDe: (exerciseId: string) => ZonasDeUnEjercicio,
  ejercicioDeLaVersion: (exerciseVersionId: string) => string | null,
  grupoDe?: (exerciseId: string) => GrupoMuscular | null,
): ResultadoDeEntrenamientoIndicadoYRegistrado['setsByZone']['recorded'] {
  const series = new Map<string, number>();
  const sinZonasPorGrupo = new Map<GrupoMuscular | null, number>();
  let sesiones = 0;
  let sinSeries = 0;
  let sinZonas = 0;
  for (const x of ejecuciones) {
    if (x.effectiveView.kind === 'NOT_RESOLVABLE') continue;
    const r = registroVigente(x);
    if (r.sessionCondition === 'NOT_COMPLETED') continue;
    if (r.granularity !== 'SET') {
      sinSeries += 1;
      continue;
    }
    let aporto = false;
    for (const e of r.exercises) {
      if (!e.sets || e.sets.length === 0) continue;
      const prescripcion = x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId);
      const efectivas = registradasEfectivas(e.sets, prescripcion?.sets ?? []).length;
      if (efectivas === 0) continue;
      aporto = true;
      // El ejercicio que se hizo: el sustituto, si hubo sustitución; si no, el de la prescripción.
      const exerciseId = e.substituted ? ejercicioDeLaVersion(e.performedExerciseVersionId) : (prescripcion?.exerciseId ?? ejercicioDeLaVersion(e.performedExerciseVersionId));
      const roles = exerciseId ? zonasConocidas(zonasDe(exerciseId)) : new Map<string, Rol>();
      if (roles.size === 0) {
        sinZonas += efectivas;
        const grupo = exerciseId && grupoDe ? grupoDe(exerciseId) : null;
        sinZonasPorGrupo.set(grupo, (sinZonasPorGrupo.get(grupo) ?? 0) + efectivas);
        continue;
      }
      for (const [zona, rol] of roles) series.set(zona, (series.get(zona) ?? 0) + efectivas * PESO_DEL_ROL[rol]);
    }
    if (aporto) sesiones += 1;
    else sinSeries += 1;
  }
  return { sessions: sesiones, sessionsWithoutSets: sinSeries, setsWithoutZones: sinZonas, zones: enOrden(series), ...(grupoDe ? { setsWithoutZonesByGroup: porGrupo(sinZonasPorGrupo) } : {}) };
}

/** La derivación completa de la clave. */
export function entrenamientoIndicadoYRegistrado(d: EntradaDelCruceDeEntrenamiento): ResultadoDeEntrenamientoIndicadoYRegistrado {
  const ejecuciones = d.ejecuciones.filter((x) => x.effectiveView.kind !== 'NOT_RESOLVABLE');
  const paraLaAgenda: (EjecucionParaLaAgenda & { readonly x: EjecucionDeEntrenamiento })[] = ejecuciones.map((x) => ({
    sessionId: x.plannedSession.sessionId,
    date: x.date,
    condition: registroVigente(x).sessionCondition as CondicionParaLaAgenda,
    x,
  }));
  const plannedDates: ResultadoDeEntrenamientoIndicadoYRegistrado['plannedDates'][number][] = [];
  const resuelve = new Map<string, string>();
  for (const v of d.versiones) {
    const agenda = v.instantanea?.contenido.agenda;
    if (!v.instantanea || !agenda || agenda.sessions.length === 0) continue;
    const desde = v.desde > d.desde ? v.desde : d.desde;
    const ultimo = v.hasta === null ? d.hasta : restarUnDia(v.hasta);
    const hasta = ultimo < d.hasta ? ultimo : d.hasta;
    if (hasta < desde) continue;
    const ventanas = ventanasDeLasSesiones(v.instantanea.contenido.planning, v.instantanea.contenido.blocks);
    const nombres = nombresDeLasSesiones(v.instantanea);
    // Las sesiones de antes de que la versión rija no resuelven sus fechas (como la agenda del día).
    const resueltas = resolverFechasPrevistas(
      fechasPrevistas(agenda, desde, hasta, ventanas),
      paraLaAgenda.filter((e) => e.date >= v.desde && !resuelve.has(e.x.executionId)),
    );
    for (const p of resueltas) {
      if (p.resolvedBy) resuelve.set(p.resolvedBy.x.executionId, p.date);
      plannedDates.push({
        date: p.date,
        planVersionId: v.id,
        sessionId: p.sessionId,
        sessionLabel: nombres.get(p.sessionId) ?? '',
        resolvedBy: p.resolvedBy ? { executionId: p.resolvedBy.x.executionId, date: p.resolvedBy.date, sessionCondition: p.resolvedBy.condition } : null,
      });
    }
  }
  plannedDates.sort((a, b) => a.date.localeCompare(b.date) || a.sessionId.localeCompare(b.sessionId));
  const vigente = versionQueRige(d.versiones, d.hasta);
  return {
    kind: 'TRAINING_PRESCRIBED_VS_RECORDED',
    plannedDates,
    sessions: paraLaAgenda.map((e) => ({
      executionId: e.x.executionId,
      date: e.date,
      planVersionId: e.x.planId,
      sessionId: e.sessionId,
      sessionLabel: e.x.plannedSession.label,
      sessionCondition: e.condition,
      plannedDate: resuelve.get(e.x.executionId) ?? null,
    })),
    setsByZone: {
      prescribed: vigente ? seriesIndicadasPorZona(vigente, d.hasta, d.zonasDe, d.grupoDe) : null,
      recorded: seriesRegistradasPorZona(ejecuciones, d.zonasDe, d.ejercicioDeLaVersion, d.grupoDe),
    },
    planVersions: [...d.vigencias],
  };
}
