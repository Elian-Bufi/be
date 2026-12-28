/**
 * Lo de adentro de un plato: cada alimento con su cantidad y cómo se pesa. Sin React.
 * - **Lo que no se toca vuelve como vino:** la cantidad, su medida casera, su nota y su identificador.
 * - **Una cantidad que no se entiende no deja guardar.** Vacía sí: es «sin cantidad», y al activar se dice.
 * - **Una medida casera es una forma de escribir los gramos:** «2 tazas» se guarda con lo que pesaba una taza en ese momento, y la
 *   persona lee los gramos.
 * - **BE no elige si va crudo o cocido:** cambia lo que aporta, y lo dice quien arma el plan.
 */
import { cantidadDeLaMedida, leerNumero, motivoDeNumeroIlegible, numero, type EstadoDePreparacion, type MedidaCasera } from '@be/domain';
import { totalDeLaOpcion, type Composiciones, type TotalDeLaOpcion } from '../../../pro/advisees/nutrition/rangos';
import type { Dia, Estructura, LugarDeLaOpcion, Opcion } from './estructura';

export type Item = Opcion['items'][number];
type Unidad = NonNullable<Item['quantity']>['unit'];

export interface Fila {
  readonly clave: number;
  readonly item: Item;
  /** Con una medida casera, la de su equivalencia: gramos o mililitros. */
  readonly unidad: Unidad;
  /** Si se escribe en tazas, cucharadas…, cuál y cuánto es una. */
  readonly medida: MedidaCasera | null;
  /** La cantidad, como se escribe: gramos, o cuántas de su medida. */
  readonly cuanto: string;
  /** La cantidad y la medida con las que se abrió: si siguen igual, no se tocó. */
  readonly vino: string;
  readonly vinoEn: string;
  /** Cómo estaba escrita antes de pasarla a esta medida, y qué quedó escrito: si no se tocó, de ahí sale la cantidad. */
  readonly antes?: { readonly fila: Fila; readonly quedo: string } | undefined;
}

/** En qué se está escribiendo la cantidad: «g», «ml», «unit» o el tipo de medida casera. */
export const enQueVa = (f: Pick<Fila, 'unidad' | 'medida'>): string => f.medida?.kind ?? f.unidad;

/** Sin cantidad todavía, la unidad es la del catálogo, que puede llegar después de abrir la ventana: hasta entonces no se sabe. */
export const conSuUnidad = (f: Fila, delCatalogo: Unidad | null): Fila => (f.item.quantity || f.medida || delCatalogo === null || delCatalogo === f.unidad ? f : { ...f, unidad: delCatalogo, vinoEn: delCatalogo });

/** Más que esto en un plato es un cero de más. */
const TOPE = 10_000;
/** El del contrato, para «cuántas tazas». */
const TOPE_DE_MEDIDAS = 100;

const sinMiles = (n: number): string => numero(n).replace(/\./g, '');

export const filasDe = (items: readonly Item[], unidadDe: (catalogItemId: string) => Unidad): readonly Fila[] =>
  items.map((item, clave) => {
    const { quantity, householdMeasure: m } = item;
    const [unidad, medida] = [quantity?.unit ?? unidadDe(item.catalogItemId), quantity && m ? { kind: m.kind, amount: m.amountPerUnit } : null];
    const cuanto = medida ? sinMiles(m!.count) : quantity ? sinMiles(quantity.value) : '';
    return { clave, item, unidad, medida, cuanto, vino: cuanto, vinoEn: enQueVa({ unidad, medida }) };
  });

export const sumarFila = (filas: readonly Fila[], catalogItemId: string, unidad: Unidad): readonly Fila[] => [
  ...filas,
  { clave: Math.max(-1, ...filas.map((f) => f.clave)) + 1, item: { catalogItemId, quantity: null, preparationState: null, note: null }, unidad, medida: null, cuanto: '', vino: '', vinoEn: unidad },
];

/** Por qué no sirve lo escrito; `null` si sirve o no se escribió nada. */
export function queTiene(f: Pick<Fila, 'cuanto' | 'vino'> & Partial<Pick<Fila, 'medida' | 'unidad' | 'vinoEn'>>): string | null {
  const texto = f.cuanto.trim();
  if (texto === '' || (texto === f.vino && (f.unidad === undefined || enQueVa({ unidad: f.unidad, medida: f.medida ?? null }) === f.vinoEn))) return null;
  const n = leerNumero(texto);
  if (n === null) return motivoDeNumeroIlegible(texto);
  const enGramos = f.medida ? cantidadDeLaMedida({ count: n, amountPerUnit: f.medida.amount }) : n;
  if (n <= 0 || enGramos <= 0) return 'Tiene que ser más de cero.';
  if (f.medida && n > TOPE_DE_MEDIDAS) return `Hasta ${TOPE_DE_MEDIDAS}.`;
  return enGramos > TOPE ? `Hasta ${numero(TOPE, 0)}${f.medida ? ' g' : ''}.` : null;
}

export const conPreparacion = (f: Fila, preparationState: EstadoDePreparacion): Fila => ({ ...f, item: { ...f.item, preparationState } });

/** Las medidas caseras en las que se puede escribir: las que hoy tiene el alimento, y la que eligió, con el peso que se guardó. */
export function medidasDe(item: Item, delAlimento: readonly MedidaCasera[]): readonly MedidaCasera[] {
  const m = item.householdMeasure;
  if (!m) return delAlimento;
  const suya: MedidaCasera = { kind: m.kind, amount: m.amountPerUnit };
  return delAlimento.some((x) => x.kind === m.kind) ? delAlimento.map((x) => (x.kind === m.kind ? suya : x)) : [...delAlimento, suya];
}

