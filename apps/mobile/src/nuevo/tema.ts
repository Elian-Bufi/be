/**
 * El tema de la versión nueva (Dirección, 2026-12-24): los colores de `NUEVO_AZUL_NOCHE` y `NUEVO_CLARO` (`../tema.ts`,
 * que sigue siendo el único lugar de la app donde se escribe un color), y las medidas y los tiempos del kit de BE.
 *
 * Funciona igual que el de siempre: las pantallas leen `COLOR` y las hojas de `estilosPorTema`, que siguen al tema que la
 * persona eligió. Una pantalla nueva importa los dos de acá y nunca de `../tema`: con los de allá tomaría los colores de
 * la versión de siempre.
 */
import { StyleSheet } from 'react-native';
import { PALETAS_NUEVAS, temaVigente, type PaletaNueva, type Tema } from '../tema';

export type { PaletaNueva } from '../tema';

/** Los colores del tema vigente, leídos al momento de usarlos (dentro de un componente, al dibujarse). */
export const COLOR: PaletaNueva = new Proxy({} as PaletaNueva, {
  get: (_objeto, clave) => PALETAS_NUEVAS[temaVigente()][clave as keyof PaletaNueva],
});

/** Una hoja de estilos que sigue al tema: se arma una vez por tema, la primera vez que se usa. */
export function estilosPorTema<T extends StyleSheet.NamedStyles<T>>(fabrica: (color: PaletaNueva) => T): T {
  const hojas = new Map<Tema, T>();
  const hoja = (): T => {
    const tema = temaVigente();
    let h = hojas.get(tema);
    if (!h) {
      h = StyleSheet.create(fabrica(PALETAS_NUEVAS[tema]));
      hojas.set(tema, h);
    }
    return h;
  };
  return new Proxy({} as T, { get: (_objeto, clave) => hoja()[clave as keyof T] });
}

/** Las separaciones del kit: no hay otras. */
export const ESPACIO = { minimo: 4, chico: 8, medio: 12, normal: 16, grande: 24, enorme: 40 } as const;

/** El aire a los costados de la pantalla. */
export const MARGEN = 20;

export const RADIO = { control: 14, tarjeta: 20, pildora: 999 } as const;

/** Lo que mide, como mínimo, lo que se toca con el dedo. */
export const TOQUE = 44;

/** Lo que tarda un cambio, en milisegundos: el de un color, el de una pieza y el del aro. */
export const TIEMPO = { rapido: 160, normal: 240, aro: 600 } as const;

/** Un color con transparencia (`#RRGGBBAA`) partido en color y opacidad, como los pide un degradé de SVG. */
export function partido(color: string): { readonly color: string; readonly opacidad: number } {
  if (color.length !== 9) return { color, opacidad: 1 };
  return { color: color.slice(0, 7), opacidad: parseInt(color.slice(7), 16) / 255 };
}
