/**
 * DL-236 (WP-INFORME-REVISION; pedido de Dirección del 2026-12-07) · el informe de revisión: el profesional explica lo que
 * vio con **hallazgos**, cada uno con su evidencia (gráficos alineados, la figura de la toma o fotos de chequeo), sus
 * **señales** (dónde mirar) y su explicación para la persona. Extiende la revisión de hoy (NUT-15 y TRN-15, con los gráficos
 * adjuntos de DL-220, DL-221 y DL-227): no es una revisión paralela. La decisión (resultado, por qué, qué cambia y próxima
 * revisión) sigue siendo la de la revisión.
 *
 * - **Configuración, nunca datos de salud** (como los gráficos adjuntos y las vistas guardadas): qué gráficos, qué tomas,
 *   qué medidas, qué chequeos de fotos y qué fechas. Al leerlo se vuelve a dibujar con el acceso de ese momento (RN-INF-04).
 * - **Las señales guardan fechas, nunca píxeles** (RNF-INF-06): un tramo (de una fecha a otra) o un punto (un día, una sesión
 *   o una toma). La letra la pone BE, en orden en todo el informe (A, B, C…): si se reordenan los hallazgos, cambia.
 * - **De 1 a 6 hallazgos**, cada uno con título (hasta 90) y explicación (hasta 1.200), los dos obligatorios para registrar
 *   (RF-INF-10). El borrador acepta lo incompleto; registrar dice qué falta y dónde (CA-03).
 * - **La evidencia examinada** se deriva de lo adjuntado y lo señalado (RF-INF-14): reemplaza las casillas de NUT-15 y TRN-15
 *   cuando el informe está prendido.
 *
 * Funciones puras: las usan la API, la web y la app. Lo que necesita la base (el acceso de hoy, las tomas, las fotos) lo
 * resuelve la API.
 */
import { z } from 'zod';
import { IdOpaco } from './contratos';
import { GraficoDelEnfoqueSchema, type GraficoDelEnfoque } from './grafico-guardado';
import { claveDelGraficoAdjunto, DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO, esGraficoQueSeAdjunta, GRAFICO_DE_ANALIZAR, LARGO_DE_LA_NOTA_DEL_GRAFICO, MAXIMO_DE_GRAFICOS_ADJUNTOS, type GraficoAdjunto } from './graficos-de-la-revision';

export const MAXIMO_DE_HALLAZGOS = 6;
export const MAXIMO_DE_GRAFICOS_ALINEADOS = 3;
export const MAXIMO_DE_SENALES_POR_HALLAZGO = 3;
export const LARGO_DEL_TITULO_DEL_HALLAZGO = 90;
export const LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO = 1200;
export const LARGO_DEL_NOMBRE_DE_LA_SENAL = 40;
export const MAXIMO_DE_HALLAZGOS_DEL_RECAP = 3;
export const MAXIMO_DE_MEDIDAS_DE_LA_FIGURA = 12;
export const LARGO_DEL_MOTIVO_DE_LA_CORRECCION = 500;

const FechaCivilSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** La clave de una medida o de un sitio de la figura (el código de la métrica antropométrica: `perimetro-cintura`). */
export const ClaveDeMedidaSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);

// ─── Las señales ──────────────────────────────────────────────────────────────────────────────

/** Dónde cae un punto: un día del eje, una sesión registrada (en gráficos de Entrenamiento) o una toma (en la figura). */
export const PuntoDeLaSenalSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('DAY'), date: FechaCivilSchema }),
  z.strictObject({ kind: z.literal('SESSION'), sessionId: IdOpaco }),
  z.strictObject({ kind: z.literal('TAKE'), takeId: IdOpaco }),
]);
export type PuntoDeLaSenal = z.infer<typeof PuntoDeLaSenalSchema>;

const NombreDeLaSenalSchema = z.string().max(LARGO_DEL_NOMBRE_DE_LA_SENAL).nullable().optional();
/** La letra la pone BE: si un cliente la manda (por ejemplo, al volver a guardar lo que leyó), se ignora. */
const LetraIgnoradaSchema = z.string().max(2).optional();

/**
 * Una señal: un tramo de días civiles (en los gráficos alineados abarca todos a la vez) o un punto. En la figura, el punto
 * va sobre una toma y lleva la clave del sitio (una de las medidas elegidas). El nombre es optativo (hasta 40).
 */
