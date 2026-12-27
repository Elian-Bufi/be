/**
 * Elegir alcanza: al responder una pregunta de una sola opción se pasa a la siguiente, después de dejar ver lo elegido. Con
 * el lector de pantalla prendido no: se pasa con el botón, para no cambiar lo que se está leyendo.
 */
import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** Lo que se deja ver la opción elegida antes de pasar. */
const ANTES_DE_SEGUIR_MS = 320;

/** `seguir` tiene que ser siempre la misma función (una referencia a la del último dibujo). `soltar` cancela lo que iba a pasar. */
export function usePasarSolo(seguir: () => void): { readonly alCompletar: () => void; readonly soltar: () => void } {
  const pendiente = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soltar = useCallback(() => {
    if (pendiente.current) clearTimeout(pendiente.current);
    pendiente.current = null;
  }, []);
  useEffect(() => soltar, [soltar]);
  const alCompletar = useCallback(() => {
    const pasar = () => {
      soltar();
      pendiente.current = setTimeout(seguir, ANTES_DE_SEGUIR_MS);
    };
    // En la web no se puede saber si hay un lector de pantalla: el navegador no lo dice.
    if (Platform.OS === 'web') return pasar();
    void AccessibilityInfo.isScreenReaderEnabled().then((hay) => (hay ? undefined : pasar()));
  }, [seguir, soltar]);
  return { alCompletar, soltar };
}
