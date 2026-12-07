/**
 * Las reglas de «Para la revisión» desde Analizar (pedido del 2026-12-04; `para-la-revision.tsx`), sin React, para
 * probarlas solas: a qué revisión puede ir un gráfico y cómo se guarda (como lo guarda un enfoque: configuración, nunca
 * datos).
 */
import { areaDelGraficoDeAnalizar, esGraficoQueSeAdjunta, GraficoDelEnfoqueSchema, type GraficoDelEnfoque } from '@be/domain';
import type { Tarjeta } from '../graficos/patrones/patrones';
import type { AreaDeLaBandeja } from '../resumen-del-area/bandeja';

export const AREAS_DE_LA_REVISION: readonly AreaDeLaBandeja[] = ['NUTRICION', 'ENTRENAMIENTO'];
export const RUTA_DEL_AREA: Readonly<Record<AreaDeLaBandeja, string>> = { NUTRICION: 'nutrition', ENTRENAMIENTO: 'training' };

/** Las áreas cuya revisión puede llevar este gráfico: la suya (o las dos, si sirve en las dos), entre las que se pueden leer. */
export function areasParaLaRevision(graph: GraficoDelEnfoque, sePuedeLeer: (area: AreaDeLaBandeja) => boolean): AreaDeLaBandeja[] {
  const propia = areaDelGraficoDeAnalizar(graph);
  return AREAS_DE_LA_REVISION.filter((a) => sePuedeLeer(a) && (propia === null || propia === a));
}

/** El ejercicio que se ve en una tarjeta, como lo resolvió «Patrones» o la pregunta. */
export interface EjercicioQueSeVe {
  readonly exerciseKey: string;
  readonly unidad: 'kg' | 'lb' | null;
  readonly serie: number | null;
}

/**
 * Un gráfico del registro como se adjunta: con el ejercicio que se ve, fijo, y la medida. Si esa forma no pasa el contrato
 * (una clave de ejercicio de otra forma), la referencia de la que salió; sin ninguna, `null` y el botón no se ofrece.
 */
export function sugeridoParaLaRevision(chartId: string, ejercicio: EjercicioQueSeVe | null, medida: string | null, referencia: GraficoDelEnfoque | null = null): GraficoDelEnfoque | null {
  // Revisión de #376: solo lo que el servidor acepta (el registro, sin los que no se eligen sueltos).
  if (!esGraficoQueSeAdjunta(chartId)) return null;
  const fijo = GraficoDelEnfoqueSchema.safeParse({
    kind: 'SUGGESTED',
    chartId,
    exercise: ejercicio ? { kind: 'FIXED', exerciseKey: ejercicio.exerciseKey, unit: ejercicio.unidad, setIndex: ejercicio.serie } : null,
    bodyMetric: medida,
  });
  if (fijo.success) return fijo.data;
  const deLaReferencia = referencia ? GraficoDelEnfoqueSchema.safeParse(referencia) : null;
  return deLaReferencia?.success ? deLaReferencia.data : null;
}

/** El título de un gráfico armado, como entra en el contrato: hasta 60 letras, con «…» si hay que cortarlo. */
export const tituloDelArmado = (texto: string): string => {
  const limpio = texto.trim().replace(/\s+/g, ' ') || 'Gráfico armado';
  return limpio.length <= 60 ? limpio : `${limpio.slice(0, 59).trimEnd()}…`;
};

/** Una tarjeta de «Patrones» como se adjunta: la armada, con sus series y su modo; la sugerida, con lo que se ve. */
export const graficoDeLaTarjeta = (t: Tarjeta): GraficoDelEnfoque | null =>
  t.tipo === 'ARMADO'
    ? { kind: 'CUSTOM', title: tituloDelArmado(t.armado.title), series: [...t.armado.series], mode: t.armado.mode }
    : sugeridoParaLaRevision(t.grafico.id, t.ejercicio ? { exerciseKey: t.ejercicio.exerciseKey, unidad: t.ejercicio.unidad, serie: t.ejercicio.serie } : null, t.medida, t.referencia);

/** Lo que define la vista de Analizar y la revisión no puede volver a dibujar igual con un gráfico armado. */
export interface VistaDeAnalizar {
  readonly modo: 'PANELS' | 'OVERLAY' | 'RELATIVE';
  /** La comparación de etapas. */
  readonly etapas: boolean;
  /** La comparación de dos períodos. */
  readonly comparacion: boolean;
  /** «La última serie» de cada sesión, en la pregunta del ejercicio. */
  readonly ultimaSerie: boolean;
  /** Alguna serie agrupada de otra forma que como se registra. */
  readonly agrupadas: boolean;
  /** Las versiones de los planes de fondo, dibujadas. */
  readonly bandas: boolean;
  /** Los eventos, dibujados. */
  readonly eventos: boolean;
  /** El objetivo o lo indicado del plan, dibujados (Nutrición). */
  readonly objetivoOIndicado: boolean;
}

/**
 * Revisión de #376 (DL-227): la revisión vuelve a dibujar lo de Analizar como un gráfico armado (las series y el modo, como
 * las dibuja «Armá tu gráfico»). Si la vista tiene algo que así no se dibuja, adjuntarla haría que la nota hable de un
 * dibujo distinto: no se ofrece, y se dice por qué y qué cambiar. `null`: se puede adjuntar tal cual.
 */
export function motivoParaNoAdjuntar(v: VistaDeAnalizar): string | null {
  if (v.modo === 'RELATIVE') return 'El «Cambio relativo» no se adjunta: la revisión no guarda su referencia. Pasá a «Alineadas» o «Superpuestas».';
  if (v.etapas) return 'La comparación de etapas no se adjunta: la revisión dibuja un solo período.';
  if (v.comparacion) return 'Con la comparación de dos períodos no se adjunta: la revisión dibuja un solo período. Cerrala para adjuntar lo que se ve.';
  if (v.ultimaSerie) return '«La última serie» de cada sesión no se adjunta: la revisión dibuja una serie fija. Elegí una serie.';
  if (v.agrupadas) return 'Agrupada así no se adjunta: la revisión dibuja cada serie como se registra. Volvé a «Día» en «Agrupar por».';
  if (v.bandas) return 'Las versiones de los planes de fondo no se adjuntan. Apagalas en «Más acciones» para adjuntar lo que se ve.';
  if (v.eventos) return 'Los eventos no se adjuntan. Apagalos en «Más acciones» para adjuntar lo que se ve.';
  if (v.objetivoOIndicado) return 'El objetivo y lo indicado del plan no se adjuntan: la revisión dibuja solo lo registrado.';
  return null;
}