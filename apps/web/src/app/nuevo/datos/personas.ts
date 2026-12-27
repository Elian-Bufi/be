'use client';

/**
 * Las personas que acompañás. Para la lista: los vínculos (API-REL-05), lo pendiente de todas (API-CAR-01 y API-DSH-02) y, de la que
 * se abre, su tablero (API-DSH-03). Y para poner una plantilla al lado de lo que ya hace alguien, o usarla: el plan de entrenamiento
 * con sus series (API-TRN-08 y API-SER-01) y el objetivo para el que nace un plan (API-TRN-06).
 * - **La lista vuelve a leerse cada vez que se entra,** con lo de la vez anterior a la vista hasta que llega lo nuevo.
 * - **Lo de una persona se lee cada vez que se abre esa parte, y lo anterior no se muestra:** en otra pestaña pudo cambiar su plan,
 *   descartarse un borrador o retirarse un acceso. Consumen el cupo de lecturas protegidas: por eso se leen recién ahí, de a una.
 */
import { todasLasPaginas, type DashboardResponse, type ItemDeLaCola, type PendienteDeCartera, type PlanConObjetivos, type ResumenDeVersionDePlanDeEntrenamiento, type Vinculo } from '@be/domain';
import { useCallback, useMemo } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { useNombres } from '../../../lib/nombres-ocultos';
import { armarElDirectorio } from '../../pro/directorio';
import type { EnElEstante, Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

/** El plan de entrenamiento de alguien: el vigente, y si además hay uno en preparación. */
export interface PlanDeHoy {
  /** `null`: todavía no tiene un plan activo. */
  readonly vigente: PlanConObjetivos | null;
  /** El borrador que ya está abierto: hay uno a la vez, y mientras esté no se puede empezar otro. */
  readonly enPreparacion: string | null;
  /** Todas, también las que ya no rigen y el borrador: sin sus sesiones. */
  readonly versiones: readonly ResumenDeVersionDePlanDeEntrenamiento[];
}

/** Los vínculos de la cuenta, de todos los estados. */
export interface LosVinculos {
  readonly vinculos: readonly Vinculo[];
  /** Falso si la lectura se cortó a mitad: hay más. */
  readonly completos: boolean;
}

/** Lo que está pendiente con todas, y con qué día y en qué zona se lo clasificó. */
export interface LoPendienteDeTodas {
  readonly hoy: string;
  readonly zona: string;
  readonly cartera: readonly PendienteDeCartera[];
  readonly cola: readonly ItemDeLaCola[];
  readonly completo: boolean;
  /** Hay datos de alguna persona que esta cuenta no puede ver: no se cuentan. */
  readonly parcial: boolean;
}
export type TableroDeUnaPersona = DashboardResponse['data'];

const TODOS = 'todos';
const vinculos = estanteDeLaApi<LosVinculos>(1);
const pendiente = estanteDeLaApi<LoPendienteDeTodas>(1);
const tableros = estanteDeLaApi<TableroDeUnaPersona>(1);
const planes = estanteDeLaApi<PlanDeHoy>(2);
const objetivos = estanteDeLaApi<ObjetivoDeHoy | null>(1);
alSalirDeLaSesion(() => {
  vinculos.olvidar();
  pendiente.olvidar();
  tableros.olvidar();
  planes.olvidar();
  objetivos.olvidar();
});

/** Para qué entrena: el objetivo vigente. */
export interface ObjetivoDeHoy {
  readonly versionId: string;
  readonly enunciado: string;
  /** Desde cuándo rige. */
  readonly desde: string;
  readonly porQue: string;
}

export interface UnaPersona {
  readonly id: string;
  readonly nombre: string;
}

export type AreaDeTrabajo = 'ENTRENAMIENTO' | 'NUTRICION';

// ─── La lista ─────────────────────────────────────────────────────────────────────────────────

async function leerLosVinculos(token: string, sesionPerdida: SesionPerdida): Promise<Terminada<LosVinculos, PorQueNo> | null> {
  const r = await todasLasPaginas((f) => api.consultarVinculos(token, f));
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: { vinculos: r.datos.data, completos: r.datos.completa } } : { tipo: 'falla', motivo: porQueNo(r) };
}

