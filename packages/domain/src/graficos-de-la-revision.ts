/**
 * DL-220 (pedido de Elián del 2026-12-03, con la Vista general probada con Carolina R.) · los gráficos de la Vista general
 * que el profesional adjunta a una revisión, cada uno con una nota corta («acá vemos tal patrón»), para apoyar la decisión
 * de mantener, ajustar o sustituir.
 *
 * - **Antes de sumar, se buscó qué había** (Analizar, «Armá tu gráfico», las vistas guardadas de DL-128, la evidencia de la
 *   revisión de DL-154): nada adjunta un gráfico a una revisión. Se reutiliza el principio de la vista guardada: **un
 *   gráfico adjunto es configuración, nunca datos de salud** (qué gráfico y qué período). Al abrir la revisión se vuelve a
 *   leer con el acceso de hoy (el PDP decide en cada lectura): lo que ya no se puede ver no se muestra, y lo que cambió
 *   después se ve como está hoy, igual que la evidencia de la revisión.
 * - **Lo mínimo:** hasta tres, cada uno con su gráfico (de la tarjeta del área que se revisa), su período (las fechas del
 *   gráfico cuando se adjuntó) y su nota. La revisión no cambia de forma: el campo es opcional al registrar y la respuesta
 *   lo trae solo si hay alguno (las revisiones de antes quedan idénticas).
 * - **Sin notas ocultas:** la persona lee sus revisiones completas (REV-A); las notas viajan con la revisión.
 * - Antropometría no tiene revisiones en BE: sus gráficos no se adjuntan.
 *
 * **Con más gráficos** (crítica de Elián del 2026-12-04: «teniendo tantos gráficos… es una lástima»; a ratificar, cambia
 * DL-220 y DL-221):
 * - **Hasta ocho**, en el orden que elige el profesional: el primero es el que la revisión muestra abierto.
 * - **También los de Analizar** (`chart: 'ANALYSIS'`, con `graph`): uno de los sugeridos del registro (los 25 GR, también
 *   los de un enfoque, GR-27), con su ejercicio y su medida, o uno armado con «Armá tu gráfico» (GR-26). Es la misma
 *   referencia que guarda un enfoque (`GraficoDelEnfoqueSchema`): configuración, nunca datos. Un sugerido de la otra área
 *   no va (uno de Entrenamiento en una revisión de Nutrición); los de Antropometría, los cruces y los armados van en las
 *   dos, porque se leen con el acceso de cada momento.
 */
import { z } from 'zod';
import { GraficoDelEnfoqueSchema, type GraficoDelEnfoque } from './grafico-guardado';
import { CODIGOS_QUE_NO_SE_ELIGEN_SUELTOS, graficoSugerido } from './graficos-sugeridos';

