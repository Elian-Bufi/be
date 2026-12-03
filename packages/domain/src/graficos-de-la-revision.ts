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
 */
import { z } from 'zod';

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
export type AreaDelGraficoAdjunto = 'NUTRICION' | 'ENTRENAMIENTO';

/** Cuántos gráficos se adjuntan como mucho, y el largo de la nota de cada uno. */
export const MAXIMO_DE_GRAFICOS_ADJUNTOS = 3;
export const LARGO_DE_LA_NOTA_DEL_GRAFICO = 280;
/** El período de un gráfico adjunto, como mucho: un año y una semana (el período más largo de la ficha). */
export const DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO = 372;

const FechaCivilSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const GraficoDeLaRevisionSchema = z.enum(GRAFICOS_DE_LA_REVISION);

export const GraficoAdjuntoSchema = z.strictObject({
  /** Qué gráfico de la tarjeta del área: el que se vuelve a dibujar al abrir la revisión. */
  chart: GraficoDeLaRevisionSchema,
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

const diaValido = (f: string) => {
  const d = new Date(`${f}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
};

/**
 * Lo que no pasa en los gráficos de una revisión, con la ruta de cada problema (como un 422 del contrato): un gráfico de
 * otra área, una fecha que no existe, un período al revés o de más de un año, el mismo gráfico dos veces y una nota vacía.
 */
export function problemasDeLosGraficos(graficos: readonly GraficoAdjunto[], area: AreaDelGraficoAdjunto): { code: string; path: string }[] {
  const problemas: { code: string; path: string }[] = [];
  const vistos = new Set<string>();
  graficos.forEach((g, i) => {
    const ruta = `attachedCharts[${i}]`;
    if (areaDelGrafico(g.chart) !== area) problemas.push({ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: `${ruta}.chart` });
    if (!diaValido(g.period.start)) problemas.push({ code: 'REVIEW_CHART_PERIOD_INVALID', path: `${ruta}.period.start` });
    else if (!diaValido(g.period.end)) problemas.push({ code: 'REVIEW_CHART_PERIOD_INVALID', path: `${ruta}.period.end` });
    else if (g.period.start > g.period.end) problemas.push({ code: 'REVIEW_CHART_PERIOD_INVALID', path: `${ruta}.period` });
    else if ((Date.parse(`${g.period.end}T12:00:00Z`) - Date.parse(`${g.period.start}T12:00:00Z`)) / 86_400_000 + 1 > DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO) problemas.push({ code: 'REVIEW_CHART_PERIOD_TOO_LONG', path: `${ruta}.period` });
    if (vistos.has(g.chart)) problemas.push({ code: 'REVIEW_CHART_DUPLICATED', path: `${ruta}.chart` });
    vistos.add(g.chart);
    if (g.note.trim().length === 0) problemas.push({ code: 'REVIEW_CHART_NOTE_REQUIRED', path: `${ruta}.note` });
  });
  return problemas;
}

/** Los gráficos como se guardan: la nota sin espacios en los bordes. */
export const graficosParaGuardar = (graficos: readonly GraficoAdjunto[]): GraficoAdjunto[] => graficos.map((g) => ({ chart: g.chart, period: { start: g.period.start, end: g.period.end }, note: g.note.trim() }));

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
