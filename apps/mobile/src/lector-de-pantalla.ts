/**
 * Si TalkBack está prendido. Vive solo, como `movimiento-reducido.ts`, para que lo use cualquier pantalla.
 *
 * Lo usa el mapa corporal (maqueta del 2026-12-03): «La figura, en lista» deja de verse, porque la figura ya dice dónde
 * sale cada medida y cuánto mide, pero queda para el lector de pantalla, que no recorre la figura.
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useLectorDePantalla(): boolean {
  const [prendido, setPrendido] = useState(false);
  useEffect(() => {
    let vigente = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((r) => {
      if (vigente) setPrendido(r);
    });
    const suscripcion = AccessibilityInfo.addEventListener('screenReaderChanged', setPrendido);
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);
  return prendido;
}
