'use client';

/** Las evaluaciones de Entrenamiento de alguien, enteras (API-TRN-02): de una parten su objetivo y su plan. */
import { todasLasPaginas, type EvaluacionDeEntrenamiento } from '@be/domain';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { DeQuien } from './revisiones';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const evaluaciones = estanteDeLaApi<readonly EvaluacionDeEntrenamiento[]>(1);
alSalirDeLaSesion(() => evaluaciones.olvidar());

/** Después de registrar una. */
export const olvidarSusEvaluacionesDeEntrenamiento = (): void => evaluaciones.olvidar();

async function leerLasDe(token: string, id: string, sesionPerdida: SesionPerdida) {
  const r = await todasLasPaginas((f) => api.listarEvaluacionesDeEntrenamiento(token, id, f));
  if (sesionPerdida(r)) return null;
  return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
}

export function useEvaluacionesDeEntrenamiento({ token, id, sesionPerdida }: Pick<DeQuien, 'token' | 'id' | 'sesionPerdida'>, haceFalta: boolean) {
  const leer = useCallback(() => leerLasDe(token, id, sesionPerdida), [token, id, sesionPerdida]);
  return useDelEstante<readonly EvaluacionDeEntrenamiento[], PorQueNo>(evaluaciones, haceFalta ? id : null, leer, 'de-nuevo');
}
export type SusEvaluacionesDeEntrenamiento = ReturnType<typeof useEvaluacionesDeEntrenamiento>;

/** Las de varias, una atrás de la otra. `de` da `null` mientras se lee. */
export function useEvaluacionesDeVarias(token: string, ids: readonly string[], sesionPerdida: SesionPerdida) {
  useSyncExternalStore(evaluaciones.suscribir, evaluaciones.vuelta, evaluaciones.vuelta);
  const pedir = useCallback(
    (como: 'si-falta' | 'de-nuevo') => {
      for (const id of ids) evaluaciones.pedir(id, () => leerLasDe(token, id, sesionPerdida), como);
    },
    [token, ids, sesionPerdida],
  );
  useEffect(() => pedir('de-nuevo'), [pedir]);
  return {
    de: (id: string) => {
      const l = evaluaciones.ver(id);
      return !l || l.tipo === 'cargando' ? null : l;
    },
    reintentar: () => pedir('si-falta'),
  };
}
