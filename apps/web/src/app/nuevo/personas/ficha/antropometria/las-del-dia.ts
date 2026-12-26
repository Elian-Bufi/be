/**
 * Dos tomas el mismo día, enteras, sin React ni red (`test/nuevo-antropo-del-dia.test.mjs`). La evolución (API-ANT-06) trae un solo valor
 * por día y por medida, el de la primera: si después se volvió a medir, lo último no estaba. De esos días se leen las tomas una por una
 * (API-ANT-04) y lo que falta se suma con la misma forma que la evolución, para que todo lo demás no tenga que saberlo.
 * - **Lo mismo que cuenta la evolución:** una medida anulada no va, una corregida va con el valor que rige, y un cálculo que otro
 *   reemplazó o que usó una medida anulada tampoco.
 * - **Un cálculo que no es de seguimiento no aparece:** el detalle los trae todos juntos, así que solo van los que la evolución ya sigue.
 */
import { fechaCivil, type EvaluacionAntropometricaApi, type EvolucionResponse } from '@be/domain';

type DatosDeLaEvolucion = EvolucionResponse['data'];
type Serie = DatosDeLaEvolucion['metrics'][number];
type Punto = Serie['series'][number];
type Grupo = Serie['comparability']['groups'][number];

/** Las que comparten el día con otra. */
export function lasQueCompartenElDia<T extends { readonly occurredAt: string }>(tomas: readonly T[], zona: string): T[] {
  const cuantas = new Map<string, number>();
  const dia = (t: T): string => fechaCivil(t.occurredAt, zona);
  for (const t of tomas) cuantas.set(dia(t), (cuantas.get(dia(t)) ?? 0) + 1);
  return tomas.filter((t) => cuantas.get(dia(t))! > 1);
}

/** Lo de esas tomas que la evolución no trajo. `null`: no falta nada. */
export function loQueNoTrajo(evolucion: readonly DatosDeLaEvolucion[], enteras: readonly EvaluacionAntropometricaApi[], zona: string): DatosDeLaEvolucion | null {
  const deCada = (toma: string, metrica: string): string => `${toma}|${metrica}`;
  const estan = new Set(evolucion.flatMap((r) => r.metrics.flatMap((m) => m.series.map((p) => deCada(p.sourceEvaluationId, m.metricCode)))));
  const seSiguen = new Set(evolucion.flatMap((r) => r.metrics.map((m) => m.metricCode)));
  const series = new Map<string, { puntos: Punto[]; grupos: Map<string, Grupo> }>();
  const sumar = (metrica: string, g: Omit<Grupo, 'comparabilityGroup'>, p: Omit<Punto, 'comparabilityGroup' | 'incomparableWithPrevious'>) => {
    // Uno por toma y por medida, como en la evolución: si se midió dos veces lo mismo, vale la primera.
    const esta = deCada(p.sourceEvaluationId, metrica);
    if (estan.has(esta)) return;
    estan.add(esta);
    const comparabilityGroup = `${g.protocolVersionId}|${g.methodVersionId ?? ''}|${g.unit}`;
    const suya = series.get(metrica) ?? { puntos: [], grupos: new Map<string, Grupo>() };
    suya.puntos.push({ ...p, comparabilityGroup, incomparableWithPrevious: [] });
    suya.grupos.set(comparabilityGroup, { ...g, comparabilityGroup });
    series.set(metrica, suya);
  };
  for (const t of enteras) {
    const vigentes = t.measurements.filter((m) => m.condition === 'EFFECTIVE' && m.effectiveMagnitude !== null);
    for (const m of vigentes) {
      const { protocolVersionId, protocolName, methodVersionId, unit } = m.protocol;
      const { value, unit: suUnidad } = m.effectiveMagnitude!;
      sumar(m.metric, { protocolVersionId, protocolName, methodVersionId, unit }, { occurredAt: m.occurredAt, recordedAt: m.recordedAt, value, unit: suUnidad, sourceEvaluationId: t.evaluationId, sourceId: m.measurementId, dataClass: m.dataClass, correctionState: m.corrections.length > 0 ? 'CORRECTED' : 'EFFECTIVE' });
    }
    const reemplazadas = new Set(t.derivedResults.map((r) => r.supersedesRunId));
    const suyos = [...t.derivedResults].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
    for (const r of suyos) {
      const entradas = r.inputs.map((i) => vigentes.find((m) => m.measurementId === i.measurementId));
      const primera = entradas[0];
      if (reemplazadas.has(r.runId) || !seSiguen.has(r.metric) || !primera || entradas.includes(undefined)) continue;
      const { protocolVersionId, protocolName } = primera.protocol;
      sumar(r.metric, { protocolVersionId, protocolName, methodVersionId: r.methodVersionId, unit: r.magnitude.unit }, { occurredAt: t.occurredAt, recordedAt: r.recordedAt, value: r.magnitude.value, unit: r.magnitude.unit, sourceEvaluationId: t.evaluationId, sourceId: r.runId, dataClass: 'DERIVED', correctionState: 'EFFECTIVE' });
    }
  }
  const dias = enteras.map((t) => fechaCivil(t.occurredAt, zona)).sort();
  if (series.size === 0) return null;
  return {
    adviseeId: enteras[0]!.adviseeId,
    period: { start: dias[0]!, end: dias[dias.length - 1]!, timeZone: zona },
    metrics: [...series].map(([metricCode, { puntos, grupos }]) => ({ metricCode, series: puntos, gaps: [], comparability: { groups: [...grupos.values()] } })),
    partialView: false,
    honesty: { interpolated: false, imputed: false, carriedForward: false },
  };
}
