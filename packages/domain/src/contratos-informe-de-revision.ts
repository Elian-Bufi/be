/**
 * DL-236 · los contratos de la familia INF (el informe de revisión), propia de BE: el 09 no la tiene. Registrar el informe
 * no es una operación nueva: va con la revisión, en API-NUT-18 y API-TRN-22 (`report`). Las de acá son el interruptor, el
 * borrador, la corrección y la lectura para las salidas.
 *
 * - API-INF-01 · si el informe está prendido para el profesional (RF-INF-19).
 * - API-INF-02 · el borrador de una persona y un área (uno solo; `null` si no hay).
 * - API-INF-03 · guardarlo (lo hace solo el website, con la versión que vio: 409 si otro guardado ganó).
 * - API-INF-04 · descartarlo.
 * - API-INF-05 · corregir un informe registrado: una versión nueva que remite a la anterior, con su motivo.
 * - API-INF-06 · el informe registrado, listo para dibujar (el profesional: la presentación, el PDF y el recap).
 * - API-INF-07 · lo mismo para la persona (la app y su recap), con el mismo armado.
 */
import { z } from 'zod';
import { IdOpaco } from './contratos';
import { GraficoDelEnfoqueSchema, type GraficoDelEnfoque } from './grafico-guardado';
import { claveDelGraficoAdjunto } from './graficos-de-la-revision';
import {
  ClaveDeMedidaSchema,
  ConfiguracionDelRecapSchema,
  DIRECCIONES_BUSCADAS,
  DIRECCIONES_DEL_DATO,
  InformeDeRevisionSchema,
  type InformeDeRevision,
  LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO,
  LARGO_DEL_MOTIVO_DE_LA_CORRECCION,
  LARGO_DEL_NOMBRE_DE_LA_SENAL,
  LARGO_DEL_TITULO_DEL_HALLAZGO,
  MAXIMO_DE_GRAFICOS_ALINEADOS,
  MAXIMO_DE_HALLAZGOS,
  MAXIMO_DE_SENALES_POR_HALLAZGO,
  MODOS_DE_COMPARAR_FOTOS,
  POSES_DE_LAS_FOTOS,
  PuntoDeLaSenalSchema,
} from './informe-de-revision';

const FechaCivilSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const InstanteSchema = z.string().min(1);

/** El área del informe, como la nombra la API (la de la revisión). Antropometría no tiene revisiones en BE. */
export const AreaDelInformeSchema = z.enum(['NUTRITION', 'TRAINING']);
export type AreaDelInforme = z.infer<typeof AreaDelInformeSchema>;

// ─── API-INF-01 ───────────────────────────────────────────────────────────────────────────────
export const DisponibilidadDelInformeResponseSchema = z.strictObject({ data: z.strictObject({ enabled: z.boolean() }) });
export type DisponibilidadDelInformeResponse = z.infer<typeof DisponibilidadDelInformeResponseSchema>;

// ─── El informe leído (con las letras de BE) ──────────────────────────────────────────────────

/** Una señal como la devuelve BE: con su letra, el nombre en `null` si no tiene y, en un punto, el sitio en `null` si no lleva. */
export const SenalLeidaSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('RANGE'), letter: z.string().length(1), start: FechaCivilSchema, end: FechaCivilSchema, label: z.string().max(LARGO_DEL_NOMBRE_DE_LA_SENAL).nullable() }),
  z.strictObject({ kind: z.literal('POINT'), letter: z.string().length(1), at: PuntoDeLaSenalSchema, siteKey: ClaveDeMedidaSchema.nullable(), label: z.string().max(LARGO_DEL_NOMBRE_DE_LA_SENAL).nullable() }),
]);
export type SenalLeida = z.infer<typeof SenalLeidaSchema>;

/** El informe del borrador, con las letras que pone BE (lo que se manda para guardar es `InformeDeRevisionSchema`). */
export const InformeLeidoSchema = z.strictObject({
  findings: z
    .array(
      z.strictObject({
        title: z.string().max(LARGO_DEL_TITULO_DEL_HALLAZGO),
        explanation: z.string().max(LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO),
        evidence: InformeDeRevisionSchema.shape.findings.element.shape.evidence,
        signals: z.array(SenalLeidaSchema).max(MAXIMO_DE_SENALES_POR_HALLAZGO),
      }),
    )
    .max(MAXIMO_DE_HALLAZGOS),
  recap: ConfiguracionDelRecapSchema,
});

