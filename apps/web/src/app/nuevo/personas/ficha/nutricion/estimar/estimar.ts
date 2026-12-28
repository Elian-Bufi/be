/**
 * Estimar una comida que escribió con sus palabras: qué alimentos y cuánto de cada uno. Sin React ni red
 * (`test/nuevo-ficha-estimar.test.mjs`). Es una estimación de quien la acompaña: no cambia lo que anotó ni entra en las cuentas del día.
 */
import { leerNumero, motivoDeNumeroIlegible, numero, type CorregirIngestaRequest, type ElementoEncontrado } from '@be/domain';
import { unidadDe } from '../../../../alimentos/lectura';
import { totalDeLaOpcion, totalEnUnaLinea, type ComposicionConocida, type TotalDeLaOpcion } from '../../../../../pro/advisees/nutrition/rangos';

export interface LoEstimado {
  readonly clave: number;
  /** `null`: algo que no está en el catálogo, con su nombre. */
  readonly alimento: Pick<ElementoEncontrado, 'catalogItemId' | 'name' | 'composition'> | null;
  readonly que: string;
  /** En la unidad del alimento: gramos, o mililitros si sus valores son cada 100 ml. */
  readonly cuanto: string;
}
/** Lo que admite BE en una estimación. */
export const TOPE_DE_ALIMENTOS = 40;
/** De gramos o de mililitros. */
export const TOPE_DE_CANTIDAD = 5000;

/** Lo que no está en el catálogo se estima en gramos. */
export const enQueSeMide = (x: Pick<LoEstimado, 'alimento'>): 'g' | 'ml' => (x.alimento ? unidadDe(x.alimento.composition) : 'g');

export const sumarUno = (van: readonly LoEstimado[], alimento: LoEstimado['alimento'], que: string): readonly LoEstimado[] => [
  ...van,
  { clave: Math.max(0, ...van.map((x) => x.clave)) + 1, alimento, que: alimento?.name ?? que.trim(), cuanto: '' },
];

/** `null`: sin escribir; `'ilegible'`: no se entiende o no es una cantidad. */
export function laCantidad(texto: string): number | null | 'ilegible' {
  if (texto.trim() === '') return null;
  const n = leerNumero(texto);
  return n !== null && n > 0 && n <= TOPE_DE_CANTIDAD ? n : 'ilegible';
}
/** Por qué no sirve lo escrito, en palabras. `null`: sirve, o no se escribió nada. */
export function queTieneLaCantidad(texto: string, unidad: 'g' | 'ml'): string | null {
  if (laCantidad(texto) !== 'ilegible') return null;
  const n = leerNumero(texto);
  return n === null ? motivoDeNumeroIlegible(texto) : n > TOPE_DE_CANTIDAD ? `Hasta ${numero(TOPE_DE_CANTIDAD, 0)} ${unidad} por alimento.` : 'Tiene que ser más de cero.';
}
export const elPrimeroMal = (van: readonly LoEstimado[]): LoEstimado | null => van.find((x) => laCantidad(x.cuanto) === 'ilegible') ?? null;

const cuantoDe = (x: LoEstimado): { readonly value: number; readonly unit: 'g' | 'ml' } | null => {
  const n = laCantidad(x.cuanto);
  return n === 'ilegible' || n === null ? null : { value: n, unit: enQueSeMide(x) };
};

/** Lo que suman los que tienen alimento y cantidad, y cuántos quedan afuera. Es un piso cuando falta alguno: nunca se completa con cero. */
export function loQueSuma(van: readonly LoEstimado[]): { readonly total: TotalDeLaOpcion | null; readonly afuera: number } {
  const con = van.filter((x) => x.alimento && cuantoDe(x) !== null);
  if (con.length === 0) return { total: null, afuera: van.length };
  const composiciones = new Map<string, ComposicionConocida>(con.map((x) => [x.alimento!.catalogItemId, x.alimento!.composition]));
  return { total: totalDeLaOpcion(con.map((x) => ({ catalogItemId: x.alimento!.catalogItemId, nombre: x.que, quantity: cuantoDe(x) })), composiciones), afuera: van.length - con.length };
}

const DE_DONDE_SALE = 'Estimación profesional a partir del registro descriptivo.';
export function laEstimacion(van: readonly LoEstimado[]): CorregirIngestaRequest {
  const { total, afuera } = loQueSuma(van);
  return {
    reason: 'STRUCTURE_FREE_DESCRIPTION',
    structuredEstimate: { items: van.map((x) => ({ catalogItemId: x.alimento?.catalogItemId ?? null, description: x.que.slice(0, 200), quantity: cuantoDe(x) })) },
    // La cuenta queda escrita: el catálogo puede cambiar después, y la estimación es la de hoy.
    estimationStatement: total ? `${DE_DONDE_SALE} ${afuera > 0 ? 'Al menos ' : ''}${totalEnUnaLinea(total)}.` : DE_DONDE_SALE,
  };
}

/** La cuenta que quedó escrita, si la estimación se hizo con una. */
export const laCuentaEscrita = (declaracion: string): string | null => (declaracion.startsWith(`${DE_DONDE_SALE} `) ? declaracion.slice(DE_DONDE_SALE.length + 1).replace(/\.$/, '') || null : null);
