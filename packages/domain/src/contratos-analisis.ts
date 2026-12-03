/**
 * Contratos del entorno profesional de seguimiento (WP-DASHBOARD-PROFESIONAL; encargo de Dirección del 2026-10-08):
 * - API-DSH-04 — línea de tiempo longitudinal (09 v0.11 §16; DL-127);
 * - API-PRJ-01 — proyección profunda (09 v0.11 §18-§23; DL-126);
 * - API-VAN-01 a 04 — vistas de análisis guardadas, familia propia de BE (DL-128).
 *
 * Reglas que la forma protege (y que serían fáciles de romper sin darse cuenta):
 * - **Lo desconocido no es cero.** Un valor que falta es `null` con su motivo; no hay campo donde poner un cero
 *   inventado, un valor interpolado ni uno arrastrado (09 v0.11 §11 y §22; B10-08 §3).
 * - **Ocurrió y registrado son independientes** (T-06-24; 09 v0.11 §16). Un hecho que solo tiene fecha lleva
 *   `occurredDate` y `occurredAt: null`: no se inventa una hora, y `recordedAt` nunca rellena la ocurrencia.
 * - **Ningún puntaje.** No existe `score`, `compliance`, `adherence` ni un juicio por color: los campos describen datos,
 *   no a la persona (09 v0.11 §15; B10-08 §10).
 * - **La vista parcial es un aviso único** (`partialView`), sin nombrar lo que no se ve (B10-08 §8.4).
 * - **Una vista guardada es configuración**, nunca datos de salud ni un permiso: cada lectura vuelve a pasar por el PDP.
 */
import { z } from 'zod';
import { Instante, IdOpaco } from './contratos';
import { FechaLocalSchema, ZonaHorariaSchema } from './contratos-nutricion';
import { TokenDeVersionSchema } from './contratos-vinculo';
import { ResultadoDeEstimacionDeFuerzaBaseSchema } from './contratos-fuerza';
import { CondicionDeSesionApiSchema, DiaDeLaSemanaSchema, IdDeNodoSchema } from './contratos-entrenamiento';
import { GrupoMuscularSchema } from './clasificacion-de-ejercicios';
import { MAXIMO_DE_METRICAS } from './metricas-del-analisis';

// ─── Comunes ────────────────────────────────────────────────────────────────────────────────────

/** La taxonomía cerrada del 09 (v0.11 §18): ocho claves, ninguna extra (11A TEST-PRJ-001). */
export const CLAVES_DE_PROYECCION = [
  'TRAINING_VOLUME_BY_EXERCISE',
  'TRAINING_VOLUME_BY_MUSCLE_ZONE',
  'TRAINING_EFFECTIVE_VS_TOTAL_VOLUME',
  'TRAINING_PROGRESSION_BY_EXERCISE',
  'TRAINING_PERSONAL_RECORDS',
  'TRAINING_WORK_DISTRIBUTION_BY_MUSCLE_ZONE',
  'ANTHROPOMETRY_LONGITUDINAL',
  'NUTRITION_PRESCRIBED_VS_RECORDED',
] as const;
/**
 * Las claves que BE suma a la taxonomía del 09, cada una con su DL: la estimación de fuerza por ejercicio con Epley v1
 * (ED-74 de WP-EDITORES-PROFESIONAL; DL-171). Es otra clave, y no TRAINING_PERSONAL_RECORDS: una estimación no es una
 * marca observada (B10-08). Solo la lee el profesional, como las demás.
 *
 * DL-217 (Vista general de la ficha, 2026-12-03): lo indicado y lo registrado de Entrenamiento, el par de
 * NUTRITION_PRESCRIBED_VS_RECORDED: las fechas previstas por la agenda de cada versión, las sesiones registradas con la
 * fecha prevista que resuelven, y las series por zona muscular del plan vigente y de lo registrado. Cuenta series y
 * sesiones; no es TRAINING_VOLUME_BY_MUSCLE_ZONE ni TRAINING_WORK_DISTRIBUTION_BY_MUSCLE_ZONE, que siguen sin
 * especificación.
 */
export const CLAVES_DE_PROYECCION_DE_BE = ['TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE', 'TRAINING_PRESCRIBED_VS_RECORDED'] as const;
export const ClaveDeProyeccionSchema = z.enum([...CLAVES_DE_PROYECCION, ...CLAVES_DE_PROYECCION_DE_BE]);
export type ClaveDeProyeccion = z.infer<typeof ClaveDeProyeccionSchema>;

/** Las tres claves con una derivación definida en BE (DL-126). Las otras cinco responden `INSUFFICIENT_INFORMATION`. */
export const PROYECCIONES_DERIVADAS = ['NUTRITION_PRESCRIBED_VS_RECORDED', 'TRAINING_PROGRESSION_BY_EXERCISE', 'ANTHROPOMETRY_LONGITUDINAL'] as const satisfies readonly ClaveDeProyeccion[];

/** Estados longitudinales del 09 (v0.11 §22). `NO_DATA` nunca se representa como cero. */
export const EstadoLongitudinalSchema = z.enum(['AVAILABLE', 'NO_DATA', 'NOT_COMPARABLE', 'INSUFFICIENT_INFORMATION', 'NOT_AVAILABLE_TO_VIEW']);
export type EstadoLongitudinal = z.infer<typeof EstadoLongitudinalSchema>;

/** Los dominios del entorno profesional, con el nombre del 09 (v0.11 §16: `domain: "ANTHROPOMETRY"`). */
export const DominioDeAnalisisSchema = z.enum(['NUTRITION', 'TRAINING', 'ANTHROPOMETRY']);
export type DominioDeAnalisis = z.infer<typeof DominioDeAnalisisSchema>;

/** El período en fechas civiles del asesorado, inclusive, con su zona. */
export const PeriodoCivilSchema = z.strictObject({ start: FechaLocalSchema, end: FechaLocalSchema, timeZone: ZonaHorariaSchema });
export type PeriodoCivil = z.infer<typeof PeriodoCivilSchema>;

/** De qué registro sale un dato: lo que abre «Abrir registro». Es un identificador opaco, nunca texto clínico. */
export const TipoDeOrigenSchema = z.enum([
  'MEAL_RECORD',
  'NUTRITION_PLAN_VERSION',
  'NUTRITION_OBJECTIVE_VERSION',
  'NUTRITION_REVIEW',
  'TRAINING_EXECUTION',
  'TRAINING_PLAN_VERSION',
  'TRAINING_OBJECTIVE_VERSION',
  'TRAINING_REVIEW',
  'ANTHROPOMETRIC_EVALUATION',
  'ANTHROPOMETRIC_MEASUREMENT',
  'CALCULATION_RUN',
  'FOLLOW_UP_PROCESS',
  /** DL-140: una nota de coordinación entre los profesionales de la persona (RF-057; UC-E07). */
  'COORDINATION_NOTE',
  /** DL-165 D-8: una Solicitud de formulario; «Abrir registro» lleva a la solicitud, en Información. */
  'FORM_REQUEST',
]);
export type TipoDeOrigen = z.infer<typeof TipoDeOrigenSchema>;
export const OrigenDeDatoSchema = z.strictObject({ type: TipoDeOrigenSchema, id: IdOpaco });
export type OrigenDeDato = z.infer<typeof OrigenDeDatoSchema>;

