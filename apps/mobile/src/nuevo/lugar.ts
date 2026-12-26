/**
 * Dónde termina el contenido con el marco nuevo. La barra nueva no flota: va pegada abajo, y su alto medido ya trae el
 * área segura. Entonces el área que se desplaza termina justo donde empieza la barra, sin separación ni fundido. Durante la
 * sesión de entrenamiento, además, queda afuera la fila fija de acciones, que va apilada sobre la barra.
 *
 * Recibe y devuelve lo mismo que `lugarDelContenido` (`../disposicion-de-la-barra.ts`): App.tsx usa una o la otra según la
 * versión que está a la vista.
 */
import { AIRE_AL_FINAL, type LugarDelContenido } from '../disposicion-de-la-barra';

/** Las medidas de la barra nueva, en un solo lugar: las usa el dibujo (`barra.tsx`) y el alto estimado de acá abajo. */
export const BARRA = {
  /** La línea de arriba. */
  borde: 1,
  /** El aire arriba y abajo de los destinos (abajo se suma el área segura). */
  aire: 2,
  /** El alto mínimo de un destino: más que los 44 de lo que se toca. */
  altoDelDestino: 60,
  rellenoArriba: 9,
  icono: 22,
  separacion: 4,
  /** La interlínea de la etiqueta, que crece con la letra de la persona. */
  interlinea: 16,
  rellenoAbajo: 5,
} as const;

/**
 * Si abajo no queda nada que ocupe lugar. Con el pie de la sesión a la vista es «no», aunque lo mida él: en la computadora los
 * destinos van al costado y, si acá se dijera que sí, al irse el pie nadie devolvería su alto y quedaría una franja vacía.
 */
export const quedaLibreAbajo = (b: { readonly sinDibujo: boolean; readonly compu: boolean; readonly conPieDeLaSesion: boolean; readonly conPieDeLaPantalla: boolean }): boolean =>
  !b.conPieDeLaSesion && (b.sinDibujo || (b.compu && !b.conPieDeLaPantalla));

/** El aire al final del contenido, arriba de la barra. */
export const AIRE_SOBRE_LA_BARRA = 24;

/** El alto de la barra nueva antes de medirla (el primer dibujo), sin el área segura. */
export function altoEstimadoDeLaBarraNueva(filas: number, escalaDeLetra: number): number {
  const destino = Math.max(BARRA.altoDelDestino, Math.ceil(BARRA.rellenoArriba + BARRA.icono + BARRA.separacion + BARRA.interlinea * Math.max(escalaDeLetra, 1) + BARRA.rellenoAbajo));
  return filas * destino + BARRA.borde + 2 * BARRA.aire;
}

export function lugarDelContenidoNuevo({
  conBarra,
  fija,
  altoDeLaBarra,
  altoDeLaFila,
  insetAbajo,
  filas,
  escalaDeLetra,
}: {
  conBarra: boolean;
  /** Si además va la fila fija de la sesión de entrenamiento. */
  fija: boolean;
  /** `null` mientras no se midió; 0 si está oculta (con el teclado abierto). */
  altoDeLaBarra: number | null;
  altoDeLaFila: number;
  insetAbajo: number;
  filas: number;
  escalaDeLetra: number;
}): LugarDelContenido {
  const sinBarra: LugarDelContenido = { margenAbajo: 0, rellenoAbajo: 2 * AIRE_AL_FINAL + insetAbajo, fundido: false };
  if (!conBarra) return sinBarra;
  const barra = altoDeLaBarra ?? altoEstimadoDeLaBarraNueva(filas, escalaDeLetra) + insetAbajo;
  if (fija) return { margenAbajo: barra + altoDeLaFila, rellenoAbajo: AIRE_AL_FINAL, fundido: false };
  if (barra === 0) return sinBarra;
  return { margenAbajo: barra, rellenoAbajo: AIRE_SOBRE_LA_BARRA, fundido: false };
}
