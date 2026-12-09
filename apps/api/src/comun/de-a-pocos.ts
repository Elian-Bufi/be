/**
 * Un `map` asíncrono con un tope de cuántos corren a la vez (la carga rápida, 2026-12-09). Sirve para armar una página de
 * resultados que hace lecturas por elemento sin disparar todas juntas contra el pool chico de la base (P2024): con tope
 * 5 y una página de 50, como mucho cinco elementos se arman a la vez.
 *
 * El resultado tiene el orden de `elementos`, termine cada uno cuando termine. Si uno falla, la promesa falla con ese
 * error (como Promise.all) y no se empiezan elementos nuevos.
 */
export async function mapearDeAPocos<T, R>(elementos: readonly T[], tope: number, armar: (elemento: T, indice: number) => Promise<R>): Promise<R[]> {
  if (!Number.isInteger(tope) || tope < 1) throw new Error('mapearDeAPocos: el tope es un entero de 1 o más');
  const resultados = new Array<R>(elementos.length);
  let siguiente = 0;
  let fallo = false;
  const trabajador = async (): Promise<void> => {
    while (!fallo && siguiente < elementos.length) {
      const i = siguiente++;
      try {
        resultados[i] = await armar(elementos[i] as T, i);
      } catch (e) {
        fallo = true;
        throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(tope, elementos.length) }, trabajador));
  return resultados;
}