/** Una línea factual («Repeticiones: 8», «Objetivo: 8 a 10»). Nunca un juicio. */
export const DetalleFactualSchema = z.strictObject({ label: z.string().min(1), value: z.string() });

// ─── Series de una métrica (resultado común de las proyecciones derivadas) ──────────────────────

/**
 * Calidad de un punto:
 * - `COMPLETE`: todo lo que el punto declara sumar o medir está. En nutrición quiere decir que cada registro tiene sus
 *   cantidades y que no se sabe de ninguna comida del plan sin registro: **no** que el día esté completo ni que la
 *   persona haya comido exactamente eso. Si las comidas del plan de ese día no se pueden conocer, lo dice
 *   `coverage.planMeals`, y la palabra en pantalla también (DL-153);
 * - `PARTIAL`: es un **subtotal de lo registrado** (falta algún dato: registros sin cantidades, un nutriente sin dato o,
 *   desde DL-153, una comida del plan sin ningún registro);
 * - `UNKNOWN`: hay registros, pero ningún valor conocido para esta métrica (`value: null`).
 */
export const CalidadDePuntoSchema = z.enum(['COMPLETE', 'PARTIAL', 'UNKNOWN']);
export type CalidadDePunto = z.infer<typeof CalidadDePuntoSchema>;

export const GranoSchema = z.enum(['ORIGINAL', 'DAY', 'WEEK']);
export type Grano = z.infer<typeof GranoSchema>;

export const EscalaSchema = z.enum(['RATIO', 'INTERVAL', 'ORDINAL', 'COUNT']);
export type Escala = z.infer<typeof EscalaSchema>;

/** Cómo se resume un balde (día o semana). `NONE`: cada punto es una observación, sin agregar. */
export const AgregacionSchema = z.enum(['NONE', 'SUM_OF_KNOWN', 'MEAN_OF_DAYS_WITH_DATA', 'COUNT', 'SUM']);
export type Agregacion = z.infer<typeof AgregacionSchema>;

/** Lo que falta en un punto, por motivo y cuántas veces (por ejemplo, «2 registros sin cantidades»). */
export const FaltanteDelPuntoSchema = z.strictObject({ reason: z.string().min(1), count: z.number().int().positive() });

/**
 * Las comidas del plan detrás de un valor de nutrición (extensión de BE, DL-153; encargo del 2026-10-23): cuántas indicaba
 * el plan en los días en que se pueden conocer y cómo quedó cada una. Es el criterio de la pestaña Registros
 * (`construirContraste`, API-NUT-17): el plan que regía ese día y su día tipo, el que usó la persona al registrar o el
 * único del plan.
 * - Si no había un plan vigente, o el plan tiene más de un día tipo y ese día no hay registros del plan que digan cuál,
 *   las comidas esperadas **no se conocen y no se inventan**: el día va en `daysUndetermined`, con su motivo.
 * - Cada comida conocida está en un solo estado: con la opción del plan registrada, con una comida diferente registrada
 *   en ella, o sin ningún registro. Las tres suman `expected`.
 * - Es una cuenta, no un cumplimiento: una comida sin registro es un dato que falta, nunca un cero ni un incumplimiento.
 */
export const ComidasDelPlanSchema = z.strictObject({
  /** Días con registros en los que se conocen las comidas del plan (en un punto diario, 0 o 1). */
  daysKnown: z.number().int().nonnegative(),
  /** Días con registros en los que no se pueden conocer, por motivo. */
  daysUndetermined: z.array(z.strictObject({ reason: z.enum(['NO_ACTIVE_PLAN', 'DAY_TYPE_NOT_RECORDED']), days: z.number().int().positive() })),
  /** Las comidas que indicaba el plan en los días conocidos. */
  expected: z.number().int().nonnegative(),
  withPlanOption: z.number().int().nonnegative(),
  withDifferentMeal: z.number().int().nonnegative(),
  withoutRecord: z.number().int().nonnegative(),
});
export type ComidasDelPlan = z.infer<typeof ComidasDelPlanSchema>;

/** La cobertura que sostiene un punto de nutrición: qué se registró, con qué cantidades y qué comidas del plan tienen registro. */
export const CoberturaDelPuntoSchema = z.strictObject({
  records: z.number().int().nonnegative(),
  recordsWithQuantities: z.number().int().nonnegative(),
  recordsWithoutQuantities: z.number().int().nonnegative(),
  /** En el grano semanal: los días con al menos un valor conocido, y los días del balde que caen en el período. */
  daysWithData: z.number().int().nonnegative().nullable(),
  daysInBucket: z.number().int().positive().nullable(),
  /** Extensión de BE (DL-153): las comidas del plan de los días del punto. Solo la lee el website (API-PRJ-01). */
  planMeals: ComidasDelPlanSchema,
});
export type CoberturaDelPunto = z.infer<typeof CoberturaDelPuntoSchema>;

/**
 * La naturaleza de un método del catálogo, desde la categoría de su ficha (DL-111): `INDEX` (un índice sobre medidas,
 * como el IMC), `SKINFOLD_SUM` (una suma de pliegues medidos), `ESTIMATE` (una ecuación de predicción de grasa corporal o
 * de masas: una estimación), `SOMATOTYPE_RATING` (un componente del somatotipo, una calificación) o `UNSPECIFIED` cuando
 * el catálogo no lo dice: entonces se presenta como «calculado por un método», sin afirmar ni negar que estime.
 */
export const NaturalezaDelMetodoSchema = z.enum(['INDEX', 'SKINFOLD_SUM', 'ESTIMATE', 'SOMATOTYPE_RATING', 'UNSPECIFIED']);
export type NaturalezaDelMetodo = z.infer<typeof NaturalezaDelMetodoSchema>;

/** El método de un valor calculado. `name` es `null` si BE no conoce esa versión: se dice sin inventarle un nombre. */
export const MetodoDelPuntoSchema = z.strictObject({ methodVersionId: IdOpaco, name: z.string().nullable(), nature: NaturalezaDelMetodoSchema });
export type MetodoDelPunto = z.infer<typeof MetodoDelPuntoSchema>;

