import type { Opcion } from './estructura';

/** El plato como va a la receta: sin las notas que se desmarcaron, por su lugar en la lista. */
export function conLasNotasElegidas(o: Opcion, sinNota: ReadonlySet<number>): Opcion {
  return sinNota.size === 0 ? o : { ...o, items: o.items.map((it, i) => (sinNota.has(i) ? { ...it, note: null } : it)) };
}
