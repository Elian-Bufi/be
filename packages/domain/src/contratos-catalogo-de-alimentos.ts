/**
 * DL-215 (pedido de Dirección del 2026-12-02: «cada cosa del Catálogo de BE debería tener un ABM bien hecho; también uno de
 * alimentos») · el catálogo de alimentos de BE en Administración: darlos de alta, cambiarlos y darlos de baja sin borrar
 * nada. Sigue la familia ALI de DL-180 (API-ALI-10 a 14), con la autorización de WP-ADMINISTRACION (la sesión
 * administrativa con el segundo factor) y el patrón de los ejercicios de todos (DL-207).
 *
 * - **API-ALI-10** `POST /admin/food-catalog/query`: el catálogo de BE (la tabla oficial, el canon, lo importado de Open Food
 *   Facts y, solo en `test` y desarrollo, la demostración; nunca una carga a mano de un profesional, que es de quien la
 *   cargó, NUA-D14), con el buscador que tolera tildes y nombres alternativos, y los filtros de estado, origen y grupo.
 * - **API-ALI-11** `GET /admin/food-catalog/{catalogItemId}`: uno, con su historia, cuántas cargas a mano lo tienen como
 *   equivalente y las recetas del Recetario de BE que lo citan.
 * - **API-ALI-12** `POST /admin/food-catalog`: el alta, siempre en el canon (un alimento de BE, con su fuente).
 * - **API-ALI-13** `POST /admin/food-catalog/{catalogItemId}/changes`: cada campo presente reemplaza al vigente. Lo que se
 *   puede cambiar depende del origen (`editable`): los valores de la tabla oficial y de Open Food Facts son los de su fuente
 *   (RF-060) y no se cambian; la base (100 g o 100 ml) no cambia después del alta.
 * - **API-ALI-14** `POST /admin/food-catalog/{catalogItemId}/availability`: dar de baja (una versión RETIRADO) o volver a
 *   dar de alta (una DISPONIBLE).
 *
 * Nada se borra: todo es historia por adición, y lo que ya cita un alimento (las instantáneas de los planes activados, las
 * recetas y los registros) conserva la versión que citaba (REG-06-101). Cambiar, dar de baja y volver a dar de alta van
 * contra la versión que se vio (`expectedVersion`, «v» y la cantidad de cambios de todas sus historias): si cambió, 409
 * VERSION_CONFLICT. El nombre no se repite entre los alimentos de BE disponibles (sin tildes ni mayúsculas), tampoco al
 * renombrar ni al volver a dar de alta. Nada de esto viaja a la APK: es de Administración.
 */
import { z } from 'zod';
import { GrupoDeAlimentoSchema, MedidasCaserasSchema, NOMBRE_DEL_GRUPO, type GrupoDeAlimento } from './alimentos-del-catalogo';
import { IdOpaco, Instante } from './contratos';
import { NombreAlternativoPedidoSchema, NombreAlternativoVigenteSchema, nombreComparable } from './contratos-ejercicios-de-administracion';
import { ComposicionSchema, type Composicion } from './contratos-nutricion';
import { FuenteExternaDeAlimentoSchema } from './contratos-procedencia-externa';
import { PaginaSchema, TokenDeVersionSchema } from './contratos-vinculo';

const Texto = (max: number) => z.string().trim().min(1).max(max);

/** El largo del nombre de un alimento (el de la carga a mano y el CHECK de los nombres alternativos). */
export const LARGO_DEL_NOMBRE_DE_ALIMENTO = 120;
/** El largo de la fuente citada (el CHECK de `alimento_del_canon`). */
export const LARGO_DE_LA_FUENTE_DEL_ALIMENTO = 500;

/**
 * De dónde viene un alimento del catálogo de BE: la tabla oficial (USDA FoodData Central · SR Legacy, sembrada por BE), el
 * canon (lo que sumó o dio de alta Administración), Open Food Facts (lo importó un profesional y es de todos, DL-141 D-1) o
 * la demostración (solo `test` y desarrollo la ofrecen, UF-09).
 */