export const PuntoAnaliticoSchema = z.strictObject({
  /** Identificador estable del punto dentro de la serie: sirve para elegirlo y volver a él. */
  pointId: z.string().min(1),
  /** La fecha civil del punto (para la semana, el lunes de esa semana). */
  date: FechaLocalSchema,
  /** El último día del balde semanal; `null` en los otros granos. */
  dateEnd: FechaLocalSchema.nullable(),
  /** La hora del hecho, cuando el grano es el original y el hecho la tiene. Nunca se inventa. */
  at: Instante.nullable(),
  value: z.number().finite().nullable(),
  quality: CalidadDePuntoSchema,
  /** Cuántas observaciones sostienen el punto (registros, series o tomas). */
  n: z.number().int().nonnegative(),
  /** Tramo de la línea: dos puntos seguidos se unen solo si comparten tramo (huecos y cambios de método cortan). */
  segment: z.string().min(1),
  /** El valor vigente viene de una corrección o rectificación (se cuenta una sola vez). */
  corrected: z.boolean(),
  /** El balde no está completo dentro del período (una semana partida, o el día de hoy). */
  partialBucket: z.boolean(),
  /**
   * De dónde sale el valor, en antropometría: medido, reportado por la persona o calculado por un método. La frontera no
   * se borra (04:1090): el gráfico, la lectura, la tabla y la exportación la dicen. `null` en nutrición y entrenamiento,
   * donde no aplica.
   */
  dataClass: z.enum(['MEASURED', 'REPORTED', 'DERIVED']).nullable(),
  /**
   * El método que produjo un valor calculado, con su naturaleza: calculado no es siempre estimado (el IMC es un índice;
   * una ecuación de grasa corporal sí estima). `null` si el valor no es calculado.
   */
  method: MetodoDelPuntoSchema.nullable(),
  /**
   * Las versiones del plan que ejecutan los registros del punto (el día, la sesión o la semana): la referencia histórica
   * de cada registro, que no se reatribuye cuando cambia la versión vigente. Vacío en antropometría, que no ejecuta un plan.
   */
  planVersionIds: z.array(IdOpaco),
  coverage: CoberturaDelPuntoSchema.nullable(),
  missing: z.array(FaltanteDelPuntoSchema),
  detail: z.array(DetalleFactualSchema),
  sources: z.array(OrigenDeDatoSchema).max(60),
  /** Hay más registros detrás del punto que los listados en `sources`. */
  sourcesTruncated: z.boolean(),
});
export type PuntoAnalitico = z.infer<typeof PuntoAnaliticoSchema>;

/** Un tramo sin observaciones, nombrado como tal (09 v0.11 §11): un rango, no una fila con un valor vacío. */
export const HuecoAnaliticoSchema = z.strictObject({ from: FechaLocalSchema, to: FechaLocalSchema, days: z.number().int().positive(), state: z.literal('NO_DATA') });

export const TramoAnaliticoSchema = z.strictObject({
  segment: z.string().min(1),
  /** Qué hace comparables a los puntos del tramo (protocolo y método, unidad, versión del plan). */
  label: z.string(),
  /** Por qué empieza un tramo nuevo; `null` para el primero o cuando solo lo corta un hueco. */
  breakReason: z.string().nullable(),
});

export const SerieAnaliticaSchema = z.strictObject({
  metricId: z.string().min(1),
  label: z.string().min(1),
  unit: z.string().min(1),
  scale: EscalaSchema,
  grain: GranoSchema,
  aggregation: AgregacionSchema,
  points: z.array(PuntoAnaliticoSchema),
  gaps: z.array(HuecoAnaliticoSchema),
  segments: z.array(TramoAnaliticoSchema),
  /** Límites de interpretación de esta serie, dichos en la respuesta. */
  notes: z.array(z.string()),
});
export type SerieAnalitica = z.infer<typeof SerieAnaliticaSchema>;

/** Una banda de vigencia de un plan: contexto temporal, **no** «plan cumplido». */
export const VigenciaDePlanSchema = z.strictObject({
  domain: DominioDeAnalisisSchema,
  planVersionId: IdOpaco,
  /** «v2», según el orden de activación de las versiones del plan. */
  label: z.string(),
  activatedAt: Instante,
  from: FechaLocalSchema,
  /**
   * El día del corte: la activación de la sucesora o el cierre del seguimiento (06:4297), lo primero. Ese día ya rige la
   * siguiente, así que dos bandas pueden compartirlo. `null` si sigue vigente.
   */
  to: FechaLocalSchema.nullable(),
  /**
   * Extensión aditiva (WP-DASHBOARD-COMPRENSION): el instante del corte y su motivo. Con dos activaciones el mismo día, el
   * instante separa las etapas sin contar dos veces el día del corte. `null` si sigue vigente.
   */
  endedAt: Instante.nullable(),
  endReason: z.enum(['SUCCESSOR_ACTIVATED', 'FOLLOW_UP_CLOSED']).nullable(),
});
export type VigenciaDePlan = z.infer<typeof VigenciaDePlanSchema>;

// ─── API-PRJ-01 · resultados por clave ──────────────────────────────────────────────────────────

export const MetricaNutricionalSchema = z.enum(['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT', 'FIBER', 'RECORDS']);
export type MetricaNutricional = z.infer<typeof MetricaNutricionalSchema>;

/** Una versión del objetivo nutricional con su requerimiento energético: un escalón, no una curva continua. */
export const EscalonDeRequerimientoSchema = z.strictObject({
  objectiveVersionId: IdOpaco,
  from: FechaLocalSchema,
  to: FechaLocalSchema.nullable(),
  value: z.number().positive().finite(),
  unit: z.literal('kcal/day'),
});

/**
 * WP-NUTRICION-COMPARACION (DL-158): el **objetivo del profesional** para la métrica, un escalón por versión. `amount` es lo
 * que se dibuja (kcal o g por día); un macro que el objetivo expresa como proporción de las calorías trae `energyShare`
 * y `amount: null`: BE no lo convierte a gramos.
 */
export const EscalonDelObjetivoSchema = z.strictObject({
  objectiveVersionId: IdOpaco,
  from: FechaLocalSchema,
  to: FechaLocalSchema.nullable(),
  amount: z.strictObject({ value: z.number().nonnegative().finite(), unit: z.enum(['kcal/day', 'g/day']) }).nullable(),
  energyShare: z.number().nonnegative().finite().nullable(),
});
export type EscalonDelObjetivoApi = z.infer<typeof EscalonDelObjetivoSchema>;

/** Por qué un día no tiene «Indicado en el plan» (el dominio: `MotivoSinIndicadoDelDia`). */
export const MotivoSinIndicadoDelDiaSchema = z.enum(['NO_ACTIVE_PLAN', 'PLAN_VERSION_CHANGED', 'DAY_TYPE_UNKNOWN', 'NO_MEALS', 'SEVERAL_OPTIONS', 'EXCHANGE_PORTIONS', 'NUTRIENT_DATA_MISSING']);

/**
 * DL-158: lo **indicado en el plan** de un día, en la unidad de la métrica, solo si el plan no deja elegir (una versión, el
 * día tipo conocido y una sola opción por comida). Si no, el motivo; con `SEVERAL_OPTIONS`, qué comidas y cuántas opciones.
 */
