'use client';

/**
 * Las tomas de una persona. Para mirarlas en el tiempo: la lista (API-ANT-03) y su evolución (API-ANT-06), que se piden juntas y una
 * vez para toda la pestaña. De la que se abre, su detalle (API-ANT-04): cómo se tomó y la historia de cada medida. Y los cálculos
 * guardados (API-CAL-02), que hacen falta para decir qué cambió con una corrección.
 * - **La evolución acepta 92 días por pedido.** Se piden los tramos que tienen tomas, todos y de a diez como mucho: «desde la primera»
 *   es desde la primera.
 * - **Dos tomas el mismo día cuentan las dos.** La evolución trae una sola: de esos días se leen las tomas enteras.
 * - **Nada de lo que se ve queda de la visita anterior** (`'de-cero'`): una medida pudo corregirse o el permiso retirarse. Al volver a
 *   la pestaña del navegador se relee en silencio, con lo que había a la vista.
 */
import { fechaCivil, todasLasPaginas, tramosDeLasTomas, type CorridaDeCalculoApi, type EvaluacionAntropometricaApi, type EvolucionResponse, type ResumenDeEvaluacionApi } from '@be/domain';
import { useCallback, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { limitarLectura } from '../../pro/advisees/seguimiento/contexto';
import { loQueNoTrajo, lasQueCompartenElDia } from '../personas/ficha/antropometria/las-del-dia';
import type { ComoPedir, EnElEstante, Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export type DatosDeLaEvolucion = EvolucionResponse['data'];

/** Todas las tomas registradas de una persona, con sus valores en el tiempo. */
export interface LoMedido {
  /** Como las da la API. Las que están en preparación no son historia: no van. */
  readonly tomas: readonly ResumenDeEvaluacionApi[];
  /** Falso si la lista se cortó a mitad: hay más. */
  readonly completas: boolean;
  /** Una respuesta por tramo, de la más vieja a la más nueva y, si hubo días con más de una toma, otra con lo que faltaba de esos. */
  readonly evolucion: readonly DatosDeLaEvolucion[];
}

interface LosCalculos {
  readonly corridas: readonly CorridaDeCalculoApi[];
  readonly completos: boolean;
}

const medido = estanteDeLaApi<LoMedido>(1);
const tomas = estanteDeLaApi<EvaluacionAntropometricaApi>(2);
const calculos = estanteDeLaApi<LosCalculos>(1);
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
  const [respuestas, enteras] = await Promise.all([
    Promise.all(tramos.map((t) => limitarLectura(() => api.evolucionAntropometrica(token, personaId, { periodStart: t.desde, periodEnd: t.hasta })))),
    Promise.all(lasQueCompartenElDia(registradas, zona).map((t) => limitarLectura(() => api.consultarEvaluacionAntropometrica(token, t.evaluationId)))),
  ]);
  if ([...respuestas, ...enteras].some((r) => sesionPerdida(r))) return null;
  // Un tramo que falta no es «sin tomas»: si uno no llegó, no se muestra la mitad como si fuera todo.
  const fallida = [...respuestas, ...enteras].find((r) => !r.ok);
  if (fallida) return { tipo: 'falla', motivo: porQueNo(fallida) };
  const evolucion = respuestas.flatMap((r) => (r.ok ? [r.datos.data] : []));
  const deEsosDias = loQueNoTrajo(evolucion, enteras.flatMap((r) => (r.ok ? [r.datos.data] : [])), zona);
  return { tipo: 'lista', valor: { tomas: registradas, completas: lista.datos.completa, evolucion: deEsosDias ? [...evolucion, deEsosDias] : evolucion } };
}

/** `enSilencio` lo vuelve a leer sin taparlo: al volver a la pestaña del navegador, o después de corregir algo. Sin `haceFalta` no pide nada. */
export function useLoMedido(token: string, personaId: string, hoy: string, zona: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerLoMedido(token, personaId, hoy, zona, sesionPerdida), [token, personaId, hoy, zona, sesionPerdida]);
  const { lectura, releer } = useDelEstante<LoMedido, PorQueNo>(medido, haceFalta ? personaId : null, leer, 'de-cero');
  const enSilencio = useCallback(() => medido.pedir(personaId, leer, 'de-nuevo'), [personaId, leer]);
  return { lectura, releer, enSilencio };
}

