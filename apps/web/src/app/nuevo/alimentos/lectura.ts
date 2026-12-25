/**
 * Cómo se leen, se ordenan y se eligen los alimentos en la versión nueva, sin React (`test/nuevo-alimentos.test.mjs`).
 *
 * - **Todo va cada 100,** como en el catálogo: 100 g, o 100 ml en lo que se mide así. Lo que falta no es cero: uno sin el dato de
 *   la fibra no está en el mapa de la fibra, y se dice cuántos son.
 * - **Lo que se marca se combina.** «20 g o más de proteínas» y «hasta 5 g de grasas» a la vez: el mapa muestra dos valores por
 *   vez, y lo que se marcó de los otros sigue puesto.
 * - **Los reemplazos son para cambiar uno por otro:** del mismo grupo, con un reparto parecido de sus calorías, y crudos con
 *   crudos o cocidos con cocidos. Cada uno, con cuánto hace falta para dar las mismas.
 */
import {
  claveDeNombreParecido,
  enOrdenAlfabetico,
  enumerarNombres,
  GRUPOS_DE_ALIMENTO,
  ICONO_DEL_GRUPO,
  KCAL_POR_GRAMO,
  leerNumero,
  NOMBRE_DE_LA_MEDIDA,
  NOMBRE_DEL_GRUPO,
  normalizarTexto,
  numero,
  type AlimentoPropio,
  type Composicion,
  type ElementoEncontrado,
  type GrupoDeAlimento,
  type MedidaCasera,
  type NombreDeIcono,
} from '@be/domain';
import { encontrarEn, loBuscado, sinConectores, type LoBuscado, type LoEncontrado } from '../piezas/como-se-busca';
import { conQue } from '../piezas/encontrados';

/** Un espacio que no se parte: el número y su unidad van juntos. */
const JUNTO = ' ';

// ─── Un alimento ──────────────────────────────────────────────────────────────────────────────

/**
 * De quién es: de BE (la tabla oficial, lo que sumó Administración y lo de demostración); tuyo, si lo cargaste a mano; del
 * profesional de un plan tuyo, si además de profesional tenés uno (`OTRO`); o traído de Open Food Facts por un profesional, que es
 * de todos.
 */
export type DeQuien = 'BE' | 'TUYO' | 'OTRO' | 'TRAIDO';

export interface Alimento {
  readonly catalogItemId: string;
  readonly versionId: string;
  readonly name: string;
  readonly de: DeQuien;
  /** Falso: retirado del catálogo. Solo pasa con uno tuyo. */
  readonly available: boolean;
  readonly composition: Composicion;
  /** `null`: no tiene grupo. */
  readonly grupo: GrupoDeAlimento | null;
  readonly medidas: readonly MedidaCasera[];
  /** Como vino del catálogo: de dónde sale, si está verificado y si tiene un equivalente. */
  readonly delCatalogo: ElementoEncontrado | null;
  /** Si lo cargaste vos: su versión y lo que se puede corregir. */
  readonly propio: AlimentoPropio | null;
}

export function deQuienEs(a: Pick<ElementoEncontrado, 'provenance' | 'externalSource' | 'origin'>): DeQuien {
  if (a.provenance === 'PROFESSIONAL_MANUAL') return a.origin.loadedBy === 'ANOTHER_PROFESSIONAL' ? 'OTRO' : 'TUYO';
  return a.externalSource?.provider === 'OPEN_FOOD_FACTS' ? 'TRAIDO' : 'BE';
}

const unoTuyo = (p: AlimentoPropio, delCatalogo: ElementoEncontrado | null): Alimento => ({
  catalogItemId: p.catalogItemId,
  versionId: p.versionId,
  name: p.name,
  de: 'TUYO',
  available: p.available,
  composition: p.composition,
  grupo: p.foodGroup,
  medidas: p.householdMeasures ?? [],
  delCatalogo,
  propio: p,
});

/** El catálogo con los tuyos, por orden alfabético. De uno tuyo manda lo que dice tu lista, que es lo último que cambiaste. */
export function juntar(catalogo: readonly ElementoEncontrado[], propios: readonly AlimentoPropio[]): Alimento[] {
  const tuyos = new Map(propios.map((p) => [p.catalogItemId, p]));
  const estan = new Set(catalogo.map((a) => a.catalogItemId));
  return enOrdenAlfabetico([
    ...catalogo.map((a): Alimento => {
      const propio = tuyos.get(a.catalogItemId);
      if (propio) return unoTuyo(propio, a);
      return { catalogItemId: a.catalogItemId, versionId: a.versionId, name: a.name, de: deQuienEs(a), available: a.available, composition: a.composition, grupo: a.foodGroup ?? null, medidas: a.householdMeasures ?? [], delCatalogo: a, propio: null };
    }),
    ...propios.filter((p) => !estan.has(p.catalogItemId)).map((p) => unoTuyo(p, null)),
  ]);
}