export const IndicadoDelDiaSchema = z.discriminatedUnion('state', [
  z.strictObject({ date: FechaLocalSchema, state: z.literal('DETERMINED'), value: z.number().nonnegative().finite(), planVersionId: IdOpaco, dayTypeId: IdOpaco, dayType: z.string() }),
  z.strictObject({
    date: FechaLocalSchema,
    state: z.literal('UNDETERMINED'),
    reason: MotivoSinIndicadoDelDiaSchema,
    planVersionId: IdOpaco.nullable(),
    mealsWithSeveralOptions: z.array(z.strictObject({ meal: z.string(), options: z.number().int().nonnegative() })),
  }),
]);
export type IndicadoDelDiaApi = z.infer<typeof IndicadoDelDiaSchema>;

/** DL-158: lo indicado de la opción registrada en una comida, con la versión que cita el registro, o por qué no hay. */
export const IndicadoDeLaComidaSchema = z.discriminatedUnion('state', [
  z.strictObject({ recordId: IdOpaco, state: z.literal('DETERMINED'), value: z.number().nonnegative().finite(), planVersionId: IdOpaco }),
  z.strictObject({ recordId: IdOpaco, state: z.literal('UNDETERMINED'), reason: z.enum(['DIFFERENT_MEAL', 'OPTION_NOT_FOUND', 'NUTRIENT_DATA_MISSING']), planVersionId: IdOpaco }),
]);
export type IndicadoDeLaComidaApi = z.infer<typeof IndicadoDeLaComidaSchema>;

export const ResultadoDeProyeccionNutricionalSchema = z.strictObject({
  kind: z.literal('NUTRITION_PRESCRIBED_VS_RECORDED'),
  metric: MetricaNutricionalSchema,
  /** Lo **registrado**: subtotales de lo conocido, con su cobertura. Nunca «consumo total». */
  recorded: SerieAnaliticaSchema,
  prescribed: z.strictObject({
    /** El requerimiento energético de cada versión del objetivo vigente en el período (solo para la energía). */
    energyRequirement: z.array(EscalonDeRequerimientoSchema),
    /** Por qué lo previsto de las opciones no se suma como un objetivo diario (alternativas por comida). */
    note: z.string(),
    /** DL-158: el objetivo del profesional para esta métrica (también los macros), un escalón por versión. */
    objectiveSteps: z.array(EscalonDelObjetivoSchema),
    /** DL-158: lo indicado en el plan, por día (cada día del período) y por comida registrada (cada registro efectivo). */
    planned: z.strictObject({ days: z.array(IndicadoDelDiaSchema), meals: z.array(IndicadoDeLaComidaSchema) }),
  }),
  coverage: z.strictObject({
    daysInPeriod: z.number().int().positive(),
    daysWithRecords: z.number().int().nonnegative(),
    records: z.number().int().nonnegative(),
    recordsWithQuantities: z.number().int().nonnegative(),
    recordsWithoutQuantities: z.number().int().nonnegative(),
    /** Comidas diferentes sin cantidades: texto o foto, sin calorías ni macros inventados. */
    differentMealsWithoutQuantities: z.number().int().nonnegative(),
    /** Registros anulados por el titular: siguen en el historial y quedan fuera del agregado. */
    annulledExcluded: z.number().int().nonnegative(),
    /** Registros cuyo valor vigente es una rectificación: cuentan una sola vez, en su versión efectiva. */
    rectifiedCountedOnce: z.number().int().nonnegative(),
    /**
     * Extensión de BE (DL-153): las comidas del plan de los días con registros del período, **sin el día de hoy**, que
     * sigue en curso (todavía se puede registrar).
     */
    planMeals: ComidasDelPlanSchema,
  }),
  planVersions: z.array(VigenciaDePlanSchema),
  /**
   * DL-221 (extensión aditiva): solo con `grain=MEAL`, lo registrado y lo indicado **por comida del plan** (la del
   * registro), como media por día de los días con valor y con cuántos días la sostienen, sin el día de hoy. Lo registrado
   * de un día de una comida entra solo si todos sus registros tienen el dato; lo indicado es el de la opción registrada.
   * Nunca se restan. Con `grain=MEAL`, `recorded` es la serie por día.
   */
  recordedByMeal: z
    .strictObject({
      meals: z.array(
        z.strictObject({
          meal: z.string().min(1),
          recorded: z.strictObject({ value: z.number().nonnegative().finite().nullable(), days: z.number().int().nonnegative(), daysWithoutValue: z.number().int().nonnegative() }),
          planned: z.strictObject({ value: z.number().nonnegative().finite().nullable(), days: z.number().int().nonnegative() }),
        }),
      ),
      /** Registros fuera de toda comida del plan (una comida diferente suelta): no se reparten. */
      outsideMeals: z.number().int().nonnegative(),
    })
    .optional(),
});
export type ResultadoDeProyeccionNutricional = z.infer<typeof ResultadoDeProyeccionNutricionalSchema>;

export const MetricaDeEntrenamientoSchema = z.enum(['LOAD', 'REPETITIONS', 'RIR', 'SETS_RECORDED']);
export type MetricaDeEntrenamiento = z.infer<typeof MetricaDeEntrenamientoSchema>;

/** Un ejercicio del período, por identidad (`e:<exerciseId>`, o `v:<versionId>` si no se conoce su ejercicio). */
export const EjercicioDelPeriodoSchema = z.strictObject({
  exerciseKey: z.string().regex(/^[ev]:[0-9a-fA-F-]{36}$/),
  name: z.string(),
  otherNames: z.array(z.string()),
  homonym: z.boolean(),
  /** Sesiones registradas del período en las que aparece. */
  sessions: z.number().int().nonnegative(),
  /** Los números de serie planificados o registrados de este ejercicio. */
  setNumbers: z.array(z.number().int().positive()),
  /** Las unidades de carga registradas: kg y lb nunca se mezclan en una misma serie. */
  loadUnits: z.array(z.enum(['kg', 'lb'])),
  lastDate: FechaLocalSchema.nullable(),
});
export type EjercicioDelPeriodo = z.infer<typeof EjercicioDelPeriodoSchema>;

export const ResultadoDeProyeccionDeEntrenamientoSchema = z.strictObject({
  kind: z.literal('TRAINING_PROGRESSION_BY_EXERCISE'),
  /** Los ejercicios con sesiones registradas en el período (para el selector), siempre presentes. */
  exercises: z.array(EjercicioDelPeriodoSchema),
  /** La serie pedida (`exerciseId` y `metric`); `null` si no se pidió un ejercicio. */
  progression: z
    .strictObject({
      exerciseKey: z.string(),
      metric: MetricaDeEntrenamientoSchema,
      /** El número de serie comparado entre sesiones; `null` para el conteo de series registradas. */
      setIndex: z.number().int().positive().nullable(),
      unit: z.enum(['kg', 'lb']).nullable(),
      series: SerieAnaliticaSchema,
    })
    .nullable(),
  planVersions: z.array(VigenciaDePlanSchema),
});
export type ResultadoDeProyeccionDeEntrenamiento = z.infer<typeof ResultadoDeProyeccionDeEntrenamientoSchema>;