export const OrigenDeAlimentoDeBeSchema = z.enum(['OFFICIAL_TABLE', 'CANON', 'OPEN_FOOD_FACTS', 'DEMO']);
export type OrigenDeAlimentoDeBe = z.infer<typeof OrigenDeAlimentoDeBeSchema>;
export const ORIGENES_DE_ALIMENTO_DE_BE: readonly OrigenDeAlimentoDeBe[] = OrigenDeAlimentoDeBeSchema.options;

/** Lo que muestra la lista: los disponibles (por omisión), los dados de baja o todos. */
export const EstadoEnElCatalogoDeAlimentosSchema = z.enum(['AVAILABLE', 'RETIRED', 'ALL']);
export type EstadoEnElCatalogoDeAlimentos = z.infer<typeof EstadoEnElCatalogoDeAlimentosSchema>;

/** Qué se puede cambiar de un alimento según su origen. El website no lo deduce: lo dice la API. */
export const EditableDelAlimentoDeBeSchema = z.strictObject({
  /** El nombre (una versión nueva). Todo, salvo la demostración. */
  name: z.boolean(),
  /** Los valores (una versión nueva). Solo el canon: los de la tabla oficial y Open Food Facts son de su fuente (RF-060). */
  composition: z.boolean(),
  /** La fuente citada. Solo el canon: la de la tabla oficial y Open Food Facts es de solo lectura. */
  source: z.boolean(),
  /** El grupo, las medidas caseras y los otros nombres. Todo, salvo la demostración. */
  details: z.boolean(),
});
export type EditableDelAlimentoDeBe = z.infer<typeof EditableDelAlimentoDeBeSchema>;

/** Lo que se puede cambiar según el origen (la misma regla en la API y en el website). */
export function editableSegunElOrigen(origen: OrigenDeAlimentoDeBe): EditableDelAlimentoDeBe {
  return { name: origen !== 'DEMO', composition: origen === 'CANON', source: origen === 'CANON', details: origen !== 'DEMO' };
}

/**
 * De dónde salen sus valores: la cita del canon (la tabla, la publicación o el rótulo) o la fuente externa de la tabla
 * oficial y de Open Food Facts (proveedor, identificador, licencia y, en USDA, la descripción original y la preparación).
 */
export const FuenteDelAlimentoDeBeSchema = z.strictObject({
  citation: z.string().nullable(),
  external: FuenteExternaDeAlimentoSchema.nullable(),
});
export type FuenteDelAlimentoDeBe = z.infer<typeof FuenteDelAlimentoDeBeSchema>;

/** Cada cambio de la historia de un alimento, por adición: qué, el dato nuevo, quién (`null`: BE) y cuándo. */
export const TipoDeCambioDelAlimentoSchema = z.enum([
  'ADDED',
  'SEEDED',
  'IMPORTED',
  'NAME',
  'COMPOSITION',
  'SOURCE',
  'RETIRED',
  'REINSTATED',
  'GROUP',
  'MEASURES',
  'ALTERNATIVE_NAME_ADDED',
  'ALTERNATIVE_NAME_REMOVED',
]);
export type TipoDeCambioDelAlimento = z.infer<typeof TipoDeCambioDelAlimentoSchema>;
export const CambioDelAlimentoDeBeSchema = z.strictObject({
  kind: TipoDeCambioDelAlimentoSchema,
  /** El dato nuevo: el nombre, la fuente, el grupo (su código) o el nombre alternativo; `null` si no hace falta. */
  detail: z.string().nullable(),
  /** Quién, por su nombre administrativo; `null`: BE (una migración o un proveedor). */
  by: z.string().nullable(),
  at: Instante,
  /** El motivo de una baja o del retiro de un nombre, si se escribió. */
  reason: z.string().nullable(),
});
export type CambioDelAlimentoDeBe = z.infer<typeof CambioDelAlimentoDeBeSchema>;

