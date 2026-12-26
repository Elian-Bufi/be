/**
 * API-CAR-02 — Cómo viene cada persona, de un vistazo (DL-252): una fila por persona y área que el PDP permite, para la
 * lista de Personas. Son tres hechos con su fecha, sin conteos ni juicios: que no haya nada registrado es un `null`, no
 * «inactivo».
 *
 * - `lastActivityAt`: el último registro de la persona en el área, sin cota de período y con la regla de la cartera
 *   (API-CAR-01): una comida que no anuló o una sesión, de un plan de este profesional, o una toma antropométrica registrada.
 * - `nextReviewDate`: la fecha de la revisión acordada que sigue en pie, esté cerca o lejos; también si ya pasó. `null` si no
 *   se acordó ninguna, si se acordó sin fecha o si una revisión aplicada después la resolvió (REG-06-150), como
 *   `agreedReviewDate` en la cola (API-DSH-02).
 * - `activeVersionSince`: cuándo se activó la versión vigente del plan, igual que `activePlan.activatedAt` en API-DSH-03:
 *   exige el seguimiento abierto.
 * - Antropometría no abre seguimiento ni tiene plan (06 §8.9): ahí `nextReviewDate` y `activeVersionSince` son siempre `null`.
 *
 * **Las páginas son de personas:** `limit` cuenta personas, y todas las áreas de una viajan juntas. `partialView` habla de las
 * personas de esa página: quien lee la lista entera lo suma de todas.
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { DominioDeCarteraSchema } from './contratos-cartera';
import { PaginaSchema, ResumenDeActorSchema } from './contratos-vinculo';

const FechaCivil = z.iso.date();

export const SeguimientoDeUnaPersonaSchema = z.strictObject({
  advisee: ResumenDeActorSchema,
  relationshipId: IdOpaco,
  domain: DominioDeCarteraSchema,
  lastActivityAt: Instante.nullable(),
  nextReviewDate: FechaCivil.nullable(),
  activeVersionSince: Instante.nullable(),
});
export type SeguimientoDeUnaPersona = z.infer<typeof SeguimientoDeUnaPersonaSchema>;

export const SeguimientosResponseSchema = z.strictObject({
  data: z.strictObject({
    /** La fecha civil y la zona de la lectura: con ellas la pantalla dice «hace 3 días» o «en 2 semanas». */
    today: FechaCivil,
    timeZone: z.string(),
    /** Alguna área de las personas de esta página quedó afuera porque el PDP no la permite, sin decir cuál (B10-08 §8.4). */
    partialView: z.boolean(),
    items: z.array(SeguimientoDeUnaPersonaSchema),
  }),
  page: PaginaSchema,
});
export type SeguimientosResponse = z.infer<typeof SeguimientosResponseSchema>;