export const MetricaAntropometricaDisponibleSchema = z.strictObject({
  metricCode: z.string().min(1),
  name: z.string(),
  observations: z.number().int().nonnegative(),
  units: z.array(z.string()),
  /**
   * Extensión aditiva (WP-DASHBOARD-COMPRENSION): cuántos grupos de comparabilidad (protocolo, método y unidad) tiene la
   * métrica en el período. Más de uno es un cambio de comparabilidad: la serie se corta donde cambia.
   */
  comparabilityGroups: z.number().int().nonnegative(),
});

export const ResultadoDeProyeccionAntropometricaSchema = z.strictObject({
  kind: z.literal('ANTHROPOMETRY_LONGITUDINAL'),
  /** Las métricas con observaciones en el período (para el selector). */
  available: z.array(MetricaAntropometricaDisponibleSchema),
  /**
   * Las series pedidas, una por métrica **con observaciones en el período**, con un tramo por grupo de comparabilidad
   * (09 v0.11 §10-§11). Una métrica pedida sin observaciones vigentes no arma serie: su unidad sale de los datos, y una
   * serie sin unidad no cumple este contrato. Que no hay nada lo dicen `available`, que no la lista, y `dataState`.
   * Cada serie se reconoce por su `metricId`, no por su posición.
   */
  series: z.array(SerieAnaliticaSchema),
  honesty: z.strictObject({ interpolated: z.literal(false), imputed: z.literal(false), carriedForward: z.literal(false) }),
});
export type ResultadoDeProyeccionAntropometrica = z.infer<typeof ResultadoDeProyeccionAntropometricaSchema>;

/** ED-74 (DL-171): la estimación de fuerza por ejercicio, con las versiones del plan del período como contexto. */
export const ResultadoDeEstimacionDeFuerzaSchema = ResultadoDeEstimacionDeFuerzaBaseSchema.extend({ planVersions: z.array(VigenciaDePlanSchema) });
export type ResultadoDeEstimacionDeFuerza = z.infer<typeof ResultadoDeEstimacionDeFuerzaSchema>;

/** DL-217: las series de una zona muscular, con la regla de DL-196: 1 si es principal en el ejercicio, ½ si es secundaria. */
export const SeriesDeLaZonaSchema = z.strictObject({ zoneId: z.string().min(1), sets: z.number().nonnegative() });

/**
 * DL-217, ampliación del 2026-12-03 (pedido de Elián: el detalle por músculo de cada grupo): las series de los ejercicios
 * **sin zonas cargadas**, por el grupo general de su clasificación (DL-197: `LEGS`, `BACK`…; `null` si tampoco lo tiene).
 * No suman a ninguna zona: la pantalla las dice «sin detalle por músculo», sin inventar a qué músculo van. Campo opcional:
 * los clientes que no lo conocen siguen leyendo `setsWithoutZones` y `exercisesWithoutZones` como antes.
 */
export const SeriesSinZonasDelGrupoSchema = z.strictObject({ muscleGroup: GrupoMuscularSchema.nullable(), sets: z.number().nonnegative() });
export type SeriesSinZonasDelGrupo = z.infer<typeof SeriesSinZonasDelGrupoSchema>;

/**
 * DL-217 · `TRAINING_PRESCRIBED_VS_RECORDED`: lo indicado y lo registrado de Entrenamiento en el período, lado a lado y
 * sin restar. Ningún porcentaje ni puntaje: cuentas y fechas.
 * - `plannedDates`: las fechas previstas por la agenda de cada versión activada (DL-137), en su vigencia y en el período,
 *   con la sesión registrada que la resolvió (D-4: otro día también la resuelve) o `null`. Sin agenda no hay fechas.
 * - `sessions`: las sesiones registradas del período (el borrador no es evidencia), con la condición vigente y la fecha
 *   prevista que resuelven; `null` si no resuelven ninguna (se hizo fuera de lo previsto).
 * - `setsByZone.prescribed`: las series por semana del plan vigente al final del período, en las sesiones que rigen ese
 *   día, por los días de su agenda (DL-196). `null` sin plan vigente.
 * - `setsByZone.recorded`: las series efectivas registradas en el período (sin el calentamiento, DL-178), en las zonas
 *   del ejercicio realizado (el sustituto, si hubo sustitución). Una sesión no realizada o resumida no aporta series.
 */
export const ResultadoDeEntrenamientoIndicadoYRegistradoSchema = z.strictObject({
  kind: z.literal('TRAINING_PRESCRIBED_VS_RECORDED'),
  plannedDates: z.array(
    z.strictObject({
      date: FechaLocalSchema,
      planVersionId: IdOpaco,
      sessionId: IdDeNodoSchema,
      sessionLabel: z.string(),
      resolvedBy: z.strictObject({ executionId: IdOpaco, date: FechaLocalSchema, sessionCondition: CondicionDeSesionApiSchema }).nullable(),
    }),
  ),
  sessions: z.array(
    z.strictObject({
      executionId: IdOpaco,
      date: FechaLocalSchema,
      planVersionId: IdOpaco,
      sessionId: IdDeNodoSchema,
      sessionLabel: z.string(),
      sessionCondition: CondicionDeSesionApiSchema,
      plannedDate: FechaLocalSchema.nullable(),
    }),
  ),
  setsByZone: z.strictObject({
    prescribed: z
      .strictObject({
        planVersionId: IdOpaco,
        /** Los días de la semana con alguna sesión, del lunes al domingo. */
        weekdays: z.array(DiaDeLaSemanaSchema),
        /** Cuántas sesiones por semana prevé la agenda (una sesión que va dos días cuenta dos). */
        sessionsPerWeek: z.number().int().nonnegative(),
        zones: z.array(SeriesDeLaZonaSchema),
        sessionsWithoutDays: z.number().int().nonnegative(),
        exercisesWithoutZones: z.number().int().nonnegative(),
        /** Ampliación opcional: las series por semana de los ejercicios sin zonas, por su grupo general. */
        setsWithoutZonesByGroup: z.array(SeriesSinZonasDelGrupoSchema).optional(),
      })
      .nullable(),
    recorded: z.strictObject({
      /** Sesiones con series registradas, que aportan a las zonas. */
      sessions: z.number().int().nonnegative(),
      /** Sesiones registradas sin series (resumidas): no aportan, y se dicen. */
      sessionsWithoutSets: z.number().int().nonnegative(),
      /** Series efectivas de ejercicios sin zonas cargadas: no suman a ninguna. */
      setsWithoutZones: z.number().int().nonnegative(),
      zones: z.array(SeriesDeLaZonaSchema),
      /** Ampliación opcional: `setsWithoutZones`, repartidas por el grupo general de cada ejercicio. */
      setsWithoutZonesByGroup: z.array(SeriesSinZonasDelGrupoSchema).optional(),
    }),
  }),
  planVersions: z.array(VigenciaDePlanSchema),
});
export type ResultadoDeEntrenamientoIndicadoYRegistrado = z.infer<typeof ResultadoDeEntrenamientoIndicadoYRegistradoSchema>;