/** Una receta del Recetario de BE que lo cita en su versión vigente, y si cita la versión de hoy del alimento. */
export const UsoEnElRecetarioSchema = z.strictObject({
  recipeId: IdOpaco,
  name: z.string(),
  /** Si la receta está disponible en el Recetario (no dada de baja). */
  available: z.boolean(),
  /** `true`: cita la versión vigente del alimento; `false`: una anterior (conserva su cálculo). */
  current: z.boolean(),
});
export type UsoEnElRecetario = z.infer<typeof UsoEnElRecetarioSchema>;

export const AlimentoDeBeAdministradoSchema = z.strictObject({
  catalogItemId: IdOpaco,
  /** La versión vigente (la terminal de la cadena). */
  versionId: IdOpaco,
  /** El token para cambiarlo o darlo de baja: «v» y la cantidad de cambios de todas sus historias. */
  version: TokenDeVersionSchema,
  name: z.string(),
  composition: ComposicionSchema,
  foodGroup: GrupoDeAlimentoSchema.nullable(),
  /** Sus medidas caseras vigentes; vacía, ninguna. */
  householdMeasures: MedidasCaserasSchema,
  alternativeNames: z.array(NombreAlternativoVigenteSchema),
  /** `false`: dado de baja. */
  available: z.boolean(),
  origin: OrigenDeAlimentoDeBeSchema,
  source: FuenteDelAlimentoDeBeSchema,
  editable: EditableDelAlimentoDeBeSchema,
  createdAt: Instante,
  updatedAt: Instante,
  /** En el detalle y en lo que responden los cambios: la historia, lo más nuevo primero (hasta 100). */
  history: z.array(CambioDelAlimentoDeBeSchema).max(100).optional(),
  /** En el detalle: cuántas cargas a mano lo tienen como su equivalente verificado. */
  equivalentOf: z.number().int().nonnegative().optional(),
  /** En el detalle: las recetas del Recetario de BE que lo citan (hasta 50). */
  recipeBookUses: z.array(UsoEnElRecetarioSchema).max(50).optional(),
});
export type AlimentoDeBeAdministrado = z.infer<typeof AlimentoDeBeAdministradoSchema>;
export const AlimentoDeBeAdministradoResponseSchema = z.strictObject({ data: AlimentoDeBeAdministradoSchema });
export type AlimentoDeBeAdministradoResponse = z.infer<typeof AlimentoDeBeAdministradoResponseSchema>;

// ─── API-ALI-10 ──────────────────────────────────────────────────────────────────────────────

/** Sin `state`, los disponibles. `q` busca en el nombre y en los otros nombres, sin tildes ni mayúsculas. */
export const ConsultarCatalogoDeAlimentosRequestSchema = z.strictObject({
  q: z.string().trim().max(80).optional(),
  state: EstadoEnElCatalogoDeAlimentosSchema.optional(),
  origin: OrigenDeAlimentoDeBeSchema.optional(),
  group: GrupoDeAlimentoSchema.optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(200).optional(),
});
export type ConsultarCatalogoDeAlimentosRequest = z.infer<typeof ConsultarCatalogoDeAlimentosRequestSchema>;
export const ListaDelCatalogoDeAlimentosResponseSchema = z.strictObject({ data: z.array(AlimentoDeBeAdministradoSchema), page: PaginaSchema });
export type ListaDelCatalogoDeAlimentosResponse = z.infer<typeof ListaDelCatalogoDeAlimentosResponseSchema>;

// ─── API-ALI-12 ──────────────────────────────────────────────────────────────────────────────

/** El alta, en el canon: el nombre, los valores (con su base) y la fuente son obligatorios; lo demás, opcional. */
export const CrearAlimentoDeBeRequestSchema = z.strictObject({
  name: Texto(LARGO_DEL_NOMBRE_DE_ALIMENTO),
  composition: ComposicionSchema,
  source: Texto(LARGO_DE_LA_FUENTE_DEL_ALIMENTO),
  group: GrupoDeAlimentoSchema.optional(),
  householdMeasures: MedidasCaserasSchema.optional(),
  alternativeNames: z.array(NombreAlternativoPedidoSchema).max(20).optional(),
});
export type CrearAlimentoDeBeRequest = z.infer<typeof CrearAlimentoDeBeRequestSchema>;