/** Los de la tarjeta de cada área en la Vista general (DL-220). */
export const GRAFICOS_DE_LA_VISTA_GENERAL_DE_NUTRICION = ['NUTRITION_WEEK_BY_WEEK', 'NUTRITION_MACRO_SHARE', 'NUTRITION_MACROS_PER_DAY'] as const;
export const GRAFICOS_DE_LA_VISTA_GENERAL_DE_ENTRENAMIENTO = ['TRAINING_WEEK_BY_WEEK', 'TRAINING_SETS_BY_ZONE', 'TRAINING_STRENGTH'] as const;
/** DL-221: los del Resumen de cada área, que la bandeja «Para la revisión» lleva a la revisión con su nota. */
export const GRAFICOS_DEL_RESUMEN_DE_NUTRICION = ['NUTRITION_DAY_BY_DAY', 'NUTRITION_MEALS_BY_DAY', 'NUTRITION_MEAL_TIMES', 'NUTRITION_PROTEIN_BY_MEAL', 'NUTRITION_WEIGHT'] as const;
export const GRAFICOS_DEL_RESUMEN_DE_ENTRENAMIENTO = ['TRAINING_AGENDA', 'TRAINING_SETS_BY_MUSCLE', 'TRAINING_STRENGTH_BY_EXERCISE', 'TRAINING_DURATION_AND_EFFORT'] as const;
export const GRAFICOS_DE_LA_REVISION_DE_NUTRICION = [...GRAFICOS_DE_LA_VISTA_GENERAL_DE_NUTRICION, ...GRAFICOS_DEL_RESUMEN_DE_NUTRICION] as const;
export const GRAFICOS_DE_LA_REVISION_DE_ENTRENAMIENTO = [...GRAFICOS_DE_LA_VISTA_GENERAL_DE_ENTRENAMIENTO, ...GRAFICOS_DEL_RESUMEN_DE_ENTRENAMIENTO] as const;
export const GRAFICOS_DE_LA_REVISION = [...GRAFICOS_DE_LA_REVISION_DE_NUTRICION, ...GRAFICOS_DE_LA_REVISION_DE_ENTRENAMIENTO] as const;
export type GraficoDeLaRevision = (typeof GRAFICOS_DE_LA_REVISION)[number];
/** Un gráfico de Analizar (pedido del 2026-12-04): cuál es lo dice `graph`. */
export const GRAFICO_DE_ANALIZAR = 'ANALYSIS' as const;
export type GraficoAdjuntable = GraficoDeLaRevision | typeof GRAFICO_DE_ANALIZAR;
export type AreaDelGraficoAdjunto = 'NUTRICION' | 'ENTRENAMIENTO';

/** Cuántos gráficos se adjuntan como mucho (hasta tres en DL-220; ocho desde el pedido del 2026-12-04), y el largo de la nota de cada uno. */
export const MAXIMO_DE_GRAFICOS_ADJUNTOS = 8;
export const LARGO_DE_LA_NOTA_DEL_GRAFICO = 280;
/** El período de un gráfico adjunto, como mucho: un año y una semana (el período más largo de la ficha). */
export const DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO = 372;

const FechaCivilSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Las capas de Analizar que van encima de los mismos datos y un gráfico adjunto no dibuja. */
export const CAPAS_QUE_NO_SE_DIBUJAN = ['PLAN_BANDS', 'EVENTS', 'TARGETS'] as const;
export type CapaQueNoSeDibuja = (typeof CAPAS_QUE_NO_SE_DIBUJAN)[number];
const NOMBRE_DE_LA_CAPA: Readonly<Record<CapaQueNoSeDibuja, string>> = { PLAN_BANDS: 'las bandas', EVENTS: 'los eventos', TARGETS: 'el objetivo ni lo indicado' };

