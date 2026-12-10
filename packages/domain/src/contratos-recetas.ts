/**
 * Recetas del profesional de Nutrición (DL-119): una **preparación propia** con recursos visuales propios en su ámbito
 * (REG-06-135, inciso 2). Familia de operaciones de BE `REC` (API-REC-01 a 07; `docs/paquetes/WP-NUTRICION-RECETAS.md` §4).
 *
 * - Los ingredientes son elementos del catálogo **por identidad y versión** (`catalogItemId` + `catalogItemVersionId`),
 *   nunca por coincidencia de nombre, con gramos o mililitros del estado de preparación indicado. No se convierten estados
 *   ni unidades (06:4617-4621).
 * - Editar emite una versión nueva e inmutable. La imagen va en la receta, no en la versión: reemplazarla o retirarla no
 *   toca ingredientes, versiones ni registros.
 * - El cálculo lo hace la API (`calculo-nutricional.ts`): el cliente no manda totales.
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { METODO_DE_CALCULO_NUTRICIONAL, NUTRIENTES_CALCULADOS, type ResultadoNutricional } from './calculo-nutricional';
import { ProcedenciaDeMedioSchema, RutaDeLecturaDeMedioSchema } from './contratos-medios';
import { EstadoDePreparacionSchema } from './contratos-nutricion';
import { PaginaSchema, TokenDeVersionSchema } from './contratos-vinculo';

const Texto = (max: number) => z.string().trim().min(1).max(max);

// ─── El cálculo, en la forma del contrato ───────────────────────────────────────────────────────

/** Por qué un nutriente no tiene total: el contrato nombra cada caso (desconocido, nunca cero). */
export const MotivoDeFaltanteSchema = z.enum(['SIN_CANTIDAD', 'SIN_COMPOSICION', 'SIN_DATO_DEL_NUTRIENTE', 'UNIDAD_SIN_EQUIVALENCIA']);

export const ValorNutricionalSchema = z.strictObject({
  /** Exacto, en decimal con punto; `null` si un ingrediente impide calcularlo. Se redondea solo al mostrar. */
  value: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .nullable(),
  /** Qué ingredientes lo impiden, y por qué. Vacío si el total está completo. */
  missing: z.array(z.strictObject({ key: z.string(), reason: MotivoDeFaltanteSchema })),
});
export type ValorNutricional = z.infer<typeof ValorNutricionalSchema>;

export const NutrientesSchema = z.strictObject({
  energyKcal: ValorNutricionalSchema,
  carbohydrateG: ValorNutricionalSchema,
  fatG: ValorNutricionalSchema,
  proteinG: ValorNutricionalSchema,
  fiberG: ValorNutricionalSchema,
});
export type Nutrientes = z.infer<typeof NutrientesSchema>;

export const MetodoDeCalculoSchema = z.literal(METODO_DE_CALCULO_NUTRICIONAL);

/** El resultado del cálculo en la forma del contrato. */
export function nutrientesDelResultado(resultado: ResultadoNutricional): Nutrientes {
  const salida = {} as Record<(typeof NUTRIENTES_CALCULADOS)[number], ValorNutricional>;
  for (const n of NUTRIENTES_CALCULADOS) {
    const v = resultado.nutrientes[n];
    salida[n] = { value: v.exacto, missing: v.faltan.map((f) => ({ key: f.clave, reason: f.motivo })) };
  }
  return salida;
}

/** API-REC-07 y el cálculo guardado en cada versión: el total de la receta y el de una porción. */
export const CalculoDeRecetaSchema = z.strictObject({
  method: MetodoDeCalculoSchema,
  total: NutrientesSchema,
  perServing: NutrientesSchema,
});
export type CalculoDeReceta = z.infer<typeof CalculoDeRecetaSchema>;

// ─── Entrada ────────────────────────────────────────────────────────────────────────────────────