export const ResultadoDeProyeccionSchema = z.discriminatedUnion('kind', [
  ResultadoDeProyeccionNutricionalSchema,
  ResultadoDeProyeccionDeEntrenamientoSchema,
  ResultadoDeProyeccionAntropometricaSchema,
  ResultadoDeEstimacionDeFuerzaSchema,
  ResultadoDeEntrenamientoIndicadoYRegistradoSchema,
]);
export type ResultadoDeProyeccion = z.infer<typeof ResultadoDeProyeccionSchema>;

/** Por qué una proyección no tiene resultado. `SPECIFICATION_PENDING`: el 09 exige una especificación que BE no tiene. */
export const MotivoSinResultadoSchema = z.enum(['SPECIFICATION_PENDING', 'NO_RECORDS_IN_PERIOD']);

export const ProyeccionResponseSchema = z.strictObject({
  data: z.strictObject({
    projectionKey: ClaveDeProyeccionSchema,
    period: PeriodoCivilSchema,
    partialView: z.boolean(),
    generatedAt: Instante,
    dataState: EstadoLongitudinalSchema,
    reason: MotivoSinResultadoSchema.nullable(),
    /** La especificación de derivación usada (09 v0.11 §19); `null` si no hay derivación. */
    derivation: z.strictObject({ specificationId: z.string(), version: z.string(), method: z.string() }).nullable(),
    sourceDomains: z.array(DominioDeAnalisisSchema),
    result: ResultadoDeProyeccionSchema.nullable(),
  }),
});
export type ProyeccionResponse = z.infer<typeof ProyeccionResponseSchema>;

// ─── API-DSH-04 · línea de tiempo ───────────────────────────────────────────────────────────────

export const TIPOS_DE_EVENTO = [
  'NUTRITION_PLAN_ACTIVATED',
  'NUTRITION_OBJECTIVE_SET',
  'MEAL_RECORDED',
  'NUTRITION_REVIEW_RECORDED',
  'TRAINING_PLAN_ACTIVATED',
  'TRAINING_OBJECTIVE_SET',
  'TRAINING_SESSION_RECORDED',
  'TRAINING_REVIEW_RECORDED',
  'ANTHROPOMETRIC_EVALUATION_RECORDED',
  'FOLLOW_UP_OPENED',
  'FOLLOW_UP_CLOSED',
  /**
   * DL-140: una nota de coordinación (RF-057; UC-E07, postcondición 9: «aparece en la línea temporal según política»). La
   * ven su autor y sus destinatarios; su `domain` es el área de origen, desde la que se escribió, aunque quien la recibe
   * no tenga ese alcance: no es un dato de esa área sino una comunicación dirigida a él.
   */
  'COORDINATION_NOTE_RECORDED',
  /**
   * DL-165 D-8 (FR-09): los formularios, a la vista. Pedido (el profesional lo pidió), respondido (la persona respondió
   * sola), cargado (el profesional lo cargó con la persona), confirmado (la persona confirmó lo cargado) y rechazado (dijo
   * «No es correcto»). Los ve solo el profesional que pidió la Solicitud, en sus Alcances permitidos: es la regla de
   * API-FRI-03. Su `domain` es el Alcance de la Solicitud. Nunca llevan las respuestas: solo cuántas y cuándo.
   */
  'FORM_REQUESTED',
  'FORM_RESPONDED',
  'FORM_LOADED',
  'FORM_CONFIRMED',
  'FORM_REJECTED',
] as const;
export const TipoDeEventoSchema = z.enum(TIPOS_DE_EVENTO);
export type TipoDeEvento = z.infer<typeof TipoDeEventoSchema>;

/** El estado de la entrada respecto de su historia. Una anulación no borra la entrada (B10-08 §12). */
export const EstadoDeEntradaSchema = z.enum(['EFFECTIVE', 'RECTIFIED', 'ANNULLED', 'CORRECTED']);
export type EstadoDeEntrada = z.infer<typeof EstadoDeEntradaSchema>;

/**
 * Rasgos operativos del dato, para filtrar y avisar: nunca alertas clínicas. Los tres primeros son el modo de registro
 * de las cantidades; `QUANTITIES_DIFFER_FROM_PLAN` es otra cosa: una diferencia comprobada, ingrediente por ingrediente,
 * entre las cantidades informadas y la opción indicada (unas cantidades informadas pueden coincidir con el plan).
 */
export const CalidadDeEntradaSchema = z.enum([
  'QUANTITIES_UNCONFIRMED',
  'QUANTITIES_FROM_PLAN',
  'QUANTITIES_REPORTED',
  'QUANTITIES_DIFFER_FROM_PLAN',
  'NUTRIENTS_INCOMPLETE',
  'DIFFERENT_MEAL',
  'SESSION_SUMMARY_ONLY',
  'SESSION_NOT_COMPLETED',
  'SESSION_WITH_DEVIATION',
]);
export type CalidadDeEntrada = z.infer<typeof CalidadDeEntradaSchema>;

/**
 * Solo relaciones que las fuentes ya contienen (09 v0.11 §16; B10-08 §11.3): nunca por cercanía temporal
 * (11A TEST-TIM-002). Las tres últimas son de una nota de coordinación (DL-140): lo que cita de su área (`REFERS_TO`; verlo
 * no lo abre, CRD-D5), la nota anterior que corrige (`CORRECTS_NOTE`) y la que la corrige después (`CORRECTED_BY_NOTE`).
 */
export const RelacionDeEntradaSchema = z.strictObject({
  kind: z.enum([
    'RECTIFIED',
    'ANNULLED',
    'CORRECTED',
    'EXECUTES_PLAN_VERSION',
    'SUCCEEDS_VERSION',
    'MEASUREMENT_CORRECTED',
    'MEASUREMENT_ANNULLED',
    'REVIEW_APPLIED',
    'REFERS_TO',
    'CORRECTS_NOTE',
    'CORRECTED_BY_NOTE',
  ]),
  at: Instante.nullable(),
  target: OrigenDeDatoSchema.nullable(),
  label: z.string(),
});
export type RelacionDeEntrada = z.infer<typeof RelacionDeEntradaSchema>;

export const EntradaDeLineaDeTiempoSchema = z.strictObject({
  timelineEntryId: z.string().min(1),
  domain: DominioDeAnalisisSchema,
  eventType: TipoDeEventoSchema,
  source: OrigenDeDatoSchema,
  /** El instante del hecho; `null` si el hecho solo tiene fecha. Nunca se copia de `recordedAt`. */
  occurredAt: Instante.nullable(),
  /** La fecha civil del hecho, en la zona del asesorado: ordena la línea de tiempo. */
  occurredDate: FechaLocalSchema,
  recordedAt: Instante.nullable(),
  /** Se registró en un día civil posterior al del hecho (carga tardía). */
  recordedLate: z.boolean(),
  timeZone: ZonaHorariaSchema,
  author: z.strictObject({ identityId: IdOpaco, displayName: z.string(), role: z.enum(['PROFESSIONAL', 'ADVISEE']) }).nullable(),
  title: z.string().min(1),
  details: z.array(DetalleFactualSchema),
  state: EstadoDeEntradaSchema,
  quality: z.array(CalidadDeEntradaSchema),
  planVersionId: IdOpaco.nullable(),
  exerciseKeys: z.array(z.string()),
  relations: z.array(RelacionDeEntradaSchema),
});
export type EntradaDeLineaDeTiempo = z.infer<typeof EntradaDeLineaDeTiempoSchema>;

