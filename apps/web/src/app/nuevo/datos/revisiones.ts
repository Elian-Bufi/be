'use client';

/**
 * Lo que se lee de alguien para sus revisiones y su bitácora:
 * - **El seguimiento de cada área** (API-NUT-17 y API-TRN-21): sus revisiones, enteras y de todos los tiempos, y si está abierto.
 *   Consume el cupo de lecturas protegidas y manda sobre lo demás: se lee cada vez que se entra, sin mostrar lo anterior.
 * - **Las versiones del plan y del objetivo** (API-NUT-08 y 05, API-TRN-08 y 05): lo que dejó cada revisión.
 * - **Lo que pasaba en ese tiempo** (API-PRJ-01, y API-TRN-21 para las series): las calorías y los macros de cada día, qué anotó en cada
 *   sesión y el peso. Se lee una sola vez para todo lo que se mira, y no una vez por revisión: lo que se abre adentro usa lo que ya está
 *   (`como: 'si-falta'`).
 * - **Lo de una revisión, recién al pedirlo:** la evidencia que se marcó y las dos versiones del plan que se comparan.
 */
import { todasLasPaginas, type ContextoDeRevisionDeEntrenamientoResponse, type ContextoDeRevisionResponse, type EjercicioDelPeriodo, type EscalonDelObjetivoApi, type EvidenciaResuelta, type GraficoDeLaInstantanea, type GraficoDelEnfoque, type InformeParaLasSalidas, type MetricaNutricional, type PlanConObjetivos, type PuntoAnalitico, type ResultadoDeProyeccion, type VersionDePlan, type VigenciaDePlan } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { leerElComparador } from '../../pro/advisees/graficos/entrenamiento/lecturas-del-ejercicio';
import { deLosObjetivosDeComidas, deLosObjetivosDeEntrenamiento, deLasVersiones, elSeguimiento, type AreaConRevision, type Seguimiento, type VersionDelObjetivo, type VersionDelPlan } from '../personas/ficha/revisiones/lectura';
import { enPartes } from '../personas/ficha/revisiones/tiempo';
import type { SesionesConSusSeries } from '../personas/ficha/revisiones/ultima-serie';
import type { ComoPedir, Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

/** De quién se lee, y con qué sesión. */
export interface DeQuien {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly id: string;
  /** La zona con que BE clasifica los días. */
  readonly zona: string;
}
/** El tiempo que se mira, en días civiles. */
export interface Entre {
  readonly desde: string;
  readonly hasta: string;
}

export interface LoQueRigio {
  /** Del más nuevo al más viejo. */
  readonly planes: readonly VersionDelPlan[];
  readonly objetivos: readonly VersionDelObjetivo[];
  /** Falso si la lectura se cortó a mitad: hay más. */
  readonly completo: boolean;
}

/** Los puntos de una serie en todo el tiempo pedido. `parcial`: hay registros de otro profesional, que no se ven ni suman. */
export interface UnaSerie {
  readonly puntos: readonly PuntoAnalitico[];
  readonly parcial: boolean;
}
export interface LoQueComio extends UnaSerie {
  /** El objetivo de esa métrica, un escalón por versión. */
  readonly objetivo: readonly EscalonDelObjetivoApi[];
  readonly planes: readonly VigenciaDePlan[];
}
export interface LoQueEntreno {
  /** Los ejercicios con sesiones registradas en ese tiempo. */
  readonly ejercicios: readonly EjercicioDelPeriodo[];
  readonly planes: readonly VigenciaDePlan[];
  readonly parcial: boolean;
}
export interface UnaSesion {
  readonly dia: string;
  /** Falso si se anotó como no realizada. */
  readonly hecha: boolean;
}

const seguimientos = estanteDeLaApi<Seguimiento>(2);
const loQueRigio = estanteDeLaApi<LoQueRigio>(2);
const comidas = estanteDeLaApi<LoQueComio>(2);
const entrenos = estanteDeLaApi<LoQueEntreno>(1);
const series = estanteDeLaApi<SesionesConSusSeries>(1);
const sesiones = estanteDeLaApi<readonly UnaSesion[]>(1);
const pesos = estanteDeLaApi<UnaSerie>(1);
const evidencias = estanteDeLaApi<readonly EvidenciaResuelta[]>(1);
const informes = estanteDeLaApi<InformeParaLasSalidas>(2);
const dosPlanes = estanteDeLaApi<DosVersiones>(1);
const adjuntos = estanteDeLaApi<readonly GraficoDeLaInstantanea[]>(1);
const contextos = estanteDeLaApi<ContextoDelPeriodo>(1);
const planesDeComidas = estanteDeLaApi<ReadonlyMap<string, VersionDePlan>>(1);
alSalirDeLaSesion(() => {
  for (const e of [seguimientos, loQueRigio, comidas, entrenos, series, sesiones, pesos, evidencias, informes, dosPlanes, adjuntos, contextos, planesDeComidas]) e.olvidar();
});

type Leida<V> = Promise<Terminada<V, PorQueNo> | null>;
const falla = (r: Resultado<unknown>) => ({ tipo: 'falla', motivo: porQueNo(r) }) as const;
const lista = <V>(valor: V) => ({ tipo: 'lista', valor }) as const;

// ─── El seguimiento ───────────────────────────────────────────────────────────────────────────

/** Con `haceFalta` en falso (esa área no se ve), no pide nada. */
export function useElSeguimiento({ token, sesionPerdida, id, zona }: DeQuien, area: AreaConRevision, haceFalta: boolean) {
  const leer = useCallback(async (): Leida<Seguimiento> => {
    const r = area === 'nutricion' ? await api.contextoDeRevision(token, id) : await api.contextoDeRevisionDeEntrenamiento(token, id);
    if (sesionPerdida(r)) return null;
    return r.ok ? lista(elSeguimiento(area, r.datos.data, zona)) : falla(r);
  }, [token, sesionPerdida, id, area, zona]);
  const { lectura, releer } = useDelEstante<Seguimiento, PorQueNo>(seguimientos, haceFalta ? `${id}|${area}` : null, leer, 'de-cero');
  /** Al volver a la pestaña del navegador: con lo que se veía a la vista. */
  const enSilencio = useCallback(() => (haceFalta ? seguimientos.pedir(`${id}|${area}`, leer, 'de-nuevo') : undefined), [haceFalta, id, area, leer]);
  return { lectura, releer, enSilencio };
}

/** Las versiones del plan y del objetivo de un área. */
export function useLoQueRigio({ token, sesionPerdida, id, zona }: DeQuien, area: AreaConRevision, haceFalta: boolean) {
  const leer = useCallback(async (): Leida<LoQueRigio> => {
    if (area === 'nutricion') {
      const [p, o] = await Promise.all([todasLasPaginas((f) => api.listarPlanes(token, id, f)), todasLasPaginas((f) => api.listarObjetivos(token, id, f))]);
      if (sesionPerdida(p) || sesionPerdida(o)) return null;
      if (!p.ok) return falla(p);
      if (!o.ok) return falla(o);
      return lista({ planes: deLasVersiones(p.datos.data, zona), objetivos: deLosObjetivosDeComidas(o.datos.data, zona), completo: p.datos.completa && o.datos.completa });
    }
    const [p, o] = await Promise.all([todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, id, f)), api.listarObjetivosDeEntrenamiento(token, id)]);
    if (sesionPerdida(p) || sesionPerdida(o)) return null;
    if (!p.ok) return falla(p);
    if (!o.ok) return falla(o);
    return lista({ planes: deLasVersiones(p.datos.data, zona), objetivos: deLosObjetivosDeEntrenamiento(o.datos.data, zona), completo: p.datos.completa && !o.datos.page.hasMore });
  }, [token, sesionPerdida, id, area, zona]);
  return useDelEstante<LoQueRigio, PorQueNo>(loQueRigio, haceFalta ? `${id}|${area}` : null, leer, 'de-nuevo');
}

