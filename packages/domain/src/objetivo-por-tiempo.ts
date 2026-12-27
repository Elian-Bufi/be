/**
 * DL-263 · Series por tiempo: el objetivo de una serie puede ser sostener unos segundos (una plancha de 40 s) en vez de hacer
 * repeticiones. Es una sola cosa por serie: viaja donde van las repeticiones, como `{ seconds }` (`RepeticionesPrescriptasSchema`).
 *
 * - **Se escribe en el mismo casillero** que las repeticiones, con su unidad: «40 s», «1:30» o «2 min». Un número solo son repeticiones.
 * - **Suma a los minutos** de la sesión lo que dura, sin estimar nada (`duracionEstimadaDeLaSesion`).
 * - **No se compara con repeticiones:** donde BE compara repeticiones o sugiere subir la carga, una serie por tiempo no entra.
 */
import { SEGUNDOS_MAXIMOS_DE_UNA_SERIE } from './contratos-entrenamiento';

export type SoloRepeticiones = { readonly value: number } | { readonly min: number; readonly max: number };
export type ObjetivoPorTiempo = { readonly seconds: number };
/** Lo que se hace en una serie: un número, un rango o un tiempo. */
export type LoQueSeHace = SoloRepeticiones | ObjetivoPorTiempo;

export const esPorTiempo = (r: LoQueSeHace | null | undefined): r is ObjetivoPorTiempo => !!r && 'seconds' in r;
/** Las repeticiones, si la serie las tiene; `null` si no las fija o si es por tiempo. */
export const soloRepeticiones = (r: LoQueSeHace | null | undefined): SoloRepeticiones | null => (!r || esPorTiempo(r) ? null : r);

const dos = (n: number): string => String(n).padStart(2, '0');
/** «40 s», «2 min» o «1:30 min». `leerTiempoDeLaSerie` lo vuelve a leer igual. */
export function tiempoDeLaSerie(segundos: number): string {
  if (segundos < 60) return `${segundos} s`;
  return segundos % 60 === 0 ? `${segundos / 60} min` : `${Math.floor(segundos / 60)}:${dos(segundos % 60)} min`;
}

const UNIDAD_DE_SEGUNDOS = String.raw`(?:s|seg|segs|segundos|")`;
const UNIDAD_DE_MINUTOS = String.raw`(?:min|minutos|')`;
/** El tiempo de una serie tal como se escribe, para armar expresiones más largas («3×40 s»). */
export const FORMA_DEL_TIEMPO = String.raw`(?:\d{1,2}:[0-5]\d(?:\s*${UNIDAD_DE_MINUTOS})?|\d{1,4}\s*(?:${UNIDAD_DE_SEGUNDOS}|${UNIDAD_DE_MINUTOS}))`;
const RELOJ = new RegExp(String.raw`^(\d{1,2}):([0-5]\d)(?:\s*${UNIDAD_DE_MINUTOS})?$`);
const SUELTO = new RegExp(String.raw`^(\d{1,4})\s*(${UNIDAD_DE_SEGUNDOS}|${UNIDAD_DE_MINUTOS})$`);

/**
 * Lee el tiempo de una serie. `null` si lo escrito no es un tiempo (un número solo son repeticiones); `NaN` si lo es y no entra
 * entre 1 segundo y una hora: así el editor lo marca en vez de tomarlo por otra cosa.
 */
export function leerTiempoDeLaSerie(texto: string): number | null {
  const t = texto.trim().toLowerCase();
  const reloj = RELOJ.exec(t);
  const suelto = reloj ? null : SUELTO.exec(t);
  if (!reloj && !suelto) return null;
  const segundos = reloj ? Number(reloj[1]) * 60 + Number(reloj[2]) : Number(suelto![1]) * (/^(?:min|minutos|')$/.test(suelto![2]!) ? 60 : 1);
  return segundos >= 1 && segundos <= SEGUNDOS_MAXIMOS_DE_UNA_SERIE ? segundos : NaN;
}
