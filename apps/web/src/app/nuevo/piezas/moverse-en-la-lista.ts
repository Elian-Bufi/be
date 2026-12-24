/**
 * A qué opción va una lista con cada tecla (`desplegable.tsx`), sin React, con su prueba. Las flechas no dan la vuelta: al
 * llegar a la última, se queda ahí, y quien no ve la pantalla sabe que terminó.
 */
export interface Escrito {
  readonly texto: string;
  readonly en: number;
}

/** Cuánto se espera entre una letra y la siguiente para tomarlas como el mismo comienzo. */
const PAUSA_MS = 700;
const simple = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function aQueOpcionVa(tecla: string, textos: readonly string[], desde: number, escrito: Escrito, ahora: number): { readonly a: number; readonly escrito: Escrito } | null {
  const ultima = textos.length - 1;
  if (ultima < 0) return null;
  const ir = (a: number) => ({ a: Math.min(ultima, Math.max(0, a)), escrito: { texto: '', en: 0 } });
  switch (tecla) {
    case 'ArrowDown':
      return ir(desde + 1);
    case 'ArrowUp':
      return ir(desde - 1);
    case 'PageDown':
      return ir(desde + 8);
    case 'PageUp':
      return ir(desde - 8);
    case 'Home':
      return ir(0);
    case 'End':
      return ir(ultima);
  }
  if ([...tecla].length !== 1) return null;
  const sigue = ahora - escrito.en < PAUSA_MS;
  const texto = (sigue ? escrito.texto : '') + simple(tecla);
  if (texto.trim() === '') return null;
  // La misma letra varias veces pasa por las que empiezan con ella; un comienzo más largo busca desde donde está.
  const repetida = [...texto].every((l) => l === texto[0]);
  const busca = repetida ? texto[0] : texto;
  const primero = repetida || texto.length === 1 ? desde + 1 : desde;
  for (let i = 0; i < textos.length; i++) {
    const n = (primero + i) % textos.length;
    if (simple(textos[n]).startsWith(busca)) return { a: n, escrito: { texto, en: ahora } };
  }
  return { a: desde, escrito: { texto, en: ahora } };
}