// ─── Lo que pasaba en ese tiempo ──────────────────────────────────────────────────────────────

type Proyeccion<K extends ResultadoDeProyeccion['kind']> = Extract<ResultadoDeProyeccion, { kind: K }>;

/** Una proyección en todo ese tiempo, de a un año por lectura. Si una parte falla, falla todo: lo que falta no es «sin datos». */
async function leerLaProyeccion<K extends ResultadoDeProyeccion['kind']>(
  { token, sesionPerdida, id }: DeQuien,
  clave: K,
  { desde, hasta }: Entre,
  filtro: Omit<Parameters<typeof api.proyeccion>[3], 'periodStart' | 'periodEnd'>,
): Promise<{ readonly partes: readonly Proyeccion<K>[]; readonly parcial: boolean } | Resultado<unknown> | null> {
  const respuestas = await Promise.all(enPartes(desde, hasta).map((t) => api.proyeccion(token, id, clave, { ...filtro, periodStart: t.desde, periodEnd: t.hasta })));
  if (respuestas.some((r) => sesionPerdida(r))) return null;
  const mala = respuestas.find((r) => !r.ok);
  if (mala) return mala;
  const datos = respuestas.flatMap((r) => (r.ok ? [r.datos.data] : []));
  return { partes: datos.flatMap((d) => (d.result?.kind === clave ? [d.result as Proyeccion<K>] : [])), parcial: datos.some((d) => d.partialView) };
}
const claveDe = (id: string, { desde, hasta }: Entre, ...mas: readonly string[]): string => [id, desde, hasta, ...mas].join('|');
/** Una versión del plan o un escalón del objetivo que cruza dos partes de la lectura viene en las dos. */
const sinRepetir = <T>(items: readonly T[], clave: (t: T) => string): T[] => [...new Map(items.map((i) => [clave(i), i])).values()];