/**
 * Cuántas entradas tiene el período en el conjunto autorizado, **antes de los filtros**, por tipo y por rasgo de calidad:
 * la cobertura del Resumen sale de una sola lectura. Un alcance denegado no aporta a ningún conteo (TEST-DSH-002).
 */
export const ConteosDelPeriodoSchema = z.strictObject({
  byEventType: z.array(z.strictObject({ eventType: TipoDeEventoSchema, count: z.number().int().positive() })),
  byQuality: z.array(z.strictObject({ quality: CalidadDeEntradaSchema, count: z.number().int().positive() })),
  recordedLate: z.number().int().nonnegative(),
});
export type ConteosDelPeriodo = z.infer<typeof ConteosDelPeriodoSchema>;

/**
 * Qué trae de nuevo una entrada respecto de un corte (la última revisión de un área), sin mirar `updatedAt`:
 * - `OCURRIO_DESPUES`: el hecho ocurrió y se registró después del corte.
 * - `INCORPORADO_DESPUES`: el hecho es anterior al corte, pero se registró después (una carga tardía que la revisión no vio).
 * - `CORREGIDO_DESPUES`: la entrada se registró antes del corte y una rectificación, anulación o corrección posterior la
 *   cambió (el instante de la relación).
 */
export const NovedadDesdeSchema = z.enum(['OCURRIO_DESPUES', 'INCORPORADO_DESPUES', 'CORREGIDO_DESPUES']);
export type NovedadDesde = z.infer<typeof NovedadDesdeSchema>;

/**
 * Los conteos de novedades desde el corte `since`, en el conjunto autorizado y en el período, antes de los demás filtros
 * (como `periodCounts`). Solo se informan si la consulta pidió un corte.
 */
export const NovedadesDesdeSchema = z.strictObject({
  since: Instante,
  counts: z.array(z.strictObject({ kind: NovedadDesdeSchema, domain: DominioDeAnalisisSchema, eventType: TipoDeEventoSchema, count: z.number().int().positive() })),
});
export type NovedadesDesde = z.infer<typeof NovedadesDesdeSchema>;

export const LineaDeTiempoResponseSchema = z.strictObject({
  data: z.strictObject({
    period: PeriodoCivilSchema,
    partialView: z.boolean(),
    generatedAt: Instante,
    sourceDomains: z.array(DominioDeAnalisisSchema),
    /** Cuántas entradas del conjunto autorizado cumplen los filtros en todo el período (no solo en esta página). */
    totalMatching: z.number().int().nonnegative(),
    periodCounts: ConteosDelPeriodoSchema,
    /**
     * Extensión aditiva (WP-DASHBOARD-COMPRENSION): con `since`, las novedades desde ese corte y las entradas filtradas a
     * las que traen una. `null` si la consulta no pidió corte. Los clientes instalados no la piden ni la leen.
     */
    sinceCounts: NovedadesDesdeSchema.nullable(),
    /** La búsqueda `q` recorre todo el período del conjunto autorizado, no solo lo cargado. */
    searchScope: z.literal('WHOLE_PERIOD'),
    entries: z.array(EntradaDeLineaDeTiempoSchema),
  }),
  page: z.strictObject({ limit: z.number().int().positive(), nextCursor: z.string().nullable(), hasMore: z.boolean() }),
});
export type LineaDeTiempoResponse = z.infer<typeof LineaDeTiempoResponseSchema>;

/**
 * API-DSH-04-BUSQUEDA (DL-127): la búsqueda en la línea de tiempo con el texto en el **cuerpo**, nunca en una URL (la de
 * la página ni la de la API, que pueden quedar en historiales, bitácoras de proxies o de la plataforma). Los demás
 * filtros son los de API-DSH-04, con el mismo formato (listas separadas por coma). La respuesta es la de API-DSH-04: la
 * búsqueda recorre todo el período del conjunto autorizado y pagina con el mismo cursor.
 */
export const BusquedaEnLineaDeTiempoRequestSchema = z.strictObject({
  q: z.string().trim().min(1).max(100),
  periodStart: FechaLocalSchema.optional(),
  periodEnd: FechaLocalSchema.optional(),
  domain: z.string().max(200).optional(),
  type: z.string().max(800).optional(),
  state: z.string().max(200).optional(),
  quality: z.string().max(400).optional(),
  late: z.boolean().optional(),
  planVersionId: z.string().max(36).optional(),
  exerciseId: z.string().max(40).optional(),
  since: Instante.optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(400).optional(),
});
export type BusquedaEnLineaDeTiempoRequest = z.infer<typeof BusquedaEnLineaDeTiempoRequestSchema>;

// ─── API-VAN-01 a 04 · vistas de análisis guardadas ─────────────────────────────────────────────

/**
 * Una métrica elegida: identificadores opacos y parámetros de la proyección. Ningún dato de salud. DL-209 suma el prefijo
 * `registro-diario.` (pasos, peso declarado y sueño): una vista o un enfoque los guardan como a los demás.
 */
export const ReferenciaDeMetricaSchema = z.strictObject({
  metricId: z.string().regex(/^(nutricion|entrenamiento|antropometria|registro-diario)\.[a-z0-9-]+$/),
  exerciseKey: z
    .string()
    .regex(/^[ev]:[0-9a-fA-F-]{36}$/)
    .nullable(),
  setIndex: z.number().int().min(1).max(30).nullable(),
  unit: z.enum(['kg', 'lb']).nullable(),
});
export type ReferenciaDeMetrica = z.infer<typeof ReferenciaDeMetricaSchema>;

const RangoCivilSchema = z.strictObject({ start: FechaLocalSchema, end: FechaLocalSchema });

/**
 * La referencia del cambio relativo (DL-126): explícita e independiente del intervalo que se ve. Acercar, alejar o
 * restablecer el gráfico no la mueve; solo cambia con una acción explícita.
 * - `FIRST_DAYS`: los primeros N días del período de análisis (la regla se dice en pantalla, con sus fechas).
 * - `RANGE`: un rango fijo de fechas civiles, que no se mueve aunque cambie el período.
 */
export const ReferenciaDelCambioSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('FIRST_DAYS'), days: z.number().int().min(1).max(31) }),
  z.strictObject({ kind: z.literal('RANGE'), start: FechaLocalSchema, end: FechaLocalSchema }),
]);
export type ReferenciaDelCambio = z.infer<typeof ReferenciaDelCambioSchema>;

