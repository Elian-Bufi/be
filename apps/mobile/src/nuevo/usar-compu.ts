/** La ventana, para las piezas que cambian de lugar en una computadora. Las reglas están en `compu.ts`. */
import { useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';
import type { MomentoDeLaApp } from '../momento-de-la-app';
import { aireAlCostado, entranTresColumnas, esCompu, type FormaDeLaPantalla } from './compu';
import { useMarcoDeLaSesion } from './sesion/marco-de-la-sesion';

export const useEsCompu = (): boolean => esCompu(useWindowDimensions().width);

/** Cuántas columnas entran: una en el teléfono, dos o tres en la computadora. */
export function useColumnas(): 1 | 2 | 3 {
  const { width } = useWindowDimensions();
  return entranTresColumnas(width) ? 3 : esCompu(width) ? 2 : 1;
}

/**
 * Si los destinos están al costado. Durante la sesión de entrenamiento no: como en el teléfono, su lugar es del entrenamiento
 * y se sale con la flecha de arriba. Antes de entrar tampoco: todavía no hay adónde ir.
 */
export function useConCostado(): boolean {
  const compu = useEsCompu();
  const sesion = useMarcoDeLaSesion();
  const momento = useSyncExternalStore(suscribir, leerElMomento, leerElMomento);
  return compu && momento === 'app' && !sesion?.datos.pie;
}

/** En qué momento está la app. Lo dice el contenido (`ancho.tsx`), y lo usan las mismas piezas que la forma. */
let momentoVigente: MomentoDeLaApp = 'app';
export function publicarElMomento(momento: MomentoDeLaApp): void {
  if (momento === momentoVigente) return;
  momentoVigente = momento;
  for (const o of [...oyentes]) o();
}
const leerElMomento = (): MomentoDeLaApp => momentoVigente;

/** La forma de la pantalla que está a la vista. La dice el contenido (`ancho.tsx`); la usan la cabecera y el pie, que van aparte. */
let vigente: FormaDeLaPantalla = 'una';
const oyentes = new Set<() => void>();
export function publicarLaForma(forma: FormaDeLaPantalla): void {
  if (forma === vigente) return;
  vigente = forma;
  for (const o of [...oyentes]) o();
}
const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => {
    oyentes.delete(o);
  };
};
const leer = (): FormaDeLaPantalla => vigente;

/** Cuánto se corren la cabecera y el pie para empezar en la misma línea que el contenido. */
export function useAireAlCostado(): number {
  const { width } = useWindowDimensions();
  const conCostado = useConCostado();
  const forma = useSyncExternalStore(suscribir, leer, leer);
  return aireAlCostado({ ancho: width, conCostado, forma });
}
