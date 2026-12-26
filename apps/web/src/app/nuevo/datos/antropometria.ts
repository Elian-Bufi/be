'use client';

/**
 * Las tomas de una persona. Para mirarlas en el tiempo: la lista (API-ANT-03) y su evolución (API-ANT-06), que se piden juntas y una
 * vez para toda la pestaña. De la que se abre, su detalle (API-ANT-04): cómo se tomó y la historia de cada medida. Y los cálculos
 * guardados (API-CAL-02), que hacen falta para decir qué cambió con una corrección.
 * - **La evolución acepta 92 días por pedido.** Se piden los tramos que tienen tomas, todos y de a diez como mucho: «desde la primera»
 *   es desde la primera.
 * - **Nada de lo que se ve queda de la visita anterior** (`'de-cero'`): una medida pudo corregirse o el permiso retirarse. Al volver a
 *   la pestaña del navegador se relee en silencio, con lo que había a la vista.
 */
import { fechaCivil, todasLasPaginas, tramosDeLasTomas, type CorridaDeCalculoApi, type EvaluacionAntropometricaApi, type EvolucionResponse, type ResumenDeEvaluacionApi } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { limitarLectura } from '../../pro/advisees/seguimiento/contexto';
import type { Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export type DatosDeLaEvolucion = EvolucionResponse['data'];

/** Todas las tomas registradas de una persona, con sus valores en el tiempo. */
export interface LoMedido {
  /** Como las da la API. Las que están en preparación no son historia: no van. */
  readonly tomas: readonly ResumenDeEvaluacionApi[];
  /** Falso si la lista se cortó a mitad: hay más. */
  readonly completas: boolean;
  /** Una respuesta por tramo, de la más vieja a la más nueva. */
  readonly evolucion: readonly DatosDeLaEvolucion[];
}

const medido = estanteDeLaApi<LoMedido>(1);
const tomas = estanteDeLaApi<EvaluacionAntropometricaApi>(2);
const calculos = estanteDeLaApi<readonly CorridaDeCalculoApi[]>(1);
const enPreparacion = estanteDeLaApi<EnPreparacion>(1);
alSalirDeLaSesion(() => {
  enPreparacion.olvidar();
  medido.olvidar();
  tomas.olvidar();
  calculos.olvidar();
});

async function leerLoMedido(token: string, personaId: string, hoy: string, zona: string, sesionPerdida: SesionPerdida): Promise<Terminada<LoMedido, PorQueNo> | null> {
  const lista = await todasLasPaginas((f) => api.listarEvaluacionesAntropometricas(token, personaId, f));
  if (sesionPerdida(lista)) return null;
  if (!lista.ok) return { tipo: 'falla', motivo: porQueNo(lista) };
  const registradas = lista.datos.data.filter((t) => t.state === 'REGISTERED');
  const { tramos } = tramosDeLasTomas(registradas.map((t) => fechaCivil(t.occurredAt, zona)), hoy, Number.POSITIVE_INFINITY);
  const respuestas = await Promise.all(tramos.map((t) => limitarLectura(() => api.evolucionAntropometrica(token, personaId, { periodStart: t.desde, periodEnd: t.hasta }))));
  if (respuestas.some((r) => sesionPerdida(r))) return null;
  // Un tramo que falta no es «sin tomas»: si uno no llegó, no se muestra la mitad como si fuera todo.
  const fallida = respuestas.find((r) => !r.ok);
  if (fallida) return { tipo: 'falla', motivo: porQueNo(fallida) };
  return { tipo: 'lista', valor: { tomas: registradas, completas: lista.datos.completa, evolucion: respuestas.flatMap((r) => (r.ok ? [r.datos.data] : [])) } };
}

/** `enSilencio` lo vuelve a leer sin taparlo: al volver a la pestaña del navegador, o después de corregir algo. */
export function useLoMedido(token: string, personaId: string, hoy: string, zona: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerLoMedido(token, personaId, hoy, zona, sesionPerdida), [token, personaId, hoy, zona, sesionPerdida]);
  const { lectura, releer } = useDelEstante<LoMedido, PorQueNo>(medido, personaId, leer, 'de-cero');
  const enSilencio = useCallback(() => medido.pedir(personaId, leer, 'de-nuevo'), [personaId, leer]);
  return { lectura, releer, enSilencio };
}

/** La toma que se empezó y no se registró. Hay una sola a la vez. */
export interface EnPreparacion {
  /** Cuántas mediciones lleva. `null`: no hay ninguna empezada. */
  readonly mediciones: number | null;
}
async function leerSiHayUna(token: string, personaId: string, sesionPerdida: SesionPerdida): Promise<Terminada<EnPreparacion, PorQueNo> | null> {
  const r = await api.listarBorradoresAntropometricos(token, personaId);
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: { mediciones: r.datos.data[0]?.summary.measurementCount ?? null } } : { tipo: 'falla', motivo: porQueNo(r) };
}
/** Si hay una toma empezada (API-ANT-08): lo dice el botón de cargar otra, para no abrirla sin avisar. */
export function useEnPreparacion(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerSiHayUna(token, personaId, sesionPerdida), [token, personaId, sesionPerdida]);
  return useDelEstante<EnPreparacion, PorQueNo>(enPreparacion, personaId, leer, 'de-cero');
}
/** Después de dejar una para seguirla, o de registrarla: lo que dice el botón cambió. */
export const releerSiHayUna = (token: string, personaId: string, sesionPerdida: SesionPerdida): void => enPreparacion.pedir(personaId, () => leerSiHayUna(token, personaId, sesionPerdida), 'de-nuevo');

/** Una toma entera, con la historia de cada medida. Con `null`, no pide nada. */
export function useLaToma(token: string, tomaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.consultarEvaluacionAntropometrica(token, tomaId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, tomaId, sesionPerdida]);
  const { lectura, releer } = useDelEstante<EvaluacionAntropometricaApi, PorQueNo>(tomas, tomaId, leer, 'de-cero');
  const enSilencio = useCallback(() => (tomaId ? tomas.pedir(tomaId, leer, 'de-nuevo') : undefined), [tomaId, leer]);
  return { lectura, releer, enSilencio };
}

/** Todos los cálculos guardados de una persona, también los que quedaron sin efecto. Se leen recién cuando hacen falta. */
export function useLosCalculos(token: string, personaId: string, sesionPerdida: SesionPerdida, haceFalta: boolean) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarCalculos(token, personaId, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, sesionPerdida]);
  const { lectura, releer } = useDelEstante<readonly CorridaDeCalculoApi[], PorQueNo>(calculos, haceFalta ? personaId : null, leer, 'de-cero');
  const enSilencio = useCallback(() => (haceFalta ? calculos.pedir(personaId, leer, 'de-nuevo') : undefined), [haceFalta, personaId, leer]);
  return { lectura, releer, enSilencio };
}