/** Las calorías, o un macro, de cada día con registros, con su objetivo. Con `entre` en `null`, no pide nada. */
export function useLoQueComio(quien: DeQuien, entre: Entre | null, metrica: Exclude<MetricaNutricional, 'RECORDS' | 'FIBER'>, como: ComoPedir = 'de-nuevo') {
  const { token, sesionPerdida, id, zona } = quien;
  const [desde, hasta] = [entre?.desde ?? '', entre?.hasta ?? ''];
  const leer = useCallback(async (): Leida<LoQueComio> => {
    const r = await leerLaProyeccion({ token, sesionPerdida, id, zona }, 'NUTRITION_PRESCRIBED_VS_RECORDED', { desde, hasta }, { metric: metrica, grain: 'DAY' });
    if (r === null || 'ok' in r) return r && falla(r);
    return lista({
      puntos: r.partes.flatMap((p) => p.recorded.points),
      objetivo: sinRepetir(r.partes.flatMap((p) => p.prescribed.objectiveSteps), (o) => o.objectiveVersionId),
      planes: sinRepetir(r.partes.flatMap((p) => p.planVersions), (v) => v.planVersionId),
      parcial: r.parcial,
    });
  }, [token, sesionPerdida, id, zona, desde, hasta, metrica]);
  return useDelEstante<LoQueComio, PorQueNo>(comidas, entre ? claveDe(id, entre, metrica) : null, leer, como);
}