// ─── API-ALI-13 ──────────────────────────────────────────────────────────────────────────────

/**
 * Cambiar: cada campo presente reemplaza al vigente (las listas, completas: una vacía quita todo); el ausente no cambia. Lo
 * igual no agrega nada a la historia. Cambiar los valores del canon pide la fuente (`source`) de los nuevos. Uno dado de
 * baja no se cambia: primero se vuelve a dar de alta. El grupo se cambia pero no se quita.
 */
export const CambiarAlimentoDeBeRequestSchema = z.strictObject({
  expectedVersion: TokenDeVersionSchema,
  name: Texto(LARGO_DEL_NOMBRE_DE_ALIMENTO).optional(),
  composition: ComposicionSchema.optional(),
  source: Texto(LARGO_DE_LA_FUENTE_DEL_ALIMENTO).optional(),
  group: GrupoDeAlimentoSchema.optional(),
  householdMeasures: MedidasCaserasSchema.optional(),
  alternativeNames: z.array(NombreAlternativoPedidoSchema).max(20).optional(),
});
export type CambiarAlimentoDeBeRequest = z.infer<typeof CambiarAlimentoDeBeRequestSchema>;

// ─── API-ALI-14 ──────────────────────────────────────────────────────────────────────────────

/** RETIRE: darlo de baja (con un motivo, si se quiere); REINSTATE: volver a darlo de alta. El mismo estado: 422. */
export const DisponibilidadDeAlimentoDeBeRequestSchema = z.strictObject({
  expectedVersion: TokenDeVersionSchema,
  decision: z.enum(['RETIRE', 'REINSTATE']),
  reason: z.string().trim().max(300).optional(),
});
export type DisponibilidadDeAlimentoDeBeRequest = z.infer<typeof DisponibilidadDeAlimentoDeBeRequestSchema>;

// ─── Reglas compartidas (la API y el website) ─────────────────────────────────────────────────

/**
 * Los límites de los valores, cada 100 g (o cada 100 ml: un líquido denso, como la miel, pesa más que su volumen). Lo que
 * los pasa es un error de unidades o de columna, no un alimento.
 */
export const LIMITES_DE_LA_COMPOSICION = {
  /** Un macronutriente solo, y la suma de proteínas, carbohidratos y grasas (cada 100 g, con un gramo de redondeo). */
  porCienGramos: { macro: 100, suma: 101 },
  porCienMililitros: { macro: 150, suma: 150 },
  /** La grasa pura tiene 900 kcal cada 100 g; nada tiene más. */
  energia: 900,
} as const;

/**
 * Los problemas de unos valores, con su ruta (un 422 del contrato): un macronutriente que pasa su límite
 * (`VALUE_OUT_OF_RANGE`), la suma de proteínas, carbohidratos y grasas que pasa la suya (`MACROS_OVER_TOTAL`), la fibra
 * mayor que los carbohidratos, que la incluyen (`FIBER_OVER_CARBOHYDRATE`), o la energía fuera de rango
 * (`ENERGY_OUT_OF_RANGE`). Los negativos ya los rechaza el esquema.
 */
export function problemasDeComposicion(c: Composicion, prefijo = 'composition'): { code: string; path: string }[] {
  const limites = c.referenceAmount === '100ml' ? LIMITES_DE_LA_COMPOSICION.porCienMililitros : LIMITES_DE_LA_COMPOSICION.porCienGramos;
  const problemas: { code: string; path: string }[] = [];
  for (const campo of ['proteinG', 'carbohydrateG', 'fatG'] as const) {
    if (c[campo] > limites.macro) problemas.push({ code: 'VALUE_OUT_OF_RANGE', path: `${prefijo}.${campo}` });
  }
  if (c.proteinG + c.carbohydrateG + c.fatG > limites.suma) problemas.push({ code: 'MACROS_OVER_TOTAL', path: prefijo });
  if (typeof c.fiberG === 'number' && c.fiberG > c.carbohydrateG) problemas.push({ code: 'FIBER_OVER_CARBOHYDRATE', path: `${prefijo}.fiberG` });
  if (c.energyKcal > LIMITES_DE_LA_COMPOSICION.energia) problemas.push({ code: 'ENERGY_OUT_OF_RANGE', path: `${prefijo}.energyKcal` });
  return problemas;
}

