/**
 * Lo de adentro de un plato: cada alimento con su cantidad y cómo se pesa. Sin React.
 * - **Lo que no se toca vuelve como vino:** la cantidad, su medida casera, su nota y su identificador.
 * - **Una cantidad que no se entiende no deja guardar.** Vacía sí: es «sin cantidad», y al activar se dice.
 * - **BE no elige si va crudo o cocido:** cambia lo que aporta, y lo dice quien arma el plan.
 */
import { motivoDeNumeroIlegible, leerNumero, numero, type EstadoDePreparacion } from '@be/domain';
import { totalDeLaOpcion, type Composiciones, type TotalDeLaOpcion } from '../../../pro/advisees/nutrition/rangos';
import type { Estructura, LugarDeLaOpcion, Opcion } from './estructura';

export type Item = Opcion['items'][number];
type Unidad = NonNullable<Item['quantity']>['unit'];

export interface Fila {
  readonly clave: number;
  readonly item: Item;
  readonly unidad: Unidad;
  /** La cantidad, como se escribe. */
  readonly cuanto: string;
  /** Con la que se abrió: si sigue igual, no se tocó. */
  readonly vino: string;
}

/** Sin cantidad todavía, la unidad es la del catálogo, que puede llegar después de abrir la ventana: hasta entonces no se sabe. */
export const conSuUnidad = (f: Fila, delCatalogo: Unidad | null): Fila => (f.item.quantity || delCatalogo === null || delCatalogo === f.unidad ? f : { ...f, unidad: delCatalogo });

/** Más que esto en un plato es un cero de más. */
const TOPE = 10_000;

const escrita = (item: Item): string => (item.quantity ? numero(item.quantity.value).replace(/\./g, '') : '');

export const filasDe = (items: readonly Item[], unidadDe: (catalogItemId: string) => Unidad): readonly Fila[] =>
  items.map((item, clave) => ({ clave, item, unidad: item.quantity?.unit ?? unidadDe(item.catalogItemId), cuanto: escrita(item), vino: escrita(item) }));

export const sumarFila = (filas: readonly Fila[], catalogItemId: string, unidad: Unidad): readonly Fila[] => [
  ...filas,
  { clave: Math.max(-1, ...filas.map((f) => f.clave)) + 1, item: { catalogItemId, quantity: null, preparationState: null, note: null }, unidad, cuanto: '', vino: '' },
];

/** Por qué no sirve lo escrito; `null` si sirve o no se escribió nada. */
export function queTiene(f: Pick<Fila, 'cuanto' | 'vino'>): string | null {
  const texto = f.cuanto.trim();
  if (texto === '' || texto === f.vino) return null;
  const n = leerNumero(texto);
  if (n === null) return motivoDeNumeroIlegible(texto);
  return n <= 0 ? 'Tiene que ser más de cero.' : n > TOPE ? `Hasta ${numero(TOPE, 0)}.` : null;
}

export const conPreparacion = (f: Fila, preparationState: EstadoDePreparacion): Fila => ({ ...f, item: { ...f.item, preparationState } });

/** El alimento como va al plan. Con otra cantidad, la medida casera de antes ya no vale: «2 tazas» era la de antes. */
export function itemDe(f: Fila): Item {
  const texto = f.cuanto.trim();
  if (texto === f.vino) return f.item;
  const n = texto === '' || queTiene(f) !== null ? null : leerNumero(texto);
  const { householdMeasure: _deAntes, ...item } = f.item;
  return { ...item, quantity: n === null ? null : { value: n, unit: f.unidad } };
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
    JSON.stringify([o.label, o.recipeVersionId ?? null, o.items.map((x) => [x.catalogItemId, x.quantity?.value ?? null, x.quantity?.unit ?? null, x.preparationState ?? null, x.note ?? null, x.householdMeasure ?? null])]);
  return loQueDice(a) === loQueDice(b);
}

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
