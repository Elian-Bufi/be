'use client';

/**
 * Un gráfico de Analizar adjunto a una revisión (pedido del 2026-12-04; a ratificar, cambia DL-220 y DL-221), dibujado otra
 * vez con el período con que se adjuntó y el acceso de hoy: la misma tarjeta de «Patrones» (`TarjetaDePatrones`), sin
 * edición, sin la cinta del tiempo y sin «Para la revisión». Se carga a pedido (`next/dynamic` en `graficos-adjuntos.tsx`):
 * el registro de los gráficos trae todas sus pantallas, y una revisión sin gráficos de Analizar no las baja.
 *
 * - Lee lo disponible del período (los ejercicios, las medidas, las vigencias) para resolver el gráfico como lo resuelve
 *   «Patrones». Lo que el PDP ya no deja leer no se dibuja (`tarjetasDelEnfoque`) y se dice sin decir por qué.
 * - Un gráfico de Entrenamiento lleva el comparador de su período, como en «Patrones».
 */
import type { GraficoDelEnfoque } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { Cargando } from '../../../../components/estados';
import { contextoDelRegistro } from '../graficos/cruces/preguntas-con-graficos';
import { ProveedorDelCursor } from '../graficos/cursor-de-fechas';
import type { PeriodoDelGrafico } from '../graficos/eje-de-fechas';
import { ProveedorDelComparador } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { TarjetaDePatrones } from '../graficos/patrones/cuerpo-de-patrones-en-pantalla';
import { tarjetasDelEnfoque } from '../graficos/patrones/patrones';
import { REGISTRO_DE_GRAFICOS } from '../graficos/registros';
import { useSeguimiento } from './contexto';
import { hoyEn } from './estado';
import { accesoDeLosDisponibles } from './selector';
import { useDisponibles } from './series';

/** El nombre de un gráfico de Analizar: el título del armado, o la pregunta del gráfico del registro. */
export function tituloDelGraficoDeAnalizar(graph: GraficoDelEnfoque): string {
  return graph.kind === 'CUSTOM' ? graph.title : (REGISTRO_DE_GRAFICOS.grafico(graph.chartId)?.titulo ?? 'Gráfico de Analizar');
}

export function TituloDelGraficoDeAnalizar({ graph }: { graph: GraficoDelEnfoque }) {
  return <>{tituloDelGraficoDeAnalizar(graph)}</>;
}

export function GraficoDeAnalizarAdjunto({ graph }: { graph: GraficoDelEnfoque }) {
  const disponibles = useDisponibles();
  return <DibujoDelGraficoDeAnalizar graph={graph} disponibles={disponibles} />;
}

/**
 * El dibujo, con lo disponible del período ya leído: «Agregar un gráfico» (DL-233) lo lee una vez para su lista y su vista
 * previa, y la vista previa es este mismo dibujo.
 */
export function DibujoDelGraficoDeAnalizar({ graph, disponibles }: { graph: GraficoDelEnfoque; disponibles: ReturnType<typeof useDisponibles> }) {
  const { token, asesoradoId, sesionPerdida, periodo } = useSeguimiento();
  const acceso = useMemo(() => accesoDeLosDisponibles(disponibles), [disponibles]);
  const contexto = useMemo(() => contextoDelRegistro(acceso, disponibles), [acceso, disponibles]);
  const tarjetas = useMemo(() => tarjetasDelEnfoque([graph], contexto, REGISTRO_DE_GRAFICOS), [graph, contexto]);
  const lectura = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const periodoDelGrafico: PeriodoDelGrafico = useMemo(() => ({ desde: periodo.desde, hasta: periodo.hasta, hoy: hoyEn(), desdeElVinculo: null }), [periodo.desde, periodo.hasta]);
  const nombres = useMemo(() => new Map((disponibles.ejercicios ?? []).map((x): [string, string] => [x.exerciseKey, x.name])), [disponibles.ejercicios]);
  if (disponibles.cargando) return <Cargando forma="grafico" que="el gráfico" />;
  const t = tarjetas.enElTiempo[0] ?? tarjetas.comparaciones[0] ?? tarjetas.relacion[0] ?? null;
  if (!t) {
    // Una falla no es una ausencia: no se sabe si el gráfico se podría dibujar.
    return (
      <p className="tenue" data-grafico-adjunto-sin-dibujo>
        {disponibles.falla ? 'No pudimos leer el período de este gráfico. Volvé a abrir la revisión para intentar otra vez.' : 'Este gráfico no se puede dibujar hoy con este período: falta lo que pide, o ya no se puede ver.'}
      </p>
    );
  }
  let contenido: ReactNode = <TarjetaDePatrones t={t} lectura={lectura} periodo={periodoDelGrafico} densidad="COMPLETA" acceso={acceso} nombres={nombres} vigencias={disponibles.vigencias} asesoradoId={asesoradoId} edicion={null} />;
  if (t.tipo === 'SUGERIDO' && t.grafico.area === 'ENTRENAMIENTO') {
    contenido = (
      <ProveedorDelComparador lectura={lectura} periodo={periodoDelGrafico}>
        {contenido}
      </ProveedorDelComparador>
    );
  }
  return (
    <div className="patrones patrones--completa graficos-adjuntos__de-analizar" data-grafico-de-analizar>
      <ProveedorDelCursor>{contenido}</ProveedorDelCursor>
    </div>
  );
}
