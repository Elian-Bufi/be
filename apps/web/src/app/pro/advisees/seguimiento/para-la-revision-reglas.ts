/**
 * Las reglas de «Para la revisión» desde Analizar (pedido del 2026-12-04; `para-la-revision.tsx`), sin React, para
 * probarlas solas: a qué revisión puede ir un gráfico y cómo se guarda (como lo guarda un enfoque: configuración, nunca
 * datos).
 */
import { areaDelGraficoDeAnalizar, GraficoDelEnfoqueSchema, type GraficoDelEnfoque } from '@be/domain';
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
