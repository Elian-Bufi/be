/**
 * Presentar el tiempo que se mira: qué láminas lleva, en qué orden y qué dice cada una. Sin React ni red
 * (`test/nuevo-revisiones-presentar.test.mjs`).
 * - **Va de lo general a cada revisión:** lo que buscaba y de dónde a dónde fue, el tiempo entero en una hoja, su trabajo semana por
 *   semana, cada revisión con lo que se vio y se decidió (de la más vieja a la más nueva) y lo que sigue.
 * - **Se cuenta lo que hay.** Una semana sin sesiones anotadas es una semana sin sesiones anotadas: no se dice que no entrenó.
 * - **La lámina va en la dirección** (`?presentar=3`): se puede recargar y volver con «atrás».
 */
import { numero } from '@be/domain';
import { AREA } from '../../lectura';
import { hrefDeLoQueSeMira, leerLaDireccion, nombreDelResultado, type Mirando, type RevisionHecha } from './lectura';
import { adentro, delAl, elDiaLargo, type Tramo } from './tiempo';

export type Lamina =
  | { readonly tipo: 'portada' }
  | { readonly tipo: 'hoja' }
  | { readonly tipo: 'trabajo' }
  /** `numero` de `de`: cuál es entre las de ese tiempo, de la más vieja a la más nueva. */
  | { readonly tipo: 'revision'; readonly revision: RevisionHecha; readonly numero: number; readonly de: number }
  | { readonly tipo: 'cierre' };

/** Las láminas de un tiempo. `todas` viene de la más nueva a la más vieja, como en la lista. */
export function lasLaminas(todas: readonly RevisionHecha[], tramo: Tramo): Lamina[] {
  const suyas = todas.filter((r) => adentro(tramo, r.dia)).reverse();
  return [{ tipo: 'portada' }, { tipo: 'hoja' }, { tipo: 'trabajo' }, ...suyas.map((revision, i): Lamina => ({ tipo: 'revision', revision, numero: i + 1, de: suyas.length })), { tipo: 'cierre' }];
}

/** Cuál se muestra: lo que dice la dirección, si existe; si no, la primera. Va de 1 a N. */
export function laQueSeMuestra(laminas: readonly Lamina[], pedida: string | null): number {
  // Solo dígitos: «1e1» o «0x2» también son números para JavaScript.
  const n = pedida !== null && /^\d{1,4}$/.test(pedida) ? Number(pedida) : 0;
  return n >= 1 && n <= laminas.length ? n : 1;
}

/** El título de cada una y, debajo, de qué habla. */
export function elTitulo(l: Lamina, hoy: string): { readonly titulo: string; readonly bajada: string } {
  if (l.tipo === 'portada') return { titulo: 'Lo que buscabas', bajada: 'Y de dónde a dónde fue.' };
  if (l.tipo === 'hoja') return { titulo: 'Este tiempo, en una hoja', bajada: 'Cada revisión en su día, con lo registrado hoy. Elegí una para ver qué se vio y qué se decidió.' };
  if (l.tipo === 'trabajo') return { titulo: 'Tu trabajo, semana por semana', bajada: 'Lo que quedó anotado cada semana.' };
  if (l.tipo === 'cierre') return { titulo: 'Lo que sigue', bajada: 'En qué quedó cada área.' };
  const r = l.revision;
  return { titulo: `${AREA[r.area].nombre}: ${nombreDelResultado(r).toLowerCase()}`, bajada: `Revisión ${numero(l.numero)} de ${numero(l.de)}, del ${elDiaLargo(r.dia, hoy)}. Miró ${delAl(r.periodo.desde, r.periodo.hasta, hoy)}.` };
}

/** Lo que una semana dejó anotado. `null`: eso no se leyó (o esa área no se ve). */
export interface TrabajoDeLaSemana {
  readonly desde: string;
  readonly hasta: string;
  readonly sesiones: number | null;
  /** Días con alguna comida registrada. */
  readonly dias: number | null;
}
export function elTrabajo(
  semanas: readonly Tramo[],
  sesiones: readonly { readonly dia: string; readonly hecha: boolean }[] | null,
  comidas: readonly { readonly date: string }[] | null,
): TrabajoDeLaSemana[] {
  const conComidas = comidas ? new Set(comidas.map((p) => p.date)) : null;
  return semanas.map((s) => ({
    desde: s.desde,
    hasta: s.hasta,
    sesiones: sesiones ? sesiones.filter((x) => x.hecha && adentro(s, x.dia)).length : null,
    dias: conComidas ? [...conComidas].filter((d) => adentro(s, d)).length : null,
  }));
}
/**
 * «38 sesiones hechas, anotadas en 31 semanas.» No se dice de cuántas: las otras son semanas sin anotar (o de antes de empezar), y
 * contarlas sería decir que ahí no hubo nada. Sin ninguna, se dice que no hay anotadas.
 */
export function elTrabajoEnPalabras(semanas: readonly TrabajoDeLaSemana[], de: 'sesiones' | 'dias'): string {
  const cuenta = semanas.flatMap((s) => (s[de] === null ? [] : [s[de] as number]));
  if (cuenta.length === 0) return '';
  const total = cuenta.reduce((a, b) => a + b, 0);
  const con = cuenta.filter((n) => n > 0).length;
  const [uno, varios] = de === 'sesiones' ? ['sesión hecha', 'sesiones hechas'] : ['día con comidas registradas', 'días con comidas registradas'];
  if (total === 0) return de === 'sesiones' ? 'Sin sesiones anotadas en este tiempo.' : 'Sin comidas registradas en este tiempo.';
  return `${numero(total)} ${total === 1 ? uno : varios}, ${de === 'sesiones' ? (total === 1 ? 'anotada' : 'anotadas') : 'anotados'} en ${numero(con)} ${con === 1 ? 'semana' : 'semanas'}.`;
}

// ─── En la dirección ──────────────────────────────────────────────────────────────────────────

/** Abrir la presentación, pasar de lámina y cerrarla: lo que se miraba abajo queda como estaba. */
export const PRESENTAR = {
  parametro: 'presentar',
  leer: leerLaDireccion,
  href: (m: Mirando, lamina: string | null): string => (lamina ? `${hrefDeLoQueSeMira(m)}&presentar=${encodeURIComponent(lamina)}` : hrefDeLoQueSeMira(m)),
} as const;
