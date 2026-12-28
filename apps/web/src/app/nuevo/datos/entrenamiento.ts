'use client';

/**
 * Lo que una persona hizo entrenando, como lo lee su ficha. Cada parte se pide recién cuando algo la usa, porque son lecturas de
 * salud: quedan registradas y tienen un tope por minuto.
 * - **Las sesiones** (API-TRN-21), en tramos de 92 días, con las versiones de su plan (API-TRN-08) para numerarlas y saber si el
 *   esfuerzo se dice en RIR o en RPE. Alcanzan para el cuerpo, las cargas y el almanaque.
 * - **Lo indicado de cada serie** (API-SER-01), una lectura por versión que rigió alguna sesión. Una versión activada no cambia: se lee
 *   una vez. Si una no se pudo leer, sus sesiones se ven igual y se dice qué falta: no poder leer no es no tener diferencias.
 * - **Lo previsto** (API-PRJ-01): cada fecha de la agenda con la sesión que la resuelve, y las versiones que rigieron.
 * - **Lo que la acompaña:** lo que escribió al terminar (API-TRN-25-LISTA) y cuánto le costó (API-ESF-02).
 * - **Lo que hizo fuera del plan** (API-ACT-05): aparte de las sesiones, y desde que empezó el vínculo.
 * - **Los tiempos** de una sesión (API-TIE-03) y **la fuerza estimada** de un ejercicio (API-PRJ-01), al abrirlos.
 */
import {
  DIAS_MAXIMOS_DE_LAS_NOTAS_DE_LAS_SESIONES,
  DIAS_MAXIMOS_DE_OTRAS_ACTIVIDADES,
  notasPorSesion,
  sumarDias,
  todasLasPaginas,
  type Actividad,
  type EjecucionDeEntrenamiento,
  type EsfuerzoDeLaSesion,
  type NotaDeLaSesion,
  type PlanConObjetivos,
  type ResultadoDeEntrenamientoIndicadoYRegistrado,
  type ResumenDeVersionDePlanDeEntrenamiento,
  type TiemposDeSesion,
} from '@be/domain';
import { useCallback, useMemo } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { leerEnTramos, leerLasSesionesEnTramos } from '../../pro/advisees/graficos/lecturas';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

/** Las sesiones de un tramo de tiempo, de la más vieja a la más nueva como las da la API, y las versiones de su plan. */
export interface LasSesiones {
  readonly desde: string;
  readonly hasta: string;
  readonly ejecuciones: readonly EjecucionDeEntrenamiento[];
  /** Todas las versiones de su plan; `null`, no se pudieron leer: las sesiones se ven igual, sin el número de versión. */
  readonly versiones: readonly ResumenDeVersionDePlanDeEntrenamiento[] | null;
}
/** Cada versión del plan con lo indicado serie por serie; `null`, esa no se pudo leer. */
export type LoIndicado = ReadonlyMap<string, PlanConObjetivos | null>;
/** Las fechas de su agenda, con la sesión que resolvió cada una, y las versiones de su plan que rigieron en ese tiempo. */
export type LoPrevisto = Pick<ResultadoDeEntrenamientoIndicadoYRegistrado, 'plannedDates' | 'planVersions'>;
export interface LoQueAcompana {
  /** Lo que escribió, por sesión; `null`, no se pudo leer. */
  readonly notas: ReadonlyMap<string, readonly NotaDeLaSesion[]> | null;
  /** Cuánto le costó cada una, por sesión; `null`, no se pudo leer. */
  readonly esfuerzos: ReadonlyMap<string, EsfuerzoDeLaSesion> | null;
}

const sesiones = estanteDeLaApi<LasSesiones>(1);
// Registros mira las versiones de un año, y «Trabajo y esfuerzo» las de doce semanas.
const indicado = estanteDeLaApi<LoIndicado>(2);
const previsto = estanteDeLaApi<LoPrevisto>(1);
const acompana = estanteDeLaApi<LoQueAcompana>(1);
const tiempos = estanteDeLaApi<TiemposDeSesion>(8);
const actividades = estanteDeLaApi<readonly Actividad[]>(1);
alSalirDeLaSesion(() => {
  sesiones.olvidar();
  indicado.olvidar();
  previsto.olvidar();
  acompana.olvidar();
  tiempos.olvidar();
  actividades.olvidar();
});

/** Un año justo de semanas enteras: 52. */
export const unAnioAntes = (hoy: string): string => sumarDias(hoy, -363);

const periodoDe = (desde: string, hasta: string) => ({ desde, hasta, hoy: hasta, desdeElVinculo: null });

export interface DeQuien {
  readonly token: string;
  readonly id: string;
  readonly sesionPerdida: SesionPerdida;
}

export function useLasSesiones({ token, id, sesionPerdida }: DeQuien, desde: string, hasta: string, haceFalta: boolean) {
  const leer = useCallback(async () => {
    const [leidas, versiones] = await Promise.all([
      leerLasSesionesEnTramos({ token, asesoradoId: id, periodo: periodoDe(desde, hasta), sesionPerdida }),
      todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, id, f)),
    ]);
    if (leidas === null || sesionPerdida(versiones)) return null;
    if (leidas.tipo !== 'lista') return { tipo: 'falla', motivo: leidas.tipo === 'sin-acceso' ? 'NO_ESTA' : leidas.motivo } as const;
    return { tipo: 'lista', valor: { desde, hasta, ejecuciones: leidas.ejecuciones, versiones: versiones.ok ? versiones.datos.data : null } } as const;
  }, [token, id, sesionPerdida, desde, hasta]);
  return useDelEstante<LasSesiones, PorQueNo>(sesiones, haceFalta ? `${id}|${desde}|${hasta}` : null, leer, 'de-nuevo');
}

