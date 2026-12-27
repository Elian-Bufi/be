'use client';

/**
 * Lo que hace falta para fijar el objetivo de alguien, y para leer cómo se calculó uno que ya está:
 * - **Las tomas que se pueden usar** (API-OBC-01): el peso, la talla y la masa libre de grasa. Sin Antropometría compartida no viene ninguna.
 * - **Sus evaluaciones enteras** (API-NUT-02): un objetivo se apoya en una, y de ella sale lo que la toma no tiene.
 * - **La cuenta guardada con un objetivo** (API-OBC-03).
 */
import { todasLasPaginas, type EvaluacionNutricional, type ReferenciaDelObjetivoResponse, type TomaDeReferencia } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { DeQuien } from './revisiones';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

export interface TomasParaCalcular {
  readonly compartida: boolean;
  readonly tomas: readonly TomaDeReferencia[];
}
export type CuentaDelObjetivo = ReferenciaDelObjetivoResponse['data'];

const tomas = estanteDeLaApi<TomasParaCalcular>(1);
const evaluaciones = estanteDeLaApi<readonly EvaluacionNutricional[]>(1);
const cuentas = estanteDeLaApi<CuentaDelObjetivo>(12);
alSalirDeLaSesion(() => {
  tomas.olvidar();
  evaluaciones.olvidar();
  cuentas.olvidar();
});

/** Después de registrar una. */
export const olvidarSusEvaluaciones = (): void => evaluaciones.olvidar();

type Quien = Pick<DeQuien, 'token' | 'id' | 'sesionPerdida'>;

export function useTomasParaCalcular({ token, id, sesionPerdida }: Quien) {
  const leer = useCallback(async () => {
    const r = await api.tomasDeReferencia(token, id);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: { compartida: r.datos.data.anthropometryEnabled, tomas: r.datos.data.measurements } } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, sesionPerdida]);
  return useDelEstante<TomasParaCalcular, PorQueNo>(tomas, id, leer, 'de-nuevo');
}

export function useEvaluacionesDeNutricion({ token, id, sesionPerdida }: Quien) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarEvaluaciones(token, id, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, sesionPerdida]);
  return useDelEstante<readonly EvaluacionNutricional[], PorQueNo>(evaluaciones, id, leer, 'de-nuevo');
}

/** Lo guardado no cambia; lo que puede cambiar es si hay una toma más nueva. */
export function useCuentaDelObjetivo({ token, sesionPerdida }: Pick<Quien, 'token' | 'sesionPerdida'>, versionId: string) {
  const leer = useCallback(async () => {
    const r = await api.referenciaDelObjetivo(token, versionId);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, versionId, sesionPerdida]);
  return useDelEstante<CuentaDelObjetivo, PorQueNo>(cuentas, versionId, leer, 'de-nuevo');
}