/** «sin las bandas ni los eventos», en el orden de siempre y sin repetir. */
export function sinLasCapas(capas: readonly CapaQueNoSeDibuja[]): string {
  const nombres = CAPAS_QUE_NO_SE_DIBUJAN.filter((c) => capas.includes(c)).map((c) => NOMBRE_DE_LA_CAPA[c]);
  return nombres.length === 0 ? '' : `sin ${nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(', ')} ni ${nombres[nombres.length - 1]}`}`;
}

export const GraficoDeLaRevisionSchema = z.enum(GRAFICOS_DE_LA_REVISION);

export const GraficoAdjuntoSchema = z.strictObject({
  /** Qué gráfico de la tarjeta del área, o `ANALYSIS` (uno de Analizar): el que se vuelve a dibujar al abrir la revisión. */
  chart: z.union([GraficoDeLaRevisionSchema, z.literal(GRAFICO_DE_ANALIZAR)]),
  /** Solo con `ANALYSIS`: cuál de Analizar, como lo guarda un enfoque (un sugerido o uno armado). */
  graph: GraficoDelEnfoqueSchema.optional(),
  /**
   * Solo con un armado de Analizar (revisión de #376): las capas que se veían encima de los mismos datos y la revisión no
   * dibuja (las versiones de los planes, los eventos, el objetivo y lo indicado). Lo dice junto al gráfico.
   */
  omittedLayers: z.array(z.enum(CAPAS_QUE_NO_SE_DIBUJAN)).min(1).max(CAPAS_QUE_NO_SE_DIBUJAN.length).optional(),
  /** Las fechas del gráfico cuando se adjuntó (el período de la ficha), en días civiles. */
  period: z.strictObject({ start: FechaCivilSchema, end: FechaCivilSchema }),
  /** La nota corta del profesional: por qué lo adjunta. */
  note: z.string().max(LARGO_DE_LA_NOTA_DEL_GRAFICO),
});
export type GraficoAdjunto = z.infer<typeof GraficoAdjuntoSchema>;
export const GraficosAdjuntosSchema = z.array(GraficoAdjuntoSchema).max(MAXIMO_DE_GRAFICOS_ADJUNTOS);

/** El área de cada gráfico. */
export function areaDelGrafico(g: GraficoDeLaRevision): AreaDelGraficoAdjunto {
  return (GRAFICOS_DE_LA_REVISION_DE_NUTRICION as readonly string[]).includes(g) ? 'NUTRICION' : 'ENTRENAMIENTO';
}

/**
 * El área de un gráfico de Analizar, si es de una sola: un sugerido de Nutrición o de Entrenamiento (por su identificador),
 * o uno armado con series de una sola de las dos. `null`: va en las dos (Antropometría, un cruce, el registro diario o
 * series de las dos áreas).
 */
export function areaDelGraficoDeAnalizar(g: GraficoDelEnfoque): AreaDelGraficoAdjunto | null {
  const prefijos = g.kind === 'SUGGESTED' ? [g.chartId] : g.series.map((s) => s.metricId);
  const nutricion = prefijos.some((p) => p.startsWith('nutricion.'));
  const entrenamiento = prefijos.some((p) => p.startsWith('entrenamiento.'));
  if (g.kind === 'SUGGESTED') return nutricion ? 'NUTRICION' : entrenamiento ? 'ENTRENAMIENTO' : null;
  return nutricion && !entrenamiento ? 'NUTRICION' : entrenamiento && !nutricion ? 'ENTRENAMIENTO' : null;
}

/** El mismo gráfico se reconoce por esto: el código, o el de Analizar con lo que lo define (siempre en el mismo orden). */
export function claveDelGraficoAdjunto(g: { readonly chart: GraficoAdjuntable; readonly graph?: GraficoDelEnfoque | undefined }): string {
  if (g.chart !== GRAFICO_DE_ANALIZAR || !g.graph) return g.chart;
  const x = g.graph;
  return x.kind === 'SUGGESTED'
    ? `ANALYSIS|${x.chartId}|${x.exercise ? (x.exercise.kind === 'FIXED' ? `${x.exercise.exerciseKey}:${x.exercise.unit ?? ''}:${x.exercise.setIndex ?? ''}` : `mas-registrado-${x.exercise.rank}`) : ''}|${x.bodyMetric ?? ''}`
    : `ANALYSIS|armado|${x.mode}|${x.series.map((s) => `${s.metricId}:${s.exerciseKey ?? ''}:${s.setIndex ?? ''}:${s.unit ?? ''}`).join(',')}`;
}

const diaValido = (f: string) => {
  const d = new Date(`${f}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
};

/** Un gráfico sugerido que se puede dibujar solo: está en el registro (`GRAFICOS_SUGERIDOS`) y no es de los que no se eligen sueltos. */
export const esGraficoQueSeAdjunta = (chartId: string): boolean => {
  const g = graficoSugerido(chartId);
  return g !== null && !CODIGOS_QUE_NO_SE_ELIGEN_SUELTOS.includes(g.codigo);
};

/**
 * Lo que no pasa en los gráficos de una revisión, con la ruta de cada problema (como un 422 del contrato): un gráfico de
 * otra área, una fecha que no existe, un período al revés o de más de un año, el mismo gráfico dos veces y una nota vacía.
 * DL-227: uno de Analizar dice cuál es; un sugerido tiene que estar en el registro (no alcanza con la forma del
 * identificador) y ser de esta área, o de las dos; uno armado, con series de esta área o de las dos (la regla de
 * `areaDelGraficoDeAnalizar`, la misma que aplica la web). `serieConocida`, si se pasa (la API pasa el catálogo de
 * series), rechaza una serie que no existe.
 */
