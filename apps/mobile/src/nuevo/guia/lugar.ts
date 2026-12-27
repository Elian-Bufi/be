/**
 * La guía de la primera vez, en la versión nueva: las cuentas, sin React. Qué pasos entran, qué parte de un sector queda a
 * la vista y dónde va el globo para no taparlo. La pieza está en `guia.tsx`; los pasos, en `pasos.ts`.
 */
import type { PasoDeLaGuia, Rectangulo } from '../../guia-de-la-primera-vez';

/** Lo que tiene que asomar de un sector para señalarlo: menos que lo que se toca con el dedo no se entiende. */
export const LO_MINIMO_A_LA_VISTA = 44;

/** Con menos sectores que estos no hay qué recorrer: la guía espera a que la pantalla tenga algo para mostrar. */
export const SECTORES_PARA_EMPEZAR = 2;

/** El aire entre el sector y el globo, y entre el globo y el borde de la ventana. */
export const AIRE = 12;

/** La parte del sector que se ve entre la cabecera y la barra; `null` si casi no asoma. */
export function loQueSeVe(sector: Rectangulo | null, ventana: { readonly ancho: number; readonly desde: number; readonly hasta: number }): Rectangulo | null {
  if (!sector) return null;
  const x = Math.max(0, sector.x);
  const y = Math.max(ventana.desde, sector.y);
  const ancho = Math.min(ventana.ancho, sector.x + sector.ancho) - x;
  const alto = Math.min(ventana.hasta, sector.y + sector.alto) - y;
  // Un sector bajo (una fila de botones) se señala si se ve entero.
  const minimo = Math.min(LO_MINIMO_A_LA_VISTA, sector.alto);
  return ancho >= LO_MINIMO_A_LA_VISTA && alto >= minimo && alto > 0 ? { x, y, ancho, alto } : null;
}

/** Los pasos que la pantalla puede mostrar ahora, en su orden; ninguno si son menos de los que hacen falta. */
export function pasosQueEntran(pasos: readonly PasoDeLaGuia[], estan: ReadonlySet<string>): readonly PasoDeLaGuia[] {
  const entran = pasos.filter((p) => estan.has(p.objetivo));
  return entran.length >= SECTORES_PARA_EMPEZAR ? entran : [];
}

const entre = (valor: number, minimo: number, maximo: number): number => Math.max(minimo, Math.min(valor, Math.max(minimo, maximo)));

/**
 * El borde de arriba y el de la izquierda del globo. Va debajo del sector; si no entra, arriba; si no, al costado (en una
 * computadora). Cuando el sector ocupa casi toda la pantalla, contra el borde que menos tapa.
 */
export function lugarDelGlobo(foco: Rectangulo | null, globo: { readonly ancho: number; readonly alto: number }, ventana: { readonly ancho: number; readonly alto: number }): { readonly x: number; readonly y: number } {
  const maximoX = ventana.ancho - AIRE - globo.ancho;
  const maximoY = ventana.alto - AIRE - globo.alto;
  if (!foco) return { x: entre((ventana.ancho - globo.ancho) / 2, AIRE, maximoX), y: entre((ventana.alto - globo.alto) / 2, AIRE, maximoY) };
  const x = entre(foco.x + foco.ancho / 2 - globo.ancho / 2, AIRE, maximoX);
  const abajo = foco.y + foco.alto + AIRE;
  if (abajo <= maximoY) return { x, y: abajo };
  const arriba = foco.y - AIRE - globo.alto;
  if (arriba >= AIRE) return { x, y: arriba };
  const y = entre(foco.y + foco.alto / 2 - globo.alto / 2, AIRE, maximoY);
  const derecha = foco.x + foco.ancho + AIRE;
  if (derecha <= maximoX) return { x: derecha, y };
  const izquierda = foco.x - AIRE - globo.ancho;
  if (izquierda >= AIRE) return { x: izquierda, y };
  const libreArriba = foco.y;
  const libreAbajo = ventana.alto - (foco.y + foco.alto);
  return { x, y: libreAbajo >= libreArriba ? entre(maximoY, AIRE, maximoY) : AIRE };
}

/** La cortina con el hueco del sector, de esquinas redondas, en un solo trazo (se rellena con `evenodd`). */
export function cortinaConHueco(ventana: { readonly ancho: number; readonly alto: number }, hueco: Rectangulo | null, radio: number): string {
  const entera = `M0 0H${ventana.ancho}V${ventana.alto}H0Z`;
  if (!hueco) return entera;
  const r = Math.min(radio, hueco.ancho / 2, hueco.alto / 2);
  const { x, y } = hueco;
  const x2 = x + hueco.ancho;
  const y2 = y + hueco.alto;
  return `${entera}M${x + r} ${y}H${x2 - r}A${r} ${r} 0 0 1 ${x2} ${y + r}V${y2 - r}A${r} ${r} 0 0 1 ${x2 - r} ${y2}H${x + r}A${r} ${r} 0 0 1 ${x} ${y2 - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}