export const SenalSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('RANGE'), start: FechaCivilSchema, end: FechaCivilSchema, label: NombreDeLaSenalSchema, letter: LetraIgnoradaSchema }),
  z.strictObject({ kind: z.literal('POINT'), at: PuntoDeLaSenalSchema, siteKey: ClaveDeMedidaSchema.nullable().optional(), label: NombreDeLaSenalSchema, letter: LetraIgnoradaSchema }),
]);
export type Senal = z.infer<typeof SenalSchema>;

// ─── La evidencia ─────────────────────────────────────────────────────────────────────────────

export const POSES_DE_LAS_FOTOS = ['FRONT', 'SIDE', 'BACK'] as const;
export type PoseDeLaFoto = (typeof POSES_DE_LAS_FOTOS)[number];
export const MODOS_DE_COMPARAR_FOTOS = ['SIDE_BY_SIDE', 'CURTAIN'] as const;

/**
 * La evidencia de un hallazgo, de uno de tres tipos:
 * - `CHARTS`: de 1 a 3 gráficos de Analizar (`GraficoDelEnfoque`), apilados sobre el mismo eje de tiempo (`period`);
 * - `FIGURE`: la figura de la toma actual frente a otra, con las medidas que elige el profesional;
 * - `PHOTOS`: una pose de dos chequeos de fotos (sus identificadores), lado a lado o con cortina.
 */
export const EvidenciaDelHallazgoSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('CHARTS'),
    charts: z.array(GraficoDelEnfoqueSchema).min(1).max(MAXIMO_DE_GRAFICOS_ALINEADOS),
    period: z.strictObject({ start: FechaCivilSchema, end: FechaCivilSchema }),
  }),
  z.strictObject({
    kind: z.literal('FIGURE'),
    currentTakeId: IdOpaco,
    comparedTakeId: IdOpaco,
    measures: z.array(ClaveDeMedidaSchema).min(1).max(MAXIMO_DE_MEDIDAS_DE_LA_FIGURA),
  }),
  z.strictObject({
    kind: z.literal('PHOTOS'),
    pose: z.enum(POSES_DE_LAS_FOTOS),
    checkAId: IdOpaco,
    checkBId: IdOpaco,
    mode: z.enum(MODOS_DE_COMPARAR_FOTOS),
  }),
]);
export type EvidenciaDelHallazgo = z.infer<typeof EvidenciaDelHallazgoSchema>;

// ─── El hallazgo, el recap y el informe ───────────────────────────────────────────────────────

/** Un hallazgo. En el borrador puede faltar todo (la evidencia en `null`, el título o la explicación vacíos). */
export const HallazgoSchema = z.strictObject({
  title: z.string().max(LARGO_DEL_TITULO_DEL_HALLAZGO),
  explanation: z.string().max(LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO),
  evidence: EvidenciaDelHallazgoSchema.nullable(),
  signals: z.array(SenalSchema).max(MAXIMO_DE_SENALES_POR_HALLAZGO),
});
export type Hallazgo = z.infer<typeof HallazgoSchema>;

/** Los formatos del recap (RD-05): historia 9:16 (1080 × 1920, con zonas seguras arriba y abajo) y carrusel 4:5 (1080 × 1350). */
export const FORMATOS_DEL_RECAP = ['STORY_9_16', 'CAROUSEL_4_5'] as const;
export type FormatoDelRecap = (typeof FORMATOS_DEL_RECAP)[number];
/** La frase de una pantalla del recap: corta (RD-05: una idea por pantalla). Sin ella, el recap usa el título del hallazgo. */
export const LARGO_DE_LA_FRASE_DEL_RECAP = 80;

/** Hacia dónde va bien una medida para el objetivo de la persona: lo declara el profesional, que conoce el objetivo. */
export const DIRECCIONES_BUSCADAS = ['DECREASE', 'INCREASE', 'MAINTAIN'] as const;
export const MAXIMO_DE_MEDIDAS_DEL_PROGRESO = 6;
export const MAXIMO_DE_EJERCICIOS_DE_FUERZA = 3;