/** La toma que se empezó y no se registró: la última, si se empezaron varias desde lugares distintos. */
export interface EnPreparacion {
  /** Cuántas mediciones lleva. `null`: no hay ninguna empezada. */
  readonly mediciones: number | null;
  /** Cuántas hay, contando esa. */
  readonly cuantas: number;
}
async function leerSiHayUna(token: string, personaId: string, sesionPerdida: SesionPerdida): Promise<Terminada<EnPreparacion, PorQueNo> | null> {
  const r = await api.listarBorradoresAntropometricos(token, personaId);
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: { mediciones: r.datos.data[0]?.summary.measurementCount ?? null, cuantas: r.datos.data.length } } : { tipo: 'falla', motivo: porQueNo(r) };
}
/** Si hay una toma empezada (API-ANT-08): lo dice el botón de cargar otra, para no abrirla sin avisar. */
export function useEnPreparacion(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerSiHayUna(token, personaId, sesionPerdida), [token, personaId, sesionPerdida]);
  return useDelEstante<EnPreparacion, PorQueNo>(enPreparacion, personaId, leer, 'de-cero');
}
/** Después de dejar una para seguirla, o de registrarla: lo que dice el botón cambió. */
export const releerSiHayUna = (token: string, personaId: string, sesionPerdida: SesionPerdida): void => enPreparacion.pedir(personaId, () => leerSiHayUna(token, personaId, sesionPerdida), 'de-nuevo');

async function leerUnaToma(token: string, tomaId: string, sesionPerdida: SesionPerdida): Promise<Terminada<EvaluacionAntropometricaApi, PorQueNo> | null> {
  const r = await api.consultarEvaluacionAntropometrica(token, tomaId);
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: r.datos.data } : { tipo: 'falla', motivo: porQueNo(r) };
}
/** Una toma entera, con la historia de cada medida. Con `null`, no pide nada. */
export function useLaToma(token: string, tomaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerUnaToma(token, tomaId ?? '', sesionPerdida), [token, tomaId, sesionPerdida]);
  const { lectura, releer } = useDelEstante<EvaluacionAntropometricaApi, PorQueNo>(tomas, tomaId, leer, 'de-cero');
  const enSilencio = useCallback(() => (tomaId ? tomas.pedir(tomaId, leer, 'de-nuevo') : undefined), [tomaId, leer]);
  return { lectura, releer, enSilencio };
}

/**
 * Varias tomas enteras, para armar una lámina. Cada una se lee una vez mientras se arma: sumar o sacar otra no vuelve a pedir las que
 * ya están. `reintentar`, las que fallaron.
 */
export function useLasTomas(token: string, ids: readonly string[], sesionPerdida: SesionPerdida) {
  useSyncExternalStore(tomas.suscribir, tomas.vuelta, () => 0);
  const pedidas = useRef(new Set<string>());
  const pedir = useCallback((id: string, como: ComoPedir) => tomas.pedir(id, () => leerUnaToma(token, id, sesionPerdida), como), [token, sesionPerdida]);
  const cuales = ids.join(' ');
  // Antes de que se pinte: lo que quedó de otra visita no llega a verse.
  useLayoutEffect(() => {
    for (const id of cuales.split(' ').filter(Boolean)) {
      if (!pedidas.current.has(id)) pedir(id, 'de-cero');
      pedidas.current.add(id);
    }
  }, [cuales, pedir]);
  const enSilencio = useCallback(() => pedidas.current.forEach((id) => pedir(id, 'de-nuevo')), [pedir]);
  const reintentar = useCallback(() => pedidas.current.forEach((id) => (tomas.ver(id)?.tipo === 'falla' ? pedir(id, 'si-falta') : undefined)), [pedir]);
  const lecturaDe = (id: string): EnElEstante<EvaluacionAntropometricaApi, PorQueNo> => (pedidas.current.has(id) ? tomas.ver(id) : undefined) ?? { tipo: 'cargando' };
  return { lecturaDe, reintentar, enSilencio };
}

/** Todos los cálculos guardados de una persona, también los que quedaron sin efecto. Se leen recién cuando hacen falta. */
export function useLosCalculos(token: string, personaId: string, sesionPerdida: SesionPerdida, haceFalta: boolean) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.listarCalculos(token, personaId, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: { corridas: r.datos.data, completos: r.datos.completa } } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, sesionPerdida]);
  const { lectura: leidos, releer } = useDelEstante<LosCalculos, PorQueNo>(calculos, haceFalta ? personaId : null, leer, 'de-cero');
  const enSilencio = useCallback(() => (haceFalta ? calculos.pedir(personaId, leer, 'de-nuevo') : undefined), [haceFalta, personaId, leer]);
  const lectura = useMemo((): EnElEstante<readonly CorridaDeCalculoApi[], PorQueNo> => (leidos.tipo === 'lista' ? { ...leidos, valor: leidos.valor.corridas } : leidos), [leidos]);
  /** Falso si la lista se cortó a mitad: puede faltar alguno. */
  const completos = leidos.tipo !== 'lista' || leidos.valor.completos;
  return { lectura, completos, releer, enSilencio };
}
