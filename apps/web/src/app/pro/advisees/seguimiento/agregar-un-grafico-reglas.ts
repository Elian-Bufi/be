/**
 * «Agregar un gráfico» desde la revisión que se prepara (pedido de Elián del 2026-12-07; DL-233, a ratificar), sin React,
 * para probarlo solo: qué gráficos se ofrecen y cómo se guardan. Se guardan como «Para la revisión» desde Analizar
 * (`chart: 'ANALYSIS'` con un `GraficoDelEnfoque`: configuración, nunca datos), con las mismas reglas:
 * - **Solo lo que va en esta revisión** (`areasParaLaRevision`): un gráfico de la otra área no se ofrece; uno de
 *   Antropometría, un cruce o un armado con series de las dos áreas, sí.
 * - **Solo lo que el PDP deja leer** con esta persona: los sugeridos son los que el registro ofrece con su acceso de hoy
 *   (`ofrecidos`), y de un armado o de un enfoque quedan solo las series que se pueden leer (`tarjetasDelEnfoque`). Lo que
 *   no se ofrece no deja rastro: no se cuenta ni se dice por qué.
 * - **El ejercicio queda fijo**, el que se ve en la vista previa (`graficoDeLaTarjeta`), como desde «Patrones».
 */
import { areaDelGraficoDeAnalizar, claveDelGraficoAdjunto, esGraficoQueSeAdjunta, NOMBRE_DEL_AREA, type GraficoDelEnfoque } from '@be/domain';
import { tarjetasDelEnfoque, tituloDeLaTarjeta, type Tarjeta } from '../graficos/patrones/patrones';
import type { ContextoDelRegistro, RegistroDeGraficos } from '../graficos/registro-de-graficos';
import type { AreaDeLaBandeja } from '../resumen-del-area/bandeja';
import { areasParaLaRevision, graficoDeLaTarjeta, tituloDelArmado } from './para-la-revision-reglas';

/** Un gráfico que se puede sumar a la revisión: cómo se guarda, su nombre y de qué área es (para decirlo al lado). */
export interface OpcionParaLaRevision {
  /** La clave del gráfico adjunto (`claveDelGraficoAdjunto`): con ella se sabe si ya está en la revisión. */
  readonly clave: string;
  readonly graph: GraficoDelEnfoque;
  readonly titulo: string;
  /** «de Nutrición», «de Antropometría», «cruce de áreas» o «armado». */
  readonly detalle: string;
}

/** Si un gráfico de Analizar va en la revisión de esta área: la suya, o las dos si sirve en las dos. */
export const vaEnLaRevision = (graph: GraficoDelEnfoque, area: AreaDeLaBandeja): boolean => areasParaLaRevision(graph, (a) => a === area).length > 0;

const DETALLE_DEL_AREA: Readonly<Record<string, string>> = {
  NUTRICION: `de ${NOMBRE_DEL_AREA.NUTRICION}`,
  ENTRENAMIENTO: `de ${NOMBRE_DEL_AREA.ENTRENAMIENTO}`,
  ANTROPOMETRIA: `de ${NOMBRE_DEL_AREA.ANTROPOMETRIA}`,
};

/** Las tarjetas que se dibujan con esta persona, como opciones de esta revisión: las que se adjuntan y van acá, sin repetir. */
export function opcionesDeLasTarjetas(tarjetas: readonly Tarjeta[], area: AreaDeLaBandeja): OpcionParaLaRevision[] {
  const vistas = new Set<string>();
  return tarjetas.flatMap((t): OpcionParaLaRevision[] => {
    const graph = graficoDeLaTarjeta(t);
    if (!graph || !vaEnLaRevision(graph, area)) return [];
    const clave = claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph });
    if (vistas.has(clave)) return [];
    vistas.add(clave);
    const detalle = t.tipo === 'ARMADO' ? 'armado' : (DETALLE_DEL_AREA[t.grafico.area] ?? 'cruce de áreas');
    return [{ clave, graph, titulo: tituloDeLaTarjeta(t), detalle }];
  });
}

