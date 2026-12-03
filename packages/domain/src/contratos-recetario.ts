/**
 * El Recetario de BE (DL-191; `docs/paquetes/WP-RECETARIO-E-IMAGENES.md`): las recetas curadas por Administración, a la
 * vista de todos los profesionales de Nutrición y de solo lectura, y el camino de una receta propia hasta ahí. Familia de
 * operaciones de BE `RCT` (API-RCT-01 a 05):
 * - API-RCT-01 · `GET /nutrition/recipe-book` — las recetas del recetario, con la miniatura ya firmada.
 * - API-RCT-02 · `POST /nutrition/recipe-book/{recipeId}/copies` — «Copiar a Mis recetas»: una receta propia nueva, con
 *   la misma imagen (el mismo medio, sin duplicar bytes).
 * - API-RCT-03 · `POST /nutrition/recipes/{recipeId}/proposals` — proponer una receta propia, con la cesión de la foto.
 * - API-RCT-04 · `POST /admin/recipe-proposals/query` — Administración: las propuestas, con su autor y sus parecidas.
 * - API-RCT-05 · `POST /admin/recipe-proposals/{proposalId}/decisions` — Administración la suma o la rechaza.
 * - API-RCT-06 a 12 · el ABM del Recetario de BE en Administración (pedido de Dirección del 2026-12-01): listar, crear,
 *   versionar, cargar la foto, dar de baja y volver a dar de alta, la intención de subida de la foto y el cálculo.
 * - API-RCT-13 · `POST /admin/recipe-book/{recipeId}/image/removal` — quitar la foto (DL-212).
 * Una receta del recetario se lee también con API-REC-03 y se ofrece como opción del plan tal cual (API-NUT-07 y 10).
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { IntencionDeSubidaRequestSchema, IntencionDeSubidaResponseSchema } from './contratos-medios';
import {
  AsociarImagenDeRecetaRequestSchema,
  CalcularRecetaRequestSchema,
  CalculoDeRecetaSchema,
  CrearRecetaRequestSchema,
  EditarRecetaRequestSchema,
  EstadoDePropuestaSchema,
  ImagenDeRecetaSchema,
  IngredienteDeRecetaSchema,
  RecetaSchema,
} from './contratos-recetas';
import { PaginaSchema, TokenDeVersionSchema } from './contratos-vinculo';

/**
 * DL-191 (REC-D08) · **la cesión de la foto**, versionada. Se muestra entera al proponer una receta con imagen y se acepta
 * con una casilla; la API registra la versión, el SHA-256 del texto y el momento. Si el texto cambia, cambia la versión, y
 * una aceptación de una versión vieja no vale (422 PHOTO_ASSIGNMENT_OUTDATED). **A validar por el abogado** (§6 del
 * paquete): hasta entonces es la redacción del continuador.
 */
export const CESION_DE_LA_FOTO = {
  version: 'REC-CESION-FOTO-1',
  titulo: 'Cesión de la foto al Recetario de BE',
  texto:
    'Al proponer esta receta al Recetario de BE, le cedés a BE, sin cargo y sin exclusividad, el uso de su foto: BE puede mostrarla junto a la receta a todos los profesionales de Nutrición de BE y a las personas a las que ellos se la ofrezcan en un plan, mientras la receta esté en el recetario. BE puede achicarla y volver a codificarla para mostrarla, sin cambiar lo que muestra, y la muestra con la procedencia y la autoría que declaraste. Declarás que la foto es tuya o que tenés permiso para cederla, y que no muestra a ninguna persona ni datos de nadie. Si Administración no suma la receta, la foto sigue siendo solo tuya.',
} as const;

// ─── API-RCT-03 · proponer ──────────────────────────────────────────────────────────────────────

/** La aceptación de la cesión: la versión del texto que se mostró. Solo si la receta tiene imagen. */
export const AceptacionDeLaCesionSchema = z.strictObject({
  textVersion: z.string().trim().min(1).max(60),
  accepted: z.literal(true),
});

