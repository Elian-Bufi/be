/**
 * DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3, ET3-01 a ET3-06) · los contratos de las Plantillas de BE de Entrenamiento, una
 * familia propia de BE (TPB):
 * - **API-TPB-01** `GET /training/be-templates`: las que se ofrecen, para cualquier profesional con Entrenamiento habilitado,
 *   con lo necesario para elegir (división, días, semanas, fases, sesiones y ejercicios, con su disponibilidad en el catálogo).
 * - **API-TPB-02** `POST /advisees/{adviseeId}/training/plans/from-be-template`: crear el borrador del plan de la persona desde
 *   una (con `Idempotency-Key`); BE resuelve las cargas en % RM con el 1RM de esa persona y dice cuáles quedan para completar.
 * - **API-TPB-03** `POST /admin/training-templates/query` y **API-TPB-04** `POST /admin/training-templates/{key}/decisions`:
 *   Administración ve todas, con su historia, y decide si cada una se ofrece o se retira (SESSION_MFA).
 * - **DL-212 · API-TPB-05** `POST /admin/training-templates` y **API-TPB-06** `POST /admin/training-templates/{key}/versions`:
 *   Administración da de alta una plantilla y emite versiones nuevas de su contenido (las plantillas pasan a la base; los
 *   planes que ya salieron de una no cambian: son de cada persona).
 * Nada viaja a la APK: es del profesional y de Administración.
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { CargaSchema, IntensidadDelPlanSchema, NotacionDelEsfuerzoSchema, ProgresionDeLaFaseSchema, VersionDePlanDeEntrenamientoSchema } from './contratos-entrenamiento';

export const ClaveDePlantillaDeBeSchema = z.string().regex(/^BE-[A-Z0-9-]{2,60}$/);
export const DivisionDeLaPlantillaDeBeSchema = z.enum(['FULL_BODY', 'UPPER_LOWER', 'PUSH_PULL_LEGS', 'BODY_PART_SPLIT']);
/** `PUBLISHED`: se ofrece; `WITHDRAWN`: Administración la retiró (no se ofrece ni se aplica). */
export const EstadoDePlantillaDeBeSchema = z.enum(['PUBLISHED', 'WITHDRAWN']);
export type EstadoDePlantillaDeBe = z.infer<typeof EstadoDePlantillaDeBeSchema>;
/** ET3-D02: lo que dice la plantilla de sí misma. Las de la semilla, `PROPOSAL`: «propuesta, a validar por Elián». */
export const ValidacionDePlantillaDeBeSchema = z.enum(['PROPOSAL', 'VALIDATED']);

const EjercicioDeLaPlantillaDeBeSchema = z.strictObject({
  /** El ejercicio del catálogo de este entorno, o `null` si no está (no entra al aplicarla). */
  exerciseId: IdOpaco.nullable(),
  name: z.string(),
  /** «3 × 10 · 65 % RM» o «3 × 8–10». */
  prescription: z.string(),
  oneRepMaxShare: z.number().nullable(),
});

export const PlantillaDeBeSchema = z.strictObject({
  key: ClaveDePlantillaDeBeSchema,
  version: z.number().int().positive(),
  name: z.string(),
  description: z.string(),
  split: DivisionDeLaPlantillaDeBeSchema,
  daysPerWeek: z.number().int().min(1).max(7),
  suggestedDays: z.string(),
  weeks: z.number().int().positive(),
  intensity: IntensidadDelPlanSchema,
  validation: ValidacionDePlantillaDeBeSchema,
  state: EstadoDePlantillaDeBeSchema,
  phases: z.array(
    z.strictObject({
      name: z.string(),
      purpose: z.string(),
      weeks: z.number().int().positive(),
      /** La progresión en palabras («Lineal: +2,5 kg por semana · descarga en la semana 4»), o `null`. */
      progression: z.string().nullable(),
      sessions: z.array(z.strictObject({ label: z.string(), exercises: z.array(EjercicioDeLaPlantillaDeBeSchema) })),
    }),
  ),
});
export type PlantillaDeBeApi = z.infer<typeof PlantillaDeBeSchema>;
export const ListaDePlantillasDeBeResponseSchema = z.strictObject({ data: z.array(PlantillaDeBeSchema) });
export type ListaDePlantillasDeBeResponse = z.infer<typeof ListaDePlantillasDeBeResponseSchema>;