/** Qué ejercicios hizo en ese tiempo, y las versiones del plan que rigieron. */
export function useLoQueEntreno(quien: DeQuien, entre: Entre | null) {
  const { token, sesionPerdida, id, zona } = quien;
  const [desde, hasta] = [entre?.desde ?? '', entre?.hasta ?? ''];
  const leer = useCallback(async (): Leida<LoQueEntreno> => {
    const r = await leerLaProyeccion({ token, sesionPerdida, id, zona }, 'TRAINING_PROGRESSION_BY_EXERCISE', { desde, hasta }, {});
    if (r === null || 'ok' in r) return r && falla(r);
    const ejercicios = new Map<string, EjercicioDelPeriodo>();
    for (const e of r.partes.flatMap((p) => p.exercises)) {
      const hay = ejercicios.get(e.exerciseKey);
      ejercicios.set(e.exerciseKey, hay ? { ...e, sessions: hay.sessions + e.sessions, loadUnits: [...new Set([...hay.loadUnits, ...e.loadUnits])] } : e);
    }
    return lista({ ejercicios: [...ejercicios.values()], planes: sinRepetir(r.partes.flatMap((p) => p.planVersions), (v) => v.planVersionId), parcial: r.parcial });
  }, [token, sesionPerdida, id, zona, desde, hasta]);
  return useDelEstante<LoQueEntreno, PorQueNo>(entrenos, entre ? claveDe(id, entre) : null, leer, 'de-nuevo');
}

/**
 * Las sesiones de ese tiempo con todas sus series, y lo que cada versión del plan indicaba serie por serie (API-TRN-21 y API-SER-01). Son
 * las de todos los ejercicios: elegir otro no pide nada. Qué se muestra de cada sesión lo dice `ultima-serie.ts`.
 */
export function useSusSeries(quien: DeQuien, entre: Entre | null, como: ComoPedir) {
  const { token, sesionPerdida, id } = quien;
  const [desde, hasta] = [entre?.desde ?? '', entre?.hasta ?? ''];
  const leer = useCallback(async (): Leida<SesionesConSusSeries> => {
    const r = await leerElComparador({ token, sesionPerdida, asesoradoId: id, periodo: { desde, hasta, hoy: hasta, desdeElVinculo: null } });
    if (r.tipo === 'cargando') return null;
    if (r.tipo !== 'lista') return { tipo: 'falla', motivo: r.tipo === 'error' ? r.motivo : 'NO_ESTA' };
    return lista({ ejecuciones: r.ejecuciones, objetivosPorVersion: r.objetivosPorVersion });
  }, [token, sesionPerdida, id, desde, hasta]);
  return useDelEstante<SesionesConSusSeries, PorQueNo>(series, entre ? claveDe(id, entre) : null, leer, como);
}

export function useSusSesiones(quien: DeQuien, entre: Entre | null, como: ComoPedir = 'de-nuevo') {
  const { token, sesionPerdida, id, zona } = quien;
  const [desde, hasta] = [entre?.desde ?? '', entre?.hasta ?? ''];
  const leer = useCallback(async (): Leida<readonly UnaSesion[]> => {
    const r = await leerLaProyeccion({ token, sesionPerdida, id, zona }, 'TRAINING_PRESCRIBED_VS_RECORDED', { desde, hasta }, {});
    if (r === null || 'ok' in r) return r && falla(r);
    return lista(r.partes.flatMap((p) => p.sessions).map((s) => ({ dia: s.date, hecha: s.sessionCondition !== 'NOT_COMPLETED' })));
  }, [token, sesionPerdida, id, zona, desde, hasta]);
  return useDelEstante<readonly UnaSesion[], PorQueNo>(sesiones, entre ? claveDe(id, entre) : null, leer, como);
}