export const ProponerAlRecetarioRequestSchema = z.strictObject({
  /** La versión de la receta que se vio: se propone su versión vigente. */
  expectedVersion: TokenDeVersionSchema,
  /** Obligatoria si la receta tiene imagen; `null` si no tiene. */
  photoAssignment: AceptacionDeLaCesionSchema.nullable(),
});
export type ProponerAlRecetarioRequest = z.infer<typeof ProponerAlRecetarioRequestSchema>;

export const PropuestaAlRecetarioSchema = z.strictObject({
  proposalId: IdOpaco,
  recipeId: IdOpaco,
  recipeVersionId: IdOpaco,
  versionNumber: z.number().int().positive(),
  name: z.string(),
  status: EstadoDePropuestaSchema,
  /** La cesión registrada, si la propuesta lleva imagen. */
  photoAssignment: z.strictObject({ textVersion: z.string(), acceptedAt: Instante }).nullable(),
  proposedAt: Instante,
  decidedAt: Instante.nullable(),
  reason: z.string().nullable(),
  /** La receta del recetario que nació de esta propuesta, si se sumó. */
  recipeBookRecipeId: IdOpaco.nullable(),
});
export type PropuestaAlRecetario = z.infer<typeof PropuestaAlRecetarioSchema>;
export const PropuestaAlRecetarioResponseSchema = z.strictObject({ data: PropuestaAlRecetarioSchema });
export type PropuestaAlRecetarioResponse = z.infer<typeof PropuestaAlRecetarioResponseSchema>;

// ─── API-RCT-04 y 05 · Administración ───────────────────────────────────────────────────────────

export const ConsultarPropuestasAlRecetarioRequestSchema = z.strictObject({
  /** Sin estado: las que esperan primero, y después lo decidido. */
  state: EstadoDePropuestaSchema.optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(40).optional(),
});
export type ConsultarPropuestasAlRecetarioRequest = z.infer<typeof ConsultarPropuestasAlRecetarioRequestSchema>;

/** Una receta del recetario o una propuesta con un nombre parecido (`recetasParecidas`). */
export const ParecidaSchema = z.strictObject({
  kind: z.enum(['BE_RECIPE', 'PROPOSAL']),
  recipeId: IdOpaco,
  proposalId: IdOpaco.nullable(),
  name: z.string(),
});
export type Parecida = z.infer<typeof ParecidaSchema>;

/** Lo que ve Administración: la propuesta, quién la propuso (su nombre de profesional), la receta propuesta y las parecidas. */
export const PropuestaParaRevisarSchema = PropuestaAlRecetarioSchema.extend({
  proposedBy: z.strictObject({ displayName: z.string() }),
  recipe: z.strictObject({
    name: z.string(),
    description: z.string().nullable(),
    servings: z.number().int().positive(),
    ingredients: z.array(IngredienteDeRecetaSchema),
    steps: z.array(z.string()),
    calculation: CalculoDeRecetaSchema,
    /** Con sus rutas firmadas: Administración no tiene sesión de profesional para pedir API-MED-03. */
    image: ImagenDeRecetaSchema.nullable(),
  }),
  similar: z.array(ParecidaSchema),
});
export type PropuestaParaRevisar = z.infer<typeof PropuestaParaRevisarSchema>;

export const ListaDePropuestasParaRevisarResponseSchema = z.strictObject({ data: z.array(PropuestaParaRevisarSchema), page: PaginaSchema });
export type ListaDePropuestasParaRevisarResponse = z.infer<typeof ListaDePropuestasParaRevisarResponseSchema>;

export const DecidirPropuestaRequestSchema = z.strictObject({
  decision: z.enum(['ADD', 'REJECT']),
  /** El motivo de un rechazo, que ve quien la propuso. Opcional; no se acepta al sumar. */
  reason: z.string().trim().min(1).max(300).nullable().optional(),
});
export type DecidirPropuestaRequest = z.infer<typeof DecidirPropuestaRequestSchema>;

