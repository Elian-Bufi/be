/**
 * Deshacer y rehacer, sin React. Cada paso guarda cómo estaba todo antes y **dónde se estaba**: al deshacer se vuelve a mirar el
 * lugar que cambió, y nada se deshace fuera de la vista.
 *
 * Lo que se escribe seguido en un mismo campo (`junta`) es un solo paso; cada gesto es uno.
 */
import { JUNTAR_MS } from '../../../pro/advisees/training/deshacer-del-editor';

/** Qué se mira, por su posición. `micro` es solo de los planes viejos, que guardaban cada semana aparte. */
export interface Lugar {
  readonly fase: number;
  readonly micro: number | null;
  readonly sesion: number;
}

export interface Paso<T> {
  /** Cómo estaba todo. */
  readonly estado: T;
  /** Dónde se estaba al hacerlo y dónde se quedó después. */
  readonly desde: Lugar;
  readonly hasta: Lugar;
  readonly junta: string | null;
  readonly momento: number;
  /** Qué se hizo, en palabras. */
  readonly que: string | null;
}
export interface Historia<T> {
  readonly atras: readonly Paso<T>[];
  readonly adelante: readonly Paso<T>[];
}

export const SIN_HISTORIA: Historia<never> = { atras: [], adelante: [] };
const TOPE = 60;

export function anotar<T>(h: Historia<T>, paso: Paso<T>): Historia<T> {
  const ultimo = h.atras[h.atras.length - 1];
  if (ultimo && paso.junta !== null && ultimo.junta === paso.junta && paso.momento - ultimo.momento < JUNTAR_MS) {
    return { atras: [...h.atras.slice(0, -1), { ...ultimo, momento: paso.momento }], adelante: [] };
  }
  return { atras: [...h.atras, paso].slice(-TOPE), adelante: [] };
}

export interface Vuelta<T> {
  readonly historia: Historia<T>;
  readonly estado: T;
  readonly lugar: Lugar;
  readonly que: string | null;
}

export function deshacer<T>(h: Historia<T>, ahora: T): Vuelta<T> | null {
  const p = h.atras[h.atras.length - 1];
  return p ? { historia: { atras: h.atras.slice(0, -1), adelante: [...h.adelante, { ...p, estado: ahora }] }, estado: p.estado, lugar: p.desde, que: p.que } : null;
}

export function rehacer<T>(h: Historia<T>, ahora: T): Vuelta<T> | null {
  const p = h.adelante[h.adelante.length - 1];
  // Lo que se escriba después no se junta con un paso rehecho.
  return p ? { historia: { atras: [...h.atras, { ...p, estado: ahora, junta: null }], adelante: h.adelante.slice(0, -1) }, estado: p.estado, lugar: p.hasta, que: p.que } : null;
}

/** Los identificadores que puso el servidor también van a lo que se puede deshacer: si no, volver atrás crearía otro igual. */
export function conCadaEstado<T>(h: Historia<T>, f: (e: T) => T): Historia<T> {
  const cada = (p: Paso<T>): Paso<T> => ({ ...p, estado: f(p.estado) });
  return { atras: h.atras.map(cada), adelante: h.adelante.map(cada) };
}

/** Ctrl+Y, o Ctrl+Mayús+Z. */
export const esRehacer = (t: { readonly key: string; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly shiftKey: boolean; readonly altKey: boolean }): boolean =>
  (t.ctrlKey || t.metaKey) && !t.altKey && t.key.toLowerCase() === (t.shiftKey ? 'z' : 'y');