/** El peso medido en sus tomas. */
export function useSuPeso(quien: DeQuien, entre: Entre | null, como: ComoPedir = 'de-nuevo') {
  const { token, sesionPerdida, id, zona } = quien;
  const [desde, hasta] = [entre?.desde ?? '', entre?.hasta ?? ''];
  const leer = useCallback(async (): Leida<UnaSerie> => {
    const r = await leerLaProyeccion({ token, sesionPerdida, id, zona }, 'ANTHROPOMETRY_LONGITUDINAL', { desde, hasta }, { metric: 'peso' });
    if (r === null || 'ok' in r) return r && falla(r);
    // Si alguna se anotó en libras es otra serie: no se mezclan.
    const enKilos = r.partes.flatMap((p) => p.series).filter((s) => s.metricId === 'antropometria.peso' && s.unit === 'kg');
    return lista({ puntos: enKilos.flatMap((s) => s.points), parcial: r.parcial });
  }, [token, sesionPerdida, id, zona, desde, hasta]);
  return useDelEstante<UnaSerie, PorQueNo>(pesos, entre ? claveDe(id, entre) : null, leer, como);
}

// ─── Lo de una revisión ───────────────────────────────────────────────────────────────────────

/** Lo que se marcó al registrarla, resuelto con el permiso de hoy (API-NUT-19-EVIDENCIA y API-TRN-23-EVIDENCIA). Con `null`, todavía no se pidió. */
export function useSuEvidencia({ token, sesionPerdida }: DeQuien, area: AreaConRevision, revisionId: string | null) {
  const leer = useCallback(async (): Leida<readonly EvidenciaResuelta[]> => {
    const r = area === 'nutricion' ? await api.evidenciaDeRevision(token, revisionId ?? '') : await api.evidenciaDeRevisionDeEntrenamiento(token, revisionId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? lista(r.datos.data.items) : falla(r);
  }, [token, sesionPerdida, area, revisionId]);
  return useDelEstante<readonly EvidenciaResuelta[], PorQueNo>(evidencias, revisionId, leer, 'de-cero');
}

/**
 * El informe de una revisión, con los dibujos que guardó al registrarla y resuelto con el permiso de hoy (API-INF-06). De cada foto
 * dice de qué día es y si hoy se puede ver; la imagen se pide con las demás fotos de la persona. Una corrección es otra versión, y se
 * lee de nuevo. Con `null`, no se pide.
 */
export function useSuInforme({ token, sesionPerdida }: DeQuien, revisionId: string | null, version: number) {
  const leer = useCallback(async (): Leida<InformeParaLasSalidas> => {
    const r = await api.informeParaLasSalidas(token, revisionId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? lista(r.datos.data) : falla(r);
  }, [token, sesionPerdida, revisionId]);
  return useDelEstante<InformeParaLasSalidas, PorQueNo>(informes, revisionId ? `${revisionId}|${version}` : null, leer, 'de-nuevo');
}

/**
 * Los gráficos que se le adjuntaron, calculados con lo registrado hoy: las mismas cuentas con que el informe guarda los suyos. Una lista
 * vacía es que no se pudo dibujar ninguno. Sin gráficos, no pide nada.
 */
export function useSusGraficos({ token, sesionPerdida, id }: DeQuien, graficos: readonly GraficoDelEnfoque[], { desde, hasta }: Entre, hoy: string) {
  const leer = useCallback(async (): Leida<readonly GraficoDeLaInstantanea[]> => {
    // Trae todos los gráficos del análisis: se carga recién cuando se pide un dibujo.
    const { armarLaInstantanea } = await import('../../pro/advisees/informe/instantanea');
    const evidence = { kind: 'CHARTS' as const, charts: [...graficos], period: { start: desde, end: hasta } };
    return lista((await armarLaInstantanea({ token, asesoradoId: id, sesionPerdida }, { findings: [{ evidence }] }, hoy))?.charts ?? []);
  }, [token, sesionPerdida, id, graficos, desde, hasta, hoy]);
  return useDelEstante<readonly GraficoDeLaInstantanea[], PorQueNo>(adjuntos, graficos.length > 0 ? claveDe(id, { desde, hasta }, JSON.stringify(graficos)) : null, leer);
}

/** Lo registrado en un período, con el plan y el objetivo que regían: lo que se mira para revisarlo. */
export type ContextoDelPeriodo = { readonly area: 'nutricion'; readonly es: ContextoDeRevisionResponse['data'] } | { readonly area: 'entrenamiento'; readonly es: ContextoDeRevisionDeEntrenamientoResponse['data'] };

export function useElContexto({ token, sesionPerdida, id }: DeQuien, area: AreaConRevision, entre: Entre | null) {
  const [desde, hasta] = [entre?.desde ?? '', entre?.hasta ?? ''];
  const leer = useCallback(async (): Leida<ContextoDelPeriodo> => {
    const periodo = { periodStart: desde, periodEnd: hasta };
    if (area === 'nutricion') {
      const r = await api.contextoDeRevision(token, id, periodo);
      if (sesionPerdida(r)) return null;
      return r.ok ? lista({ area, es: r.datos.data }) : falla(r);
    }
    const r = await api.contextoDeRevisionDeEntrenamiento(token, id, periodo);
    if (sesionPerdida(r)) return null;
    return r.ok ? lista({ area, es: r.datos.data }) : falla(r);
  }, [token, sesionPerdida, id, area, desde, hasta]);
  return useDelEstante<ContextoDelPeriodo, PorQueNo>(contextos, entre ? claveDe(id, entre, area) : null, leer, 'de-nuevo');
}

/** Las versiones del plan de comidas que siguió en un tiempo, enteras: una comida registrada dice cuál fue, y no cómo se llama. */
export function useLosPlanesDeComidas({ token, sesionPerdida }: DeQuien, ids: readonly string[]) {
  const juntos = [...ids].sort().join('|');
  const leer = useCallback(async (): Leida<ReadonlyMap<string, VersionDePlan>> => {
    const cada = await Promise.all(juntos.split('|').map((id) => api.consultarPlan(token, id)));
    if (cada.some((r) => sesionPerdida(r))) return null;
    const mala = cada.find((r) => !r.ok);
    return mala ? falla(mala) : lista(new Map(cada.flatMap((r) => (r.ok ? [[r.datos.data.planId, r.datos.data] as const] : []))));
  }, [token, sesionPerdida, juntos]);
  // Una versión activada no cambia: la que ya se leyó alcanza.
  return useDelEstante<ReadonlyMap<string, VersionDePlan>, PorQueNo>(planesDeComidas, juntos || null, leer);
}

/** Dos versiones del plan, enteras: la de antes y la de después. */
export type DosVersiones = { readonly area: 'nutricion'; readonly antes: VersionDePlan; readonly despues: VersionDePlan } | { readonly area: 'entrenamiento'; readonly antes: PlanConObjetivos; readonly despues: PlanConObjetivos };

export function useDosVersiones({ token, sesionPerdida }: DeQuien, area: AreaConRevision, planes: { readonly antes: string; readonly despues: string } | null) {
  const [antes, despues] = [planes?.antes ?? '', planes?.despues ?? ''];
  const leer = useCallback(async (): Leida<DosVersiones> => {
    if (area === 'nutricion') {
      const [a, d] = await Promise.all([api.consultarPlan(token, antes), api.consultarPlan(token, despues)]);
      if (sesionPerdida(a) || sesionPerdida(d)) return null;
      return a.ok && d.ok ? lista({ area, antes: a.datos.data, despues: d.datos.data }) : falla(a.ok ? d : a);
    }
    const [a, d] = await Promise.all([api.planConObjetivos(token, antes), api.planConObjetivos(token, despues)]);
    if (sesionPerdida(a) || sesionPerdida(d)) return null;
    return a.ok && d.ok ? lista({ area, antes: a.datos.data, despues: d.datos.data }) : falla(a.ok ? d : a);
  }, [token, sesionPerdida, area, antes, despues]);
  // Una versión activada no cambia: la que ya se leyó alcanza.
  return useDelEstante<DosVersiones, PorQueNo>(dosPlanes, planes ? `${antes}|${despues}` : null, leer);
}