export function useLosVinculos(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerLosVinculos(token, sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<LosVinculos, PorQueNo>(vinculos, TODOS, leer, 'de-nuevo');
}

/** Una página de la cartera, con su lista aparte de lo que la acompaña (la fecha, la zona y si es parcial). */
async function unaPaginaDeLaCartera(token: string, filtro: { cursor?: string; limit: string }) {
  const r = await api.consultarCartera(token, filtro);
  if (!r.ok) return r;
  const { items, ...con } = r.datos.data;
  return { ...r, datos: { data: items, page: r.datos.page, con } };
}

/**
 * La cartera dice qué está pendiente; la cola, además, qué revisión se hizo y falta aplicar. Van juntas: con una sola, una revisión ya
 * hecha se vería como vencida. Una API anterior a la cola responde que no existe: ahí queda lo que dice la cartera.
 */
export function useLoPendienteDeTodas(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async (): Promise<Terminada<LoPendienteDeTodas, PorQueNo> | null> => {
    const [cartera, cola] = await Promise.all([todasLasPaginas((f) => unaPaginaDeLaCartera(token, f)), todasLasPaginas((f) => api.consultarColaDeRevisiones(token, f))]);
    if (sesionPerdida(cartera) || sesionPerdida(cola)) return null;
    if (!cartera.ok) return { tipo: 'falla', motivo: porQueNo(cartera) };
    if (!cola.ok && !(cola.tipo === 'API' && cola.status === 404)) return { tipo: 'falla', motivo: porQueNo(cola) };
    const { today, timeZone, partialView } = cartera.datos.primera.con;
    return {
      tipo: 'lista',
      valor: { hoy: today, zona: timeZone, cartera: cartera.datos.data, cola: cola.ok ? cola.datos.data : [], completo: cartera.datos.completa && (!cola.ok || cola.datos.completa), parcial: partialView },
    };
  }, [token, sesionPerdida]);
  return useDelEstante<LoPendienteDeTodas, PorQueNo>(pendiente, TODOS, leer, 'de-nuevo');
}

/**
 * Cómo viene una persona, en las áreas que ves. Con `null`, no pide nada. `enSilencio` lo vuelve a leer sin taparlo: es para cuando se
 * vuelve a la pestaña con esa persona abierta.
 */
export function useElTablero(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.consultarDashboard(token, personaId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, sesionPerdida]);
  const { lectura, releer } = useDelEstante<TableroDeUnaPersona, PorQueNo>(tableros, personaId, leer, 'de-cero');
  const enSilencio = useCallback(() => (personaId ? tableros.pedir(personaId, leer, 'de-nuevo') : undefined), [personaId, leer]);
  return { lectura, releer, enSilencio };
}

// ─── Una plantilla y alguien ──────────────────────────────────────────────────────────────────

/** Las personas de quienes ves esa área, por nombre. */
export function usePersonasDelArea(area: AreaDeTrabajo, token: string, identidadId: string, sesionPerdida: SesionPerdida, haceFalta: boolean): { readonly lectura: EnElEstante<readonly UnaPersona[], PorQueNo>; readonly releer: () => void } {
  const nombres = useNombres();
  const leer = useCallback(() => leerLosVinculos(token, sesionPerdida), [token, sesionPerdida]);
  const { lectura, releer } = useDelEstante<LosVinculos, PorQueNo>(vinculos, haceFalta ? TODOS : null, leer, 'de-cero');
  return useMemo(() => {
    if (lectura.tipo !== 'lista') return { lectura, releer };
    const suyas = armarElDirectorio(lectura.valor.vinculos, identidadId, nombres.delAsesorado).filter((p) => p.vinculos.some((v) => v.alcance === area && v.conAcceso));
    const valor = suyas.map((p) => ({ id: p.identityId, nombre: p.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return { lectura: { tipo: 'lista', valor } as const, releer };
  }, [area, lectura, releer, identidadId, nombres]);
}

/** `como`: en su ficha, lo de la vez anterior sigue a la vista hasta que llega lo nuevo. */
export function usePlanDeHoy(token: string, personaId: string | null, sesionPerdida: SesionPerdida, como: 'de-cero' | 'de-nuevo' = 'de-cero') {
  const leer = useCallback(async () => {
    const lista = await todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, personaId ?? '', f));
    if (sesionPerdida(lista)) return null;
    if (!lista.ok) return { tipo: 'falla', motivo: porQueNo(lista) } as const;
    const versiones = lista.datos.data;
    const vigente = versiones.find((p) => p.isEffective) ?? null;
    const enPreparacion = versiones.find((p) => p.state === 'DRAFT')?.planId ?? null;
    if (!vigente) return { tipo: 'lista', valor: { vigente: null, enPreparacion, versiones } } as const;
    const plan = await api.planConObjetivos(token, vigente.planId);
    if (sesionPerdida(plan)) return null;
    return plan.ok ? ({ tipo: 'lista', valor: { vigente: plan.datos.data, enPreparacion, versiones } } as const) : ({ tipo: 'falla', motivo: porQueNo(plan) } as const);
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<PlanDeHoy, PorQueNo>(planes, personaId, leer, como);
}

/** El objetivo vigente de alguien. `null`: todavía no tiene, y sin él no nace un plan. */
export function useObjetivoDeHoy(token: string, personaId: string | null, sesionPerdida: SesionPerdida, como: 'de-cero' | 'de-nuevo' = 'de-cero') {
  const leer = useCallback(async () => {
    const r = await api.objetivoDeEntrenamientoEfectivo(token, personaId ?? '');
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const { objective } = r.datos.data;
    return { tipo: 'lista', valor: objective ? { versionId: objective.versionId, enunciado: objective.objective.statement, desde: objective.effectiveFrom, porQue: objective.rationale } : null } as const;
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<ObjetivoDeHoy | null, PorQueNo>(objetivos, personaId, leer, como);
}

/** Después de empezar un plan con alguien, lo leído de esa persona ya no vale. */
export const olvidarLosPlanes = (): void => planes.olvidar();
/** Después de guardar uno nuevo. */
export const olvidarLosObjetivos = (): void => objetivos.olvidar();