/** Las seis preguntas profesionales (encargo del 2026-10-09, eje 2): identificadores estables. */
export const ID_DE_PREGUNTAS = ['cambio-desde-el-plan', 'registrado-vs-indicado', 'alimentacion-y-medidas', 'progreso-de-un-ejercicio', 'comparar-etapas', 'informacion-para-revisar'] as const;
export const IdDePreguntaSchema = z.enum(ID_DE_PREGUNTAS);
export type IdDePregunta = z.infer<typeof IdDePreguntaSchema>;

/**
 * Los parámetros de una pregunta: **solo identificadores y enumerados** (viajan en la URL y en las vistas guardadas).
 * Algunos son del asesorado (la versión del plan, las etapas, el ejercicio): en otro asesorado no aplican y se piden de
 * nuevo, nunca se sustituyen. Las versiones de plan son UUID: con `IdOpaco` (cualquier texto) un texto libre podía viajar
 * en la URL o quedar en una vista guardada.
 */
const IdDeVersionDePlan = z.string().regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/);
export const ParametrosDePreguntaSchema = z.strictObject({
  area: z.enum(['NUTRICION', 'ENTRENAMIENTO']).optional(),
  planVersionId: IdDeVersionDePlan.optional(),
  stageA: IdDeVersionDePlan.optional(),
  stageB: IdDeVersionDePlan.optional(),
  bodyMetric: z.string().regex(/^antropometria\.[a-z0-9-]+$/).optional(),
  exerciseKey: z.string().regex(/^[ev]:[0-9a-fA-F-]{36}$/).optional(),
  setIndex: z.number().int().min(1).max(30).optional(),
  unit: z.enum(['kg', 'lb']).optional(),
});
export type ParametrosDePregunta = z.infer<typeof ParametrosDePreguntaSchema>;

export const PreguntaElegidaSchema = z.strictObject({ id: IdDePreguntaSchema, params: ParametrosDePreguntaSchema });
export type PreguntaElegida = z.infer<typeof PreguntaElegidaSchema>;

/**
 * Los días de un período relativo de una vista guardada: los atajos de la ficha (7, 30, 90 días y un año) y, extensión
 * aditiva del pulido de WP-GRAFICOS-POR-FASE (DL-187), los de los gráficos (4 y 12 semanas y 6 meses: 28, 84 y 182).
 */
export const DIAS_DE_UN_PERIODO_RELATIVO = [7, 28, 30, 84, 90, 182, 365] as const;
export type DiasDeUnPeriodoRelativo = (typeof DIAS_DE_UN_PERIODO_RELATIVO)[number];

/**
 * El período de una vista guardada: relativo a hoy (`LAST_DAYS`), desde el día del vínculo con la persona a la que se
 * aplica (`SINCE_RELATIONSHIP`, «Desde que la acompañás»: extensión aditiva del pulido de WP-GRAFICOS-POR-FASE; con un
 * acompañamiento de más de un año, el último año) o fijo (`RANGE`). Las vistas viejas siguen valiendo tal cual.
 */
export const PeriodoDeLaVistaSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('LAST_DAYS'), days: z.union([z.literal(7), z.literal(28), z.literal(30), z.literal(84), z.literal(90), z.literal(182), z.literal(365)]) }),
  z.strictObject({ kind: z.literal('SINCE_RELATIONSHIP') }),
  z.strictObject({ kind: z.literal('RANGE'), start: FechaLocalSchema, end: FechaLocalSchema }),
]);
export type PeriodoDeLaVista = z.infer<typeof PeriodoDeLaVistaSchema>;

export const ConfiguracionDeAnalisisSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /**
   * Extensión aditiva (WP-DASHBOARD-COMPRENSION): la pregunta con la que se armó la vista y sus parámetros. Una vista sin
   * pregunta es un «Análisis personalizado».
   */
  question: PreguntaElegidaSchema.optional(),
  /** Las mismas que «Analizar» deja elegir y lee de la URL: un solo tope (`MAXIMO_DE_METRICAS`). */
  metrics: z.array(ReferenciaDeMetricaSchema).min(1).max(MAXIMO_DE_METRICAS),
  mode: z.enum(['PANELS', 'OVERLAY', 'RELATIVE']),
  grain: GranoSchema,
  period: PeriodoDeLaVistaSchema,
  layers: z.strictObject({ planBands: z.boolean(), events: z.boolean() }),
  /** La referencia del cambio relativo, explícita (DL-126). */
  reference: ReferenciaDelCambioSchema,
  comparison: z.strictObject({ a: RangoCivilSchema, b: RangoCivilSchema }).nullable(),
});
export type ConfiguracionDeAnalisis = z.infer<typeof ConfiguracionDeAnalisisSchema>;

export const ConfiguracionDeIndicadoresSchema = z.strictObject({
  schemaVersion: z.literal(1),
  metrics: z.array(ReferenciaDeMetricaSchema).min(1).max(4),
});
export type ConfiguracionDeIndicadores = z.infer<typeof ConfiguracionDeIndicadoresSchema>;

const NombreDeVistaSchema = z.string().trim().min(1).max(80);

export const VistaDeAnalisisSchema = z.discriminatedUnion('usage', [
  z.strictObject({
    viewId: IdOpaco,
    usage: z.literal('ANALYSIS'),
    name: NombreDeVistaSchema,
    configuration: ConfiguracionDeAnalisisSchema,
    version: TokenDeVersionSchema,
    createdAt: Instante,
    updatedAt: Instante,
  }),
  z.strictObject({
    viewId: IdOpaco,
    usage: z.literal('SUMMARY_INDICATORS'),
    name: NombreDeVistaSchema,
    configuration: ConfiguracionDeIndicadoresSchema,
    version: TokenDeVersionSchema,
    createdAt: Instante,
    updatedAt: Instante,
  }),
]);
export type VistaDeAnalisis = z.infer<typeof VistaDeAnalisisSchema>;

export const ListaDeVistasResponseSchema = z.strictObject({ data: z.array(VistaDeAnalisisSchema) });
export const VistaDeAnalisisResponseSchema = z.strictObject({ data: VistaDeAnalisisSchema });

export const CrearVistaRequestSchema = z.discriminatedUnion('usage', [
  z.strictObject({ usage: z.literal('ANALYSIS'), name: NombreDeVistaSchema, configuration: ConfiguracionDeAnalisisSchema }),
  z.strictObject({ usage: z.literal('SUMMARY_INDICATORS'), name: NombreDeVistaSchema, configuration: ConfiguracionDeIndicadoresSchema }),
]);
export type CrearVistaRequest = z.infer<typeof CrearVistaRequestSchema>;

export const ReemplazarVistaRequestSchema = z.strictObject({
  expectedVersion: TokenDeVersionSchema,
  name: NombreDeVistaSchema,
  configuration: z.union([ConfiguracionDeAnalisisSchema, ConfiguracionDeIndicadoresSchema]),
});
export type ReemplazarVistaRequest = z.infer<typeof ReemplazarVistaRequestSchema>;