// ─── API-INF-02 a 04 · el borrador ────────────────────────────────────────────────────────────

/** La decisión mientras se escribe (RF-INF-12): como la de la revisión, sin exigir nada. Se exige al registrar. */
export const DecisionDelBorradorSchema = z.strictObject({
  result: z.enum(['MAINTAIN', 'ADJUST', 'REPLACE', 'RESCHEDULE_REVIEW', 'CHANGE_OBJECTIVE', 'FINALIZE']).nullable(),
  rationale: z.string().max(4000),
  nextAction: z.strictObject({ description: z.string().max(2000), nextReviewAt: FechaCivilSchema.nullable() }),
});
export type DecisionDelBorrador = z.infer<typeof DecisionDelBorradorSchema>;

export const PeriodoDelInformeSchema = z.strictObject({ start: FechaCivilSchema, end: FechaCivilSchema });

// ─── DL-240 · la instantánea de los gráficos del informe ──────────────────────────────────────────

/**
 * Lo que el profesional vio en cada gráfico el día que registró (o corrigió) el informe: las series ya calculadas, con la
 * fecha de los datos. Se guarda con la versión, así la presentación, el PDF y el recap dibujan al instante con una sola
 * lectura, y el informe, que no se modifica, no cambia de números si después se corrige un registro. Es lo que se vio,
 * no una fuente: el detalle vivo sigue en Analizar.
 */
export const LIMITES_DE_LA_INSTANTANEA = { graficos: 18, seriesPorGrafico: 4, puntosPorSerie: 800, caracteresPorSerie: 8000, tramosDeLoIndicado: 24, caracteresDelRotulo: 120 } as const;
/**
 * Los valores de una serie, uno por día desde el comienzo del período, separados por «;»: vacío, un día que la serie no
 * trae; «n», un día que trae sin dato (no es cero); si no, el número. Va en un texto y no en una lista de pares: la
 * instantánea entera de un informe puede tener miles de días, y como lista cada día eran tres elementos para la cota de
 * `validarCuerpo` (siete mil por cuerpo). Así una serie es un solo valor, y su tope es de caracteres.
 */
export const ValoresDeLaSerieSchema = z
  .string()
  .max(LIMITES_DE_LA_INSTANTANEA.caracteresPorSerie)
  .regex(/^(?:-?\d+(?:\.\d+)?|n)?(?:;(?:-?\d+(?:\.\d+)?|n)?)*$/);
/**
 * DL-244 · lo indicado detrás de una serie, para leer lo registrado contra eso: en Nutrición, la línea del objetivo
 * (`TARGET`, «Objetivo · 1.950 kcal», un escalón por versión del objetivo, con `low` igual a `high`); en Entrenamiento, la
 * franja del rango que planteó el profesional (`RANGE`, «Indicado 8 a 10 rep · v3», una por versión del plan). Es
 * opcional: una instantánea de antes no la trae y se dibuja como entonces.
 */
