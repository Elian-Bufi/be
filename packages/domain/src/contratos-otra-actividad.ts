/**
 * Contratos HTTP de «Hice otra actividad» (DL-265): la familia **API-ACT**, propia de BE. El 09 no la tiene.
 * - API-ACT-01 · `GET /me/other-activities` — la persona: lo que anotó en sus últimas doce semanas y quiénes lo ven.
 * - API-ACT-02 · `POST /me/other-activities` — la persona: anotar una.
 * - API-ACT-03 · `PUT /me/other-activities/{activityId}` — la persona: corregirla, o volver a ponerla si la quitó.
 * - API-ACT-04 · `POST /me/other-activities/{activityId}/removal` — la persona: quitarla.
 * - API-ACT-05 · `GET /advisees/{adviseeId}/other-activities` — quien la acompaña en Entrenamiento.
 */
import { z } from 'zod';
import { Instante } from './contratos';
import { ResumenDeActorSchema } from './contratos-vinculo';
import { EsfuerzoDeLaSesionValorSchema } from './esfuerzo-de-la-sesion';
import { CLASES_DE_ACTIVIDAD, TOPES_DE_LA_ACTIVIDAD } from './otra-actividad';

const Fecha = z.iso.date();
const Version = z.string().regex(/^v[1-9]\d*$/);

export const ActividadSchema = z.strictObject({
  activityId: z.uuid(),
  date: Fecha,
  kind: z.enum(CLASES_DE_ACTIVIDAD),
  /** Cuál fue, solo en `OTHER`; en las demás, `null`. */
  name: z.string().nullable(),
  minutes: z.number().int(),
  /** De 0 a 10, o `null` si no lo dijo. */
  effort: EsfuerzoDeLaSesionValorSchema.nullable(),
  note: z.string().nullable(),
  /** La corrigió después de anotarla. */
  corrected: z.boolean(),
  recordedAt: Instante,
});
export type Actividad = z.infer<typeof ActividadSchema>;

/** Como la ve la persona: con su versión, que vuelve al corregirla o quitarla. */
export const MiActividadSchema = ActividadSchema.extend({ version: Version });
export type MiActividad = z.infer<typeof MiActividadSchema>;
export const MiActividadResponseSchema = z.strictObject({ data: MiActividadSchema });
export type MiActividadResponse = z.infer<typeof MiActividadResponseSchema>;

export const MisActividadesResponseSchema = z.strictObject({
  data: z.strictObject({
    today: Fecha,
    /** El lunes desde el que se muestran. */
    from: Fecha,
    /** De la más nueva a la más vieja. */
    activities: z.array(MiActividadSchema),
    /** Quienes hoy la acompañan en Entrenamiento y las ven. */
    professionals: z.array(ResumenDeActorSchema),
  }),
});
export type MisActividadesResponse = z.infer<typeof MisActividadesResponseSchema>;

const cuerpo = {
  date: Fecha,
  kind: z.enum(CLASES_DE_ACTIVIDAD),
  name: z.string().trim().min(1).max(TOPES_DE_LA_ACTIVIDAD.nombre).nullable(),
  minutes: z.number().int().min(TOPES_DE_LA_ACTIVIDAD.minutosMinimo).max(TOPES_DE_LA_ACTIVIDAD.minutosMaximo),
  effort: EsfuerzoDeLaSesionValorSchema.nullable(),
  note: z.string().trim().min(1).max(TOPES_DE_LA_ACTIVIDAD.nota).nullable(),
};
/** El nombre va si, y solo si, es «Otra». */
const conSuNombre = (a: { readonly kind: string; readonly name: string | null }): boolean => (a.kind === 'OTHER') === (a.name !== null);
const NOMBRE = { path: ['name'], message: 'El nombre va solo en «Otra», y ahí es obligatorio.' };

export const AnotarActividadRequestSchema = z.strictObject(cuerpo).refine(conSuNombre, NOMBRE);
export type AnotarActividadRequest = z.infer<typeof AnotarActividadRequestSchema>;
export const CorregirActividadRequestSchema = z.strictObject({ ...cuerpo, expectedVersion: Version }).refine(conSuNombre, NOMBRE);
export type CorregirActividadRequest = z.infer<typeof CorregirActividadRequestSchema>;
export const QuitarActividadRequestSchema = z.strictObject({ expectedVersion: Version });
export type QuitarActividadRequest = z.infer<typeof QuitarActividadRequestSchema>;
/** La versión con la que quedó: con ella se puede volver a poner (API-ACT-03). */
export const ActividadQuitadaResponseSchema = z.strictObject({ data: z.strictObject({ activityId: z.uuid(), version: Version }) });
export type ActividadQuitadaResponse = z.infer<typeof ActividadQuitadaResponseSchema>;

export const ActividadesDeLaPersonaResponseSchema = z.strictObject({
  data: z.strictObject({
    period: z.strictObject({ start: Fecha, end: Fecha, timeZone: z.string() }),
    /** El primer día que ve: el del comienzo de su vínculo de Entrenamiento. */
    visibleFrom: Fecha,
    /** De la más vieja a la más nueva. */
    activities: z.array(ActividadSchema),
  }),
});
export type ActividadesDeLaPersonaResponse = z.infer<typeof ActividadesDeLaPersonaResponseSchema>;