/** Gramos o mililitros del estado indicado. Una «unidad» no tiene peso identificado: no entra en una receta. */
export const CantidadDeIngredienteSchema = z.strictObject({
  value: z.number().positive().finite().max(5000),
  unit: z.enum(['g', 'ml']),
});

export const IngredienteDeRecetaEntradaSchema = z.strictObject({
  catalogItemId: IdOpaco,
  catalogItemVersionId: IdOpaco,
  quantity: CantidadDeIngredienteSchema,
  preparationState: EstadoDePreparacionSchema,
});
export type IngredienteDeRecetaEntrada = z.infer<typeof IngredienteDeRecetaEntradaSchema>;

// ─── DL-238 · el tipo de comida de una receta y los filtros al elegirla ────────────────────────────────

/** Para qué comida sirve una receta: puede ser más de una. Sin ninguna, «Sin indicar». */
export const TIPOS_DE_COMIDA_DE_RECETA = ['BREAKFAST_OR_SNACK_MEAL', 'LUNCH_OR_DINNER', 'SNACK', 'DESSERT', 'DRINK'] as const;
export type TipoDeComidaDeReceta = (typeof TIPOS_DE_COMIDA_DE_RECETA)[number];
export const TipoDeComidaDeRecetaSchema = z.enum(TIPOS_DE_COMIDA_DE_RECETA);
export const NOMBRE_DEL_TIPO_DE_COMIDA: Readonly<Record<TipoDeComidaDeReceta, string>> = {
  BREAKFAST_OR_SNACK_MEAL: 'Desayuno o merienda',
  LUNCH_OR_DINNER: 'Almuerzo o cena',
  SNACK: 'Snack',
  DESSERT: 'Postre',
  DRINK: 'Bebida o licuado',
};
/**
 * El tipo que corresponde al nombre de una comida del plan, con la regla de «Sugerido por el nombre de cada comida»
 * (`repartoSugerido`): Desayuno y Merienda → Desayuno o merienda; Almuerzo y Cena → Almuerzo o cena; Colación (y las del
 * entrenamiento) → Snack; Postre → Postre. Lo que no se reconoce, ninguno.
 */
export function tipoDeComidaPorElNombre(nombre: string): TipoDeComidaDeReceta | null {
  const t = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/colacion|snack|media manana|pre ?entreno|post ?entreno/.test(t)) return 'SNACK';
  if (/postre/.test(t)) return 'DESSERT';
  if (/desayuno|merienda/.test(t)) return 'BREAKFAST_OR_SNACK_MEAL';
  if (/almuerzo|cena/.test(t)) return 'LUNCH_OR_DINNER';
  return null;
}

/** En los filtros, las recetas que todavía no tienen tipo. */
export const SIN_TIPO_DE_COMIDA = 'UNSPECIFIED' as const;
export const NOMBRE_DE_SIN_TIPO = 'Sin indicar';
/** Los tipos de una receta, sin repetir y en el orden de la lista. */
export const TiposDeComidaSchema = z
  .array(TipoDeComidaDeRecetaSchema)
  .max(TIPOS_DE_COMIDA_DE_RECETA.length)
  .transform((t) => TIPOS_DE_COMIDA_DE_RECETA.filter((x) => t.includes(x)));

/** Los parámetros de los filtros de API-REC-02 y API-RCT-01 (DL-238), como los arma el cliente. */
export type FiltrosDeRecetasEnLaApi = {
  q?: string;
  mealType?: string;
  containsFood?: string;
  withoutFood?: string;
  minProteinG?: string;
  minKcal?: string;
  maxKcal?: string;
  sort?: 'recent' | 'name' | 'use';
};

/** Lo que se calcula: porciones e ingredientes. */
export const CalcularRecetaRequestSchema = z.strictObject({
  servings: z.number().int().min(1).max(50),
  ingredients: z.array(IngredienteDeRecetaEntradaSchema).min(1).max(40),
});
export type CalcularRecetaRequest = z.infer<typeof CalcularRecetaRequestSchema>;