/** Cada gráfico en su tarjeta, en el orden de la lista (no por secciones, como en «Patrones»). */
const tarjetasEnOrden = (charts: readonly GraficoDelEnfoque[], c: ContextoDelRegistro, registro: RegistroDeGraficos, preferido: string | null): Tarjeta[] =>
  charts.flatMap((g) => {
    const t = tarjetasDelEnfoque([g], c, registro, preferido);
    return [...t.enElTiempo, ...t.comparaciones, ...t.relacion].slice(0, 1);
  });

/**
 * «Sugeridos de <área>»: los gráficos del registro que se ofrecen con esta persona, se eligen sueltos y van en esta
 * revisión, en el orden del registro. Con un ejercicio, el elegido (`preferido`) o «el más registrado», como en «Patrones».
 */
export function sugeridosDeLaRevision(c: ContextoDelRegistro, registro: RegistroDeGraficos, area: AreaDeLaBandeja, preferido: string | null = null): OpcionParaLaRevision[] {
  const referencias = registro
    .ofrecidos(c)
    .filter((g) => esGraficoQueSeAdjunta(g.id))
    .map((g): GraficoDelEnfoque => ({ kind: 'SUGGESTED', chartId: g.id, exercise: g.requiere.ejercicio || g.requiere.listaV1 ? { kind: 'MOST_RECORDED', rank: 1 } : null, bodyMetric: null }));
  // Los de esta área primero; después los que sirven en las dos (Antropometría, los cruces).
  const opciones = opcionesDeLasTarjetas(tarjetasEnOrden(referencias, c, registro, preferido), area);
  const propia = (o: OpcionParaLaRevision) => areaDelGraficoDeAnalizar(o.graph) === area;
  return [...opciones.filter(propia), ...opciones.filter((o) => !propia(o))];
}

/** «Tus enfoques»: los gráficos de un enfoque que se dibujan con esta persona en el período y van en esta revisión. */
export function deUnEnfoque(charts: readonly GraficoDelEnfoque[], c: ContextoDelRegistro, registro: RegistroDeGraficos, area: AreaDeLaBandeja, preferido: string | null = null): OpcionParaLaRevision[] {
  return opcionesDeLasTarjetas(tarjetasEnOrden(charts, c, registro, preferido), area);
}

/** Lo armado con «Armá tu gráfico», como se guarda: el título del contrato (hasta 60 letras), las series y el modo. */
export const graficoDelArmado = (a: { readonly title: string; readonly series: Readonly<Extract<GraficoDelEnfoque, { kind: 'CUSTOM' }>['series']>; readonly mode: Extract<GraficoDelEnfoque, { kind: 'CUSTOM' }>['mode'] }): GraficoDelEnfoque => ({
  kind: 'CUSTOM',
  title: tituloDelArmado(a.title),
  series: [...a.series],
  mode: a.mode,
});

/**
 * Por qué un armado no va en esta revisión, o `null`: con series de la otra área y ninguna de esta, va en la revisión de
 * la otra. Dice qué cambiar.
 */
export function motivoDelArmado(graph: GraficoDelEnfoque, area: AreaDeLaBandeja): string | null {
  if (graph.kind !== 'CUSTOM' || graph.series.length === 0 || vaEnLaRevision(graph, area)) return null;
  const otra = area === 'NUTRICION' ? 'ENTRENAMIENTO' : 'NUTRICION';
  return `Con series de ${NOMBRE_DEL_AREA[otra]} y ninguna de ${NOMBRE_DEL_AREA[area]}, va en una revisión de ${NOMBRE_DEL_AREA[otra]}. Para esta, sumá una serie de ${NOMBRE_DEL_AREA[area]}.`;
}

/** Por qué no se puede sumar la opción elegida, o `null`: falta elegir, ya está, o ya hay ocho. */
export function motivoParaNoSumar(opcion: Pick<OpcionParaLaRevision, 'clave'> | null, elegidos: ReadonlySet<string>, lugar: number): string | null {
  if (lugar <= 0) return 'Ya elegiste 8 para la revisión: para sumar otro, sacá uno.';
  if (!opcion) return 'Elegí un gráfico de la lista.';
  if (elegidos.has(opcion.clave)) return 'Ese gráfico ya está en la revisión.';
  return null;
}
