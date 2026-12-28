/**
 * Una lista que la API da de a hojas, con «Ver más». Sin React ni red, con su prueba (`test/nuevo-admin-personas.test.mjs`).
 * - Volver a leerla trae **tantas hojas como se estaban viendo**: lo que se había abierto con «Ver más» no se pierde al actualizar.
 * - Si entre una hoja y otra algo cambió de lugar, no aparece dos veces.
 * - Si falla una del medio, falla la lista: la mitad se leería como el total.
 */
import type { Terminada } from './estante';

export interface EnHojas<T> {
  readonly filas: readonly T[];
  /** Desde dónde sigue; `null`, no hay más. */
  readonly siguiente: string | null;
  readonly hojas: number;
  /** Cuántas hay en total, si la API lo dice. */
  readonly total: number | null;
}
export interface Hoja<T> {
  readonly data: readonly T[];
  readonly page: { readonly nextCursor: string | null };
  readonly totals?: { readonly matching: number };
}
/** `null`: se perdió la sesión. */
export type LeerUnaHoja<T, F> = (desde: string | null) => Promise<{ readonly tipo: 'hoja'; readonly hoja: Hoja<T> } | { readonly tipo: 'falla'; readonly motivo: F } | null>;

const NINGUNA: EnHojas<never> = { filas: [], siguiente: null, hojas: 0, total: null };

/** Lee `cuantas` hojas más, desde el comienzo o desde donde había quedado. */
export async function leerHojas<T, F>(leer: LeerUnaHoja<T, F>, cuantas: number, cual: (t: T) => string, desde: EnHojas<T> = NINGUNA): Promise<Terminada<EnHojas<T>, F> | null> {
  let todas = desde;
  for (let i = 0; i < cuantas; i += 1) {
    const r = await leer(todas.siguiente);
    if (r === null || r.tipo === 'falla') return r;
    const estan = new Set(todas.filas.map(cual));
    todas = { filas: [...todas.filas, ...r.hoja.data.filter((t) => !estan.has(cual(t)))], siguiente: r.hoja.page.nextCursor, hojas: todas.hojas + 1, total: r.hoja.totals?.matching ?? null };
    if (!todas.siguiente) break;
  }
  return { tipo: 'lista', valor: todas };
}
