/**
 * Trae un sector a la vista, si la plataforma sabe hacerlo sin conocer la lista que lo contiene. En el teléfono no: la guía
 * señala lo que ya se ve. En el navegador, sí (`a-la-vista.web.ts`, que Metro elige solo).
 */
import type { View } from 'react-native';

export const SABE_TRAER = false;

export function traerALaVista(_sector: View): void {
  // En el teléfono no hace nada.
}