/**
 * Las pantallas de progreso del recap (RD-05, Dirección, 7/12), todas apagadas de entrada (`null`): las marca el profesional.
 * - `physical`: la última toma frente a la anterior o a la primera, con las medidas elegidas y hacia dónde va bien cada una.
 * - `strength`: de 1 a 3 ejercicios, con la carga o el 1RM estimado (solo en Entrenamiento).
 * - `consistency`: los días con registro o (en Entrenamiento) las sesiones de la agenda registradas, siempre con su base.
 * La lectura los devuelve calculados y con su dirección: lo que no va a favor no se ofrece como logro.
 */
export const ProgresoDelRecapSchema = z.strictObject({
  physical: z
    .strictObject({
      against: z.enum(['PREVIOUS', 'FIRST']),
      measures: z.array(z.strictObject({ key: ClaveDeMedidaSchema, desired: z.enum(DIRECCIONES_BUSCADAS) })).min(1).max(MAXIMO_DE_MEDIDAS_DEL_PROGRESO),
    })
    .nullable(),
  strength: z.strictObject({ metric: z.enum(['LOAD', 'ESTIMATED_1RM']), exercises: z.array(IdOpaco).min(1).max(MAXIMO_DE_EJERCICIOS_DE_FUERZA) }).nullable(),
  consistency: z.strictObject({ unit: z.enum(['SESSIONS', 'DAYS']) }).nullable(),
});
export type ProgresoDelRecap = z.infer<typeof ProgresoDelRecapSchema>;
export const PROGRESO_APAGADO: ProgresoDelRecap = { physical: null, strength: null, consistency: null };

/**
 * El recap (RF-INF-17 y RD-05): el formato, qué hallazgos resume (por su número, hasta 3, en el orden de las pantallas) con
 * su frase corta, si lleva fotos y cifras del cuerpo, y las pantallas de progreso. De entrada, sin fotos, sin medidas y sin
 * progreso (CA-06): cada una se marca aparte.
 */
export const ConfiguracionDelRecapSchema = z.strictObject({
  format: z.enum(FORMATOS_DEL_RECAP),
  items: z
    .array(z.strictObject({ finding: z.number().int().min(1).max(MAXIMO_DE_HALLAZGOS), phrase: z.string().max(LARGO_DE_LA_FRASE_DEL_RECAP).nullable() }))
    .max(MAXIMO_DE_HALLAZGOS_DEL_RECAP),
  includePhotos: z.boolean(),
  includeMeasures: z.boolean(),
  progress: ProgresoDelRecapSchema,
});
export type ConfiguracionDelRecap = z.infer<typeof ConfiguracionDelRecapSchema>;
export const RECAP_POR_DEFECTO: ConfiguracionDelRecap = { format: 'STORY_9_16', items: [], includePhotos: false, includeMeasures: false, progress: PROGRESO_APAGADO };

/** El informe: los hallazgos en su orden y el recap. Es la misma forma en el borrador, al registrar y al corregir. */
export const InformeDeRevisionSchema = z.strictObject({
  findings: z.array(HallazgoSchema).max(MAXIMO_DE_HALLAZGOS),
  recap: ConfiguracionDelRecapSchema.optional(),
});
export type InformeDeRevision = z.infer<typeof InformeDeRevisionSchema>;

// ─── La dirección de un dato del progreso (RD-05) ─────────────────────────────────────────────

/** Si el dato va a favor del objetivo: solo `TOWARD_GOAL` se ofrece como logro. Sin con qué comparar, `UNKNOWN`. */
export const DIRECCIONES_DEL_DATO = ['TOWARD_GOAL', 'AWAY_FROM_GOAL', 'NO_CHANGE', 'UNKNOWN'] as const;
export type DireccionDelDato = (typeof DIRECCIONES_DEL_DATO)[number];
export type DireccionBuscada = (typeof DIRECCIONES_BUSCADAS)[number];

/**
 * «Mantener» admite una variación chica: hasta el 1 % del valor anterior (a ratificar). Una medida no se repite idéntica
 * entre dos tomas aunque no haya cambiado.
 */
export const TOLERANCIA_DE_MANTENER = 0.01;