export function problemasDeLosGraficos(graficos: readonly GraficoAdjunto[], area: AreaDelGraficoAdjunto, serieConocida: ((metricId: string) => boolean) | null = null): { code: string; path: string }[] {
  const problemas: { code: string; path: string }[] = [];
  const vistos = new Set<string>();
  graficos.forEach((g, i) => {
    const ruta = `attachedCharts[${i}]`;
    if (g.chart === GRAFICO_DE_ANALIZAR) {
      // Un gráfico de Analizar dice cuál es; uno de la tarjeta o del Resumen, no (lo dice su código).
      const x = g.graph;
      if (!x) problemas.push({ code: 'REVIEW_CHART_GRAPH_REQUIRED', path: `${ruta}.graph` });
      else if (x.kind === 'SUGGESTED') {
        if (g.omittedLayers) problemas.push({ code: 'REVIEW_CHART_GRAPH_NOT_ALLOWED', path: `${ruta}.omittedLayers` });
        if (!esGraficoQueSeAdjunta(x.chartId)) problemas.push({ code: 'REVIEW_CHART_UNKNOWN', path: `${ruta}.graph.chartId` });
        else if ((areaDelGraficoDeAnalizar(x) ?? area) !== area) problemas.push({ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: `${ruta}.graph.chartId` });
      } else {
        const desconocida = serieConocida ? x.series.findIndex((s) => !serieConocida(s.metricId)) : -1;
        if (desconocida >= 0) problemas.push({ code: 'REVIEW_CHART_UNKNOWN', path: `${ruta}.graph.series[${desconocida}].metricId` });
        else if ((areaDelGraficoDeAnalizar(x) ?? area) !== area) problemas.push({ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: `${ruta}.graph.series` });
      }
    } else {
      if (g.graph) problemas.push({ code: 'REVIEW_CHART_GRAPH_NOT_ALLOWED', path: `${ruta}.graph` });
      if (g.omittedLayers) problemas.push({ code: 'REVIEW_CHART_GRAPH_NOT_ALLOWED', path: `${ruta}.omittedLayers` });
      if (areaDelGrafico(g.chart) !== area) problemas.push({ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: `${ruta}.chart` });
    }
    if (!diaValido(g.period.start)) problemas.push({ code: 'REVIEW_CHART_PERIOD_INVALID', path: `${ruta}.period.start` });
    else if (!diaValido(g.period.end)) problemas.push({ code: 'REVIEW_CHART_PERIOD_INVALID', path: `${ruta}.period.end` });
    else if (g.period.start > g.period.end) problemas.push({ code: 'REVIEW_CHART_PERIOD_INVALID', path: `${ruta}.period` });
    else if ((Date.parse(`${g.period.end}T12:00:00Z`) - Date.parse(`${g.period.start}T12:00:00Z`)) / 86_400_000 + 1 > DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO) problemas.push({ code: 'REVIEW_CHART_PERIOD_TOO_LONG', path: `${ruta}.period` });
    const clave = claveDelGraficoAdjunto(g);
    if (vistos.has(clave)) problemas.push({ code: 'REVIEW_CHART_DUPLICATED', path: `${ruta}.chart` });
    vistos.add(clave);
    if (g.note.trim().length === 0) problemas.push({ code: 'REVIEW_CHART_NOTE_REQUIRED', path: `${ruta}.note` });
  });
  return problemas;
}

/**
 * DL-227 · lo que entiende un cliente que no declara `review-charts-2` (la APK anterior): sin los de Analizar y hasta
 * tres, el tope de DL-220. Sin ninguno, la revisión va sin el campo, como una sin gráficos.
 */
