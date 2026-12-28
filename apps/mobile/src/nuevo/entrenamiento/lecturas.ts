/**
 * Lo que leen Hoy, Plan e Historial. Las claves son las de Inicio y las de la pantalla de siempre: lo que una ya pidió, la
 * otra no lo vuelve a pedir.
 */
import { registroVigente, type BorradorDeEjecucion, type HistorialDeEntrenamientoResponse, type HoyDeEntrenamientoResponse, type Ocurrencia, type Resultado, type SesionConObjetivos } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import { notacionDeLaLectura, type NotacionDelEsfuerzo } from '../../esfuerzo-en-la-app';
import { rotuloDeLaSemana } from '../../esfuerzo-de-la-sesion';
import { ultimosDiasHasta } from '../../formato';
import { DIAS_DEL_HISTORIAL } from '../../historial-en-filas';
import { conLasSesiones, type SesionRegistrada } from '../../la-que-sigue';
import { useLecturaRecordada, type LecturaRecordada } from '../../lecturas';
import { DIAS_DE_ACTIVIDAD, leerActividadDeEntrenamiento } from '../../lecturas-de-inicio';
import { SEMANAS_DE_LA_CARGA } from '../../semanas-de-entrenamiento';
import { sesionDesdeLaOcurrencia } from '../../series-de-la-sesion';
import type { RegistroDelEjercicio } from './dia';
import { sePuedeAnotarOtra } from './otra-actividad';

export type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
export type EntrenamientoDeHoy = HoyDeEntrenamientoResponse['data'];
export type Ejecucion = HistorialDeEntrenamientoResponse['data']['executions'][number];

export interface SesionEntera {
  readonly sesion: SesionConObjetivos;
  /** Si llegó con los descansos y la imagen de cada ejercicio. Mientras no llega, es la de «Hoy», que no los trae. */
  readonly entera: boolean;
  readonly fallo: boolean;
  readonly notacion: NotacionDelEsfuerzo;
  /** DL-198: la semana de la fase, si la fase tiene progresión. */
  readonly semana: string | null;
  readonly cargar: () => Promise<void>;
}

/**
 * La sesión con lo que pide cada serie (API-SER-02). La de «Hoy» no trae los descansos, y sin ellos la duración daba la
 * mitad (crítica de Dirección del 4/12): hasta que llega esta, no se dice ningún minuto.
 */
export function useSesionEntera(token: string, o: Ocurrencia, sesionPerdida: AlPerderLaSesion): SesionEntera {
  const { r, cargar } = useLecturaRecordada(token, `entrenamiento-sesion:${o.occurrenceId}`, useCallback(() => api.sesionParaRegistrar(token, o.occurrenceId), [token, o.occurrenceId]), sesionPerdida);
  const datos = r?.ok ? r.datos.data : null;
  const sesion = useMemo(() => datos?.session ?? sesionDesdeLaOcurrencia(o.plannedSession), [datos, o.plannedSession]);
  return { sesion, entera: datos !== null, fallo: r !== null && !r.ok, notacion: notacionDeLaLectura(datos), semana: rotuloDeLaSemana(datos), cargar };
}

/**
 * Lo registrado hasta ahora de una sesión empezada. Si está en este equipo, eso; si no (se empezó en otro, o el navegador se
 * reabrió), se lee. Sin poder leerlo queda en nada y la pantalla muestra el plan: no es para decirlo, «Continuar» lo lee igual.
 */
export function useLoEmpezado(token: string, o: Ocurrencia, aMano: BorradorDeEjecucion | null, sesionPerdida: AlPerderLaSesion): BorradorDeEjecucion | null {
  const [leido, setLeido] = useState<BorradorDeEjecucion | null>(null);
  const pedido = o.execution.state === 'DRAFT_IN_PROGRESS' && aMano === null ? o.execution.draftId : null;
  useEffect(() => {
    if (!pedido) return;
    let vigente = true;
    void api.consultarBorradorDeEjecucion(token, pedido).then((r) => {
      if (vigente && !sesionPerdida(r) && r.ok) setLeido(r.datos.data);
    });
    return () => {
      vigente = false;
    };
  }, [token, pedido, sesionPerdida]);
  return aMano ?? (leido && leido.draftId === pedido ? leido : null);
}