/** Si ya hay otro que se llama así, sin mirar tildes ni mayúsculas. */
export const elQueSeLlamaAsi = <A extends Pick<Alimento, 'name'>>(nombre: string, todos: readonly A[]): A | null => (nombre.trim() === '' ? null : (todos.find((a) => normalizarTexto(a.name) === normalizarTexto(nombre)) ?? null));

/** NUA-D16: el verificado que se llama igual, o casi («milanesas», «milanesa»). Antes de cargar otro, se pregunta si no alcanza con ese. */
export function elVerificadoIgual(nombre: string, todos: readonly Alimento[]): Alimento | null {
  const clave = claveDeNombreParecido(nombre);
  return clave === '' ? null : (todos.find((a) => a.delCatalogo?.originLevel === 'VERIFIED' && claveDeNombreParecido(a.name) === clave) ?? null);
}

const TOPE_DEL_ROTULO = 24;
/** «Papa hervida con piel», de «Papa hervida con piel, solo pulpa comestible»: para el mapa, donde no entra entero. */
export function nombreCorto(nombre: string): string {
  const [primero = nombre] = nombre.split(/, | \(/);
  if (primero.length <= TOPE_DEL_ROTULO) return primero;
  const corte = primero.slice(0, TOPE_DEL_ROTULO).lastIndexOf(' ');
  return `${primero.slice(0, corte > TOPE_DEL_ROTULO / 2 ? corte : TOPE_DEL_ROTULO - 1).trimEnd()}…`;
}

// ─── Lo que trae ──────────────────────────────────────────────────────────────────────────────

export const NUTRIENTES = ['kcal', 'proteinas', 'carbohidratos', 'grasas', 'fibra'] as const;
export type Nutriente = (typeof NUTRIENTES)[number];
/** Lo que se cruza con las calorías en el mapa. */
export type Aporte = Exclude<Nutriente, 'kcal'>;
export const APORTES = ['proteinas', 'carbohidratos', 'grasas', 'fibra'] as const satisfies readonly Aporte[];
/** De estos salen las calorías; la fibra ya está contada en los carbohidratos. */
export const MACROS = ['proteinas', 'carbohidratos', 'grasas'] as const satisfies readonly Aporte[];

interface DatosDelNutriente {
  readonly campo: 'energyKcal' | 'proteinG' | 'carbohydrateG' | 'fatG' | 'fiberG';
  readonly nombre: string;
  /** Para el encabezado de una columna angosta. */
  readonly corto: string;
  readonly unidad: 'kcal' | 'g';
  /** Hasta dónde llega su eje en el mapa, y qué valores se marcan. */
  readonly tope: number;
  readonly guias: readonly number[];
  /** Cuántas calorías pone cada gramo. `null`: no se usa para la cuenta. */
  readonly kcalPorGramo: number | null;
}

export const NUTRIENTE: Readonly<Record<Nutriente, DatosDelNutriente>> = {
  kcal: { campo: 'energyKcal', nombre: 'Calorías', corto: 'kcal', unidad: 'kcal', tope: 920, guias: [0, 25, 50, 100, 200, 300, 450, 600, 900], kcalPorGramo: null },
  proteinas: { campo: 'proteinG', nombre: 'Proteínas', corto: 'Prot.', unidad: 'g', tope: 70, guias: [0, 1, 5, 10, 20, 30, 50], kcalPorGramo: KCAL_POR_GRAMO.proteinas },
  carbohidratos: { campo: 'carbohydrateG', nombre: 'Carbohidratos', corto: 'Carb.', unidad: 'g', tope: 105, guias: [0, 5, 10, 25, 50, 75, 100], kcalPorGramo: KCAL_POR_GRAMO.carbohidratos },
  grasas: { campo: 'fatG', nombre: 'Grasas', corto: 'Gras.', unidad: 'g', tope: 105, guias: [0, 5, 10, 25, 50, 75, 100], kcalPorGramo: KCAL_POR_GRAMO.grasas },
  fibra: { campo: 'fiberG', nombre: 'Fibra', corto: 'Fibra', unidad: 'g', tope: 56, guias: [0, 1, 5, 10, 20, 30, 50], kcalPorGramo: null },
};

/** `null`: no se sabe. Solo pasa con la fibra. */
export const valorDe = (a: Pick<Alimento, 'composition'>, n: Nutriente): number | null => a.composition[NUTRIENTE[n].campo] ?? null;

export const RAYA = '—';
/** Las calorías, enteras; los gramos, con un decimal si lo tienen. Sin la unidad. */
export const enNumeros = (valor: number | null, n: Nutriente): string => (valor === null ? RAYA : numero(valor, n === 'kcal' ? 0 : 1));
/** «165 kcal», «28,9 g»; una raya si no hay dato. */
export const conSuUnidad = (valor: number | null, n: Nutriente): string => (valor === null ? RAYA : `${enNumeros(valor, n)}${JUNTO}${NUTRIENTE[n].unidad}`);

/** «g» o «ml»: en qué se mide. */
export const unidadDe = (c: Pick<Composicion, 'referenceAmount'>): 'g' | 'ml' => (c.referenceAmount === '100ml' ? 'ml' : 'g');
export const cadaCuanto = (c: Pick<Composicion, 'referenceAmount'>): string => `cada 100${JUNTO}${unidadDe(c)}`;

/** «95 kcal, 10 g de proteínas, 4 g de carbohidratos y 3 g de grasas». */
export const enUnaFrase = (composition: Composicion): string =>
  enumerarNombres([conSuUnidad(composition.energyKcal, 'kcal'), ...MACROS.map((m) => `${conSuUnidad(valorDe({ composition }, m), m)} de ${NUTRIENTE[m].nombre.toLowerCase()}`)]);

/** Lo que trae una cantidad. `null`: no se sabe, y nunca es cero. */
export type Valores = Readonly<Record<Nutriente, number | null>>;
export const loQueTrae = (a: Pick<Alimento, 'composition'>, cantidad = 100): Valores =>
  Object.fromEntries(
    NUTRIENTES.map((n) => {
      const v = valorDe(a, n);
      return [n, v === null ? null : (v * cantidad) / 100];
    }),
  ) as Record<Nutriente, number | null>;

/**
 * Lo que queda de una cantidad sin los tres macronutrientes: agua, minerales y lo que no se midió. `null` si no se sabe: falta
 * alguno, o no se mide en gramos: unos mililitros no dicen cuánto pesan.
 */
export function aguaYOtros(v: Valores, cantidad: number, unidad: 'g' | 'ml' | null): number | null {
  if (unidad !== 'g') return null;
  let queda = cantidad;
  for (const m of MACROS) {
    const gramos = v[m];
    if (gramos === null) return null;
    queda -= gramos;
  }
  return Math.max(0, queda);
}

// ─── Cuánto ───────────────────────────────────────────────────────────────────────────────────

/** Lo más que se puede pedir de uno, como la cantidad de un ingrediente. */
export const TOPE_DE_LA_CANTIDAD = 5000;
/** Lo que se suele servir: un aceite se cuenta de a cucharadas y una carne, de a porciones. */
const DE_A_POCO: Readonly<Partial<Record<GrupoDeAlimento, readonly number[]>>> = { FATS: [5, 10, 15, 100], NUTS: [15, 30, 50, 100], SWEETS: [10, 20, 50, 100] };
const DE_SIEMPRE: readonly number[] = [50, 100, 150, 200];

export interface Atajo {
  readonly valor: string;
  readonly texto: string;
  /** Cuánto es, si el atajo es una medida casera. */
  readonly dice?: string;
  readonly cantidad: number;
}
/** Las cantidades que se eligen tocando: unas de siempre y, si las tiene, sus medidas caseras. */
export function atajosDe(a: Pick<Alimento, 'composition' | 'grupo' | 'medidas'>): readonly Atajo[] {
  const en = (n: number): string => `${numero(n)}${JUNTO}${unidadDe(a.composition)}`;
  return [
    ...((a.grupo ? DE_A_POCO[a.grupo] : null) ?? DE_SIEMPRE).map((n) => ({ valor: String(n), texto: en(n), cantidad: n })),
    ...a.medidas.map((m) => ({ valor: m.kind, texto: `1${JUNTO}${NOMBRE_DE_LA_MEDIDA[m.kind].una}`, dice: en(m.amount), cantidad: m.amount })),
  ];
}

// ─── Lo que se escribe al cargar uno ──────────────────────────────────────────────────────────

/** Lo que traen `de` gramos o mililitros, llevado a 100. Muchas etiquetas dicen solo lo que trae una porción. */
const aCien = (valor: number, de: number): number => (de === 100 ? valor : Math.round((valor * 10000) / de) / 100);
export const llevarACien = (c: Composicion, de: number): Composicion => ({
  referenceAmount: c.referenceAmount,
  energyKcal: aCien(c.energyKcal, de),
  proteinG: aCien(c.proteinG, de),
  carbohydrateG: aCien(c.carbohydrateG, de),
  fatG: aCien(c.fatG, de),
  ...(typeof c.fiberG === 'number' ? { fiberG: aCien(c.fiberG, de) } : {}),
});

/** Lo que se escribe de un alimento, ya leído. */
export interface LoQueSeCarga {
  readonly nombre: string;
  readonly composicion: Composicion;
  readonly grupo: GrupoDeAlimento | null;
  readonly medidas: readonly MedidaCasera[];
}
const mismasMedidas = (a: readonly MedidaCasera[], b: readonly MedidaCasera[]): boolean => a.length === b.length && a.every((m) => b.some((x) => x.kind === m.kind && x.amount === m.amount));
/** Si en BE ya está como se lo quiere dejar. Sin un grupo elegido, el que tiene queda: no se le puede quitar. */
export const yaEstaAsi = (p: Pick<AlimentoPropio, 'name' | 'composition' | 'foodGroup' | 'householdMeasures'>, lo: LoQueSeCarga): boolean =>
  p.name === lo.nombre &&
  p.composition.referenceAmount === lo.composicion.referenceAmount &&
  NUTRIENTES.every((n) => valorDe(p, n) === valorDe({ composition: lo.composicion }, n)) &&
  (lo.grupo === null || p.foodGroup === lo.grupo) &&
  mismasMedidas(p.householdMeasures ?? [], lo.medidas);

/** Los valores como se escriben, con las claves del formulario de siempre (`valores-del-alimento.ts`). */
export interface ValoresEscritos {
  readonly kcal: string;
  readonly p: string;
  readonly c: string;
  readonly g: string;
  readonly fibra: string;
}
/** Lo escrito, cada 100. `null`: falta, todavía no se entiende, o no se sabe de cuánto son (`de`). */
export function valoresEscritos(e: ValoresEscritos, de: number | null): Valores {
  const leido = (texto: string): number | null => {
    const n = leerNumero(texto);
    return n === null || n < 0 || de === null ? null : aCien(n, de);
  };
  return { kcal: leido(e.kcal), proteinas: leido(e.p), carbohidratos: leido(e.c), grasas: leido(e.g), fibra: leido(e.fibra) };
}

const KILOJOULES_POR_KCAL = 4.184;
export const deKilojoules = (kj: number): number => Math.round(kj / KILOJOULES_POR_KCAL);

export interface ParaRevisar {
  readonly que: 'suman' | 'kilojoules' | 'sobran' | 'faltan';
  readonly dice: string;
}
/** Los tres suman algo más por el redondeo de cada uno. */
const LO_QUE_ENTRA_EN_CIEN = 101;
/**
 * Cuánto se pueden apartar unas calorías de las que se esperan por sus macronutrientes. Los topes salen de los 445 del catálogo:
 * por arriba los pasan solo la cerveza y el vino, por el alcohol, y por abajo ninguno, ni los de mucha fibra.
 */
const DE_MAS = 1.25;
const DE_MENOS = 0.45;
const DIFERENCIA_QUE_CUENTA = 25;

/**
 * Lo que conviene mirar otra vez antes de guardar: errores comunes al copiar una etiqueta. No frena nada y no cambia ningún valor:
 * las calorías son las que se escriben, nunca una cuenta de BE.
 */
export function paraRevisar({ kcal, proteinas, carbohidratos, grasas }: Valores, unidad: 'g' | 'ml' | null): readonly ParaRevisar[] {
  if (proteinas === null || carbohidratos === null || grasas === null) return [];
  const avisos: ParaRevisar[] = [];
  const suman = proteinas + carbohidratos + grasas;
  if (unidad === 'g' && suman > LO_QUE_ENTRA_EN_CIEN) avisos.push({ que: 'suman', dice: `Las proteínas, los carbohidratos y las grasas suman ${conSuUnidad(suman, 'grasas')}: no entran en 100${JUNTO}g.` });
  if (kcal === null) return avisos;
  const seEsperan = proteinas * KCAL_POR_GRAMO.proteinas + carbohidratos * KCAL_POR_GRAMO.carbohidratos + grasas * KCAL_POR_GRAMO.grasas;
  if (Math.abs(kcal - seEsperan) <= DIFERENCIA_QUE_CUENTA) return avisos;
  const enKcal = kcal / KILOJOULES_POR_KCAL;
  const seEsperanUnas = `Con esos macronutrientes se esperan unas ${conSuUnidad(seEsperan, 'kcal')}.`;
  if (enKcal > seEsperan * 0.85 && enKcal < seEsperan * 1.15) avisos.push({ que: 'kilojoules', dice: `Parecen kilojoules (kJ). ${seEsperanUnas}` });
  else if (kcal > seEsperan * DE_MAS) avisos.push({ que: 'sobran', dice: `${seEsperanUnas} La diferencia puede ser el alcohol; si no tiene, fijate que no sobre un número.` });
  else if (kcal < seEsperan * DE_MENOS) avisos.push({ que: 'faltan', dice: `${seEsperanUnas} Fijate que no falte un número.` });
  return avisos;
}

// ─── Los grupos ───────────────────────────────────────────────────────────────────────────────

/** Los tuyos se pueden cargar sin grupo: no desaparecen al elegir por grupo. */
export type GrupoElegible = GrupoDeAlimento | 'SIN_GRUPO';
export const GRUPOS: readonly GrupoElegible[] = [...GRUPOS_DE_ALIMENTO, 'SIN_GRUPO'];
/** Como se dicen de un vistazo. El nombre entero está en la ficha de cada alimento. */
export const GRUPO_EN_CORTO: Readonly<Record<GrupoElegible, string>> = {
  MEAT: 'Carnes',
  FISH: 'Pescados',
  EGGS: 'Huevos',
  DAIRY: 'Lácteos',
  GRAINS: 'Cereales',
  LEGUMES: 'Legumbres',
  VEGETABLES: 'Verduras',
  FRUITS: 'Frutas',
  FATS: 'Aceites',
  NUTS: 'Frutos secos',
  SWEETS: 'Dulces',
  DRINKS: 'Bebidas',
  OTHER: 'Otros',
  SIN_GRUPO: 'Sin grupo',
};
export const iconoDelGrupo = (g: GrupoElegible): NombreDeIcono => (g === 'SIN_GRUPO' ? 'alimento' : ICONO_DEL_GRUPO[g]);
export const grupoDe = (a: Pick<Alimento, 'grupo'>): GrupoElegible => a.grupo ?? 'SIN_GRUPO';
export const nombreDelGrupo = (g: GrupoDeAlimento | null): string => (g ? NOMBRE_DEL_GRUPO[g] : 'Sin grupo');

// ─── Lo que se elige para ver ─────────────────────────────────────────────────────────────────

export const DE_QUIEN = [
  { valor: 'todos', texto: 'Todos' },
  { valor: 'favoritos', texto: 'Favoritos' },
  { valor: 'tuyos', texto: 'Tuyos' },
  { valor: 'be', texto: 'De BE' },
] as const;
export type FiltroDeQuien = (typeof DE_QUIEN)[number]['valor'];

/** De un valor, desde dónde y hasta dónde; `null`: sin ese límite. */
export interface Rango {
  readonly desde: number | null;
  readonly hasta: number | null;
}
export type Rangos = Readonly<Partial<Record<Nutriente, Rango>>>;

/** Cómo va la lista: por lo que se cruza en el mapa, por calorías o por nombre. */
export type Orden = 'mas' | 'menos' | 'mas-kcal' | 'menos-kcal' | 'nombre';
const ORDENES: readonly Orden[] = ['mas', 'menos', 'mas-kcal', 'menos-kcal', 'nombre'];

export interface Filtros {
  readonly de: FiltroDeQuien;
  /** Cualquiera de estos; ninguno: todos. Cada alimento tiene uno solo. */
  readonly grupos: readonly GrupoElegible[];
  /** Qué se cruza con las calorías en el mapa. */
  readonly ver: Aporte;
  readonly orden: Orden;
  /** Tienen que cumplirse todos, también los de lo que no se está viendo en el mapa. */
  readonly rangos: Rangos;
}
export const SIN_FILTROS: Filtros = { de: 'todos', grupos: [], ver: 'proteinas', orden: 'mas', rangos: {} };
/** Si hay algo que limpiar. De quién son, qué se mira y en qué orden se eligen aparte. */
export const hayFiltros = (f: Filtros): boolean => f.grupos.length > 0 || Object.keys(f.rangos).length > 0;
export const limpios = (f: Filtros): Filtros => ({ ...f, grupos: [], rangos: {} });

export const alternarGrupo = (f: Filtros, g: GrupoElegible): Filtros => ({ ...f, grupos: GRUPOS.filter((x) => (x === g ? !f.grupos.includes(x) : f.grupos.includes(x))) });

/** «De 200 a 100» es «de 100 a 200». */
export const alDerecho = ({ desde, hasta }: Rango): Rango => (desde !== null && hasta !== null && desde > hasta ? { desde: hasta, hasta: desde } : { desde, hasta });
/** Con los dos límites en `null` deja de estar. */
export function conRango(f: Filtros, n: Nutriente, r: Rango | null): Filtros {
  const { [n]: _, ...otros } = f.rangos;
  return { ...f, rangos: !r || (r.desde === null && r.hasta === null) ? otros : { ...otros, [n]: alDerecho(r) } };
}

/** Tocar el nombre de una columna: ordena por ella y, si es de las que se cruzan con las calorías, la lleva al mapa. Otra vez, al revés. */
export function ordenarPor(f: Filtros, columna: Nutriente | 'nombre'): Filtros {
  if (columna === 'nombre') return { ...f, orden: 'nombre' };
  if (columna === 'kcal') return { ...f, orden: f.orden === 'mas-kcal' ? 'menos-kcal' : 'mas-kcal' };
  return { ...f, ver: columna, orden: f.ver === columna && f.orden === 'mas' ? 'menos' : 'mas' };
}
/** Por qué columna va y para qué lado, como lo dice `aria-sort`. */
export function ordenDeLaColumna(f: Filtros, columna: Nutriente | 'nombre'): 'ascending' | 'descending' | undefined {
  if (columna === 'nombre') return f.orden === 'nombre' ? 'ascending' : undefined;
  if (columna === 'kcal') return f.orden === 'mas-kcal' ? 'descending' : f.orden === 'menos-kcal' ? 'ascending' : undefined;
  return f.ver !== columna ? undefined : f.orden === 'mas' ? 'descending' : f.orden === 'menos' ? 'ascending' : undefined;
}

export const esDe = (a: Alimento, de: FiltroDeQuien, favoritos: ReadonlySet<string>): boolean =>
  de === 'tuyos' ? a.de === 'TUYO' : a.available && (de === 'todos' || (de === 'be' ? a.de === 'BE' : favoritos.has(a.catalogItemId)));

/** Lo que contestó BE a una búsqueda: cuáles, y por qué otro nombre si fue por uno. */
export type LoQueEncontroBe = readonly Pick<ElementoEncontrado, 'catalogItemId' | 'matchedAlternativeName'>[];

/**
 * Los que llevan lo escrito en el nombre, y los que encontró BE. Si ninguno se llama así, los de un grupo que sí: quien escribe
 * «lácteos» busca el grupo. No se mezclan: «pan» no puede traer todos los panificados.
 */
export const encontrar = <A extends Pick<Alimento, 'catalogItemId' | 'name' | 'grupo'>>(todos: readonly A[], texto: string, deBe: LoQueEncontroBe): LoEncontrado<A> =>
  encontrarEn(todos, texto, deBe, { cual: (x) => x.catalogItemId, donde: (a) => a.name, siNo: (a) => (a.grupo ? NOMBRE_DEL_GRUPO[a.grupo] : '') });

/** Uno sin el dato no entra en ningún rango de ese dato: no se sabe si cumple. */
const entra = (valor: number | null, r: Rango): boolean => valor !== null && (r.desde === null || valor >= r.desde) && (r.hasta === null || valor <= r.hasta);
export const conSusValores = <A extends Pick<Alimento, 'composition'>>(lista: readonly A[], rangos: Rangos): A[] => lista.filter((a) => NUTRIENTES.every((n) => !rangos[n] || entra(valorDe(a, n), rangos[n])));
export const deSusGrupos = (lista: readonly Alimento[], grupos: readonly GrupoElegible[]): Alimento[] => (grupos.length === 0 ? [...lista] : lista.filter((a) => grupos.includes(grupoDe(a))));
export function cuantosPorGrupo(lista: readonly Alimento[]): ReadonlyMap<GrupoElegible, number> {
  const cuantos = new Map<GrupoElegible, number>();
  for (const a of lista) cuantos.set(grupoDe(a), (cuantos.get(grupoDe(a)) ?? 0) + 1);
  return cuantos;
}

const palabrasDe = (a: Pick<Alimento, 'name'>): string[] => normalizarTexto(a.name).split(/[^a-z0-9ñ]+/).filter(Boolean);
/**
 * Qué tan cerca está el nombre de lo que se escribió: 0, sus primeras palabras son esas; 1, empiezan así; 2, alguna otra empieza así;
 * 3, está en el medio de una. Con «pan», el pan va antes que la panceta.
 */
export function queTanDirecto(a: Pick<Alimento, 'name'>, buscado: LoBuscado): number {
  const suyas = sinConectores(palabrasDe(a));
  const empieza = (palabra: string | undefined, formas: readonly string[]): boolean => palabra !== undefined && formas.some((f) => palabra.startsWith(f));
  if (buscado.every((formas, i) => formas.includes(suyas[i] ?? ''))) return 0;
  if (buscado.every((formas, i) => empieza(suyas[i], formas))) return 1;
  return buscado.every((formas) => suyas.some((s) => empieza(s, formas))) ? 2 : 3;
}

/** En el orden elegido. Los que no tienen el dato van al final; los que empatan, por nombre. Con algo escrito, primero los que se llaman así. */
export function ordenar(lista: readonly Alimento[], f: Pick<Filtros, 'ver' | 'orden'>, texto = ''): Alimento[] {
  const buscado = loBuscado(texto);
  const porNombre = enOrdenAlfabetico(lista);
  const n: Nutriente = f.orden === 'mas-kcal' || f.orden === 'menos-kcal' ? 'kcal' : f.ver;
  const sentido = f.orden === 'menos' || f.orden === 'menos-kcal' ? 1 : -1;
  const porValor = (a: Alimento, b: Alimento): number => {
    const [x, y] = [valorDe(a, n), valorDe(b, n)];
    return x === null || y === null ? Number(x === null) - Number(y === null) : (x - y) * sentido;
  };
  const enOrden = f.orden === 'nombre' ? porNombre : porNombre.sort(porValor);
  return buscado.length > 0 ? enOrden.sort((a, b) => queTanDirecto(a, buscado) - queTanDirecto(b, buscado)) : enOrden;
}

const UNA_TANDA = 5;
/** Cuántos se muestran de los que hay. Lo que queda, si son pocos, va también: «Ver 2 más» no ahorra nada. */
export const cuantosSeVen = (hasta: number, hay: number): number => (hay - hasta <= UNA_TANDA ? hay : hasta);

// ─── En palabras ──────────────────────────────────────────────────────────────────────────────

export const enAlimentos = (n: number): string => (n === 0 ? 'Ningún alimento' : n === 1 ? '1 alimento' : `${numero(n)} alimentos`);

/** «3 alimentos con «palta»», «Ningún alimento con «palta» y esos filtros». */
export const tituloDeLaLista = (cuantos: number, f: Filtros, buscado = ''): string => `${enAlimentos(cuantos)}${conQue(buscado, cuantos === 0 && hayFiltros(f))}`;

/** «100 a 200 kcal», «20 g o más de proteínas», «hasta 5 g de grasas». */
export function rangoEnPalabras(n: Nutriente, { desde, hasta }: Rango): string {
  const { unidad, nombre } = NUTRIENTE[n];
  const de = n === 'kcal' ? '' : ` de ${nombre.toLowerCase()}`;
  const con = (v: number): string => `${numero(v)}${JUNTO}${unidad}`;
  if (desde !== null && hasta !== null) return `${numero(desde)} a ${con(hasta)}${de}`;
  if (desde !== null) return `${con(desde)} o más${de}`;
  return `hasta ${con(hasta ?? 0)}${de}`;
}

/** Un valor marcado a mano en el mapa, sin decimales que no se pueden apuntar: «100 kcal», no «103,7». */
export function redondo(valor: number, n: Nutriente): number {
  const paso = n === 'kcal' ? (valor < 50 ? 1 : valor < 200 ? 5 : 10) : valor < 5 ? 0.1 : valor < 20 ? 0.5 : 1;
  return Math.round(Math.round(valor / paso) * paso * 10) / 10;
}

// ─── Para cambiar uno por otro ────────────────────────────────────────────────────────────────

export interface Reemplazo {
  readonly alimento: Alimento;
  /** Cuánto de este da las mismas calorías que 100 del otro, cada uno en su unidad. */
  readonly por100: number;
}
const CUANTOS_REEMPLAZOS = 5;
/** Con menos calorías que estas cada 100, la cuenta de cuánto hace falta no dice nada. */
const KCAL_MINIMAS = 5;
/** Más lejos que esto ya no se reemplazan: un tercio de las calorías cambió de macronutriente. */
const LO_MAS_LEJOS = 0.3;
/** Más cerca que esto, y con el mismo nombre, son el mismo: «Banana» y «Banana cruda». */
const CASI_IGUAL = 0.06;
/** Cuánto pesa que uno sea más concentrado que el otro: cambiar una taza por una cucharada es posible, pero va después. */
const PESO_DE_LA_CONCENTRACION = 0.12;

/** En estos grupos no se cambia uno por otro: hay de todo («jugo» por «cerveza», «orégano» por «kétchup»). */
const NO_SE_CAMBIAN: ReadonlySet<GrupoDeAlimento> = new Set(['DRINKS', 'OTHER']);
/** Lo de condimentar que está entre las verduras: nadie cambia un diente de ajo por una papa. */
const DE_CONDIMENTAR = /^(aji picante|ajo|albahaca|extracto de tomate|perejil)\b/;
const esDeCondimentar = (a: Pick<Alimento, 'name'>): boolean => DE_CONDIMENTAR.test(normalizarTexto(a.name));
/** Lo que se cocina antes de comer. En los demás grupos, «crudo» es como se come. */
const SE_COCINAN: ReadonlySet<GrupoDeAlimento> = new Set(['MEAT', 'FISH', 'EGGS', 'GRAINS', 'LEGUMES']);
const YA_COCIDO = /\b(hervid|cocid|asad|tostad|frit)[oa]s?\b/;
const SIN_COCINAR = /\bcrud[oa]s?\b|\bsec[oa]s?\b|^(harina|masa|almidon|salvado|pan rallado)\b/;
/** Lo dice el nombre, que es lo único que hay: un pan no se cambia por harina, ni un arroz cocido por uno crudo. */
export const estaSinCocinar = (a: Pick<Alimento, 'name' | 'grupo'>): boolean => {
  const nombre = normalizarTexto(a.name);
  return a.grupo !== null && SE_COCINAN.has(a.grupo) && SIN_COCINAR.test(nombre) && !YA_COCIDO.test(nombre);
};
/** Lo dulce de los panificados y de los lácteos, que están en el mismo grupo que el pan y la leche. */
const DE_POSTRE = /^(alfajor|arroz con leche|bizcochuelo|budin|croissant|dulce|factura|flan|galletitas (de manteca|dulces)|gelatina|granola|helado|leche condensada|medialuna|postre|torta)/;
const esDePostre = (a: Pick<Alimento, 'name'>): boolean => DE_POSTRE.test(normalizarTexto(a.name));

/** Qué parte de las calorías sale de cada macronutriente. */
function deDondeSalen(c: Composicion): readonly number[] | null {
  const kcal = MACROS.map((m) => (c[NUTRIENTE[m].campo] ?? 0) * (NUTRIENTE[m].kcalPorGramo ?? 0));
  const suma = kcal.reduce((s, x) => s + x, 0);
  return suma > 0 ? kcal.map((x) => x / suma) : null;
}
export function queTanLejos(a: Composicion, b: Composicion): number {
  const [x, y] = [deDondeSalen(a), deDondeSalen(b)];
  if (!x || !y) return Infinity;
  const reparto = Math.hypot(...x.map((v, i) => v - (y[i] ?? 0)));
  return reparto + PESO_DE_LA_CONCENTRACION * Math.abs(Math.log(a.energyKcal / b.energyKcal));
}

/** El mismo: se llama igual, o uno dice todo lo que dice el otro y traen casi lo mismo. */
function esElMismo(a: Alimento, b: Alimento): boolean {
  if (normalizarTexto(a.name) === normalizarTexto(b.name)) return true;
  const [x, y] = [palabrasDe(a), palabrasDe(b)];
  const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
  return corto.every((p) => largo.includes(p)) && queTanLejos(a.composition, b.composition) <= CASI_IGUAL;
}

/**
 * Los que se pueden poner en su lugar, del más parecido al menos. Para que haya de dónde elegir, primero entra uno de cada clase
 * (un pan, unas galletitas, un arroz) y después el resto; con los aceites, al revés: otro aceite va antes que la manteca. Sin su
 * grupo no se sabe con qué compararlo.
 */
export function reemplazosDe(a: Alimento, todos: readonly Alimento[]): readonly Reemplazo[] {
  if (a.grupo === null || NO_SE_CAMBIAN.has(a.grupo) || esDeCondimentar(a) || a.composition.energyKcal < KCAL_MINIMAS) return [];
  const [crudo, dePostre] = [estaSinCocinar(a), esDePostre(a)];
  const sirven: Alimento[] = [];
  for (const { b } of todos
    .filter((b) => b.catalogItemId !== a.catalogItemId && b.available && b.grupo === a.grupo && b.composition.energyKcal >= KCAL_MINIMAS && estaSinCocinar(b) === crudo && esDePostre(b) === dePostre && !esDeCondimentar(b))
    .map((b) => ({ b, lejos: queTanLejos(a.composition, b.composition) }))
    .filter((x) => x.lejos <= LO_MAS_LEJOS)
    .sort((x, y) => x.lejos - y.lejos)) {
    if (![a, ...sirven].some((otro) => esElMismo(otro, b))) sirven.push(b);
  }
  const clases = new Set(palabrasDe(a).slice(0, 1));
  const [losDeOtra, losDeLaMisma] = [sirven.filter((b) => !clases.has(palabrasDe(b)[0] ?? '')), sirven.filter((b) => clases.has(palabrasDe(b)[0] ?? ''))];
  const unoDeCada = losDeOtra.filter((b) => {
    const [clase = ''] = palabrasDe(b);
    return !clases.has(clase) && Boolean(clases.add(clase));
  });
  const elegidos = new Set([...new Set(a.grupo === 'FATS' ? [...losDeLaMisma, ...unoDeCada] : [...unoDeCada, ...sirven])].slice(0, CUANTOS_REEMPLAZOS));
  return sirven.filter((b) => elegidos.has(b)).map((alimento) => ({ alimento, por100: (100 * a.composition.energyKcal) / alimento.composition.energyKcal }));
}

/** Una cantidad para servir: de a 5 g desde los 20, que es lo que se puede pesar en una cocina. */
export const paraServir = (cantidad: number): number => (cantidad >= 20 ? Math.round(cantidad / 5) * 5 : Math.max(1, Math.round(cantidad)));

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

export const RUTA_DE_ALIMENTOS = '/nuevo/alimentos';
/** «Frutos secos» se escribe «frutos-secos». */
export const enLaDireccion = (nombre: string): string => normalizarTexto(nombre).replace(/[^a-z0-9]+/g, '-');

/** «100-200», «100-» desde, «-200» hasta, con punto para los decimales. */
export function leerRango(texto: string | null): Rango | null {
  const m = /^(\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/.exec(texto ?? '');
  return m && { desde: m[1] === undefined ? null : Number(m[1]), hasta: m[2] === undefined ? null : Number(m[2]) };
}

/** Lo que no se entiende se deja de lado: un enlace viejo o mal copiado abre la lista igual. */
export function leerFiltros(p: { readonly get: (nombre: string) => string | null }): Filtros {
  const pedidos = (p.get('grupo') ?? '').split(',');
  const base: Filtros = {
    ...SIN_FILTROS,
    de: DE_QUIEN.find((o) => o.valor === p.get('de'))?.valor ?? 'todos',
    grupos: GRUPOS.filter((g) => pedidos.includes(enLaDireccion(GRUPO_EN_CORTO[g]))),
    ver: APORTES.find((n) => n === p.get('ver')) ?? SIN_FILTROS.ver,
    orden: ORDENES.find((o) => o === p.get('orden')) ?? SIN_FILTROS.orden,
  };
  return NUTRIENTES.reduce((f, n) => conRango(f, n, leerRango(p.get(n))), base);
}

/** Lo que se escribe en el buscador no va: nunca viaja en la dirección (`lib/copy.ts`). */
export function hrefDeAlimentos(f: Filtros, alimento: string | null = null): string {
  const partes = [
    f.de === 'todos' ? null : `de=${f.de}`,
    f.grupos.length > 0 ? `grupo=${f.grupos.map((g) => enLaDireccion(GRUPO_EN_CORTO[g])).join(',')}` : null,
    f.ver === SIN_FILTROS.ver ? null : `ver=${f.ver}`,
    f.orden === SIN_FILTROS.orden ? null : `orden=${f.orden}`,
    ...NUTRIENTES.map((n) => (f.rangos[n] ? `${n}=${f.rangos[n].desde ?? ''}-${f.rangos[n].hasta ?? ''}` : null)),
    alimento ? `alimento=${encodeURIComponent(alimento)}` : null,
  ].filter((x): x is string => x !== null);
  return partes.length > 0 ? `${RUTA_DE_ALIMENTOS}?${partes.join('&')}` : RUTA_DE_ALIMENTOS;
}