// ─── API-TPB-02 ──────────────────────────────────────────────────────────────────────────────
export const CrearPlanDesdePlantillaDeBeRequestSchema = z.strictObject({
  objectiveVersionId: IdOpaco,
  templateKey: ClaveDePlantillaDeBeSchema,
  /** La versión que se vio: si cambió o se retiró, 409 o 422 y la pantalla vuelve a leer. */
  templateVersion: z.number().int().positive(),
  effortNotation: NotacionDelEsfuerzoSchema.optional(),
});
export type CrearPlanDesdePlantillaDeBeRequest = z.infer<typeof CrearPlanDesdePlantillaDeBeRequestSchema>;

export const CargaResueltaSchema = z.discriminatedUnion('status', [
  z.strictObject({ prescriptionId: z.string(), exerciseName: z.string(), oneRepMaxShare: z.number(), status: z.literal('RESOLVED'), load: CargaSchema, basis: z.string() }),
  z.strictObject({ prescriptionId: z.string(), exerciseName: z.string(), oneRepMaxShare: z.number(), status: z.literal('WITHOUT_ONE_REP_MAX') }),
]);
export const PlanDesdePlantillaDeBeResponseSchema = z.strictObject({
  data: VersionDePlanDeEntrenamientoSchema,
  beTemplate: z.strictObject({
    key: ClaveDePlantillaDeBeSchema,
    version: z.number().int().positive(),
    /** Las cargas en % RM, una por ejercicio: con su base («70 % de 100 kg = 70 kg») o sin 1RM (para completar). */
    loads: z.array(CargaResueltaSchema),
    /** Los ejercicios de la plantilla que no están en el catálogo de este entorno: no entraron. */
    unavailableExercises: z.array(z.string()),
  }),
});
export type PlanDesdePlantillaDeBeResponse = z.infer<typeof PlanDesdePlantillaDeBeResponseSchema>;

// ─── DL-212 · el contenido de una plantilla, como lo escribe Administración ───────────────────

const Texto = (max: number) => z.string().trim().min(1).max(max);

/** Repeticiones fijas (`10`) o en rango (`{ min: 8, max: 10 }`, con el máximo arriba del mínimo). */
export const RepeticionesDeLaPlantillaDeBeSchema = z.union([z.number().int().min(1).max(100), z.strictObject({ min: z.number().int().min(1).max(100), max: z.number().int().min(1).max(100) })]);

/**
 * Un ejercicio de la plantilla: del catálogo de todos, por su identidad (`exerciseId`, el que eligió Administración) o por
 * su número de wger (`wger`, las de la semilla); uno de los dos. El nombre es el que se vio al elegirlo (la pantalla del
 * profesional muestra el del catálogo vigente). `oneRepMaxShare`: el % RM de las series efectivas, o `null` en un accesorio.
 */
export const EjercicioDeLaPlantillaDeBeEntradaSchema = z.strictObject({
  exerciseId: IdOpaco.optional(),
  wger: z
    .string()
    .regex(/^\d{1,8}$/)
    .optional(),
  name: Texto(120),
  sets: z.number().int().min(1).max(20),
  repetitions: RepeticionesDeLaPlantillaDeBeSchema,
  oneRepMaxShare: z.number().min(1).max(100).nullable(),
  restSeconds: z.number().int().min(0).max(900),
  /** Cuántas aproximaciones «Por %» lleva (solo los de % RM). */
  warmUpSets: z.number().int().min(0).max(5).optional(),
});
export type EjercicioDeLaPlantillaDeBeEntrada = z.infer<typeof EjercicioDeLaPlantillaDeBeEntradaSchema>;

/** La progresión de una fase (EE-D30), la del editor del plan sin el bloque ni los ejercicios: vale para los de % RM. */
export const ProgresionDeLaPlantillaDeBeSchema = ProgresionDeLaFaseSchema.omit({ blockId: true, prescriptionIds: true });