/**
 * La energía que se espera de los macronutrientes, con los factores generales de Atwater (4 kcal por gramo de proteína y
 * de carbohidrato, 9 de grasa; la fibra, incluida en los carbohidratos, aporta 2 en lugar de 4). Es la regla con la que
 * se curó el catálogo base (`scripts/catalogo-base.test.mjs`).
 */
export function energiaEsperada(c: Pick<Composicion, 'proteinG' | 'carbohydrateG' | 'fatG' | 'fiberG'>): number {
  return Math.round(4 * c.proteinG + 4 * c.carbohydrateG - 2 * (c.fiberG ?? 0) + 9 * c.fatG);
}

/**
 * Si la energía es coherente con los macronutrientes: USDA usa factores propios de cada alimento, que pueden dar bastante
 * menos (el cacao, el salvado) pero nunca mucho más. Fuera de esto, el website avisa y deja guardar igual (la fuente manda).
 */
export function energiaCoherente(c: Pick<Composicion, 'energyKcal' | 'proteinG' | 'carbohydrateG' | 'fatG' | 'fiberG'>): boolean {
  const estimada = 4 * c.proteinG + 4 * c.carbohydrateG - 2 * (c.fiberG ?? 0) + 9 * c.fatG;
  return c.energyKcal <= 1.15 * estimada + 20 && c.energyKcal >= 0.6 * estimada - 20;
}

/** Unos valores como se guardan: sin la fibra si no se sabe (ausente es «sin dato», nunca cero). */
export function composicionNormalizada(c: Composicion): Composicion {
  return {
    referenceAmount: c.referenceAmount,
    energyKcal: c.energyKcal,
    proteinG: c.proteinG,
    carbohydrateG: c.carbohydrateG,
    fatG: c.fatG,
    ...(typeof c.fiberG === 'number' ? { fiberG: c.fiberG } : {}),
  };
}

/** Si dos valores son los mismos (la fibra ausente y la nula son lo mismo: sin dato). */
export function mismaComposicion(a: Composicion, b: Composicion): boolean {
  return JSON.stringify(composicionNormalizada(a)) === JSON.stringify(composicionNormalizada(b));
}

/** Un nombre de alimento como se compara: sin tildes, en minúsculas y con un espacio entre palabras (como los ejercicios). */
export const nombreDeAlimentoComparable = nombreComparable;

// ─── Los textos de la pantalla de Administración ──────────────────────────────────────────────

const base = (ml: boolean): string => (ml ? 'cada 100 ml' : 'cada 100 g');

