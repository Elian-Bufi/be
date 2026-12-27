'use client';

/**
 * Lo que pasó con una persona a lo largo del tiempo: lo que registró de comidas (API-PRJ-01, `NUTRITION_PRESCRIBED_VS_RECORDED`), sus
 * sesiones con cada serie (API-TRN-21), la agenda y las series por músculo del plan (`TRAINING_PRESCRIBED_VS_RECORDED`), sus tomas
 * (API-ANT-06), lo que carga cada día (API-DIA-03), lo que escribe en sus sesiones (API-TRN-25), la línea de tiempo (API-DSH-04) y sus
 * comidas al lado de las del plan (API-NUT-17).
 * - **Se lee por trimestres contados desde hoy para atrás.** Pasar de 4 a 12 semanas no pide nada; mirar un año pide lo que falta, con
 *   lo que ya está a la vista. La API da hasta 92 días de sesiones y de tomas por vez, y cada lectura queda registrada.
 * - **Un trimestre que no se pudo leer no tapa a los demás:** se dice cuál falta y se reintenta ese.
 * - **Se olvida al salir de la ficha** (`olvidarElSeguimiento`) y al cerrar la sesión.
 */
import {
  todasLasPaginas,
  type ContextoDeRevisionDeEntrenamientoResponse,
  type ContextoDeRevisionResponse,
  type EntradaDeLineaDeTiempo,
  type EvolucionResponse,
  type MetricaNutricional,
  type NotasDeLasSesionesResponse,
  type RegistroDeComida,
  type RegistroDiarioDeLaPersonaResponse,
  type ResultadoDeEntrenamientoIndicadoYRegistrado,
  type ResultadoDeProyeccionNutricional,
} from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { sumarDias } from '../../../lib/fecha-en-palabras';
import type { DeQuien } from './contexto';
import type { EnElEstante, Estante, Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface Tramo {
  readonly desde: string;
  readonly hasta: string;
}
export const DIAS_DEL_TRAMO = 92;
/** Los trimestres que tocan esas fechas, del más viejo al más nuevo. Siempre los mismos: cambiar las fechas reusa lo leído. */
export function tramosDe({ desde, hasta }: Tramo, hoy: string): Tramo[] {
  const tramos: Tramo[] = [];
  for (let fin = hoy; fin >= desde && tramos.length < 40; fin = sumarDias(fin, -DIAS_DEL_TRAMO)) {
    const inicio = sumarDias(fin, 1 - DIAS_DEL_TRAMO);
    if (inicio <= hasta) tramos.unshift({ desde: inicio, hasta: fin });
  }
  return tramos;
}

/** Lo leído de varios trimestres: lo que ya está, lo que falta y lo que no se pudo. */
export interface PorTramos<V> {
  readonly tramos: readonly { readonly tramo: Tramo; readonly valor: V }[];
  /** Los que todavía no están: viajan o no se pudieron leer. De esos días no se sabe nada, y tampoco se puede decir que no haya. */
  readonly faltan: readonly Tramo[];
  /** Todavía viaja alguno. */
  readonly leyendo: boolean;
  /** Por qué no se pudieron leer algunos, y cuáles. */
  readonly falla: { readonly motivo: PorQueNo; readonly tramos: readonly Tramo[] } | null;
  /** Se volvió a leer y no se pudo: alguno es de antes. */
  readonly sinActualizar: boolean;
  readonly reintentar: () => void;
  /** Se acaba de guardar algo de esas fechas: se vuelven a leer, con lo anterior a la vista. */
  readonly releer: () => void;
}

const nutricion = estanteDeLaApi<ResultadoDeProyeccionNutricional | null>(2);
const sesiones = estanteDeLaApi<ContextoDeRevisionDeEntrenamientoResponse['data']>(2);
const agenda = estanteDeLaApi<ResultadoDeEntrenamientoIndicadoYRegistrado | null>(2);
const tomas = estanteDeLaApi<EvolucionResponse['data']>(2);
/** `null`: dejó de compartir sus hábitos con quien mira. */
const cargado = estanteDeLaApi<RegistroDiarioDeLaPersonaResponse['data'] | null>(2);
const escrito = estanteDeLaApi<NotasDeLasSesionesResponse['data']['notes']>(1);
const linea = estanteDeLaApi<LaLinea>(2);
const contraste = estanteDeLaApi<ContextoDeRevisionResponse['data']>(2);
const comidas = estanteDeLaApi<SusComidas>(2);
const registros = estanteDeLaApi<RegistroDeComida>(2);
const porComida = estanteDeLaApi<LoDeCadaComida>(2);

export function olvidarElSeguimiento(): void {
  for (const e of [nutricion, sesiones, agenda, tomas, cargado, escrito, linea, contraste, comidas, registros, porComida]) e.olvidar();
}
alSalirDeLaSesion(olvidarElSeguimiento);

function terminada<D, V>(r: Resultado<D>, sesionPerdida: SesionPerdida, sacar: (datos: D) => V): Terminada<V, PorQueNo> | null {
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: sacar(r.datos) } : { tipo: 'falla', motivo: porQueNo(r) };
}

