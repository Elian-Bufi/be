/** La versión del navegador de `a-la-vista.ts`: cada sector es un elemento de la página, y sabe ponerse a la vista. */
import type { View } from 'react-native';

export const SABE_TRAER = true;

export function traerALaVista(sector: View): void {
  (sector as unknown as { scrollIntoView?(o: { block: 'center' | 'nearest'; behavior: 'instant' }): void }).scrollIntoView?.({ block: 'center', behavior: 'instant' });
}
