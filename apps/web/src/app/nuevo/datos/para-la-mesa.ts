'use client';

/**
 * Lo que hace falta para sentarse a armar el plan de entrenamiento de alguien: sus versiones (API-TRN-08) y el objetivo para el que
 * nace una (API-TRN-06), lo que registró en los últimos tres meses (API-TRN-21) y lo que escribió al terminar (API-TRN-25-LISTA). Y, recién al elegir los días, los que contestó que
 * puede (API-CTX-01). Son lecturas de una persona: se hacen al abrir y lo de la vez anterior no se muestra.
 */
import { DIAS_DE_LA_SEMANA, notasPorSesion, todasLasPaginas, type DiaDeLaSemana, type EjecucionDeEntrenamiento, type NotaDeLaSesion, type RespuestasDelContextoResponse } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { restarDias } from '../../pro/advisees/seguimiento/estado';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export type VersionDelPlan = Extract<Awaited<ReturnType<typeof api.listarPlanesDeEntrenamiento>>, { ok: true }>['datos']['data'][number];

export interface ParaLaMesa {
  /** Todas menos las descartadas, de la más nueva a la más vieja. */
  readonly versiones: readonly VersionDelPlan[];
  /** Falso si la lista se cortó a mitad: el número de la próxima podría ser otro. */
  readonly completas: boolean;
  /** `null`: todavía no tiene un objetivo, y sin él no nace un plan. */
  readonly objetivo: { readonly versionId: string; readonly enunciado: string } | null;
}

const mesas = estanteDeLaApi<ParaLaMesa>(1);
const dias = estanteDeLaApi<readonly DiaDeLaSemana[]>(1);
const sesiones = estanteDeLaApi<readonly EjecucionDeEntrenamiento[]>(1);
const escrito = estanteDeLaApi<ReadonlyMap<string, readonly NotaDeLaSesion[]>>(1);
alSalirDeLaSesion(() => {
  mesas.olvidar();
  sesiones.olvidar();
  escrito.olvidar();
  dias.olvidar();
});

export function useParaLaMesa(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const [lista, objetivo] = await Promise.all([todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, personaId ?? '', f)), api.objetivoDeEntrenamientoEfectivo(token, personaId ?? '')]);
    if (sesionPerdida(lista) || sesionPerdida(objetivo)) return null;
    if (!lista.ok) return { tipo: 'falla', motivo: porQueNo(lista) } as const;
    if (!objetivo.ok) return { tipo: 'falla', motivo: porQueNo(objetivo) } as const;
    const { objective } = objetivo.datos.data;
    return {
      tipo: 'lista',
      valor: { versiones: lista.datos.data, completas: lista.datos.completa, objetivo: objective ? { versionId: objective.versionId, enunciado: objective.objective.statement } : null },
    } as const;
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<ParaLaMesa, PorQueNo>(mesas, personaId, leer, 'de-cero');
}

/** Con hoy, 91 días: la API acepta 92, y su hoy puede ir un día adelante. */
const DIAS_QUE_SE_LEEN = 91;

/** Las sesiones que registró en los planes de quien mira. Una plantilla (`null`) no es de nadie: no pide nada. */
export function useLoQueRegistro(token: string, personaId: string | null, hoy: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.contextoDeRevisionDeEntrenamiento(token, personaId ?? '', { periodStart: restarDias(hoy, DIAS_QUE_SE_LEEN - 1) });
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data.registeredExecutions } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, hoy, sesionPerdida]);
  return useDelEstante<readonly EjecucionDeEntrenamiento[], PorQueNo>(sesiones, personaId, leer, 'de-cero');
}

/** Lo que escribió de cada una de esas sesiones. Se pide si registró alguna. */
export function useLoQueEscribio(token: string, personaId: string | null, hoy: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.notasDeLasSesiones(token, personaId ?? '', { periodStart: restarDias(hoy, DIAS_QUE_SE_LEEN - 1), periodEnd: hoy });
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: notasPorSesion(r.datos.data.notes) } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, hoy, sesionPerdida]);
  return useDelEstante<ReadonlyMap<string, readonly NotaDeLaSesion[]>, PorQueNo>(escrito, personaId, leer, 'de-cero');
}

/** Los códigos de «¿Qué días te quedan mejor?» de los formularios de BE. */
const DIA_DEL_CODIGO: Readonly<Record<string, DiaDeLaSemana>> = { lun: 'MONDAY', mar: 'TUESDAY', mie: 'WEDNESDAY', jue: 'THURSDAY', vie: 'FRIDAY', sab: 'SATURDAY', dom: 'SUNDAY' };
const PREGUNTA_DE_LOS_DIAS = 'trn_dias_posibles';

/** Los días que contestó que puede entrenar, del formulario más nuevo que lo pregunte. Vacío: nadie se lo preguntó o no contestó. */
export function diasQueContesto(formularios: RespuestasDelContextoResponse['data']['forms']): readonly DiaDeLaSemana[] {
  const suyas = [...formularios]
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
    .flatMap((f) => f.sections.flatMap((s) => s.answers))
    .find((r) => r.fieldCode === PREGUNTA_DE_LOS_DIAS && r.answer.type === 'MULTI_CHOICE');
  const elegidos = suyas?.answer.type === 'MULTI_CHOICE' ? suyas.answer.options.flatMap((o) => DIA_DEL_CODIGO[o] ?? []) : [];
  return DIAS_DE_LA_SEMANA.filter((d) => elegidos.includes(d));
}

export function useDiasQuePuede(token: string, personaId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.respuestasDelContexto(token, personaId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: diasQueContesto(r.datos.data.forms) } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, sesionPerdida]);
  return useDelEstante<readonly DiaDeLaSemana[], PorQueNo>(dias, personaId, leer, 'de-cero');
}
