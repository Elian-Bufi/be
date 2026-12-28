/**
 * Una receta mientras se escribe, sin React (`test/nuevo-recetas-editor.test.mjs`).
 * - **Lo que no se toca vuelve como vino:** cada ingrediente sigue citando la versión del catálogo con la que se guardó.
 * - **La cuenta la hace BE.** Acá se arma lo que se le pregunta: los ingredientes que ya se pueden contar. De los que no, se dice
 *   cuántos son; nunca van como cero.
 * - **Una medida casera es una forma de escribir los gramos:** la receta guarda gramos o mililitros, que es lo que BE admite.
 * - **Cómo se hace va en un solo cuadro,** un paso por renglón: así se puede pegar una receta que ya está escrita.
 */
import { NOMBRE_DEL_TIPO_DE_COMIDA, numero, TIPOS_DE_COMIDA_DE_RECETA, type CalcularRecetaRequest, type CrearRecetaRequest, type EstadoDePreparacion, type Receta, type TipoDeComidaDeReceta } from '@be/domain';
import { filasDe, itemDe, queTiene, sumarFila, type Fila } from '../mesa/comidas/plato';

/** Los del contrato (`contratos-recetas.ts`). */
export const TOPES_DE_LA_RECETA = { nombre: 120, descripcion: 500, porciones: 50, ingredientes: 40, cantidad: 5000, pasos: 20, paso: 500, autoria: 120 } as const;
const T = TOPES_DE_LA_RECETA;

/** Un ingrediente: su cantidad se escribe como en un plato del plan, y además cita la versión del catálogo. */
export interface Lleva extends Fila {
  readonly name: string;
  readonly versionId: string;
}

export interface Borrador {
  readonly nombre: string;
  readonly descripcion: string;
  readonly tipos: readonly TipoDeComidaDeReceta[];
  readonly porciones: number;
  readonly lleva: readonly Lleva[];
  /** Un paso por renglón. */
  readonly pasos: string;
}
export const RECETA_EN_BLANCO: Borrador = { nombre: '', descripcion: '', tipos: [], porciones: 1, lleva: [], pasos: '' };

const enUnRenglon = (texto: string): string => texto.replace(/\s*\n+\s*/g, ' ').trim();

export function borradorDe(r: Pick<Receta, 'name' | 'description' | 'mealTypes' | 'servings' | 'ingredients' | 'steps'>): Borrador {
  const filas = filasDe(
    r.ingredients.map((i) => ({ catalogItemId: i.catalogItemId, quantity: i.quantity, preparationState: i.preparationState, note: null })),
    () => 'g',
  );
  return {
    nombre: r.name,
    descripcion: r.description ?? '',
    tipos: r.mealTypes,
    porciones: r.servings,
    lleva: filas.map((f, i) => ({ ...f, name: r.ingredients[i]!.name, versionId: r.ingredients[i]!.catalogItemVersionId })),
    pasos: r.steps.map(enUnRenglon).join('\n'),
  };
}

/** Uno más, al final: BE no elige si va crudo o cocido, ni cuánto. */
export function sumarUno(lleva: readonly Lleva[], a: { readonly catalogItemId: string; readonly versionId: string; readonly name: string }, unidad: 'g' | 'ml'): readonly Lleva[] {
  return [...lleva, { ...sumarFila(lleva, a.catalogItemId, unidad).at(-1)!, name: a.name, versionId: a.versionId }];
}

/** Cambia la cantidad, la medida o cómo se pesa; el nombre y la versión son del ingrediente. */
export const cambiarUno = (lleva: readonly Lleva[], clave: number, como: (f: Fila) => Fila): readonly Lleva[] => lleva.map((i) => (i.clave === clave ? { ...como(i), name: i.name, versionId: i.versionId } : i));

// ─── Lo que falta ─────────────────────────────────────────────────────────────────────────────

/** Qué tiene la cantidad de un ingrediente. A diferencia de un plato del plan, acá no puede faltar. */
export function queTieneLaCantidad(i: Lleva): string | null {
  if (i.cuanto.trim() === '') return 'Falta cuánto.';
  const suyo = queTiene(i);
  if (suyo) return suyo;
  const { quantity } = itemDe(i);
  return quantity && quantity.value > T.cantidad ? `Hasta ${numero(T.cantidad)} ${quantity.unit}.` : null;
}
export const FALTA_COMO_SE_PESA = 'Falta decir cómo se pesa.';
/** Ya se puede contar: tiene cuánto y cómo se pesa. */
const seCuenta = (i: Lleva): boolean => queTieneLaCantidad(i) === null && i.item.preparationState !== null;

/** «1. Cortar», «- Cortar» o «Paso 1: cortar» son el paso «Cortar»: el número lo pone BE. */
const SU_NUMERO = /^(?:paso\s+\d{1,2}\s*[:.)-]\s*|\d{1,2}\s*[.)-]+\s+|[-•*]\s+)/i;
export const pasosDe = (texto: string): string[] =>
  texto
    .split('\n')
    .map((p) => p.trim().replace(SU_NUMERO, '').trim())
    .filter((p) => p !== '');
export function queTienenLosPasos(texto: string): string | null {
  const pasos = pasosDe(texto);
  if (pasos.length > T.pasos) return `Hay ${pasos.length} pasos y entran ${T.pasos}. Juntá algunos en un mismo renglón.`;
  const largo = pasos.findIndex((p) => p.length > T.paso);
  return largo < 0 ? null : `El paso ${largo + 1} tiene ${pasos[largo]!.length} letras y entran ${T.paso}. Partilo en dos renglones.`;
}

