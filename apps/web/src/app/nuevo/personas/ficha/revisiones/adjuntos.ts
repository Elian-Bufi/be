/**
 * Qué se dibuja de un gráfico que se adjuntó a una revisión, sin React ni red (`test/nuevo-revisiones-adjuntos.test.mjs`).
 * - **Los que se arman con series** se dibujan acá, tal como se guardaron.
 * - **Los de una tarjeta de la versión anterior** se dibujan acá solo si las mismas series los dicen enteros. A los demás no se los cambia
 *   por uno parecido: abren donde se ven como eran.
 */
import type { GraficoAdjunto, GraficoDelEnfoque } from '@be/domain';

const porDia = (title: string, metricas: readonly string[]): GraficoDelEnfoque => ({ kind: 'CUSTOM', title, series: metricas.map((m) => ({ metricId: `nutricion.${m}`, exerciseKey: null, setIndex: null, unit: null })), mode: 'PANELS' });
/** Uno por ejercicio, de los tres con más sesiones. */
const FUERZA: readonly GraficoDelEnfoque[] = ([1, 2, 3] as const).map((rank) => ({ kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'MOST_RECORDED', rank }, bodyMetric: null }));
const DE_UNA_TARJETA: Readonly<Partial<Record<GraficoAdjunto['chart'], readonly GraficoDelEnfoque[]>>> = {
  NUTRITION_DAY_BY_DAY: [porDia('Calorías y macros por día', ['energia', 'proteinas', 'carbohidratos', 'grasas'])],
  NUTRITION_MACROS_PER_DAY: [porDia('Macros por día', ['proteinas', 'carbohidratos', 'grasas'])],
  TRAINING_STRENGTH_BY_EXERCISE: FUERZA,
};

/** Vacío: acá no se dibuja. */
export const comoGraficos = (g: Pick<GraficoAdjunto, 'chart' | 'graph'>): readonly GraficoDelEnfoque[] => (g.graph ? [g.graph] : (DE_UNA_TARJETA[g.chart] ?? []));
