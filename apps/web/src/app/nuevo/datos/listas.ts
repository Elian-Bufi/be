/** Los cambios de una lista que ya está en pantalla, sin volver a pedirla. Sin React ni red, con su prueba (`test/nuevo-habituales.test.mjs`). */

export const sinUno = <V>(lista: readonly V[], clave: string, claveDe: (v: V) => string): V[] => lista.filter((x) => claveDe(x) !== clave);

/** Lo pone en ese lugar, contando desde cero. Si ya estaba, queda uno solo: el que se pone. */
export function conUno<V>(lista: readonly V[], v: V, lugar: number, claveDe: (v: V) => string): V[] {
  const otros = sinUno(lista, claveDe(v), claveDe);
  return [...otros.slice(0, lugar), v, ...otros.slice(lugar)];
}