export const ContenidoDePlantillaDeBeSchema = z.strictObject({
  name: Texto(120),
  description: z.string().trim().max(600),
  split: DivisionDeLaPlantillaDeBeSchema,
  daysPerWeek: z.number().int().min(1).max(7),
  suggestedDays: z.string().trim().max(120),
  /** % RM (los principales con su porcentaje) o sin intensidad (todos accesorios). */
  intensity: z.enum(['PERCENT_RM', 'NONE']),
  phases: z
    .array(
      z.strictObject({
        name: Texto(60),
        purpose: z.string().trim().max(300),
        weeks: z.number().int().min(1).max(26),
        progression: ProgresionDeLaPlantillaDeBeSchema.nullable(),
        sessions: z.array(z.strictObject({ label: Texto(60), exercises: z.array(EjercicioDeLaPlantillaDeBeEntradaSchema).min(1).max(15) })).min(1).max(7),
      }),
    )
    .min(1)
    .max(6),
});
export type ContenidoDePlantillaDeBe = z.infer<typeof ContenidoDePlantillaDeBeSchema>;

// ─── API-TPB-03 y 04 (Administración) ────────────────────────────────────────────────────────
/**
 * DL-212: la búsqueda (por el nombre, sin tildes) y el estado (`ALL`, las dos) van en el cuerpo. Vacío: todas, como antes.
 */
export const ConsultarPlantillasDeBeRequestSchema = z.strictObject({
  q: z.string().trim().max(80).optional(),
  state: z.enum(['PUBLISHED', 'WITHDRAWN', 'ALL']).optional(),
});
export type ConsultarPlantillasDeBeRequest = z.infer<typeof ConsultarPlantillasDeBeRequestSchema>;
export const DecisionSobrePlantillaDeBeSchema = z.strictObject({
  state: EstadoDePlantillaDeBeSchema,
  reason: z.string().nullable(),
  decidedAt: Instante,
  administratorName: z.string().nullable(),
});
/** DL-212 · cada versión del contenido: su número, su nombre, cuándo y quién (BE, la semilla; o Administración, con su nombre). */
export const VersionDePlantillaDeBeSchema = z.strictObject({
  version: z.number().int().positive(),
  name: z.string(),
  recordedAt: Instante,
  author: z.enum(['ADMINISTRATION', 'BE']),
  administratorName: z.string().nullable(),
});
export const PlantillaDeBeParaAdministrarSchema = PlantillaDeBeSchema.extend({
  history: z.array(DecisionSobrePlantillaDeBeSchema),
  /** DL-212: el contenido vigente, en la forma en que se edita (API-TPB-06). */
  content: ContenidoDePlantillaDeBeSchema,
  /** DL-212: las versiones del contenido, de la más nueva a la más vieja. */
  versions: z.array(VersionDePlantillaDeBeSchema),
});
export type PlantillaDeBeParaAdministrar = z.infer<typeof PlantillaDeBeParaAdministrarSchema>;
export const ListaDePlantillasDeBeParaAdministrarResponseSchema = z.strictObject({ data: z.array(PlantillaDeBeParaAdministrarSchema) });
export type ListaDePlantillasDeBeParaAdministrarResponse = z.infer<typeof ListaDePlantillasDeBeParaAdministrarResponseSchema>;
export const DecidirSobrePlantillaDeBeRequestSchema = z.strictObject({
  decision: z.enum(['PUBLISH', 'WITHDRAW']),
  /** Por qué se retira (opcional; al publicar, no va). */
  reason: z.string().trim().max(500).nullable().optional(),
});
export const PlantillaDeBeParaAdministrarResponseSchema = z.strictObject({ data: PlantillaDeBeParaAdministrarSchema });
export type PlantillaDeBeParaAdministrarResponse = z.infer<typeof PlantillaDeBeParaAdministrarResponseSchema>;

// ─── API-TPB-05 y 06 (DL-212) ────────────────────────────────────────────────────────────────
/** API-TPB-05: una Plantilla de BE nueva; la clave la arma la API con el nombre. Nace ofrecida. */
export const CrearPlantillaDeBeRequestSchema = z.strictObject({ content: ContenidoDePlantillaDeBeSchema });
export type CrearPlantillaDeBeRequest = z.infer<typeof CrearPlantillaDeBeRequestSchema>;
/** API-TPB-06: la versión nueva del contenido, contra la versión que se vio (409 VERSION_CONFLICT si cambió). */
export const VersionarPlantillaDeBeRequestSchema = z.strictObject({ expectedVersion: z.number().int().positive(), content: ContenidoDePlantillaDeBeSchema });
export type VersionarPlantillaDeBeRequest = z.infer<typeof VersionarPlantillaDeBeRequestSchema>;
