'use client';

/** Las evaluaciones de Entrenamiento de alguien, enteras (API-TRN-02): de una parten su objetivo y su plan. */
import { todasLasPaginas, type EvaluacionDeEntrenamiento } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { DeQuien } from './revisiones';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

const evaluaciones = estanteDeLaApi<readonly EvaluacionDeEntrenamiento[]>(1);
alSalirDeLaSesion(() => evaluaciones.olvidar());

/** Después de registrar una. */
export const olvidarSusEvaluacionesDeEntrenamiento = (): void => evaluaciones.olvidar();

export function useEvaluacionesDeEntrenamiento({ token, id, sesionPerdida }: Pick<DeQuien, 'token' | 'id' | 'sesionPerdida'>, haceFalta: boolean) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarEvaluacionesDeEntrenamiento(token, id, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, sesionPerdida]);
  return useDelEstante<readonly EvaluacionDeEntrenamiento[], PorQueNo>(evaluaciones, haceFalta ? id : null, leer, 'de-nuevo');
}
export type SusEvaluacionesDeEntrenamiento = ReturnType<typeof useEvaluacionesDeEntrenamiento>;