/** La dirección de un cambio de `antes` a `ahora` contra lo que se busca. */
export function direccionDelCambio(antes: number | null, ahora: number | null, buscada: DireccionBuscada): DireccionDelDato {
  if (antes === null || ahora === null || !Number.isFinite(antes) || !Number.isFinite(ahora)) return 'UNKNOWN';
  const diferencia = ahora - antes;
  if (buscada === 'MAINTAIN') return Math.abs(diferencia) <= Math.abs(antes) * TOLERANCIA_DE_MANTENER ? 'TOWARD_GOAL' : 'AWAY_FROM_GOAL';
  if (diferencia === 0) return 'NO_CHANGE';
  return (diferencia < 0) === (buscada === 'DECREASE') ? 'TOWARD_GOAL' : 'AWAY_FROM_GOAL';
}

/**
 * La constancia, siempre con su base: va a favor si la parte registrada creció frente al período anterior del mismo largo,
 * o si está completa. Sin base (nada que registrar), `UNKNOWN`: nunca un logro sobre cero.
 */
export function direccionDeLaConstancia(ahora: { readonly count: number; readonly base: number }, antes: { readonly count: number; readonly base: number } | null): DireccionDelDato {
  if (ahora.base === 0) return 'UNKNOWN';
  if (ahora.count === ahora.base) return 'TOWARD_GOAL';
  if (!antes || antes.base === 0) return 'UNKNOWN';
  const parte = ahora.count / ahora.base;
  const anterior = antes.count / antes.base;
  return parte > anterior ? 'TOWARD_GOAL' : parte < anterior ? 'AWAY_FROM_GOAL' : 'NO_CHANGE';
}

/** Solo lo que va a favor del objetivo se ofrece como logro (RD-05). */
export const esUnLogro = (d: DireccionDelDato): boolean => d === 'TOWARD_GOAL';

// ─── Las letras ───────────────────────────────────────────────────────────────────────────────

/** La letra de la señal número `n` (desde 0) en todo el informe: A, B, C… (como mucho 18: 6 hallazgos × 3). */
export const letraDeLaSenal = (n: number): string => String.fromCharCode(65 + n);

export type SenalConLetra = Senal & { readonly letter: string };
export type HallazgoConLetras = Omit<Hallazgo, 'signals'> & { readonly signals: readonly SenalConLetra[] };

/** Los hallazgos con la letra de cada señal, en orden en todo el informe: la del servidor, aunque el cliente mande otra. */
export function conLetras(hallazgos: readonly Hallazgo[]): HallazgoConLetras[] {
  let n = 0;
  return hallazgos.map((h) => ({ ...h, signals: h.signals.map((s) => ({ ...sinLetra(s), letter: letraDeLaSenal(n++) })) }));
}

function sinLetra(s: Senal): Senal {
  const { letter: _l, ...resto } = s;
  const label = s.label === undefined || s.label === null || s.label.trim() === '' ? null : s.label.trim();
  if (resto.kind === 'POINT') return { ...resto, siteKey: resto.siteKey ?? null, label };
  return { ...resto, label };
}

/** El informe como se guarda: textos sin blancos en los bordes, señales sin la letra (la pone la lectura) y el recap explícito. */
export function informeParaGuardar(i: InformeDeRevision): InformeDeRevision {
  return {
    findings: i.findings.map((h) => ({ title: h.title.trim(), explanation: h.explanation.trim(), evidence: h.evidence, signals: h.signals.map(sinLetra) })),
    recap: recapParaGuardar(i.recap ?? RECAP_POR_DEFECTO),
  };
}

const recapParaGuardar = (r: ConfiguracionDelRecap): ConfiguracionDelRecap => ({
  format: r.format,
  items: r.items.map((x) => ({ finding: x.finding, phrase: x.phrase === null || x.phrase.trim() === '' ? null : x.phrase.trim() })),
  includePhotos: r.includePhotos,
  includeMeasures: r.includeMeasures,
  progress: {
    physical: r.progress.physical ? { against: r.progress.physical.against, measures: r.progress.physical.measures.map((m) => ({ key: m.key, desired: m.desired })) } : null,
    strength: r.progress.strength ? { metric: r.progress.strength.metric, exercises: r.progress.strength.exercises.map((e) => e.toLowerCase()) } : null,
    consistency: r.progress.consistency ? { unit: r.progress.consistency.unit } : null,
  },
});

// ─── El tramo sobre los gráficos alineados ────────────────────────────────────────────────────