/** API-REC-01. */
export const CrearRecetaRequestSchema = CalcularRecetaRequestSchema.extend({
  name: Texto(120),
  description: z.string().trim().max(500).nullable(),
  steps: z.array(Texto(500)).max(20),
  /** DL-238: para qué comidas sirve. Sin el campo, no cambia (al crear, «Sin indicar»). */
  mealTypes: TiposDeComidaSchema.optional(),
});
export type CrearRecetaRequest = z.infer<typeof CrearRecetaRequestSchema>;

/** API-REC-04: la versión nueva completa, con la versión del recurso que se vio. */
export const EditarRecetaRequestSchema = CrearRecetaRequestSchema.extend({ expectedVersion: TokenDeVersionSchema });
export type EditarRecetaRequest = z.infer<typeof EditarRecetaRequestSchema>;

/** API-REC-05: asociar o reemplazar la imagen con un medio propio `AVAILABLE` de finalidad `RECIPE_REFERENCE`. */
export const AsociarImagenDeRecetaRequestSchema = z.strictObject({ mediaId: IdOpaco, expectedVersion: TokenDeVersionSchema });
export type AsociarImagenDeRecetaRequest = z.infer<typeof AsociarImagenDeRecetaRequestSchema>;

// ─── Salida ─────────────────────────────────────────────────────────────────────────────────────

export const IngredienteDeRecetaSchema = z.strictObject({
  order: z.number().int().positive(),
  catalogItemId: IdOpaco,
  catalogItemVersionId: IdOpaco,
  /** El nombre de esa versión del catálogo. */
  name: z.string(),
  quantity: CantidadDeIngredienteSchema,
  preparationState: EstadoDePreparacionSchema,
});
export type IngredienteDeReceta = z.infer<typeof IngredienteDeRecetaSchema>;

/**
 * DL-191 (REC-D10) · las rutas de lectura ya firmadas de la imagen de una receta del Recetario de BE: la miniatura para la
 * lista y la grande para el detalle. Vienen con la receta, así una lista de 50 no pide 50 accesos. Vencen juntas.
 */
export const RutasDeLaImagenSchema = z.strictObject({
  thumbnail: RutaDeLecturaDeMedioSchema,
  large: RutaDeLecturaDeMedioSchema,
  expiresAt: Instante,
});
export type RutasDeLaImagen = z.infer<typeof RutasDeLaImagenSchema>;