export const COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION = {
  menu: 'Alimentos',
  menuNota: 'Darlos de alta, cambiarlos o darlos de baja; revisar las cargas a mano',
  titulo: 'Alimentos del catálogo de BE',
  bajada:
    'Los alimentos que ven todos los profesionales de Nutrición al armar un plan o una receta: la tabla oficial, el canon de BE y lo importado de Open Food Facts. Dar de baja uno no borra nada: deja de aparecer en el buscador, y los planes, las recetas y los registros que ya lo usan lo siguen mostrando como estaba.',
  /** Las tres vistas de `/admin/foods`: el catálogo (por omisión) y la revisión de las cargas a mano (DL-180). */
  vistas: { catalogo: 'Catálogo de BE', parecidos: 'Parecidos', cargas: 'Cargas a mano' },
  vistasRotulo: 'Qué ver de los alimentos',
  buscar: 'Buscar por nombre',
  buscarAyuda: 'Encuentra también por los otros nombres, sin importar las tildes.',
  filtro: 'Mostrar',
  estados: { AVAILABLE: 'Disponibles', RETIRED: 'Dados de baja', ALL: 'Todos' } as const satisfies Record<EstadoEnElCatalogoDeAlimentos, string>,
  origenFiltro: 'Origen',
  grupoFiltro: 'Grupo',
  todos: 'Todos',
  origen: { OFFICIAL_TABLE: 'Tabla oficial (USDA)', CANON: 'Canon de BE', OPEN_FOOD_FACTS: 'Open Food Facts', DEMO: 'De demostración' } as const satisfies Record<OrigenDeAlimentoDeBe, string>,
  nuevo: 'Nuevo alimento',
  cargando: 'Cargando…',
  noSePudoLeer: 'No se pudo leer el catálogo. Revisá la conexión y probá de nuevo.',
  reintentar: 'Reintentar',
  ningunoConBusqueda: 'No hay alimentos del catálogo con esa búsqueda o esos filtros.',
  ninguno: { AVAILABLE: 'No hay alimentos disponibles con estos filtros.', RETIRED: 'No hay alimentos dados de baja.', ALL: 'No hay alimentos con estos filtros.' } as const satisfies Record<EstadoEnElCatalogoDeAlimentos, string>,
  verMas: 'Ver más',
  editar: 'Editar',
  ver: 'Ver',
  dadoDeBaja: 'Dado de baja',
  sinGrupo: 'Sin grupo',
  cadaCien: (ml: boolean): string => (ml ? 'Cada 100 ml' : 'Cada 100 g'),
  sinDato: 'sin dato',
  conMedidas: (n: number): string => (n === 1 ? 'con 1 medida casera' : `con ${n} medidas caseras`),
  tambien: (nombres: string): string => `También: ${nombres}`,
  actualizado: (fecha: string): string => `actualizado el ${fecha}`,
  formulario: {
    tituloNuevo: 'Nuevo alimento del canon de BE',
    tituloEditar: (nombre: string): string => `Editar «${nombre}»`,
    tituloVer: (nombre: string): string => `«${nombre}»`,
    queEsElAlta: 'Nace un alimento del canon de BE, que ven todos los profesionales de Nutrición como «Verificado», con la fuente que cites.',
    nombre: 'Nombre',
    nombreAyuda: 'Como lo va a buscar un profesional. Cambiarlo no cambia los planes activados, las recetas ni los registros que ya lo usan.',
    nombreFijo: 'Es de demostración: el nombre no se cambia.',
    base: 'Los valores son',
    bases: { '100g': 'Cada 100 g (un sólido)', '100ml': 'Cada 100 ml (un líquido)' } as const,
    baseAyuda: 'Se elige al darlo de alta y no cambia después: las cantidades de los planes y de las recetas dependen de ella.',
    baseFija: (ml: boolean): string => `Los valores son ${base(ml)}. La base no cambia después del alta.`,
    valores: 'Valores',
    convencion: 'Los carbohidratos son los totales, calculados por diferencia y con la fibra incluida, como en la tabla oficial (USDA).',
    energia: 'Energía (kcal)',
    proteinas: 'Proteínas (g)',
    carbohidratos: 'Carbohidratos totales (g)',
    grasas: 'Grasas (g)',
    fibra: 'Fibra (g), si la sabés',
    sinFibra: 'Sin la fibra, el cálculo la muestra como sin dato.',
    energiaEsperada: (kcal: number): string => `Con estos valores, la energía esperada ronda las ${kcal} kcal.`,
    energiaRara: (kcal: number): string => `Con estos valores, la energía esperada ronda las ${kcal} kcal. Revisalo, o guardalo igual si la fuente lo dice así.`,
    guardarIgual: 'Guardarlo igual',
    valoresDeLaTablaOficial: 'Los valores de la tabla oficial no se cambian: si hacen falta otros, creá uno del canon a partir de este.',
    valoresDeOpenFoodFacts: 'Los valores de Open Food Facts son los del producto importado y no se cambian: si hacen falta otros, creá uno del canon a partir de este.',
    soloDemostracion: 'Es de demostración: solo se puede dar de baja o volver a dar de alta.',
    crearDelCanon: 'Crear uno del canon a partir de este',
    grupoNoSeQuita: 'El grupo no se puede quitar: si no corresponde ninguno, elegí «Otros».',
    alternativos: 'Otros nombres',
    alternativosAyuda: 'Los de otro país o el inglés: el buscador los encuentra igual.',
    agregarAlternativo: 'Agregar otro nombre',
    quitarAlternativo: (nombre: string): string => `Quitar «${nombre || 'el nombre sin completar'}»`,
    nombreAlternativo: 'Otro nombre',
    idioma: 'Idioma',
    idiomas: { ES: 'Castellano', EN: 'Inglés' } as const,
    region: 'País (opcional)',
    regionAyuda: 'Dos letras: AR, ES, MX…',
    fuente: 'Fuente',
    fuenteAyuda: 'La tabla, la publicación o el rótulo de donde salen estos valores, con lo que haga falta para encontrarlo (edición, código o página).',
    fuenteDeLosNuevos: 'Cambiaste los valores: decí de dónde salen los nuevos.',
    fuenteDeSoloLectura: 'Fuente (no se cambia)',
    tablaOficial: (id: string): string => `USDA FoodData Central · SR Legacy, FDC ${id}`,
    descripcionOriginal: (d: string): string => `Descripción original: ${d}`,
    preparacion: (p: string): string => `Preparación: ${p}`,
    producto: (id: string): string => `Open Food Facts, producto ${id}`,
    licencia: (l: string): string => `Licencia: ${l}`,
    fuenteSugerida: (id: string): string => `A partir de USDA FoodData Central · SR Legacy, FDC ${id}`,
    crear: 'Dar de alta el alimento',
    guardar: 'Guardar los cambios',
    guardando: 'Guardando…',
    cancelar: 'Cancelar',
    cerrar: 'Cerrar',
    sinCambios: 'No cambiaste nada todavía.',
    revisa: 'Revisá lo marcado antes de guardar:',
  },
  /** Las validaciones, en voseo: las mismas reglas en el website y en la API. */
  validacion: {
    faltaElNombre: 'Escribí el nombre del alimento.',
    faltaLaFuente: 'Falta la fuente.',
    macroFueraDeRango: (max: number, ml: boolean): string => `No puede pasar de ${max} g ${base(ml)}.`,
    sumaFueraDeRango: (max: number, ml: boolean): string => `Proteínas, carbohidratos y grasas no pueden sumar más de ${max} g ${base(ml)}.`,
    fibraMayor: 'La fibra no puede ser más que los carbohidratos totales: los incluyen.',
    energiaFueraDeRango: (ml: boolean): string => `La energía no puede pasar de ${LIMITES_DE_LA_COMPOSICION.energia} kcal ${base(ml)}.`,
    regionInvalida: 'El país va con dos letras, como AR.',
    alternativoRepetido: 'Hay un nombre repetido o igual al nombre del alimento.',
  },
  baja: {
    dar: 'Dar de baja',
    pregunta: (nombre: string): string => `¿Dar de baja «${nombre}»?`,
    explicacion:
      'Deja de aparecer en el buscador de los profesionales y no se puede sumar a nada nuevo. Los planes activados, las recetas y los registros que ya lo usan lo siguen mostrando como estaba. Un borrador que lo usa se sigue guardando, pero hay que cambiarlo antes de activarlo. Se puede volver a dar de alta cuando quieras.',
    equivalentes: (n: number): string => `Es el equivalente verificado de ${n === 1 ? '1 carga a mano' : `${n} cargas a mano`}: el buscador va a dejar de sugerirlo en su lugar.`,
    motivo: 'Motivo (si querés)',
    motivoAyuda: 'Queda en la historia del alimento.',
    confirmar: 'Sí, dar de baja',
    cancelar: 'No, dejarlo como está',
    dandoDeBaja: 'Dando de baja…',
    reactivar: 'Volver a dar de alta',
    retiradoNoSeEdita: 'Está dado de baja: para cambiarlo, primero volvé a darlo de alta.',
  },
  historia: {
    titulo: 'Historia',
    vacia: 'Sin cambios registrados.',
    quien: (nombre: string | null): string => nombre ?? 'BE',
  },
  loUsan: {
    titulo: 'Lo usan',
    queConserva: 'Los planes activados, las recetas y los registros guardan la versión que citaban: un cambio acá no los toca. Un borrador usa la versión de hoy.',
    ningunaReceta: 'Ninguna receta del Recetario de BE lo usa.',
    receta: (nombre: string, deHoy: boolean, disponible: boolean): string =>
      `«${nombre}»${disponible ? '' : ' (dada de baja)'}: ${deHoy ? 'con la versión de hoy' : 'con una versión anterior; versioná la receta si querés que use la de hoy'}.`,
    equivalenteDe: (n: number): string => (n === 1 ? 'Es el equivalente verificado de 1 carga a mano.' : `Es el equivalente verificado de ${n} cargas a mano.`),
  },
  hecho: {
    creado: (nombre: string): string => `Se dio de alta «${nombre}». Podés seguir completándolo acá.`,
    guardado: (nombre: string): string => `Se guardaron los cambios de «${nombre}».`,
    dadoDeBaja: (nombre: string): string => `Se dio de baja «${nombre}».`,
    reactivado: (nombre: string): string => `«${nombre}» volvió a estar disponible.`,
    abrirEnElCatalogo: 'Abrirlo en el catálogo',
  },
  errores: {
    conflicto: 'Este alimento cambió en otra pestaña o lo cambió otra persona de Administración. Volvé a leerlo para ver cómo está ahora.',
    volverALeer: 'Volver a leerlo',
    nombreRepetido: 'Ya hay un alimento disponible con ese nombre en el catálogo de BE.',
    nombreRepetidoAlReactivar: 'Ya hay otro alimento disponible con ese nombre. Para volver a darlo de alta, primero cambiale el nombre al otro o dalo de baja.',
    esOtroNombreDe: (nombre: string, otro: string): string => `«${nombre}» es otro nombre de «${otro}». ¿Es el mismo alimento?`,
    valoresDeLaFuente: 'Los valores de la tabla oficial y de Open Food Facts no se cambian: creá uno del canon a partir de este.',
    yaEstaba: 'El alimento ya estaba así: se volvió a leer.',
    noEncontrado: 'Ese alimento no está en el catálogo de BE.',
  },
} as const;