/** Lo registrado en las últimas seis semanas, para la última vez de cada ejercicio y su línea. Sin poder leerlo, nada. */
export function useRegistrosRecientes(token: string, hoy: string, sesionPerdida: AlPerderLaSesion): readonly RegistroDelEjercicio[] {
  const periodo = useMemo(() => ultimosDiasHasta(hoy, SEMANAS_DE_LA_CARGA * 7), [hoy]);
  const { r } = useLecturaRecordada(token, `entrenamiento-cargas:${periodo.periodStart}:${periodo.periodEnd}`, useCallback(() => api.misEjecucionesDeEntrenamiento(token, periodo), [token, periodo]), sesionPerdida);
  return useMemo(() => (r?.ok ? r.datos.data.executions.map((e) => ({ date: e.date, exercises: registroVigente(e).exercises })) : []), [r]);
}

/** Qué sesiones se registraron en 30 días: `undefined` mientras se lee y `null` si no se pudo. La misma lectura de Inicio. */
export function useRegistradas(token: string, hoy: string, sesionPerdida: AlPerderLaSesion): readonly SesionRegistrada[] | null | undefined {
  const periodo = useMemo(() => ultimosDiasHasta(hoy, DIAS_DE_ACTIVIDAD), [hoy]);
  const { r } = useLecturaRecordada(
    token,
    `inicio-actividad:${periodo.periodStart}:${periodo.periodEnd}`,
    useCallback(() => conLasSesiones(api, (conEspia) => leerActividadDeEntrenamiento(conEspia, token, periodo)), [token, periodo]),
    sesionPerdida,
  );
  return r ? (r.ok ? r.datos.sesiones : null) : undefined;
}

/** La agenda del día (DL-137): `null` si el plan no tiene días o si no se pudo leer; Hoy sigue como sin días. */
export function useAgenda(token: string, hoy: string, sesionPerdida: AlPerderLaSesion) {
  const { r, cargar } = useLecturaRecordada(token, `entrenamiento-agenda:${hoy}`, useCallback(() => api.agendaDeEntrenamiento(token), [token]), sesionPerdida);
  const datos = r?.ok ? r.datos.data : null;
  return { agenda: datos && datos.planState === 'AVAILABLE' && datos.startDate ? datos : null, llego: r !== null, cargar } as const;
}

export type Agenda = NonNullable<ReturnType<typeof useAgenda>['agenda']>;

/** Las sesiones de los últimos 90 días: el gráfico de doce semanas y la lista salen de la misma lectura. */
export function useHistorial(token: string, hoy: string, sesionPerdida: AlPerderLaSesion): LecturaRecordada<HistorialDeEntrenamientoResponse> {
  const periodo = useMemo(() => ultimosDiasHasta(hoy, DIAS_DEL_HISTORIAL), [hoy]);
  return useLecturaRecordada(token, `entrenamiento-historial:${periodo.periodStart}:${periodo.periodEnd}`, useCallback(() => api.misEjecucionesDeEntrenamiento(token, periodo), [token, periodo]), sesionPerdida);
}

/** DL-265: lo que hizo fuera del plan en las mismas doce semanas, y quiénes lo ven. `null` si no llegó o no se pudo leer. */
export function useMisActividades(token: string, hoy: string, sesionPerdida: AlPerderLaSesion) {
  const { r, cargar } = useLecturaRecordada(token, `entrenamiento-otras:${hoy}`, useCallback(() => api.misOtrasActividades(token), [token]), sesionPerdida);
  const datos = r?.ok ? r.datos.data : null;
  return { actividades: datos?.activities ?? null, quienes: datos?.professionals.map((p) => p.displayName) ?? [], llego: r !== null, seOfrece: sePuedeAnotarOtra(r), cargar } as const;
}

/** Los planes que tuvo la persona, el vigente y los de antes. */
export const usePlanes = (token: string, identidadId: string, sesionPerdida: AlPerderLaSesion) =>
  useLecturaRecordada(token, `entrenamiento-planes:${identidadId}`, useCallback(() => api.listarPlanesDeEntrenamiento(token, identidadId), [token, identidadId]), sesionPerdida);
