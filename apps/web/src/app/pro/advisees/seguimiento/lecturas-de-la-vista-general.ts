'use client';

/**
 * Las lecturas de la Vista general de la ficha (rediseño del 2026-12-03). Todas van a la API con el acceso de este
 * momento, que decide con el PDP en cada una; no hay caché de datos de salud. Se suman a las que la ficha ya hace:
 * - **Nutrición:** API-PRJ-01 `NUTRITION_PRESCRIBED_VS_RECORDED` por día, de las calorías y de los tres macros (cuatro
 *   lecturas). Las calorías y las proteínas por día son las mismas que piden los indicadores: en vuelo, una sola
 *   petición (`leerProyeccionCompartida`). El objetivo de los macros es el de API-NUT-06, que la ficha ya lee.
 * - **Entrenamiento:** API-PRJ-01 `TRAINING_PRESCRIBED_VS_RECORDED` (DL-217: lo indicado y lo registrado, por día y por
 *   zona) y, para el 1RM, `TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE` de los tres ejercicios con más sesiones que están en
 *   la lista de la estimación (hasta tres lecturas). Los ejercicios salen de lo disponible, que ya se leyó: no hay una
 *   lectura de índice. El que no tiene 1RM muestra su mejor serie de cada semana, del comparador (API-TRN-21), que se lee
 *   solo si hace falta.
 * - **Antropometría:** API-ANT-06 en la ventana del período de la ficha, la lectura que la tarjeta ya hacía.
 * Una respuesta tardía de otro período no pinta datos (`useLeido`).
 */
import {
  entraEnLaEstimacion,
  type ProyeccionResponse,
  type PuntoAnalitico,
  type ResultadoDeEntrenamientoIndicadoYRegistrado,
  type ResultadoDeProyeccionNutricional,
  type SerieAnalitica,
} from '@be/domain';
import { useEffect } from 'react';
import type { Resultado } from '../../../../lib/api';
import { useLeido } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { leerProyeccionCompartida } from '../graficos/lecturas';
import { saberDelDia } from '../graficos/nutricion/dias-de-nutricion';
import { motivoDeFalla, useSeguimiento, type MotivoDeFalla } from './contexto';
import { diasSinRegistros } from './geometria';
import type { Disponibles } from './series';

export type Leido<T> = { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly datos: T } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'error'; readonly motivo: MotivoDeFalla };

type Respuesta = Awaited<ReturnType<typeof leerProyeccionCompartida>>;

type ResultadoDeProyeccion = NonNullable<ProyeccionResponse['data']['result']>;

/** Lo que dice una respuesta: «sin acceso» (un 404 o «no disponible»), una falla con su motivo, o el resultado. */
function resultadoDe<K extends ResultadoDeProyeccion['kind']>(r: Respuesta, sesionPerdida: (x: Resultado<unknown>) => boolean, kind: K): Leido<Extract<ResultadoDeProyeccion, { kind: K }>> | null {
  if (sesionPerdida(r)) return null;
  if (!r.ok) return r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'error', motivo: motivoDeFalla(r) };
  const d = r.datos.data;
  if (d.dataState === 'NOT_AVAILABLE_TO_VIEW') return { tipo: 'sin-acceso' };
  if (!d.result || d.result.kind !== kind) return { tipo: 'error', motivo: 'OTRO' };
  return { tipo: 'lista', datos: d.result as Extract<ResultadoDeProyeccion, { kind: K }> };
}

// ─── Nutrición ──────────────────────────────────────────────────────────────────────────────────

export type MetricaDeLaTarjeta = 'ENERGY' | 'PROTEIN' | 'CARBOHYDRATE' | 'FAT';
export const METRICAS_DE_LA_TARJETA_DE_NUTRICION: readonly MetricaDeLaTarjeta[] = ['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'];