/** Hasta cuánto se corre al redondear a un cuarto de taza, que es como se sirve. Más que esto ya es otra cantidad. */
const SE_CORRE = 0.05;
function cuantasSon(cantidad: number, medida: MedidaCasera): number {
  const justas = cantidad / medida.amount;
  const enCuartos = Math.round(justas * 4) / 4;
  return Math.abs(enCuartos - justas) <= justas * SE_CORRE ? enCuartos : Math.round(justas * 100) / 100;
}

/**
 * Pasa a escribirla en otra cosa: **mirar en qué se mide no cambia cuánto es.**
 * - De una medida a gramos, los gramos son los mismos. A una medida, a un cuarto si casi no se corre; si no, con decimales.
 * - Volver sin haber escrito nada deja lo que estaba, y no lo que quedó del redondeo.
 * - Lo que no se sabe cuánto pesa (tres unidades, o sin cantidad) queda para escribir: BE no lo inventa.
 */
export function enOtraMedida(f: Fila, medida: MedidaCasera | null, base: Unidad): Fila {
  const de = f.antes && f.antes.quedo === f.cuanto ? f.antes.fila : f;
  const a = { unidad: base, medida };
  if (enQueVa(a) === enQueVa(de)) return { ...de, item: f.item };
  const { quantity } = itemDe({ ...de, item: f.item });
  const cantidad = quantity && quantity.unit !== 'unit' && base !== 'unit' ? quantity.value : null;
  const cuanto = cantidad === null ? '' : sinMiles(medida ? cuantasSon(cantidad, medida) : cantidad);
  return { ...f, ...a, cuanto, antes: { fila: de, quedo: cuanto } };
}

/** Lo que admite BE. */
export const LARGO_DE_LA_NOTA = 300;
/** Lo que lee la persona junto a ese alimento, como se va escribiendo: los espacios de las puntas se sacan al mandarlo. */
export const conNota = (f: Fila, note: string): Fila => ({ ...f, item: { ...f.item, note: note === '' ? null : note } });

/** El alimento como va al plan. */
export function itemDe(f: Fila): Item {
  const texto = f.cuanto.trim();
  if (texto === f.vino && enQueVa(f) === f.vinoEn) return f.item;
  const n = texto === '' || queTiene(f) !== null ? null : leerNumero(texto);
  // La medida de antes no sirve para otra cantidad: «2 tazas» era la de antes.
  const { householdMeasure: _deAntes, ...item } = f.item;
  if (n === null || !f.medida) return { ...item, quantity: n === null ? null : { value: n, unit: f.unidad } };
  const elegida = { kind: f.medida.kind, count: n, amountPerUnit: f.medida.amount };
  return { ...item, quantity: { value: cantidadDeLaMedida(elegida), unit: f.unidad }, householdMeasure: elegida };
}

const paraElTotal = (f: Fila) => ({ catalogItemId: f.item.catalogItemId, nombre: '', quantity: itemDe(f).quantity });
/** Lo que aporta uno con su cantidad; `null` si todavía no se puede sacar la cuenta. */
export function loQueAporta(f: Fila, composiciones: Composiciones): TotalDeLaOpcion | null {
  const total = totalDeLaOpcion([paraElTotal(f)], composiciones);
  return itemDe(f).quantity !== null && total.energyKcal.exacto !== null ? total : null;
}
/** Lo que suman los que se saben, y cuántos quedaron afuera: es un piso, nunca se completa con cero. */
export function loQueSuman(filas: readonly Fila[], composiciones: Composiciones): { readonly total: TotalDeLaOpcion | null; readonly afuera: number } {
  const con = filas.filter((f) => loQueAporta(f, composiciones) !== null);
  return { total: con.length > 0 ? totalDeLaOpcion(con.map(paraElTotal), composiciones) : null, afuera: filas.length - con.length };
}

/** Si dos lecturas de una opción dicen lo mismo, sin contar los identificadores, que el guardado pone en el medio. */
export function esElMismoPlato(a: Opcion, b: Opcion): boolean {
  const loQueDice = (o: Opcion) =>
    JSON.stringify([o.label, o.recipeVersionId ?? null, o.items.map((x) => [x.catalogItemId, x.quantity?.value ?? null, x.quantity?.unit ?? null, x.preparationState ?? null, x.note ?? null, (x.quantity && x.householdMeasure) || null])]);
  return loQueDice(a) === loQueDice(b);
}

/** Un día entero, con la misma cuenta: las mismas comidas en el mismo orden, y los mismos platos. */
export const esElMismoDia = (a: Dia | undefined, b: Dia): boolean =>
  a !== undefined && a.meals.length === b.meals.length && a.meals.every((m, j) => m.label === b.meals[j]!.label && m.options.length === b.meals[j]!.options.length && m.options.every((o, k) => esElMismoPlato(o, b.meals[j]!.options[k]!)));

/**
 * Dónde está ahora la opción que se abrió: mientras tanto el guardado le pudo dar su identificador, o el plan pudo cambiar en otra
 * pestaña. `null`: ya no está.
 */
export function dondeQuedo(e: Estructura, lugar: LugarDeLaOpcion, abierta: Pick<Opcion, 'optionId' | 'label'>): LugarDeLaOpcion | null {
  const { optionId } = abierta;
  if (!optionId) return e[lugar.i]?.meals[lugar.j]?.options[lugar.k]?.label === abierta.label ? lugar : null;
  for (const [i, d] of e.entries()) for (const [j, m] of d.meals.entries()) for (const [k, o] of m.options.entries()) if (o.optionId === optionId) return { i, j, k };
  return null;
}
