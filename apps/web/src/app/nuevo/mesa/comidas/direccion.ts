/**
 * Qué se está mirando de la mesa, en la dirección: el día y el nutriente. Volver a entrar, recargar o pasar el enlace abre lo mismo.
 * Un valor que no existe abre el primero.
 */
import { pedidoDeLaPosicion } from '@be/domain';
import { hrefDeFicha } from '../../personas/ficha/rutas';
import type { QueSeMira } from '../../plantillas/comidas/lectura';
import { hrefDeLaMesa } from '../rutas';

export function hrefDeLoQueSeMira(personaId: string, { dia, mira }: { readonly dia: number; readonly mira: QueSeMira }): string {
  const q = new URLSearchParams();
  const cual = pedidoDeLaPosicion(dia);
  if (cual) q.set('dia', cual);
  if (mira !== 'kcal') q.set('mira', mira);
  const href = hrefDeLaMesa('comidas', personaId);
  return q.size > 0 ? `${href}&${q}` : href;
}

/** De donde se vino y adonde se vuelve. */
export const hrefDeSuPlan = (personaId: string): string => hrefDeFicha(personaId, 'nutricion', 'plan');