/** Sin trimestres (todavía no hace falta), no pide nada. `vuelta`: cuando sube, se vuelve a leer con lo anterior a la vista. */
function usePorTramos<V>(estante: Estante<V, PorQueNo>, clave: string, tramos: readonly Tramo[], leer: (t: Tramo) => Promise<Terminada<V, PorQueNo> | null>, vuelta: number): PorTramos<V> {
  const de = useCallback((t: Tramo) => `${clave}|${t.desde}`, [clave]);
  const ultima = useRef<readonly (EnElEstante<V, PorQueNo> | undefined)[]>([]);
  const leidos = useSyncExternalStore(
    estante.suscribir,
    () => {
      const ahora = tramos.map((t) => estante.ver(de(t)));
      if (ahora.length !== ultima.current.length || ahora.some((x, i) => x !== ultima.current[i])) ultima.current = ahora;
      return ultima.current;
    },
    () => ultima.current,
  );
  const antes = useRef(vuelta);
  useEffect(() => {
    const como = antes.current === vuelta ? 'si-falta' : 'de-nuevo';
    antes.current = vuelta;
    // Del más nuevo al más viejo: es lo que se mira primero.
    for (const t of [...tramos].reverse()) estante.pedir(de(t), () => leer(t), como);
  }, [estante, tramos, de, leer, vuelta]);
  return useMemo(() => {
    const con = tramos.map((tramo, i) => ({ tramo, lectura: leidos[i] }));
    const fallas = con.flatMap(({ tramo, lectura }) => (lectura?.tipo === 'falla' ? [{ tramo, motivo: lectura.motivo }] : []));
    return {
      tramos: con.flatMap(({ tramo, lectura }) => (lectura?.tipo === 'lista' ? [{ tramo, valor: lectura.valor }] : [])),
      faltan: con.flatMap(({ tramo, lectura }) => (lectura?.tipo === 'lista' ? [] : [tramo])),
      leyendo: con.some(({ lectura }) => !lectura || lectura.tipo === 'cargando'),
      falla: fallas.length > 0 ? { motivo: fallas[0].motivo, tramos: fallas.map((f) => f.tramo) } : null,
      sinActualizar: con.some(({ lectura }) => lectura?.tipo === 'lista' && lectura.sinActualizar !== undefined),
      reintentar: () => {
        for (const { tramo, lectura } of con) if (lectura?.tipo === 'falla' || (lectura?.tipo === 'lista' && lectura.sinActualizar !== undefined)) estante.pedir(de(tramo), () => leer(tramo), 'de-nuevo');
      },
      releer: () => {
        for (const tramo of tramos) estante.pedir(de(tramo), () => leer(tramo), 'de-nuevo');
      },
    };
  }, [estante, tramos, leidos, de, leer]);
}

const NINGUNO: readonly Tramo[] = [];