/** Un cambio de la historia en palabras: «Cambió el nombre a «Avena»», «Grupo: Cereales, harinas y panificados». */
export function cambioDelAlimentoEnPalabras(c: Pick<CambioDelAlimentoDeBe, 'kind' | 'detail' | 'reason'>): string {
  const d = c.detail ?? '';
  const motivo = c.reason ? ` Motivo: ${c.reason}` : '';
  switch (c.kind) {
    case 'ADDED':
      return 'Lo dio de alta en el canon.';
    case 'SEEDED':
      return 'Lo sembró BE en el catálogo.';
    case 'IMPORTED':
      return 'Se importó de Open Food Facts.';
    case 'NAME':
      return `Cambió el nombre a «${d}».`;
    case 'COMPOSITION':
      return 'Cambió los valores.';
    case 'SOURCE':
      return `Cambió la fuente: ${d}`;
    case 'RETIRED':
      return `Lo dio de baja.${motivo}`;
    case 'REINSTATED':
      return 'Lo volvió a dar de alta.';
    case 'GROUP': {
      const grupo = GrupoDeAlimentoSchema.safeParse(d);
      return `Grupo: ${grupo.success ? NOMBRE_DEL_GRUPO[grupo.data as GrupoDeAlimento] : d}.`;
    }
    case 'MEASURES':
      return 'Cambiaron las medidas caseras.';
    case 'ALTERNATIVE_NAME_ADDED':
      return `Sumó el nombre «${d}».`;
    case 'ALTERNATIVE_NAME_REMOVED':
      return `Quitó el nombre «${d}».${motivo}`;
  }
}