/**
 * CA-02: un tramo sobre un hallazgo de gráficos alineados es **un solo recuadro sobre todos**: la misma banda, de las mismas
 * fechas, en cada gráfico, recortada al período del hallazgo. Un punto en un día, lo mismo en cada uno. Fuera de `CHARTS`,
 * o una señal que no cae en el período, nada.
 */
export function bandasSobreLosGraficos(h: Pick<Hallazgo, 'evidence'>, s: Senal): { readonly chartIndex: number; readonly start: string; readonly end: string }[] {
  const e = h.evidence;
  if (!e || e.kind !== 'CHARTS') return [];
  const [desde, hasta] = s.kind === 'RANGE' ? [s.start, s.end] : s.at.kind === 'DAY' ? [s.at.date, s.at.date] : [null, null];
  if (!desde || !hasta || hasta < e.period.start || desde > e.period.end) return [];
  const start = desde < e.period.start ? e.period.start : desde;
  const end = hasta > e.period.end ? e.period.end : hasta;
  return e.charts.map((_, chartIndex) => ({ chartIndex, start, end }));
}

// ─── Lo que no pasa ───────────────────────────────────────────────────────────────────────────

export interface ProblemaDelInforme {
  readonly code: string;
  readonly path: string;
}

/**
 * - `BORRADOR`: solo lo que no tiene sentido guardar así (una señal fuera de su período, un gráfico repetido o desconocido,
 *   la misma toma dos veces, el recap con un hallazgo que no existe). Lo que falta se acepta: es trabajo en curso.
 * - `REGISTRO`: además, lo que falta (RF-INF-10, CA-03): al menos un hallazgo, y en cada uno su título, su explicación y su
 *   evidencia. Cada problema con su ruta, para que «Registrar» lleve hasta ese campo.
 */
export type ModoDeValidacion = 'BORRADOR' | 'REGISTRO';

