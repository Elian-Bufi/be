'use client';

/**
 * Lo que hace falta para escribir un objetivo nuevo al revisar, recién cuando se decide cambiarlo:
 * - **Las evaluaciones del área** (API-NUT-02 y API-TRN-02): un objetivo se apoya en una.
 * - **Los repartos de macros que el profesional guardó** (API-HAN-06): para escribir los gramos de un toque.
 */
import { fechaCivil, todasLasPaginas, type RepartoHabitual } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { AreaConRevision } from '../personas/ficha/revisiones/lectura';
import type { Evaluacion } from '../personas/ficha/revisiones/mesa/objetivo';
import type { DeQuien } from './revisiones';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

const evaluaciones = estanteDeLaApi<readonly Evaluacion[]>(1);
const repartos = estanteDeLaApi<readonly RepartoHabitual[]>(1);
alSalirDeLaSesion(() => {
  for (const e of [evaluaciones, repartos]) e.olvidar();
});

export function useSusEvaluaciones({ token, sesionPerdida, id, zona }: DeQuien, area: AreaConRevision, haceFalta: boolean) {
  const leer = useCallback(async () => {
    // Las dos listas dicen lo mismo de cada una; cada área tiene la suya.
    const r = area === 'nutricion' ? await todasLasPaginas((f) => api.listarEvaluaciones(token, id, f)) : await todasLasPaginas((f) => api.listarEvaluacionesDeEntrenamiento(token, id, f));
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const todas: readonly { evaluationId: string; occurredAt: string }[] = r.datos.data;
    return { tipo: 'lista', valor: todas.map((e) => ({ id: e.evaluationId, instante: e.occurredAt, dia: fechaCivil(e.occurredAt, zona) })) } as const;
  }, [token, sesionPerdida, id, zona, area]);
  return useDelEstante<readonly Evaluacion[], PorQueNo>(evaluaciones, haceFalta ? `${id}|${area}` : null, leer, 'de-nuevo');
}

/** Si no se pueden leer no se dice nada: son un atajo, y los gramos se escriben igual. */
export function useMisRepartos({ token, sesionPerdida }: Pick<DeQuien, 'token' | 'sesionPerdida'>, haceFalta: boolean): readonly RepartoHabitual[] {
  const leer = useCallback(async () => {
    const r = await api.listarRepartosHabituales(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  const { lectura } = useDelEstante<readonly RepartoHabitual[], PorQueNo>(repartos, haceFalta ? 'mios' : null, leer, 'si-falta');
  return lectura.tipo === 'lista' ? lectura.valor : [];
}