/** Lo registrado de cada día en una medida: calorías o un macro. */
export function useLoQueComio({ token, id, sesionPerdida }: DeQuien, metrica: Exclude<MetricaNutricional, 'RECORDS' | 'FIBER'>, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(
    async (t: Tramo) =>
      terminada(await api.proyeccion(token, id, 'NUTRITION_PRESCRIBED_VS_RECORDED', { periodStart: t.desde, periodEnd: t.hasta, metric: metrica, grain: 'DAY' }), sesionPerdida, (d) =>
        d.data.result?.kind === 'NUTRITION_PRESCRIBED_VS_RECORDED' ? d.data.result : null,
      ),
    [token, id, sesionPerdida, metrica],
  );
  return usePorTramos(nutricion, `${id}|${metrica}`, tramos ?? NINGUNO, leer, vuelta);
}

export type LoDeCadaComida = NonNullable<ResultadoDeProyeccionNutricional['recordedByMeal']>['meals'];
/** De un macro, cuánto registró en promedio en cada comida. La cuenta es de esas fechas enteras: no se arma juntando trimestres. */
export function useLoDeCadaComida({ token, id, sesionPerdida }: DeQuien, metrica: 'PROTEIN', { desde, hasta }: Tramo) {
  const leer = useCallback(
    async () =>
      terminada(await api.proyeccion(token, id, 'NUTRITION_PRESCRIBED_VS_RECORDED', { periodStart: desde, periodEnd: hasta, metric: metrica, grain: 'MEAL' }), sesionPerdida, (d): LoDeCadaComida =>
        d.data.result?.kind === 'NUTRITION_PRESCRIBED_VS_RECORDED' ? (d.data.result.recordedByMeal?.meals ?? []) : [],
      ),
    [token, id, sesionPerdida, metrica, desde, hasta],
  );
  return useDelEstante<LoDeCadaComida, PorQueNo>(porComida, `${id}|${metrica}|${desde}|${hasta}`, leer);
}

