'use client';

/**
 * Lo que lee la mesa del plan de comidas de una persona, con operaciones que ya existían:
 * - **Sus versiones** (API-NUT-08 y 09): si hay una en preparación viene entera; de las activadas, la lista. Se leen cada vez que se
 *   abre la mesa, sin mostrar lo anterior: editar sobre una versión vieja termina en un choque al guardar.
 * - **Lo que contestó** (API-CTX-01 y los hábitos que comparte): lo que el plan tiene que respetar. Los hábitos son un agregado: si no
 *   se pudieron leer, se dice, y lo demás se ve igual.
 * - **Una versión anterior** (API-NUT-09 y API-PLN-01), con lo que aporta cada opción, para empezar desde ella.
 * Nada de una persona se recuerda más allá de la sesión.
 */
import { historialDeVersiones, todasLasPaginas, type EstimacionDeLasOpcionesResponse, type FormularioEnElContexto, type RespuestaDeCampoV2, type VersionDePlan } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface UnaVersionActivada {
  readonly planId: string;
  /** «Versión 5». */
  readonly numero: number;
  readonly activadaEl: string;
  readonly vigente: boolean;
}
export interface LosPlanesDeAlguien {
  /** El que está en preparación, entero. Es uno a la vez. */
  readonly borrador: VersionDePlan | null;
  /** Las que se activaron, de la más nueva a la más vieja. */
  readonly activadas: readonly UnaVersionActivada[];
}
export interface LoQueContesto {
  /** Del más nuevo al más viejo. */
  readonly formularios: readonly FormularioEnElContexto[];
  /** `null`: no los comparte, o todavía no los cargó. */
  readonly habitos: { readonly answers: readonly RespuestaDeCampoV2[]; readonly recordedAt: string } | null;
  /** Los hábitos no se pudieron leer: no es que no los tenga. */
  readonly sinLeerLosHabitos: boolean;
}
export interface UnaVersionEntera {
  readonly plan: VersionDePlan;
  readonly estimacion: EstimacionDeLasOpcionesResponse['data'];
}

const planes = estanteDeLaApi<LosPlanesDeAlguien>(1);
const respuestas = estanteDeLaApi<LoQueContesto>(1);
const versiones = estanteDeLaApi<UnaVersionEntera>(3);
alSalirDeLaSesion(() => {
  planes.olvidar();
  respuestas.olvidar();
  versiones.olvidar();
});

export function useLosPlanesDeAlguien(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const lista = await todasLasPaginas((f) => api.listarPlanes(token, personaId ?? '', f));
    if (sesionPerdida(lista)) return null;
    if (!lista.ok) return { tipo: 'falla', motivo: porQueNo(lista) } as const;
    const activadas = historialDeVersiones(lista.datos.data);
    const enPreparacion = lista.datos.data.find((p) => p.state === 'DRAFT');
    if (!enPreparacion) return { tipo: 'lista', valor: { borrador: null, activadas } } as const;
    const borrador = await api.consultarPlan(token, enPreparacion.planId);
    if (sesionPerdida(borrador)) return null;
    // Entre una lectura y la otra se descartó: ya no hay.
    if (!borrador.ok && porQueNo(borrador) === 'NO_ESTA') return { tipo: 'lista', valor: { borrador: null, activadas } } as const;
    if (!borrador.ok) return { tipo: 'falla', motivo: porQueNo(borrador) } as const;
    return { tipo: 'lista', valor: { borrador: borrador.datos.data, activadas } } as const;
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<LosPlanesDeAlguien, PorQueNo>(planes, personaId, leer, 'de-cero');
}
/** Después de crear o descartar un borrador, lo leído ya no vale. */
export const olvidarLosPlanesDeAlguien = (): void => planes.olvidar();

export function useLoQueContesto(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const [formularios, habitos] = await Promise.all([api.respuestasDelContexto(token, personaId ?? ''), api.habitosDeLaPersona(token, personaId ?? '')]);
    if (sesionPerdida(formularios) || sesionPerdida(habitos)) return null;
    if (!formularios.ok) return { tipo: 'falla', motivo: porQueNo(formularios) } as const;
    const suyos = habitos.ok ? habitos.datos.data.current : null;
    return {
      tipo: 'lista',
      valor: {
        formularios: formularios.datos.data.forms,
        habitos: suyos ? { answers: suyos.answers, recordedAt: suyos.recordedAt } : null,
        // No tener permiso para verlos es lo esperable, y no una falla.
        sinLeerLosHabitos: !habitos.ok && !['NO_ESTA', 'SIN_AREA'].includes(porQueNo(habitos)),
      },
    } as const;
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<LoQueContesto, PorQueNo>(respuestas, personaId, leer, 'de-cero');
}

/** Una versión activada no cambia más: alcanza con leerla una vez. Con `planId` en `null`, no pide nada. */
export function useUnaVersion(token: string, planId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const [plan, estimacion] = await Promise.all([api.consultarPlan(token, planId ?? ''), api.estimarLasOpcionesDelPlan(token, planId ?? '')]);
    if (sesionPerdida(plan) || sesionPerdida(estimacion)) return null;
    if (!plan.ok) return { tipo: 'falla', motivo: porQueNo(plan) } as const;
    if (!estimacion.ok) return { tipo: 'falla', motivo: porQueNo(estimacion) } as const;
    return { tipo: 'lista', valor: { plan: plan.datos.data, estimacion: estimacion.datos.data } } as const;
  }, [token, planId, sesionPerdida]);
  return useDelEstante<UnaVersionEntera, PorQueNo>(versiones, planId, leer);
}
