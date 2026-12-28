/**
 * Una receta mientras se escribe, sin React (`test/nuevo-recetas-editor.test.mjs`).
 * - **Lo que no se toca vuelve como vino:** cada ingrediente sigue citando la versión del catálogo con la que se guardó.
 * - **La cuenta la hace BE.** Acá se arma lo que se le pregunta: los ingredientes que ya se pueden contar. De los que no, se dice
 *   cuántos son; nunca van como cero.
 * - **Una medida casera es una forma de escribir los gramos:** la receta guarda gramos o mililitros, que es lo que BE admite.
 * - **Cómo se hace va en un solo cuadro,** un paso por renglón: así se puede pegar una receta que ya está escrita.
 */
import { cantidadDeLaMedida, leerNumero, NOMBRE_DEL_TIPO_DE_COMIDA, numero, TIPOS_DE_COMIDA_DE_RECETA, type CalcularRecetaRequest, type CrearRecetaRequest, type EstadoDePreparacion, type MedidaCasera, type Receta, type TipoDeComidaDeReceta } from '@be/domain';
import { enOtraMedida, filasDe, itemDe, queTiene, sumarFila, type Fila } from '../mesa/comidas/plato';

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
  /** Los que ya estaban guardados: si uno no se toca, vuelve igual aunque empiece con un número. */
  readonly pasosDeAntes: readonly string[];
}
export const RECETA_EN_BLANCO: Borrador = { nombre: '', descripcion: '', tipos: [], porciones: 1, lleva: [], pasos: '', pasosDeAntes: [] };

const enUnRenglon = (texto: string): string => texto.replace(/\s*\n+\s*/g, ' ').trim();

export function borradorDe(r: Pick<Receta, 'name' | 'description' | 'mealTypes' | 'servings' | 'ingredients' | 'steps'>): Borrador {
  const filas = filasDe(
    r.ingredients.map((i) => ({ catalogItemId: i.catalogItemId, quantity: i.quantity, preparationState: i.preparationState, note: null })),
    () => 'g',
  );
  const pasosDeAntes = r.steps.map(enUnRenglon);
  return {
    nombre: r.name,
    descripcion: r.description ?? '',
    tipos: r.mealTypes,
    porciones: r.servings,
    lleva: filas.map((f, i) => ({ ...f, name: r.ingredients[i]!.name, versionId: r.ingredients[i]!.catalogItemVersionId })),
    pasos: pasosDeAntes.join('\n'),
    pasosDeAntes,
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
  const n = leerNumero(i.cuanto);
  // El tope es el de una receta, en lo que pesa: en una medida casera, doce tazas pueden pasarlo.
  const pesa = n === null || (i.medida && n > 100) ? 0 : i.medida ? cantidadDeLaMedida({ count: n, amountPerUnit: i.medida.amount }) : n;
  if (pesa > T.cantidad) return `Hasta ${numero(T.cantidad)} ${i.unidad}.`;
  return queTiene(i);
}

/**
 * En qué se escribe la cantidad: `en` es «g», «ml» o el tipo de una medida. Entre gramos y mililitros BE no convierte: al cruzar, la
 * cantidad queda para escribir.
 */
export function enQueSeMide(f: Fila, en: string, medidas: readonly MedidaCasera[], base: 'g' | 'ml'): Fila {
  const medida = medidas.find((m) => m.kind === en) ?? null;
  const unidad = medida ? base : en === 'ml' ? 'ml' : 'g';
  return unidad === f.unidad ? enOtraMedida(f, medida, unidad) : { ...f, item: { ...f.item, quantity: null, householdMeasure: null }, unidad, medida, cuanto: '', vino: '', vinoEn: '', antes: undefined };
}
export const FALTA_COMO_SE_PESA = 'Falta decir cómo se pesa.';
/** Ya se puede contar: tiene cuánto y cómo se pesa. */
const seCuenta = (i: Lleva): boolean => queTieneLaCantidad(i) === null && i.item.preparationState !== null;

/**
 * «1. Cortar», «- Cortar» o «Paso 1: cortar» son el paso «Cortar»: el número lo pone BE. Un número se saca solo si sigue la
 * cuenta de los renglones anteriores: «10 - 15 minutos de horno» no es el paso 10.
 */
const SU_NUMERO = /^(?:paso\s+(\d{1,2})\s*[:.)-]\s*|(\d{1,2})\s*(?:[.)]+-?\s+|-\s+(?!\d)))/i;
export function pasosDe(texto: string, deAntes: readonly string[] = []): string[] {
  let van = 0;
  let ultimo = 0;
  return texto.split('\n').flatMap((renglon) => {
    const paso = renglon.trim();
    if (paso === '') return [];
    van += 1;
    if (deAntes.includes(paso)) return [paso];
    const suyo = SU_NUMERO.exec(paso);
    const cual = suyo ? Number(suyo[1] ?? suyo[2]) : null;
    const sigue = cual !== null && (cual === 1 || cual === ultimo + 1 || cual === van);
    if (sigue) ultimo = cual;
    const limpio = suyo && sigue ? paso.slice(suyo[0].length) : paso.replace(/^[-•*]\s+(?!\d)/, '');
    if (limpio.trim() !== '') return [limpio.trim()];
    van -= 1;
    return [];
  });
}
export function queTienenLosPasos(texto: string, deAntes: readonly string[] = []): string | null {
  const pasos = pasosDe(texto, deAntes);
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
    ...(queTienenLosPasos(b.pasos, b.pasosDeAntes) ? [{ en: 'pasos' } as const] : []),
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
  steps: pasosDe(b.pasos, b.pasosDeAntes),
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
  const peso = b.lleva.reduce((suma, i) => suma + itemDe(i).quantity!.value, 0) / b.porciones;
  return peso < 0.05 ? null : peso < 10 ? Math.round(peso * 10) / 10 : Math.round(peso);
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