/** La imagen de referencia: no mide la porción ni demuestra un consumo. */
export const ImagenDeRecetaSchema = z.strictObject({
  mediaId: IdOpaco,
  provenance: ProcedenciaDeMedioSchema,
  authorship: z.string().nullable(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  attachedAt: Instante,
  /**
   * DL-191: las rutas ya firmadas, en una receta del Recetario de BE, en la lista de las propias (API-REC-02, 15 minutos y
   * sin caché las privadas) y en lo que revisa Administración. Sin ellas, se pide API-MED-03.
   */
  paths: RutasDeLaImagenSchema.optional(),
});
export type ImagenDeReceta = z.infer<typeof ImagenDeRecetaSchema>;

/**
 * DL-191 (REC-05) · de quién es la receta: propia del profesional («Mis recetas») o del Recetario de BE (de todos los
 * profesionales de Nutrición, de solo lectura).
 */
export const OrigenDeRecetaSchema = z.enum(['OWN', 'BE_RECIPE_BOOK']);
export type OrigenDeReceta = z.infer<typeof OrigenDeRecetaSchema>;

/** DL-191 (REC-07, REC-08) · en qué está una propuesta al Recetario de BE. */
export const EstadoDePropuestaSchema = z.enum(['PENDING', 'ADDED', 'REJECTED']);
export type EstadoDePropuesta = z.infer<typeof EstadoDePropuestaSchema>;

/** DL-191 · la última propuesta de una receta propia al Recetario de BE, para decirla en «Mis recetas». */
export const PropuestaDeLaRecetaSchema = z.strictObject({
  proposalId: IdOpaco,
  status: EstadoDePropuestaSchema,
  /** La versión de la receta que se propuso. */
  versionNumber: z.number().int().positive(),
  proposedAt: Instante,
  decidedAt: Instante.nullable(),
  /** El motivo, si Administración la rechazó y lo escribió. */
  reason: z.string().nullable(),
});
export type PropuestaDeLaReceta = z.infer<typeof PropuestaDeLaRecetaSchema>;

export const RecetaSchema = z.strictObject({
  recipeId: IdOpaco,
  /** La versión del recurso, para `expectedVersion`: cambia con cada versión nueva y con cada cambio de imagen. */
  version: TokenDeVersionSchema,
  /** La versión vigente de la receta (la de los ingredientes), la que se ofrece como opción. */
  recipeVersionId: IdOpaco,
  versionNumber: z.number().int().positive(),
  name: z.string(),
  description: z.string().nullable(),
  servings: z.number().int().positive(),
  ingredients: z.array(IngredienteDeRecetaSchema),
  steps: z.array(z.string()),
  calculation: CalculoDeRecetaSchema,
  image: ImagenDeRecetaSchema.nullable(),
  createdAt: Instante,
  updatedAt: Instante,
  /** DL-191: propia o del Recetario de BE (de solo lectura). */
  origin: OrigenDeRecetaSchema,
  /** DL-191: si es una copia propia de una receta del Recetario de BE, cuál. */
  copiedFrom: z.strictObject({ recipeId: IdOpaco, name: z.string() }).nullable(),
  /** DL-191: la última propuesta de esta receta propia al Recetario de BE, si la hay. */
  proposal: PropuestaDeLaRecetaSchema.nullable(),
  /** DL-238: para qué comidas sirve; vacía, «Sin indicar». */
  mealTypes: z.array(TipoDeComidaDeRecetaSchema),
});
export type Receta = z.infer<typeof RecetaSchema>;
export const RecetaResponseSchema = z.strictObject({ data: RecetaSchema });

/** API-REC-03: la receta con el historial de sus versiones, de la más vieja a la más nueva. */
export const DetalleDeRecetaResponseSchema = z.strictObject({
  data: RecetaSchema.extend({
    versions: z.array(z.strictObject({ recipeVersionId: IdOpaco, versionNumber: z.number().int().positive(), name: z.string(), recordedAt: Instante })),
  }),
});
export type DetalleDeRecetaResponse = z.infer<typeof DetalleDeRecetaResponseSchema>;

/**
 * API-REC-02 y API-RCT-01. Pedido del 10/12 (el panel de recetas del editor del plan, DL-238):
 * - `usedInPlans`, en cada receta: en cuántos planes de este profesional está, en su versión vigente (la misma cuenta que
 *   ordena `sort=use`). Es de quien lee: no es un dato de la receta.
 * - `total`: cuántas recetas cumplen lo pedido (los filtros y el texto), en todas las páginas.
 */
export const RecetaDeLaListaSchema = RecetaSchema.extend({ usedInPlans: z.number().int().nonnegative() });
export type RecetaDeLaLista = z.infer<typeof RecetaDeLaListaSchema>;
export const ListaDeRecetasResponseSchema = z.strictObject({ data: z.array(RecetaDeLaListaSchema), page: PaginaSchema, total: z.number().int().nonnegative() });
export type ListaDeRecetasResponse = z.infer<typeof ListaDeRecetasResponseSchema>;

export const CalculoDeRecetaResponseSchema = z.strictObject({ data: CalculoDeRecetaSchema });
export type CalculoDeRecetaResponse = z.infer<typeof CalculoDeRecetaResponseSchema>;