export const PropuestaParaRevisarResponseSchema = z.strictObject({ data: PropuestaParaRevisarSchema });
export type PropuestaParaRevisarResponse = z.infer<typeof PropuestaParaRevisarResponseSchema>;

// ─── API-RCT-06 a 12 · el ABM del Recetario de BE en Administración (pedido de Dirección del 2026-12-01) ───────────────
// Administración crea recetas del recetario, les emite versiones nuevas (cualquier campo), les carga o cambia la foto, y
// las da de baja o las vuelve a dar de alta, sin borrar nada. El cálculo y la validación son los de las recetas propias
// (SUM_SOURCE_PER_100G_V1, por identidad y versión del catálogo); lo cargado a mano por un profesional no entra (REC-D09).

/** Si una receta del recetario se ofrece a los profesionales (`AVAILABLE`) o se dio de baja (`WITHDRAWN`). */
export const DisponibilidadEnElRecetarioSchema = z.enum(['AVAILABLE', 'WITHDRAWN']);
export type DisponibilidadEnElRecetario = z.infer<typeof DisponibilidadEnElRecetarioSchema>;

/** De dónde salió: la semilla de BE, una propuesta de un profesional o el alta directa de Administración. */
export const OrigenEnElRecetarioSchema = z.enum(['SEED', 'PROPOSAL', 'ADMINISTRATION']);
export type OrigenEnElRecetario = z.infer<typeof OrigenEnElRecetarioSchema>;

/** API-RCT-06: la búsqueda va en el cuerpo. Sin `availability`, las disponibles; `ALL` (DL-212), las dos. */
export const ConsultarRecetarioAdministradoRequestSchema = z.strictObject({
  availability: z.enum(['AVAILABLE', 'WITHDRAWN', 'ALL']).optional(),
  q: z.string().max(80).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(40).optional(),
});
export type ConsultarRecetarioAdministradoRequest = z.infer<typeof ConsultarRecetarioAdministradoRequestSchema>;

/** Cada baja y cada vuelta, con quién (su nombre administrativo), cuándo y el motivo de la baja. */
export const CambioDeDisponibilidadSchema = z.strictObject({
  availability: DisponibilidadEnElRecetarioSchema,
  reason: z.string().nullable(),
  decidedAt: Instante,
  administratorName: z.string().nullable(),
});
export type CambioDeDisponibilidad = z.infer<typeof CambioDeDisponibilidadSchema>;

/**
 * Lo que ve Administración de una receta del recetario: la receta como la leen los profesionales (con las rutas de su
 * imagen ya firmadas, de 15 minutos), sus versiones, si se ofrece, de dónde salió y la historia de sus bajas.
 */
/**
 * DL-212 · quién escribió una versión o cambió la foto: Administración (con su nombre administrativo), BE (la semilla, sin
 * persona) o un profesional (la versión de una propuesta: su nombre no se repite acá).
 */
export const AutorEnElRecetarioSchema = z.enum(['ADMINISTRATION', 'BE', 'PROFESSIONAL']);
export type AutorEnElRecetario = z.infer<typeof AutorEnElRecetarioSchema>;