const diaValido = (f: string): boolean => {
  const d = new Date(`${f}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
};
const diasEntre = (a: string, b: string): number => (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000 + 1;

/**
 * Lo que no pasa en un informe, con la ruta de cada problema bajo `prefijo` (`report` en API-NUT-18, API-TRN-22 y API-INF-05).
 * `serieConocida`, si se pasa (la API pasa el catálogo de series), rechaza una serie de un gráfico armado que no existe.
 */
export function problemasDelInforme(
  i: InformeDeRevision,
  modo: ModoDeValidacion,
  opciones: { readonly prefijo?: string; readonly area?: 'NUTRITION' | 'TRAINING' | null; readonly serieConocida?: ((metricId: string) => boolean) | null } = {},
): ProblemaDelInforme[] {
  const prefijo = opciones.prefijo ?? 'report';
  const area = opciones.area ?? null;
  const serieConocida = opciones.serieConocida ?? null;
  const problemas: ProblemaDelInforme[] = [];
  const p = (code: string, path: string) => problemas.push({ code, path: `${prefijo}.${path}` });
  if (modo === 'REGISTRO' && i.findings.length === 0) p('REPORT_FINDINGS_REQUIRED', 'findings');
  i.findings.forEach((h, n) => {
    const ruta = `findings[${n}]`;
    if (modo === 'REGISTRO') {
      if (h.title.trim() === '') p('REPORT_FINDING_TITLE_REQUIRED', `${ruta}.title`);
      if (h.explanation.trim() === '') p('REPORT_FINDING_EXPLANATION_REQUIRED', `${ruta}.explanation`);
      if (!h.evidence) p('REPORT_FINDING_EVIDENCE_REQUIRED', `${ruta}.evidence`);
    }
    const e = h.evidence;
    if (e?.kind === 'CHARTS') {
      const vistos = new Set<string>();
      e.charts.forEach((g, k) => {
        const rutaG = `${ruta}.evidence.charts[${k}]`;
        if (g.kind === 'SUGGESTED' && !esGraficoQueSeAdjunta(g.chartId)) p('REPORT_CHART_UNKNOWN', `${rutaG}.chartId`);
        if (g.kind === 'CUSTOM' && serieConocida) {
          const desconocida = g.series.findIndex((s) => !serieConocida(s.metricId));
          if (desconocida >= 0) p('REPORT_CHART_UNKNOWN', `${rutaG}.series[${desconocida}].metricId`);
        }
        const clave = claveDelGraficoAdjunto({ chart: GRAFICO_DE_ANALIZAR, graph: g });
        if (vistos.has(clave)) p('REPORT_CHART_DUPLICATED', rutaG);
        vistos.add(clave);
      });
      if (!diaValido(e.period.start)) p('REPORT_PERIOD_INVALID', `${ruta}.evidence.period.start`);
      else if (!diaValido(e.period.end)) p('REPORT_PERIOD_INVALID', `${ruta}.evidence.period.end`);
      else if (e.period.start > e.period.end) p('REPORT_PERIOD_INVALID', `${ruta}.evidence.period`);
      else if (diasEntre(e.period.start, e.period.end) > DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO) p('REPORT_PERIOD_TOO_LONG', `${ruta}.evidence.period`);
    } else if (e?.kind === 'FIGURE') {
      if (e.currentTakeId === e.comparedTakeId) p('REPORT_TAKES_MUST_DIFFER', `${ruta}.evidence.comparedTakeId`);
      e.measures.forEach((m, k) => {
        if (e.measures.indexOf(m) !== k) p('REPORT_MEASURE_DUPLICATED', `${ruta}.evidence.measures[${k}]`);
      });
    } else if (e?.kind === 'PHOTOS') {
      if (e.checkAId === e.checkBId) p('REPORT_PHOTO_CHECKS_MUST_DIFFER', `${ruta}.evidence.checkBId`);
    }
    h.signals.forEach((s, k) => {
      const rutaS = `${ruta}.signals[${k}]`;
      const problema = problemaDeLaSenal(e, s);
      if (problema) p(problema.code, `${rutaS}${problema.path}`);
    });
  });
  const recap = i.recap ?? RECAP_POR_DEFECTO;
  const numeros = recap.items.map((x) => x.finding);
  numeros.forEach((numero, k) => {
    if (numero > i.findings.length) p('REPORT_RECAP_FINDING_UNKNOWN', `recap.items[${k}].finding`);
    else if (numeros.indexOf(numero) !== k) p('REPORT_RECAP_FINDING_DUPLICATED', `recap.items[${k}].finding`);
  });
  const progreso = recap.progress;
  progreso.physical?.measures.forEach((m, k) => {
    if (progreso.physical!.measures.findIndex((x) => x.key === m.key) !== k) p('REPORT_MEASURE_DUPLICATED', `recap.progress.physical.measures[${k}].key`);
  });
  progreso.strength?.exercises.forEach((e, k) => {
    if (progreso.strength!.exercises.findIndex((x) => x.toLowerCase() === e.toLowerCase()) !== k) p('REPORT_EXERCISE_DUPLICATED', `recap.progress.strength.exercises[${k}]`);
  });
  // La fuerza y las sesiones de la agenda son de Entrenamiento: en una revisión de Nutrición no se ofrecen.
  if (area === 'NUTRITION' && progreso.strength) p('REPORT_PROGRESS_NOT_FOR_AREA', 'recap.progress.strength');
  if (area === 'NUTRITION' && progreso.consistency?.unit === 'SESSIONS') p('REPORT_PROGRESS_NOT_FOR_AREA', 'recap.progress.consistency.unit');
  return problemas;
}

/** Lo que no pasa en una señal según la evidencia de su hallazgo. `path` es lo que se suma a la ruta de la señal. */
function problemaDeLaSenal(e: EvidenciaDelHallazgo | null, s: Senal): { code: string; path: string } | null {
  if (!e || e.kind === 'PHOTOS') return { code: 'REPORT_SIGNAL_NOT_ALLOWED', path: '' };
  if (e.kind === 'CHARTS') {
    if (s.kind === 'RANGE') {
      if (!diaValido(s.start)) return { code: 'REPORT_SIGNAL_DATE_INVALID', path: '.start' };
      if (!diaValido(s.end)) return { code: 'REPORT_SIGNAL_DATE_INVALID', path: '.end' };
      if (s.start > s.end) return { code: 'REPORT_SIGNAL_DATE_INVALID', path: '' };
      if (s.start < e.period.start || s.end > e.period.end) return { code: 'REPORT_SIGNAL_OUTSIDE_PERIOD', path: '' };
      return null;
    }
    if (s.siteKey) return { code: 'REPORT_SIGNAL_NOT_ALLOWED', path: '.siteKey' };
    if (s.at.kind === 'TAKE') return { code: 'REPORT_SIGNAL_NOT_ALLOWED', path: '.at' };
    if (s.at.kind === 'DAY') {
      if (!diaValido(s.at.date)) return { code: 'REPORT_SIGNAL_DATE_INVALID', path: '.at.date' };
      if (s.at.date < e.period.start || s.at.date > e.period.end) return { code: 'REPORT_SIGNAL_OUTSIDE_PERIOD', path: '.at.date' };
    }
    return null;
  }
  // FIGURE: un punto sobre una de las dos tomas, en el sitio de una de las medidas elegidas.
  if (s.kind === 'RANGE' || s.at.kind !== 'TAKE') return { code: 'REPORT_SIGNAL_NOT_ALLOWED', path: s.kind === 'RANGE' ? '' : '.at' };
  if (s.at.takeId !== e.currentTakeId && s.at.takeId !== e.comparedTakeId) return { code: 'REPORT_SIGNAL_TAKE_UNKNOWN', path: '.at.takeId' };
  if (!s.siteKey) return { code: 'REPORT_SIGNAL_SITE_REQUIRED', path: '.siteKey' };
  if (!e.measures.includes(s.siteKey)) return { code: 'REPORT_SIGNAL_SITE_UNKNOWN', path: '.siteKey' };
  return null;
}

// ─── La evidencia examinada (RF-INF-14) ───────────────────────────────────────────────────────

export const EvidenciaExaminadaSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('CHART'), finding: z.number().int().min(1), graph: GraficoDelEnfoqueSchema, period: z.strictObject({ start: FechaCivilSchema, end: FechaCivilSchema }) }),
  z.strictObject({ kind: z.literal('TAKE'), finding: z.number().int().min(1), takeId: IdOpaco, measures: z.array(ClaveDeMedidaSchema) }),
  z.strictObject({ kind: z.literal('PHOTO_CHECK'), finding: z.number().int().min(1), checkId: IdOpaco, pose: z.enum(POSES_DE_LAS_FOTOS) }),
  z.strictObject({ kind: z.literal('SIGNAL'), finding: z.number().int().min(1), letter: z.string(), signal: SenalSchema }),
]);
export type EvidenciaExaminada = z.infer<typeof EvidenciaExaminadaSchema>;

/**
 * RF-INF-14: lo que el profesional miró es lo que adjuntó y señaló. Cada gráfico con el período del hallazgo, cada toma con
 * sus medidas, cada chequeo de fotos con su pose y cada señal con su letra. Se guarda con la versión del informe: reemplaza
 * las casillas de evidencia de NUT-15 y TRN-15.
 */
export function evidenciaExaminada(i: InformeDeRevision): EvidenciaExaminada[] {
  const salida: EvidenciaExaminada[] = [];
  conLetras(i.findings).forEach((h, n) => {
    const finding = n + 1;
    const e = h.evidence;
    if (e?.kind === 'CHARTS') for (const graph of e.charts) salida.push({ kind: 'CHART', finding, graph, period: { start: e.period.start, end: e.period.end } });
    else if (e?.kind === 'FIGURE') for (const takeId of [e.currentTakeId, e.comparedTakeId]) salida.push({ kind: 'TAKE', finding, takeId, measures: [...e.measures] });
    else if (e?.kind === 'PHOTOS') for (const checkId of [e.checkAId, e.checkBId]) salida.push({ kind: 'PHOTO_CHECK', finding, checkId, pose: e.pose });
    for (const s of h.signals) {
      const { letter, ...signal } = s;
      salida.push({ kind: 'SIGNAL', finding, letter, signal });
    }
  });
  return salida;
}

// ─── Lo que lee un cliente que no conoce el informe ───────────────────────────────────────────

/**
 * La interpretación que guarda una revisión con informe: los hallazgos numerados, con su título y su explicación. Así la
 * lee entera la app que no conoce el informe (REV-A: sin notas ocultas), y la evidencia de NUT-15 queda escrita.
 */
export function informeComoTexto(i: InformeDeRevision): string {
  return i.findings.map((h, n) => `${n + 1}. ${h.title.trim()}\n${h.explanation.trim()}`).join('\n\n');
}

/** Un hallazgo leído de la interpretación de una revisión con informe: su número, su título y su explicación. */
export interface HallazgoDeLaInterpretacion {
  readonly numero: number;
  readonly titulo: string;
  readonly explicacion: string;
}

/**
 * DL-245 · lo inverso de `informeComoTexto`, para la lista de revisiones de la web: los hallazgos de la interpretación, con
 * el título separado de su explicación (en un párrafo, «1. Título\nExplicación» se leía pegado y sin punto). `cuantos` es
 * la cantidad de hallazgos que dice la revisión (`report.findings`). Se buscan desde el final: el hallazgo N empieza en el
 * último párrafo «N. …», el N−1 en el último anterior, y el 1 tiene que ser el primer párrafo. Así un párrafo de una
 * explicación que empieza con un número no parte el hallazgo en dos. Si el texto no tiene esa forma (otra interpretación,
 * o un aviso agregado al principio), `null`: se muestra el texto como está, nunca partido a medias.
 */
export function hallazgosDeLaInterpretacion(texto: string, cuantos: number): HallazgoDeLaInterpretacion[] | null {
  if (cuantos < 1) return null;
  const parrafos = texto.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  const inicios: number[] = [];
  let hasta = parrafos.length;
  for (let numero = cuantos; numero >= 1; numero--) {
    const prefijo = `${numero}. `;
    let k = hasta - 1;
    while (k >= 0 && !(parrafos[k]!.startsWith(prefijo) && primeraLinea(parrafos[k]!.slice(prefijo.length)).length <= LARGO_DEL_TITULO_DEL_HALLAZGO)) k--;
    if (k < 0) return null;
    inicios.unshift(k);
    hasta = k;
  }
  if (inicios[0] !== 0) return null;
  const hallazgos = inicios.map((desde, i) => {
    const bloque = parrafos.slice(desde, inicios[i + 1] ?? parrafos.length);
    const [primero = '', ...resto] = bloque;
    const sinNumero = primero.slice(`${i + 1}. `.length);
    const titulo = primeraLinea(sinNumero).trim();
    const explicacion = [sinNumero.slice(primeraLinea(sinNumero).length).trim(), ...resto.map((p) => p.trim())].filter(Boolean).join('\n\n');
    return { numero: i + 1, titulo, explicacion };
  });
  return hallazgos.some((h) => h.titulo === '') ? null : hallazgos;
}

const primeraLinea = (s: string): string => s.split('\n', 1)[0] ?? '';

/** RNF-INF-03 y CA-08: lo que se suma a la interpretación para una app que no declara `review-report-1`. */
export const AVISO_DEL_INFORME_PARA_LA_APP_ANTERIOR = 'Esta revisión tiene un informe con señales, fotos o la figura que esta versión de la app no muestra. Actualizá la app para verlo completo.';

/**
 * Los gráficos de los hallazgos como gráficos adjuntos (DL-220 y DL-227), para la app que no conoce el informe: cada uno
 * con el período de su hallazgo y, de nota, el número y el título del hallazgo. Sin las señales. Hasta ocho, en orden.
 */
export function graficosDelInformeComoAdjuntos(i: InformeDeRevision): GraficoAdjunto[] {
  const salida: GraficoAdjunto[] = [];
  i.findings.forEach((h, n) => {
    if (h.evidence?.kind !== 'CHARTS') return;
    for (const graph of h.evidence.charts) {
      salida.push({ chart: GRAFICO_DE_ANALIZAR, graph, period: { start: h.evidence.period.start, end: h.evidence.period.end }, note: `Hallazgo ${n + 1}: ${h.title.trim()}`.slice(0, LARGO_DE_LA_NOTA_DEL_GRAFICO) });
    }
  });
  return salida.slice(0, MAXIMO_DE_GRAFICOS_ADJUNTOS);
}

/** Los gráficos de Analizar del informe (para decidir el acceso de cada uno al leerlo). */
export const graficosDelInforme = (i: InformeDeRevision): { readonly finding: number; readonly index: number; readonly graph: GraficoDelEnfoque }[] =>
  i.findings.flatMap((h, n) => (h.evidence?.kind === 'CHARTS' ? h.evidence.charts.map((graph, index) => ({ finding: n + 1, index, graph })) : []));