/** `planes`: los que rigieron alguna sesión. `null`, todavía no hace falta. */
export function useLoIndicado({ token, id, sesionPerdida }: DeQuien, planes: readonly string[] | null) {
  const clave = planes?.join(',') ?? null;
  const leer = useCallback(async () => {
    const ids = clave ? clave.split(',') : [];
    const leidos = await Promise.all(ids.map((planId) => api.planConObjetivos(token, planId)));
    if (leidos.some((r) => sesionPerdida(r))) return null;
    return { tipo: 'lista', valor: new Map(ids.map((planId, i) => [planId, planDe(leidos[i]!)] as const)) } as const;
  }, [token, clave, sesionPerdida]);
  return useDelEstante<LoIndicado, PorQueNo>(indicado, clave === null ? null : `${id}|${clave}`, leer);
}
const planDe = (r: Resultado<{ readonly data: PlanConObjetivos }>): PlanConObjetivos | null => (r.ok ? r.datos.data : null);

const NADA_PREVISTO: LoPrevisto = { plannedDates: [], planVersions: [] };
export function useLoPrevisto({ token, id, sesionPerdida }: DeQuien, desde: string, hasta: string) {
  const leer = useCallback(async () => {
    const r = await api.proyeccion(token, id, 'TRAINING_PRESCRIBED_VS_RECORDED', { periodStart: desde, periodEnd: hasta });
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const { result } = r.datos.data;
    return { tipo: 'lista', valor: result?.kind === 'TRAINING_PRESCRIBED_VS_RECORDED' ? result : NADA_PREVISTO } as const;
  }, [token, id, sesionPerdida, desde, hasta]);
  return useDelEstante<LoPrevisto, PorQueNo>(previsto, `${id}|${desde}|${hasta}`, leer, 'de-nuevo');
}

/** Lo que escribió y cuánto le costó, en el mismo tramo que las sesiones. Cada una por su lado: que falle una no tapa la otra. */
export function useLoQueAcompana({ token, id, sesionPerdida }: DeQuien, desde: string, hasta: string, haceFalta: boolean) {
  const leer = useCallback(async () => {
    const [notas, esfuerzos] = await Promise.all([
      leerEnTramos(periodoDe(desde, hasta), DIAS_MAXIMOS_DE_LAS_NOTAS_DE_LAS_SESIONES, (d, h) => api.notasDeLasSesiones(token, id, { periodStart: d, periodEnd: h })),
      leerEnTramos(periodoDe(desde, hasta), 92, (d, h) => api.esfuerzosDeLaSesion(token, id, { periodStart: d, periodEnd: h })),
    ]);
    if ([notas.falla, esfuerzos.falla].some((f) => f !== null && sesionPerdida(f))) return null;
    const valor: LoQueAcompana = {
      notas: notas.falla ? null : notasPorSesion(notas.partes.flatMap((p) => p.data.notes)),
      esfuerzos: esfuerzos.falla ? null : new Map(esfuerzos.partes.flatMap((p) => p.data.efforts).map((e) => [e.executionId, e])),
    };
    // Las dos sin poder leerse es una falla; una sola se dice al lado de lo que sí está.
    const falla = notas.falla && esfuerzos.falla;
    return falla ? ({ tipo: 'falla', motivo: porQueNo(falla) } as const) : ({ tipo: 'lista', valor } as const);
  }, [token, id, sesionPerdida, desde, hasta]);
  return useDelEstante<LoQueAcompana, PorQueNo>(acompana, haceFalta ? `${id}|${desde}|${hasta}` : null, leer, 'de-nuevo');
}

/** Lo que hizo fuera del plan, de lo más viejo a lo más nuevo. */
export function useOtrasActividades({ token, id, sesionPerdida }: DeQuien, desde: string, hasta: string) {
  const leer = useCallback(async () => {
    const { partes, falla } = await leerEnTramos(periodoDe(desde, hasta), DIAS_MAXIMOS_DE_OTRAS_ACTIVIDADES, (d, h) => api.otrasActividadesDeLaPersona(token, id, { periodStart: d, periodEnd: h }));
    if (falla && sesionPerdida(falla)) return null;
    // Un servidor anterior a esta función (DL-265) no tiene la ruta: no hay nada que mostrar ni que reintentar.
    if (falla && !falla.ok && falla.tipo === 'API' && falla.status === 404) return { tipo: 'lista', valor: [] } as const;
    return falla ? ({ tipo: 'falla', motivo: porQueNo(falla) } as const) : ({ tipo: 'lista', valor: partes.flatMap((p) => p.data.activities) } as const);
  }, [token, id, sesionPerdida, desde, hasta]);
  return useDelEstante<readonly Actividad[], PorQueNo>(actividades, `${id}|${desde}|${hasta}`, leer, 'de-nuevo');
}

/** Los tiempos de una sesión, del reloj de la app. */
export function useLosTiempos({ token, id, sesionPerdida }: DeQuien, executionId: string | null) {
  const leer = useCallback(async () => {
    const r = await api.tiemposDeLaEjecucion(token, executionId!);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, executionId, sesionPerdida]);
  return useDelEstante<TiemposDeSesion, PorQueNo>(tiempos, executionId === null ? null : `${id}|${executionId}`, leer);
}

/** Los planes que rigieron esas sesiones, cada uno una vez, siempre en el mismo orden. */
export const usePlanesQueRigieron = (ejecuciones: readonly EjecucionDeEntrenamiento[] | null): readonly string[] | null => useMemo(() => (ejecuciones ? [...new Set(ejecuciones.map((x) => x.planId))].sort() : null), [ejecuciones]);
