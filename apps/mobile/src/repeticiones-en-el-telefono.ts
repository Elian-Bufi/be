/**
 * DL-231: la preferencia de «¿Cuántas hiciste?» (`repeticiones-en-rango.ts`), por cuenta, guardada con AsyncStorage como
 * los ajustes del descanso. No viaja a la API. Mientras no se leyó, se pregunta (la de fábrica).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { crearPreferenciasDelRango, PREFERENCIA_DE_FABRICA, type PreferenciaDelRango } from './repeticiones-en-rango';

export const preferenciasDelRango = crearPreferenciasDelRango(AsyncStorage);

/** La preferencia de la cuenta con sesión; se lee una vez por cuenta y se vuelve a dibujar con cada cambio. */
export function usePreferenciaDelRango(cuenta: string | null): PreferenciaDelRango {
  const leida = useSyncExternalStore(preferenciasDelRango.suscribir, () => (cuenta ? preferenciasDelRango.actual(cuenta) : null));
  useEffect(() => {
    if (cuenta) void preferenciasDelRango.leer(cuenta);
  }, [cuenta]);
  return leida ?? PREFERENCIA_DE_FABRICA;
}
