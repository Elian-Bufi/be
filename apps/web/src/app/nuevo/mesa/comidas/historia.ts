/**
 * Deshacer y rehacer, sin React. Cada paso guarda la estructura entera de antes y qué se hizo («quitaste «Merienda»»), para poder
 * decirlo.
 *
 * Deshacer también vale después de que se guardó solo: lo que vuelve viaja en el guardado siguiente. Por eso, con cada guardado, lo
 * de la historia recibe los identificadores que puso BE (`alGuardarse`): si no, una comida quitada y recuperada volvería como otra,
 * y perdería sus rangos.
 */
import type { Estructura } from './estructura';

export interface Paso {
  readonly estructura: Estructura;
  /** Qué se hizo, en segunda persona y para completar una frase: «quitaste «Merienda»». */
  readonly que: string;
  /** Lo que se escribe letra por letra en un mismo lugar es un solo paso: esto lo reconoce. `null`: cada vez es otro. */
  readonly seguido: string | null;
}
export interface Historia {
  readonly ahora: Estructura;
  readonly atras: readonly Paso[];
  readonly adelante: readonly Paso[];
}

/** Más pasos no se recuerdan: son objetos compartidos, pero nadie deshace más que esto. */
const CUANTOS = 80;

export const empezarLaHistoria = (ahora: Estructura): Historia => ({ ahora, atras: [], adelante: [] });

export function anotar(h: Historia, estructura: Estructura, que: string, seguido: string | null = null): Historia {
  if (estructura === h.ahora) return h;
  const elUltimo = h.atras.at(-1);
  if (seguido !== null && elUltimo?.seguido === seguido && h.adelante.length === 0) return { ...h, ahora: estructura };
  return { ahora: estructura, atras: [...h.atras, { estructura: h.ahora, que, seguido }].slice(-CUANTOS), adelante: [] };
}

export function deshacer(h: Historia): { readonly historia: Historia; readonly que: string } | null {
  const paso = h.atras.at(-1);
  if (!paso) return null;
  return { historia: { ahora: paso.estructura, atras: h.atras.slice(0, -1), adelante: [{ ...paso, estructura: h.ahora }, ...h.adelante] }, que: paso.que };
}

export function rehacer(h: Historia): { readonly historia: Historia; readonly que: string } | null {
  const [paso, ...resto] = h.adelante;
  if (!paso) return null;
  return { historia: { ahora: paso.estructura, atras: [...h.atras, { ...paso, estructura: h.ahora, seguido: null }], adelante: resto }, que: paso.que };
}

/** Todo lo recordado, con lo que haya que cambiarle: los identificadores que llegaron con un guardado. */
export const alGuardarse = (h: Historia, ahora: Estructura, conLosNuevos: (e: Estructura) => Estructura): Historia => ({
  ahora,
  atras: h.atras.map((p) => ({ ...p, estructura: conLosNuevos(p.estructura) })),
  adelante: h.adelante.map((p) => ({ ...p, estructura: conLosNuevos(p.estructura) })),
});