/** El estado de un día de Nutrición: con cantidades en todos sus registros, a medias, sin registros, o nada que decir. */
export function diasDeLaSerie(serie: SerieAnalitica, desde: string, hasta: string, hoy: string): { fecha: string; valor: number | null; estado: 'con' | 'hueco' | 'sin' | 'nada' }[] {
  const porFecha = new Map<string, PuntoAnalitico>(serie.points.map((p) => [p.date, p]));
  const sin = new Set(
    diasSinRegistros(serie.gaps, hoy).flatMap((h) => {
      const f: string[] = [];
      for (let x = h.desde; x <= h.hasta; x = new Date(Date.parse(`${x}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) f.push(x);
      return f;
    }),
  );
  const dias: { fecha: string; valor: number | null; estado: 'con' | 'hueco' | 'sin' | 'nada' }[] = [];
  for (let f = desde; f <= hasta; f = new Date(Date.parse(`${f}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) {
    const p = porFecha.get(f);
    if (p && p.value !== null && saberDelDia(p) !== 'CON_ALGO_QUE_FALTA') dias.push({ fecha: f, valor: p.value, estado: 'con' });
    else if (p && (p.n > 0 || p.value !== null)) dias.push({ fecha: f, valor: null, estado: 'hueco' });
    else if (sin.has(f)) dias.push({ fecha: f, valor: null, estado: 'sin' });
    else dias.push({ fecha: f, valor: null, estado: 'nada' });
  }
  return dias;
}

export type LecturaDeNutricion = Readonly<Record<MetricaDeLaTarjeta, Leido<ResultadoDeProyeccionNutricional>>>;

/** Las cuatro series por día del período (o `null` si el área no está o no tiene nada registrado todavía). */
export function useNutricionDeLaVistaGeneral(activa: boolean): { readonly lectura: LecturaDeNutricion | null; readonly recargar: () => void } {
  const { token, asesoradoId, periodo, sesionPerdida, avisarSinAcceso, versionDeAcceso } = useSeguimiento();
  const { leido, recargar } = useLeido(activa ? `vg-nut|${asesoradoId}|${periodo.desde}|${periodo.hasta}|${versionDeAcceso}` : null, async () => {
    const respuestas = await Promise.all(
      METRICAS_DE_LA_TARJETA_DE_NUTRICION.map((metric) => leerProyeccionCompartida(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', { periodStart: periodo.desde, periodEnd: periodo.hasta, metric, grain: 'DAY' })),
    );
    const leidas = respuestas.map((r) => resultadoDe(r, sesionPerdida, 'NUTRITION_PRESCRIBED_VS_RECORDED'));
    if (leidas.some((x) => x === null)) return null;
    return Object.fromEntries(METRICAS_DE_LA_TARJETA_DE_NUTRICION.map((m, i) => [m, leidas[i]])) as unknown as LecturaDeNutricion;
  });
  const sinAcceso = leido !== null && METRICAS_DE_LA_TARJETA_DE_NUTRICION.some((m) => leido[m].tipo === 'sin-acceso');
  useEffect(() => {
    if (sinAcceso) avisarSinAcceso('NUTRITION');
  }, [sinAcceso, avisarSinAcceso]);
  return { lectura: activa ? leido : null, recargar };
}

// ─── Entrenamiento ──────────────────────────────────────────────────────────────────────────────

export type LecturaDeEntrenamiento = Leido<ResultadoDeEntrenamientoIndicadoYRegistrado>;

/** API-PRJ-01 `TRAINING_PRESCRIBED_VS_RECORDED` (DL-217) en el período de la ficha. */
export function useEntrenamientoDeLaVistaGeneral(activa: boolean): { readonly lectura: LecturaDeEntrenamiento; readonly recargar: () => void } {
  const { token, asesoradoId, periodo, sesionPerdida, avisarSinAcceso, versionDeAcceso } = useSeguimiento();
  const { leido, recargar } = useLeido(activa ? `vg-trn|${asesoradoId}|${periodo.desde}|${periodo.hasta}|${versionDeAcceso}` : null, async () =>
    resultadoDe(await leerProyeccionCompartida(token, asesoradoId, 'TRAINING_PRESCRIBED_VS_RECORDED', { periodStart: periodo.desde, periodEnd: periodo.hasta }), sesionPerdida, 'TRAINING_PRESCRIBED_VS_RECORDED'),
  );
  const sinAcceso = leido?.tipo === 'sin-acceso';
  useEffect(() => {
    if (sinAcceso) avisarSinAcceso('TRAINING');
  }, [sinAcceso, avisarSinAcceso]);
  return { lectura: leido ?? { tipo: 'cargando' }, recargar };
}

/**
 * Los tres ejercicios con más sesiones en el período, de lo disponible (sin otra lectura). Desde el 2026-12-03 (pedido de
 * Elián: con Carolina R. aparecía uno solo), también los que no están en la lista de la estimación: esos no tienen 1RM y
 * muestran su mejor serie de cada semana. Un ejercicio sin identidad de catálogo (`v:`) no se puede seguir: queda afuera.
 */
export function ejerciciosParaLaFuerza(ejercicios: Disponibles['ejercicios']): { readonly exerciseId: string; readonly nombre: string; readonly sesiones: number; readonly estimable: boolean }[] {
  return [...(ejercicios ?? [])]
    .flatMap((e) => (e.exerciseKey.startsWith('e:') && e.sessions > 0 ? [{ exerciseId: e.exerciseKey.slice(2), nombre: e.name, sesiones: e.sessions, estimable: entraEnLaEstimacion(e.exerciseKey.slice(2)) }] : []))
    .sort((a, b) => b.sesiones - a.sesiones || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, 3);
}

export interface FuerzaDeUnEjercicio {
  readonly exerciseId: string;
  readonly nombre: string;
  readonly sesiones: number;
  /** Si el ejercicio está en la lista de la estimación (si no, no se pide su 1RM: su lectura es la lista vacía). */
  readonly estimable: boolean;
  readonly lectura: Leido<readonly { readonly date: string; readonly value: number }[]>;
}

/** El 1RM estimado (sin las orientativas, como «Fuerza» en «Analizar») de cada uno de esos ejercicios, en kg. */
export function useFuerzaDeLaVistaGeneral(ejercicios: Disponibles['ejercicios'], activa: boolean): { readonly fuerza: readonly FuerzaDeUnEjercicio[] | null; readonly recargar: () => void } {
  const { token, asesoradoId, periodo, sesionPerdida, versionDeAcceso } = useSeguimiento();
  const elegidos = activa ? ejerciciosParaLaFuerza(ejercicios) : [];
  const { leido, recargar } = useLeido(
    activa && ejercicios !== null ? `vg-fza|${asesoradoId}|${periodo.desde}|${periodo.hasta}|${elegidos.map((e) => e.exerciseId).join(',')}|${versionDeAcceso}` : null,
    async () => {
      const estimables = elegidos.filter((e) => e.estimable);
      const respuestas = await Promise.all(
        estimables.map((e) => leerProyeccionCompartida(token, asesoradoId, 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE', { periodStart: periodo.desde, periodEnd: periodo.hasta, exerciseId: e.exerciseId, unit: 'kg', includeOrientative: 'false' })),
      );
      const leidas = respuestas.map((r) => resultadoDe(r, sesionPerdida, 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE'));
      if (leidas.some((x) => x === null)) return null;
      return elegidos.map((e): FuerzaDeUnEjercicio => {
        if (!e.estimable) return { ...e, lectura: { tipo: 'lista', datos: [] } };
        const x = leidas[estimables.indexOf(e)]!;
        const lectura: FuerzaDeUnEjercicio['lectura'] = x.tipo === 'lista' ? { tipo: 'lista', datos: (x.datos.estimate?.points ?? []).map((p) => ({ date: p.date, value: p.estimate.value })) } : x;
        return { ...e, lectura };
      });
    },
  );
  return { fuerza: activa && ejercicios !== null ? leido : activa ? null : [], recargar };
}