export const RecetaDelRecetarioAdministradaSchema = RecetaSchema.extend({
  versions: z.array(
    z.strictObject({
      recipeVersionId: IdOpaco,
      versionNumber: z.number().int().positive(),
      name: z.string(),
      recordedAt: Instante,
      /** DL-212: quién la escribió. */
      author: AutorEnElRecetarioSchema,
      authorName: z.string().nullable(),
    }),
  ),
  availability: DisponibilidadEnElRecetarioSchema,
  source: OrigenEnElRecetarioSchema,
  /** El código editorial de la semilla (R001…), si la sembró BE. */
  seedKey: z.string().nullable(),
  availabilityHistory: z.array(CambioDeDisponibilidadSchema),
  /** DL-212 · la historia de la foto: cada vez que se cargó o se quitó, quién y cuándo (de la más vieja a la más nueva). */
  imageHistory: z.array(z.strictObject({ change: z.enum(['ADDED', 'REMOVED']), recordedAt: Instante, author: AutorEnElRecetarioSchema, authorName: z.string().nullable() })),
});
export type RecetaDelRecetarioAdministrada = z.infer<typeof RecetaDelRecetarioAdministradaSchema>;
export const RecetaDelRecetarioAdministradaResponseSchema = z.strictObject({ data: RecetaDelRecetarioAdministradaSchema });
export type RecetaDelRecetarioAdministradaResponse = z.infer<typeof RecetaDelRecetarioAdministradaResponseSchema>;
export const ListaDelRecetarioAdministradoResponseSchema = z.strictObject({ data: z.array(RecetaDelRecetarioAdministradaSchema), page: PaginaSchema });
export type ListaDelRecetarioAdministradoResponse = z.infer<typeof ListaDelRecetarioAdministradoResponseSchema>;

/** API-RCT-07: una receta nueva del recetario, con los mismos campos que una receta propia (API-REC-01). */
export const CrearRecetaDelRecetarioRequestSchema = CrearRecetaRequestSchema;
export type CrearRecetaDelRecetarioRequest = z.infer<typeof CrearRecetaDelRecetarioRequestSchema>;

/** API-RCT-08: la versión nueva completa, contra la versión del recurso que se vio (como API-REC-04). */
export const VersionarRecetaDelRecetarioRequestSchema = EditarRecetaRequestSchema;
export type VersionarRecetaDelRecetarioRequest = z.infer<typeof VersionarRecetaDelRecetarioRequestSchema>;

/** API-RCT-09: asociar o reemplazar la foto con un medio `AVAILABLE` de finalidad `RECIPE_REFERENCE` (como API-REC-05). */
export const FotoDeRecetaDelRecetarioRequestSchema = AsociarImagenDeRecetaRequestSchema;
export type FotoDeRecetaDelRecetarioRequest = z.infer<typeof FotoDeRecetaDelRecetarioRequestSchema>;

/** API-RCT-10: dar de baja (con un motivo opcional) o volver a dar de alta, contra la versión del recurso que se vio. */
export const DisponibilidadDeRecetaRequestSchema = z.strictObject({
  decision: z.enum(['WITHDRAW', 'RESTORE']),
  reason: z.string().trim().min(1).max(300).nullable().optional(),
  expectedVersion: TokenDeVersionSchema,
});
export type DisponibilidadDeRecetaRequest = z.infer<typeof DisponibilidadDeRecetaRequestSchema>;

/** API-RCT-11: la intención de subida de la foto de una receta del recetario; los bytes van por API-MED-02. */
export const IntencionDeFotoDelRecetarioRequestSchema = IntencionDeSubidaRequestSchema.omit({ purpose: true });
export type IntencionDeFotoDelRecetarioRequest = z.infer<typeof IntencionDeFotoDelRecetarioRequestSchema>;
export { IntencionDeSubidaResponseSchema as IntencionDeFotoDelRecetarioResponseSchema };

/** API-RCT-12: el cálculo sin guardar, mientras Administración edita (como API-REC-07). */
export const CalcularRecetaDelRecetarioRequestSchema = CalcularRecetaRequestSchema;

/**
 * DL-212 · API-RCT-13: quitar la foto de una receta del recetario, contra la versión del recurso que se vio. Una fila
 * `RETIRAR` más en la historia de la imagen: el medio no se borra, y lo que ya la mostraba (las copias, que tienen la suya)
 * no cambia. Sin foto, 200 sin cambios.
 */
export const QuitarFotoDeRecetaDelRecetarioRequestSchema = z.strictObject({ expectedVersion: TokenDeVersionSchema });
export type QuitarFotoDeRecetaDelRecetarioRequest = z.infer<typeof QuitarFotoDeRecetaDelRecetarioRequestSchema>;
