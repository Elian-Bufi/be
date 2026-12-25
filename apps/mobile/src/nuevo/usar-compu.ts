/** La ventana, para las piezas que cambian de lugar en una computadora. Las reglas están en `compu.ts`. */
import { useWindowDimensions } from 'react-native';
import { entranTresColumnas, esCompu } from './compu';
import { useMarcoDeLaSesion } from './sesion/marco-de-la-sesion';

export const useEsCompu = (): boolean => esCompu(useWindowDimensions().width);

/** Cuántas columnas entran: una en el teléfono, dos o tres en la computadora. */
export function useColumnas(): 1 | 2 | 3 {
  const { width } = useWindowDimensions();
  return entranTresColumnas(width) ? 3 : esCompu(width) ? 2 : 1;
}

/**
 * Si los destinos están al costado. Durante la sesión de entrenamiento no: como en el teléfono, su lugar es del entrenamiento
 * y se sale con la flecha de arriba.
 */
export function useConCostado(): boolean {
  const compu = useEsCompu();
  const sesion = useMarcoDeLaSesion();
  return compu && !sesion?.datos.pie;
}