/** Las comidas del plan de cada día, con cuáles registró y cuáles fueron otra cosa. */
export function useElContraste({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(async (t: Tramo) => terminada(await api.contextoDeRevision(token, id, { periodStart: t.desde, periodEnd: t.hasta }), sesionPerdida, (d) => d.data), [token, id, sesionPerdida]);
  return usePorTramos(contraste, id, tramos ?? NINGUNO, leer, vuelta);
}

export interface SusComidas {
  readonly entradas: readonly EntradaDeLineaDeTiempo[];
  /** Falso si se cortó antes de la última: de algunas no se sabe qué fue. */
  readonly completas: boolean;
}
/** Más que seis comidas por día en un trimestre. */
const PAGINAS_DE_COMIDAS = 12;
/** Cada comida que registró, con la opción que eligió y cómo dijo las cantidades. */
export function useSusComidas({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(
    async (t: Tramo): Promise<Terminada<SusComidas, PorQueNo> | null> => {
      const r = await todasLasPaginas(
        async (f) => {
          const pagina = await api.lineaDeTiempo(token, id, { periodStart: t.desde, periodEnd: t.hasta, domain: 'NUTRITION', type: 'MEAL_RECORDED', counts: 'matching', ...f });
          return pagina.ok ? { ok: true as const, datos: { data: pagina.datos.data.entries, page: pagina.datos.page } } : pagina;
        },
        { limite: DE_LA_LINEA, maximoDePaginas: PAGINAS_DE_COMIDAS },
      );
      return terminada(r, sesionPerdida, (d) => ({ entradas: d.data, completas: d.completa }));
    },
    [token, id, sesionPerdida],
  );
  return usePorTramos(comidas, id, tramos ?? NINGUNO, leer, vuelta);
}

/** Una comida tal como la registró (API-ING-03): sus cantidades al lado de las indicadas, lo que escribió y sus fotos. Queda registrado que se leyó. */
export function useUnaComida({ token, sesionPerdida }: DeQuien, registroId: string | null) {
  const leer = useCallback(async () => terminada(await api.consultarRegistroDeComida(token, registroId ?? ''), sesionPerdida, (d) => d.data), [token, registroId, sesionPerdida]);
  return useDelEstante<RegistroDeComida, PorQueNo>(registros, registroId, leer);
}

/** Sus sesiones, con cada serie y lo que indicaba el plan que regía ese día. */
export function useSusSesiones({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(async (t: Tramo) => terminada(await api.contextoDeRevisionDeEntrenamiento(token, id, { periodStart: t.desde, periodEnd: t.hasta }), sesionPerdida, (d) => d.data), [token, id, sesionPerdida]);
  return usePorTramos(sesiones, id, tramos ?? NINGUNO, leer, vuelta);
}

/** Los días que preveía el plan y las series por semana que indica para cada músculo. */
export function useLaAgenda({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(
    async (t: Tramo) =>
      terminada(await api.proyeccion(token, id, 'TRAINING_PRESCRIBED_VS_RECORDED', { periodStart: t.desde, periodEnd: t.hasta }), sesionPerdida, (d) => (d.data.result?.kind === 'TRAINING_PRESCRIBED_VS_RECORDED' ? d.data.result : null)),
    [token, id, sesionPerdida],
  );
  return usePorTramos(agenda, id, tramos ?? NINGUNO, leer, vuelta);
}

/** Todas las medidas de sus tomas, con el método y el protocolo de cada una. */
export function useSusTomas({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(async (t: Tramo) => terminada(await api.evolucionAntropometrica(token, id, { periodStart: t.desde, periodEnd: t.hasta }), sesionPerdida, (d) => d.data), [token, id, sesionPerdida]);
  return usePorTramos(tomas, id, tramos ?? NINGUNO, leer, vuelta);
}

/** Los pasos, el sueño, el peso de su balanza y la nota de cada día. Se pide solo si comparte sus hábitos (`useSusHabitos`). */
export function useLoQueCarga({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(
    async (t: Tramo): Promise<Terminada<RegistroDiarioDeLaPersonaResponse['data'] | null, PorQueNo> | null> => {
      const r = await api.registroDiarioDeLaPersona(token, id, { periodStart: t.desde, periodEnd: t.hasta });
      // Los dejó de compartir entre una lectura y la otra: no es una falla.
      return !r.ok && r.tipo === 'API' && r.status === 404 ? { tipo: 'lista', valor: null } : terminada(r, sesionPerdida, (d) => d.data);
    },
    [token, id, sesionPerdida],
  );
  return usePorTramos(cargado, id, tramos ?? NINGUNO, leer, vuelta);
}

/** Las notas que dejó en sus sesiones. */
export function useLoQueEscribio({ token, id, sesionPerdida }: DeQuien, tramos: readonly Tramo[] | null, vuelta: number) {
  const leer = useCallback(async (t: Tramo) => terminada(await api.notasDeLasSesiones(token, id, { periodStart: t.desde, periodEnd: t.hasta }), sesionPerdida, (d) => d.data.notes), [token, id, sesionPerdida]);
  return usePorTramos(escrito, id, tramos ?? NINGUNO, leer, vuelta);
}

// ─── La línea de tiempo ───────────────────────────────────────────────────────────────────────

export interface LaLinea {
  readonly entradas: readonly EntradaDeLineaDeTiempo[];
  /** Cuántas hay de esas en esas fechas: pueden ser más que las leídas. */
  readonly total: number;
}
/** Lo más que da la API de una vez. */
const DE_LA_LINEA = 50;

/** Lo que pasó en esas fechas, lo más nuevo primero. `tipos: null`, de todo. Sin fechas, no pide nada. */
export function useLaLinea({ token, id, sesionPerdida }: DeQuien, fechas: Tramo | null, tipos: string | null, vuelta: number) {
  const [desde, hasta] = [fechas?.desde ?? '', fechas?.hasta ?? ''];
  const leer = useCallback(
    async () =>
      terminada(await api.lineaDeTiempo(token, id, { periodStart: desde, periodEnd: hasta, ...(tipos ? { type: tipos } : {}), counts: 'matching', limit: String(DE_LA_LINEA) }), sesionPerdida, (d) => ({
        entradas: d.data.entries,
        total: d.data.totalMatching,
      })),
    [token, id, sesionPerdida, desde, hasta, tipos],
  );
  const de = useDelEstante(linea, fechas ? `${id}|${desde}|${hasta}|${tipos ?? ''}` : null, leer);
  const antes = useRef(vuelta);
  const { releer } = de;
  useEffect(() => {
    if (antes.current !== vuelta) releer(true);
    antes.current = vuelta;
  }, [vuelta, releer]);
  return de;
}
