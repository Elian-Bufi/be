'use client';

/** Lo que comparten los cambios que se guardan en BE: uno por vez, y qué se devuelve si quedó. */
import { useCallback, useState } from 'react';
import type { Resultado } from '../../../lib/api';

export const esDeLaApi = (r: Resultado<unknown>, ...codigos: readonly string[]): boolean => !r.ok && r.tipo === 'API' && codigos.includes(r.codigo);

/** Un cambio por vez: mientras se guarda, su botón espera. */
export function useGuardar() {
  const [guardando, setGuardando] = useState(false);
  const guardar = useCallback(async <R>(hacer: () => Promise<R>): Promise<R> => {
    setGuardando(true);
    try {
      return await hacer();
    } finally {
      setGuardando(false);
    }
  }, []);
  return { guardando, guardar };
}

export type Quedo = { readonly quedo: true };
export const QUEDO: Quedo = { quedo: true };