export type Falta = { readonly en: 'nombre' } | { readonly en: 'ingredientes' } | { readonly en: 'pasos' } | { readonly en: 'cantidad'; readonly clave: number } | { readonly en: 'como-se-pesa'; readonly clave: number };
/** Lo que hay que completar antes de guardar, en el orden de la pantalla. */
export function loQueFalta(b: Borrador): readonly Falta[] {
  return [
    ...(b.nombre.trim() === '' ? [{ en: 'nombre' } as const] : []),
    ...(b.lleva.length === 0 ? [{ en: 'ingredientes' } as const] : []),
    ...b.lleva.flatMap((i): Falta[] => [
      ...(queTieneLaCantidad(i) ? [{ en: 'cantidad', clave: i.clave } as const] : []),
      ...(i.item.preparationState === null ? [{ en: 'como-se-pesa', clave: i.clave } as const] : []),
    ]),
    ...(queTienenLosPasos(b.pasos) ? [{ en: 'pasos' } as const] : []),
  ];
}

// ─── Lo que se manda ──────────────────────────────────────────────────────────────────────────

const ingredienteDe = (i: Lleva): CalcularRecetaRequest['ingredients'][number] => {
  const { quantity, preparationState } = itemDe(i);
  return { catalogItemId: i.item.catalogItemId, catalogItemVersionId: i.versionId, quantity: quantity as CalcularRecetaRequest['ingredients'][number]['quantity'], preparationState: preparationState as EstadoDePreparacion };
};

export interface LaPregunta {
  /** `null`: todavía no hay nada que contar. */
  readonly pedido: CalcularRecetaRequest | null;
  /** Los que entran en la cuenta, en el orden en que se mandan: BE nombra a cada uno por su lugar. */
  readonly cuentan: readonly { readonly order: number; readonly name: string }[];
  readonly afuera: number;
}
/** Lo que se le pregunta a BE con lo escrito hasta ahora. */
export function laPregunta(b: Pick<Borrador, 'porciones' | 'lleva'>): LaPregunta {
  const listos = b.lleva.filter(seCuenta);
  return {
    pedido: listos.length > 0 ? { servings: b.porciones, ingredients: listos.map(ingredienteDe) } : null,
    cuentan: listos.map((i, n) => ({ order: n + 1, name: i.name })),
    afuera: b.lleva.length - listos.length,
  };
}

/** La receta como se guarda. Solo con `loQueFalta` vacío. */
export const recetaEscrita = (b: Borrador): CrearRecetaRequest => ({
  servings: b.porciones,
  ingredients: b.lleva.map(ingredienteDe),
  name: b.nombre.trim(),
  description: b.descripcion.trim() || null,
  steps: pasosDe(b.pasos),
  mealTypes: [...b.tipos],
});

/** Si ya está como se la escribió: después de un corte, dice si quedó. Lo que no se compara no se puede cambiar acá. */
export function yaEstaAsi(r: Receta, escrita: CrearRecetaRequest): boolean {
  const lo = (x: Pick<CrearRecetaRequest, 'servings' | 'name' | 'description' | 'steps'> & { readonly ingredients: CalcularRecetaRequest['ingredients']; readonly mealTypes?: readonly string[] | undefined }) =>
    JSON.stringify([x.servings, x.name, x.description ?? null, x.steps, [...(x.mealTypes ?? [])].sort(), x.ingredients.map((i) => [i.catalogItemId, i.catalogItemVersionId, i.quantity.value, i.quantity.unit, i.preparationState])]);
  return lo(r) === lo(escrita);
}

// ─── En palabras ──────────────────────────────────────────────────────────────────────────────

export const alternarTipo = (tipos: readonly TipoDeComidaDeReceta[], t: TipoDeComidaDeReceta): readonly TipoDeComidaDeReceta[] => TIPOS_DE_COMIDA_DE_RECETA.filter((x) => (x === t ? !tipos.includes(t) : tipos.includes(x)));
export const LOS_TIPOS = TIPOS_DE_COMIDA_DE_RECETA.map((valor) => ({ valor, texto: NOMBRE_DEL_TIPO_DE_COMIDA[valor] }));

/** Cuánto pesa una porción, sumando sus ingredientes antes de cocinarla; `null` si alguno va en mililitros o falta: no se suman. */
export function pesoDeUnaPorcion(b: Pick<Borrador, 'porciones' | 'lleva'>): number | null {
  if (b.lleva.length === 0 || !b.lleva.every((i) => seCuenta(i) && itemDe(i).quantity?.unit === 'g')) return null;
  return Math.round(b.lleva.reduce((suma, i) => suma + itemDe(i).quantity!.value, 0) / b.porciones);
}

/** Dónde queda entre las del Recetario de BE por sus calorías: «28 del Recetario de BE tienen menos calorías por porción y 122, más». */
export function entreLasDeBe(kcal: number | null, lasDeBe: readonly (number | null)[]): string | null {
  const con = lasDeBe.filter((x): x is number => x !== null);
  if (kcal === null || con.length === 0) return null;
  const menos = con.filter((x) => x < kcal).length;
  const mas = con.filter((x) => x > kcal).length;
  if (menos === 0) return 'Ninguna del Recetario de BE tiene menos calorías por porción.';
  if (mas === 0) return 'Ninguna del Recetario de BE tiene más calorías por porción.';
  return `Del Recetario de BE, ${numero(menos)} ${menos === 1 ? 'tiene' : 'tienen'} menos calorías por porción y ${numero(mas)}, más.`;
}