export const MAXIMO_DE_GRAFICOS_ADJUNTOS_ANTERIOR = 3;
export function graficosQueEntiendeElCliente<R extends { readonly attachedCharts?: readonly GraficoAdjunto[] | undefined }>(revision: R, conLaFormaNueva: boolean): R {
  if (conLaFormaNueva || !revision.attachedCharts) return revision;
  const quedan = revision.attachedCharts.filter((g) => g.chart !== GRAFICO_DE_ANALIZAR).slice(0, MAXIMO_DE_GRAFICOS_ADJUNTOS_ANTERIOR);
  const { attachedCharts: _todos, ...sinGraficos } = revision;
  return (quedan.length > 0 ? { ...sinGraficos, attachedCharts: quedan } : sinGraficos) as R;
}

/** Los gráficos como se guardan: la nota sin espacios en los bordes; el de Analizar, con lo que lo define. */
export const graficosParaGuardar = (graficos: readonly GraficoAdjunto[]): GraficoAdjunto[] =>
  graficos.map((g) => ({ chart: g.chart, ...(g.graph ? { graph: g.graph } : {}), ...(g.omittedLayers ? { omittedLayers: CAPAS_QUE_NO_SE_DIBUJAN.filter((c) => g.omittedLayers!.includes(c)) } : {}), period: { start: g.period.start, end: g.period.end }, note: g.note.trim() }));

/** El nombre de cada gráfico, como lo titula su tarjeta. */
export const NOMBRE_DEL_GRAFICO_DE_LA_REVISION: Readonly<Record<GraficoDeLaRevision, { readonly titulo: string; readonly detalle: string }>> = {
  NUTRITION_WEEK_BY_WEEK: { titulo: 'Semana a semana', detalle: 'kcal por día · media y rango de los días' },
  NUTRITION_MACRO_SHARE: { titulo: 'Reparto de las kcal', detalle: 'objetivo y registrado' },
  NUTRITION_MACROS_PER_DAY: { titulo: 'Macros por día', detalle: 'gramos · objetivo y registrado' },
  TRAINING_WEEK_BY_WEEK: { titulo: 'Semana a semana', detalle: 'sesiones por semana' },
  TRAINING_SETS_BY_ZONE: { titulo: 'Series por zona', detalle: 'plan y registradas, con el detalle por músculo' },
  TRAINING_STRENGTH: { titulo: '1RM estimado o mejor serie', detalle: 'los 3 ejercicios con más sesiones' },
  NUTRITION_DAY_BY_DAY: { titulo: 'Calorías y macros por día', detalle: 'cada día, la media de su semana y el objetivo' },
  NUTRITION_MEALS_BY_DAY: { titulo: 'Las comidas del plan, día por día', detalle: 'las últimas cuatro semanas' },
  NUTRITION_MEAL_TIMES: { titulo: 'A qué hora come', detalle: 'cada registro en su hora, con la mediana' },
  NUTRITION_PROTEIN_BY_MEAL: { titulo: 'Proteínas por comida', detalle: 'indicado en la opción y registrado, por día' },
  NUTRITION_WEIGHT: { titulo: 'El peso: balanza y tomas', detalle: 'lo declarado y lo medido' },
  TRAINING_AGENDA: { titulo: 'La agenda, semana por semana', detalle: 'cada sesión del plan en su día' },
  TRAINING_SETS_BY_MUSCLE: { titulo: 'Series por semana, por músculo', detalle: 'indicado y registrado' },
  TRAINING_STRENGTH_BY_EXERCISE: { titulo: '1RM estimado', detalle: 'los ejercicios con más sesiones' },
  TRAINING_DURATION_AND_EFFORT: { titulo: 'Duración y esfuerzo de cada sesión', detalle: 'minutos, esfuerzo y carga de la semana' },
};

/** DL-221: si el gráfico es de una pieza del Resumen de un área (y no de la tarjeta de la Vista general). */
export const esDelResumenDelArea = (g: GraficoDeLaRevision): boolean => (GRAFICOS_DEL_RESUMEN_DE_NUTRICION as readonly string[]).includes(g) || (GRAFICOS_DEL_RESUMEN_DE_ENTRENAMIENTO as readonly string[]).includes(g);
