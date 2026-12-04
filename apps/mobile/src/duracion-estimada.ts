/**
 * Crítica de Dirección a la 0.36 (2026-12-04) · la duración estimada de la tarjeta de una sesión decía la mitad de lo
 * que dura: el Día 1 de Carolina («15 min» de caminata, 13 series y 2 de calentamiento) decía «≈ 22 min» y son unos 42.
 * La cuenta salía de la sesión de «Hoy» (API-TRN-14), que no trae el descanso de cada serie: solo lo trae la lectura por
 * serie (API-SER-02). Ahora la tarjeta lee API-SER-02 con la misma clave recordada que usan el Plan abierto y la sesión
 * en curso (una lectura por sesión, que después se reusa) y estima con esa. Mientras no llega, o si no se pudo leer, no se
 * dice ninguna duración: un número sin los descansos sería inventar uno más corto.
 */
import type { Ocurrencia, Resultado } from '@be/domain';
import { useCallback } from 'react';
import { api } from './api';
import { textoDeLaDuracionEstimada } from './duracion-de-la-sesion';
import { useLecturaRecordada } from './lecturas';

/** «≈ 42 min» con los descansos de cada serie, o `null` mientras se lee (o si no se pudo). */
export function useDuracionEstimada(token: string, ocurrencia: Ocurrencia, sesionPerdida: (r: Resultado<unknown>) => boolean): string | null {
  const pedir = useCallback(() => api.sesionParaRegistrar(token, ocurrencia.occurrenceId), [token, ocurrencia.occurrenceId]);
  const { r } = useLecturaRecordada(token, `entrenamiento-sesion:${ocurrencia.occurrenceId}`, pedir, sesionPerdida);
  return r?.ok ? textoDeLaDuracionEstimada(r.datos.data.session) : null;
}
