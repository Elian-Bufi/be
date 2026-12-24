'use client';

/**
 * Las personas que acompañás en cada área y el plan de entrenamiento que hace hoy cada una: para poner una plantilla al lado de lo que ya hace, o
 * usarla con alguien. Los vínculos (API-REL-05) y el plan con sus series (API-TRN-08 y API-SER-01) consumen el cupo de
 * lecturas protegidas: se leen recién cuando se abre esa parte, y una sola vez.
 * El objetivo de entrenamiento (API-TRN-06) se lee al usar una plantilla con alguien: un plan nace para el que está vigente.
 */
import { todasLasPaginas, type PlanConObjetivos, type Vinculo } from '@be/domain';
import { useCallback, useEffect, useMemo } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { useNombres } from '../../../lib/nombres-ocultos';
import { armarElDirectorio } from '../../pro/directorio';
import { crearEstante, type EnElEstante } from './estante';
import { porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

/** El plan de entrenamiento de alguien: el vigente, y si además hay uno en preparación. */
export interface PlanDeHoy {
  /** `null`: todavía no tiene un plan activo. */
  readonly vigente: PlanConObjetivos | null;
  /** El borrador que ya está abierto: hay uno a la vez, y mientras esté no se puede empezar otro. */
  readonly enPreparacion: string | null;
}

const vinculos = crearEstante<readonly Vinculo[], PorQueNo>(1);
const planes = crearEstante<PlanDeHoy, PorQueNo>(2);
const objetivos = crearEstante<ObjetivoDeHoy | null, PorQueNo>(1);
alSalirDeLaSesion(() => {
  vinculos.olvidar();
  planes.olvidar();
  objetivos.olvidar();
});

/** Para qué entrena: el objetivo vigente. */
export interface ObjetivoDeHoy {
  readonly versionId: string;
  readonly enunciado: string;
}

export interface UnaPersona {
  readonly id: string;
  readonly nombre: string;
}

export type AreaDeTrabajo = 'ENTRENAMIENTO' | 'NUTRICION';

/** Las personas de quienes ves esa área, por nombre. Los vínculos se leen una sola vez para las dos. */
export function usePersonasDelArea(area: AreaDeTrabajo, token: string, identidadId: string, sesionPerdida: SesionPerdida, haceFalta: boolean): { readonly lectura: EnElEstante<readonly UnaPersona[], PorQueNo>; readonly releer: () => void } {
  const nombres = useNombres();
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.consultarVinculos(token, f));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  const { lectura, releer } = useDelEstante<readonly Vinculo[], PorQueNo>(vinculos, haceFalta ? 'todos' : null, leer);
  return useMemo(() => {
    if (lectura.tipo !== 'lista') return { lectura, releer };
    const suyas = armarElDirectorio(lectura.valor, identidadId, nombres.delAsesorado).filter((p) => p.vinculos.some((v) => v.alcance === area && v.conAcceso));
    const valor = suyas.map((p) => ({ id: p.identityId, nombre: p.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return { lectura: { tipo: 'lista', valor } as const, releer };
  }, [area, lectura, releer, identidadId, nombres]);
}

export function usePlanDeHoy(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const lista = await todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, personaId ?? '', f));
    if (sesionPerdida(lista)) return null;
    if (!lista.ok) return { tipo: 'falla', motivo: porQueNo(lista) } as const;
    const vigente = lista.datos.data.find((p) => p.isEffective) ?? null;
    const enPreparacion = lista.datos.data.find((p) => p.state === 'DRAFT')?.planId ?? null;
    if (!vigente) return { tipo: 'lista', valor: { vigente: null, enPreparacion } } as const;
    const plan = await api.planConObjetivos(token, vigente.planId);
    if (sesionPerdida(plan)) return null;
    return plan.ok ? ({ tipo: 'lista', valor: { vigente: plan.datos.data, enPreparacion } } as const) : ({ tipo: 'falla', motivo: porQueNo(plan) } as const);
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<PlanDeHoy, PorQueNo>(planes, personaId, leer);
}

/** El objetivo vigente de alguien. `null`: todavía no tiene, y sin él no nace un plan. Se vuelve a leer cada vez que se elige. */
export function useObjetivoDeHoy(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.objetivoDeEntrenamientoEfectivo(token, personaId ?? '');
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const { objective } = r.datos.data;
    return { tipo: 'lista', valor: objective ? { versionId: objective.versionId, enunciado: objective.objective.statement } : null } as const;
  }, [token, personaId, sesionPerdida]);
  const objetivo = useDelEstante<ObjetivoDeHoy | null, PorQueNo>(objetivos, personaId, leer);
  const { releer } = objetivo;
  useEffect(() => releer(true), [releer]);
  return objetivo;
}

/** Después de empezar un plan con alguien, lo leído de esa persona ya no vale. */
export const olvidarLosPlanes = (): void => planes.olvidar();