export const LoIndicadoDeLaSerieSchema = z.strictObject({
  kind: z.enum(['TARGET', 'RANGE']),
  steps: z
    .array(z.strictObject({ start: FechaCivilSchema, end: FechaCivilSchema, low: z.number(), high: z.number(), label: z.string().max(LIMITES_DE_LA_INSTANTANEA.caracteresDelRotulo) }))
    .min(1)
    .max(LIMITES_DE_LA_INSTANTANEA.tramosDeLoIndicado),
});
export type LoIndicadoDeLaSerie = z.infer<typeof LoIndicadoDeLaSerieSchema>;
export const SerieDeLaInstantaneaSchema = z.strictObject({
  metricId: z.string().min(1).max(120),
  label: z.string().max(120),
  unit: z.string().max(40),
  values: ValoresDeLaSerieSchema,
  indicated: LoIndicadoDeLaSerieSchema.optional(),
});
/** Un punto: el día y su valor (`null`, un día sin dato: no es cero). */
export type PuntoDeLaInstantanea = readonly [fecha: string, valor: number | null];
const DIA_MS = 86_400_000;
const diaDelPeriodo = (inicio: string, n: number): string => new Date(Date.parse(`${inicio}T00:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);
const diasDesde = (inicio: string, fecha: string): number => Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / DIA_MS);

/**
 * Los puntos de una serie, como texto (`values`), desde el comienzo del período: hasta su fin y hasta `puntosPorSerie`
 * días. Los números van con hasta tres decimales; lo que no entra en `caracteresPorSerie` se corta por el final.
 */
export function valoresDeLosPuntos(puntos: readonly PuntoDeLaInstantanea[], periodo: { readonly start: string; readonly end: string }): string {
  const dias = Math.min(diasDesde(periodo.start, periodo.end) + 1, LIMITES_DE_LA_INSTANTANEA.puntosPorSerie);
  if (dias <= 0) return '';
  const lugares: string[] = Array.from({ length: dias }, () => '');
  for (const [fecha, valor] of puntos) {
    const n = diasDesde(periodo.start, fecha);
    if (n < 0 || n >= dias) continue;
    lugares[n] = valor === null || !Number.isFinite(valor) || Math.abs(valor) >= 1e12 ? 'n' : String(Math.round(valor * 1000) / 1000);
  }
  while (lugares.length > 0 && lugares[lugares.length - 1] === '') lugares.pop();
  let texto = lugares.join(';');
  if (texto.length > LIMITES_DE_LA_INSTANTANEA.caracteresPorSerie) texto = texto.slice(0, texto.lastIndexOf(';', LIMITES_DE_LA_INSTANTANEA.caracteresPorSerie));
  return texto;
}

/** Los puntos de una serie de la instantánea, desde el comienzo del período y sin pasar su fin. */
export function puntosDeLaSerie(valores: string, periodo: { readonly start: string; readonly end: string }): PuntoDeLaInstantanea[] {
  const dias = diasDesde(periodo.start, periodo.end) + 1;
  if (!valores || dias <= 0) return [];
  return valores
    .split(';')
    .slice(0, dias)
    .flatMap((v, n): PuntoDeLaInstantanea[] => (v === '' ? [] : [[diaDelPeriodo(periodo.start, n), v === 'n' ? null : Number(v)]]));
}
export const GraficoDeLaInstantaneaSchema = z.strictObject({
  /** La clave del gráfico (`claveDelGraficoAdjunto`): así se encuentra el de cada hallazgo. */
  key: z.string().min(1).max(600),
  title: z.string().max(120),
  period: PeriodoDelInformeSchema,
  series: z.array(SerieDeLaInstantaneaSchema).min(1).max(LIMITES_DE_LA_INSTANTANEA.seriesPorGrafico),
});
export type GraficoDeLaInstantanea = z.infer<typeof GraficoDeLaInstantaneaSchema>;
export const InstantaneaDeLosGraficosSchema = z.strictObject({
  /** El día de los datos: el del registro (o la corrección) en la zona de la revisión. */
  dataAsOf: FechaCivilSchema,
  charts: z.array(GraficoDeLaInstantaneaSchema).max(LIMITES_DE_LA_INSTANTANEA.graficos),
});
export type InstantaneaDeLosGraficos = z.infer<typeof InstantaneaDeLosGraficosSchema>;

/**
 * DL-244 · lo indicado de una serie dentro del período del gráfico: cada tramo recortado a él, sin los que quedan afuera
 * ni los que van al revés (`low` mayor que `high`); `undefined` si no queda ninguno.
 */
export function loIndicadoEnElPeriodo(indicado: LoIndicadoDeLaSerie | undefined, periodo: { readonly start: string; readonly end: string }): LoIndicadoDeLaSerie | undefined {
  if (!indicado) return undefined;
  const steps = indicado.steps.flatMap((t) => {
    const start = t.start < periodo.start ? periodo.start : t.start;
    const end = t.end > periodo.end ? periodo.end : t.end;
    return start <= end && Number.isFinite(t.low) && Number.isFinite(t.high) && t.low <= t.high ? [{ ...t, start, end }] : [];
  });
  return steps.length > 0 ? { kind: indicado.kind, steps } : undefined;
}

/** La clave de un gráfico de un hallazgo en la instantánea (la misma que la de los gráficos adjuntos). */
export const claveDelGraficoDelInforme = (graph: GraficoDelEnfoque): string => claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph });

/**
 * Solo lo de los gráficos del informe (sin repetir), o `null` si no queda nada. La manda el navegador del autor («lo que vio
 * el autor»), así que la API controla lo barato: cada gráfico es de un hallazgo, con el mismo período que ese hallazgo, y
 * en un gráfico armado solo van sus propias series; los valores, dentro del período (se vuelven a escribir desde los
 * puntos). Lo demás se descarta.
 */
export function instantaneaDelInforme(informe: InformeDeRevision, instantanea: InstantaneaDeLosGraficos | null | undefined): InstantaneaDeLosGraficos | null {
  if (!instantanea) return null;
  const esperados = new Map<string, { readonly start: string; readonly end: string; readonly series: ReadonlySet<string> | null }>();
  for (const h of informe.findings) {
    if (h.evidence?.kind !== 'CHARTS') continue;
    for (const g of h.evidence.charts) esperados.set(claveDelGraficoDelInforme(g), { start: h.evidence.period.start, end: h.evidence.period.end, series: g.kind === 'CUSTOM' ? new Set(g.series.map((s) => s.metricId)) : null });
  }
  const vistas = new Set<string>();
  const charts = instantanea.charts.flatMap((c) => {
    const e = esperados.get(c.key);
    if (!e || vistas.has(c.key) || c.period.start !== e.start || c.period.end !== e.end) return [];
    const series = c.series
      .filter((s) => e.series === null || e.series.has(s.metricId))
      .map((s) => {
        const { indicated, ...resto } = s;
        const enElPeriodo = loIndicadoEnElPeriodo(indicated, e);
        return { ...resto, values: valoresDeLosPuntos(puntosDeLaSerie(s.values, e), e), ...(enElPeriodo ? { indicated: enElPeriodo } : {}) };
      });
    if (series.length === 0) return [];
    vistas.add(c.key);
    return [{ ...c, series }];
  });
  return charts.length > 0 ? { dataAsOf: instantanea.dataAsOf, charts } : null;
}
/** API-INF-03: lo que se guarda, entero, con la versión que se vio (0 si todavía no hay borrador). */
export const GuardarBorradorDeInformeRequestSchema = z.strictObject({
  expectedVersion: z.number().int().min(0),
  period: PeriodoDelInformeSchema.nullable(),
  report: InformeDeRevisionSchema,
  decision: DecisionDelBorradorSchema.nullable(),
});
export type GuardarBorradorDeInformeRequest = z.infer<typeof GuardarBorradorDeInformeRequestSchema>;

export const BorradorDeInformeSchema = z.strictObject({
  adviseeId: IdOpaco,
  area: AreaDelInformeSchema,
  /** La del último guardado: la que se manda en el siguiente. */
  version: z.number().int().min(1),
  savedAt: InstanteSchema,
  period: PeriodoDelInformeSchema.nullable(),
  report: InformeLeidoSchema,
  decision: DecisionDelBorradorSchema.nullable(),
});
export type BorradorDeInforme = z.infer<typeof BorradorDeInformeSchema>;
/** API-INF-02 y 03. Sin borrador, `null`. */
export const BorradorDeInformeResponseSchema = z.strictObject({ data: BorradorDeInformeSchema.nullable() });
export type BorradorDeInformeResponse = z.infer<typeof BorradorDeInformeResponseSchema>;

/** API-INF-04: descartar el borrador, con la versión que se vio. */
export const DescartarBorradorDeInformeRequestSchema = z.strictObject({ expectedVersion: z.number().int().min(1) });

// ─── API-INF-05 · corregir ────────────────────────────────────────────────────────────────────

export const CorregirInformeRequestSchema = z.strictObject({
  /** El número de la versión vigente que se corrige: si ya hay otra más nueva, 409. */
  expectedVersion: z.number().int().min(1),
  reason: z.string().trim().min(1).max(LARGO_DEL_MOTIVO_DE_LA_CORRECCION),
  report: InformeDeRevisionSchema,
  /** DL-240: la instantánea de los gráficos de la versión nueva. Sin ella, la de la anterior para los mismos gráficos. */
  chartData: InstantaneaDeLosGraficosSchema.optional(),
});
export type CorregirInformeRequest = z.infer<typeof CorregirInformeRequestSchema>;

// ─── API-INF-05, 06 y 07 · el informe registrado, listo para dibujar ──────────────────────────

/** Si se puede mostrar con el acceso de hoy (RN-INF-04). Lo que no, se dibuja «no disponible»: nunca otro dato en su lugar. */
export const DisponibilidadDeLaEvidenciaSchema = z.enum(['AVAILABLE', 'UNAVAILABLE']);

const TomaLeidaSchema = z.strictObject({
  takeId: IdOpaco,
  /** La fecha de la toma, o `null` si no se puede ver. */
  date: FechaCivilSchema.nullable(),
  availability: DisponibilidadDeLaEvidenciaSchema,
});
const ValorDeLaMedidaSchema = z.strictObject({ value: z.number(), unit: z.string() }).nullable();

/** Una foto de un chequeo: disponible (con su ruta firmada de vida corta), retirada por la persona o no disponible. */
const FotoLeidaSchema = z.strictObject({
  checkId: IdOpaco,
  date: FechaCivilSchema.nullable(),
  state: z.enum(['AVAILABLE', 'WITHDRAWN', 'UNAVAILABLE']),
  /** Ruta firmada de vida corta (RNF-INF-05); solo si está disponible. */
  imagePath: z.string().nullable(),
});

export const EvidenciaLeidaSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('CHARTS'),
    period: PeriodoDelInformeSchema,
    /** Cada gráfico con lo que lo define: el cliente lee sus datos con las operaciones de Analizar, con su propio acceso. */
    charts: z.array(z.strictObject({ graph: GraficoDelEnfoqueSchema, availability: DisponibilidadDeLaEvidenciaSchema })).min(1).max(MAXIMO_DE_GRAFICOS_ALINEADOS),
  }),
  z.strictObject({
    kind: z.literal('FIGURE'),
    currentTake: TomaLeidaSchema,
    comparedTake: TomaLeidaSchema,
    /** Cada medida elegida, con su valor vigente en cada toma (sin las anuladas; con la última corrección). */
    measures: z.array(z.strictObject({ key: ClaveDeMedidaSchema, current: ValorDeLaMedidaSchema, compared: ValorDeLaMedidaSchema })),
  }),
  z.strictObject({
    kind: z.literal('PHOTOS'),
    pose: z.enum(POSES_DE_LAS_FOTOS),
    mode: z.enum(MODOS_DE_COMPARAR_FOTOS),
    checkA: FotoLeidaSchema,
    checkB: FotoLeidaSchema,
  }),
]);
export type EvidenciaLeida = z.infer<typeof EvidenciaLeidaSchema>;

export const HallazgoLeidoSchema = z.strictObject({
  number: z.number().int().min(1),
  title: z.string(),
  explanation: z.string(),
  evidence: EvidenciaLeidaSchema,
  signals: z.array(SenalLeidaSchema),
});
export type HallazgoLeido = z.infer<typeof HallazgoLeidoSchema>;

const DireccionDelDatoSchema = z.enum(DIRECCIONES_DEL_DATO);
const SerieDeFuerzaSchema = z.strictObject({
  date: FechaCivilSchema,
  load: z.number(),
  unit: z.enum(['kg', 'lb']),
  /** `null` si las repeticiones no se escribieron (no son 0). */
  repetitions: z.number().int().nullable(),
  /** Epley, con hasta 10 repeticiones; si no, `null`. */
  estimated1rm: z.number().nullable(),
});

/**
 * Las pantallas de progreso del recap, calculadas con lo de hoy del período guardado y con su dirección contra el objetivo
 * (RD-05). `achievement` es si se ofrece como logro: solo lo que va a favor. Cada una `null` si el profesional no la marcó;
 * «no disponible» si con el acceso de hoy no se puede ver. El progreso físico también, sin medidas, si en el período no hay
 * dos tomas: la pantalla no se ofrece.
 */
export const ProgresoLeidoSchema = z.strictObject({
  physical: z
    .strictObject({
      availability: DisponibilidadDeLaEvidenciaSchema,
      against: z.enum(['PREVIOUS', 'FIRST']),
      currentTake: TomaLeidaSchema.nullable(),
      comparedTake: TomaLeidaSchema.nullable(),
      measures: z.array(
        z.strictObject({
          key: ClaveDeMedidaSchema,
          desired: z.enum(DIRECCIONES_BUSCADAS),
          current: ValorDeLaMedidaSchema,
          compared: ValorDeLaMedidaSchema,
          /** Ahora menos antes, en la misma unidad; `null` si falta uno o las unidades no coinciden. */
          difference: z.number().nullable(),
          direction: DireccionDelDatoSchema,
          achievement: z.boolean(),
        }),
      ),
    })
    .nullable(),
  strength: z
    .strictObject({
      availability: DisponibilidadDeLaEvidenciaSchema,
      metric: z.enum(['LOAD', 'ESTIMATED_1RM']),
      exercises: z.array(
        z.strictObject({
          exerciseId: IdOpaco,
          name: z.string().nullable(),
          /** La mejor serie de la primera y de la última sesión del período con ese ejercicio. */
          first: SerieDeFuerzaSchema.nullable(),
          last: SerieDeFuerzaSchema.nullable(),
          difference: z.number().nullable(),
          direction: DireccionDelDatoSchema,
          achievement: z.boolean(),
        }),
      ),
    })
    .nullable(),
  consistency: z
    .strictObject({
      availability: DisponibilidadDeLaEvidenciaSchema,
      unit: z.enum(['SESSIONS', 'DAYS']),
      /** Lo registrado y su base: «5 de 11 días», «4 de 5 sesiones de la agenda». Hasta hoy, nunca días que no llegaron. */
      count: z.number().int().min(0),
      base: z.number().int().min(0),
      /** Lo mismo en el período anterior del mismo largo, para la dirección; `null` si no hay. */
      previous: z.strictObject({ count: z.number().int().min(0), base: z.number().int().min(0) }).nullable(),
      direction: DireccionDelDatoSchema,
      achievement: z.boolean(),
    })
    .nullable(),
});
export type ProgresoLeido = z.infer<typeof ProgresoLeidoSchema>;

export const InformeParaLasSalidasSchema = z.strictObject({
  reviewId: IdOpaco,
  area: AreaDelInformeSchema,
  adviseeId: IdOpaco,
  version: z.strictObject({
    number: z.number().int().min(1),
    recordedAt: InstanteSchema,
    /** El motivo de la corrección; `null` en la primera. */
    reason: z.string().nullable(),
    /** La versión que corrige; `null` en la primera. */
    previousNumber: z.number().int().min(1).nullable(),
  }),
  period: z.strictObject({ start: FechaCivilSchema, end: FechaCivilSchema, timeZone: z.string() }),
  /** La firma del PDF (RF-INF-16): el nombre profesional, el área y la matrícula si está cargada. */
  author: z.strictObject({ name: z.string(), license: z.string().nullable() }),
  decision: z.strictObject({
    result: z.enum(['MAINTAIN', 'ADJUST', 'REPLACE', 'RESCHEDULE_REVIEW', 'CHANGE_OBJECTIVE', 'FINALIZE']),
    rationale: z.string(),
    nextAction: z.strictObject({ description: z.string(), nextReviewAt: FechaCivilSchema.nullable() }),
  }),
  findings: z.array(HallazgoLeidoSchema).min(1).max(MAXIMO_DE_HALLAZGOS),
  /** Lo que eligió el profesional para el recap: el formato, las pantallas, las frases, las fotos, las medidas y el progreso. */
  recap: ConfiguracionDelRecapSchema,
  /** Las pantallas de progreso marcadas, ya calculadas (RD-05). */
  progress: ProgresoLeidoSchema,
  /** La fecha de los datos (RF-INF-16): hoy, en la zona del informe. Lo que se dibuja es lo de hoy del período guardado. */
  dataAsOf: FechaCivilSchema,
  /**
   * DL-240: la instantánea de los gráficos de esta versión, si se guardó. Va al profesional (API-INF-05 y 06) y, desde DL-253,
   * a la persona (API-INF-07): son sus registros, como los miró su profesional. Las APK desde la 0.40 ya la aceptan.
   */
  chartData: InstantaneaDeLosGraficosSchema.nullable().optional(),
  /**
   * DL-245: con qué figura se dibuja la silueta de las tomas, si el informe tiene una figura: el sexo que la persona declaró
   * para los cálculos (DL-208) o, si no contestó, el de las ecuaciones de esas tomas; `null` con «Prefiero no decirlo» o si
   * no se sabe (la elige el profesional). Solo API-INF-05 y 06: la app de la persona ya sabe con qué figura se dibuja.
   */
  figure: z.enum(['HOMBRE', 'MUJER']).nullable().optional(),
});
export type InformeParaLasSalidas = z.infer<typeof InformeParaLasSalidasSchema>;
export const InformeParaLasSalidasResponseSchema = z.strictObject({ data: InformeParaLasSalidasSchema });
export type InformeParaLasSalidasResponse = z.infer<typeof InformeParaLasSalidasResponseSchema>;

/** El informe en la revisión (API-NUT-19, API-TRN-23 y las de la persona con `review-report-1`): solo dónde leerlo. */
export const ReferenciaAlInformeSchema = z.strictObject({ version: z.number().int().min(1), recordedAt: InstanteSchema, findings: z.number().int().min(1).max(MAXIMO_DE_HALLAZGOS) });
export type ReferenciaAlInforme = z.infer<typeof ReferenciaAlInformeSchema>;
