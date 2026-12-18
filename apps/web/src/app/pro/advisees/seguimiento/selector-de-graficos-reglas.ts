/**
 * Las reglas del selector de gráficos (`selector-de-graficos.tsx`; pedido de Elián del 2026-12-07, DL-233, a ratificar),
 * sin React, para probarlas solas: qué gráficos se ofrecen y cómo se devuelven. Se devuelven como los guarda «Para la
 * revisión» desde Analizar (un `GraficoDelEnfoque`: configuración, nunca datos), con las mismas reglas:
 * - **Solo lo que va en esta área** (`areasParaLaRevision`): un gráfico de la otra área no se ofrece; uno de
 *   Antropometría, un cruce o un armado con series de las dos áreas, sí.
 * - **Solo lo que el PDP deja leer** con esta persona: los sugeridos son los que el registro ofrece con su acceso de hoy
 *   (`ofrecidos`), y de un armado o de un enfoque quedan solo las series que se pueden leer (`tarjetasDelEnfoque`). Lo que
 *   no se ofrece no deja rastro: no se cuenta ni se dice por qué.
 * - **El ejercicio queda fijo**, el que se ve en la vista previa (`graficoDeLaTarjeta`), como desde «Patrones».
 */
import {
  areaDelGraficoDeAnalizar,
  claveDelGraficoAdjunto,
  esGraficoQueSeAdjunta,
  GRAFICO_DE_ANALIZAR,
  NOMBRE_DEL_AREA,
  NOMBRE_DEL_GRAFICO_DE_LA_REVISION,
  serieDisponible,
  type CampoDelRegistroDiario,
  type GraficoAdjuntable,
  type GraficoDelEnfoque,
} from '@be/domain';
import type { Disponibles } from '../graficos/lecturas';
import { tarjetasDelEnfoque, tituloDeLaTarjeta, type Tarjeta } from '../graficos/patrones/patrones';
import type { ContextoDelRegistro, RegistroDeGraficos } from '../graficos/registro-de-graficos';
import { areasParaLaRevision, graficoDeLaTarjeta, tituloDelArmado } from './para-la-revision-reglas';

/** El área para la que se elige: la de una revisión (las que tienen plan). */
export type AreaDelSelector = 'NUTRICION' | 'ENTRENAMIENTO';

/** Un gráfico que se puede elegir: cómo se devuelve, su nombre y de qué área es (para decirlo al lado). */
export interface OpcionDelSelector {
  /** La clave del gráfico adjunto (`claveDelGraficoAdjunto`): con ella se sabe si ya está elegido. */
  readonly clave: string;
  readonly graph: GraficoDelEnfoque;
  readonly titulo: string;
  /** «de Nutrición», «de Antropometría», «cruce de áreas» o «armado». */
  readonly detalle: string;
}

/** Si un gráfico de Analizar va en la revisión de esta área: la suya, o las dos si sirve en las dos. */
export const vaEnLaRevision = (graph: GraficoDelEnfoque, area: AreaDelSelector): boolean => areasParaLaRevision(graph, (a) => a === area).length > 0;

const DETALLE_DEL_AREA: Readonly<Record<string, string>> = {
  NUTRICION: `de ${NOMBRE_DEL_AREA.NUTRICION}`,
  ENTRENAMIENTO: `de ${NOMBRE_DEL_AREA.ENTRENAMIENTO}`,
  ANTROPOMETRIA: `de ${NOMBRE_DEL_AREA.ANTROPOMETRIA}`,
};

/** Las tarjetas que se dibujan con esta persona, como opciones de esta revisión: las que se adjuntan y van acá, sin repetir. */
export function opcionesDeLasTarjetas(tarjetas: readonly Tarjeta[], area: AreaDelSelector): OpcionDelSelector[] {
  const vistas = new Set<string>();
  return tarjetas.flatMap((t): OpcionDelSelector[] => {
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
export function sugeridosDelArea(c: ContextoDelRegistro, registro: RegistroDeGraficos, area: AreaDelSelector, preferido: string | null = null): OpcionDelSelector[] {
  const referencias = registro
    .ofrecidos(c)
    .filter((g) => esGraficoQueSeAdjunta(g.id))
    .map((g): GraficoDelEnfoque => ({ kind: 'SUGGESTED', chartId: g.id, exercise: g.requiere.ejercicio || g.requiere.listaV1 ? { kind: 'MOST_RECORDED', rank: 1 } : null, bodyMetric: null }));
  // Los de esta área primero; después los que sirven en las dos (Antropometría, los cruces).
  const opciones = opcionesDeLasTarjetas(tarjetasEnOrden(referencias, c, registro, preferido), area);
  const propia = (o: OpcionDelSelector) => areaDelGraficoDeAnalizar(o.graph) === area;
  return [...opciones.filter(propia), ...opciones.filter((o) => !propia(o))];
}

/** «Tus enfoques»: los gráficos de un enfoque que se dibujan con esta persona en el período y van en esta revisión. */
export function deUnEnfoque(charts: readonly GraficoDelEnfoque[], c: ContextoDelRegistro, registro: RegistroDeGraficos, area: AreaDelSelector, preferido: string | null = null): OpcionDelSelector[] {
  return opcionesDeLasTarjetas(tarjetasEnOrden(charts, c, registro, preferido), area);
}

// ─── DL-245 · los gráficos para empezar el informe ──────────────────────────────────────────────────────────

/**
 * Lo que hay registrado en el período, de lo que la pantalla ya leyó (`useDisponibles`): ninguna lectura nueva ni una por
 * gráfico. Lo indicado (el plan) no cuenta como dato de la persona.
 */
export interface DatosDelPeriodo {
  /** Si hay comidas registradas en el período. */
  readonly comidas: boolean;
  /** Si hay sesiones registradas en el período. */
  readonly sesiones: boolean;
  /** Las medidas (código) con alguna observación en el período, medidas o calculadas. */
  readonly medidas: ReadonlySet<string>;
  /** Los datos del registro diario con algún día cargado, si la persona lo comparte. */
  readonly registroDiario: ReadonlySet<CampoDelRegistroDiario>;
}

/** Lo que dice cada lectura de `Disponibles`, sin sumar nada: sin una lectura (sin acceso, o falló), no hay datos que mostrar. */
export function datosDelPeriodo(d: Pick<Disponibles, 'coberturaNutricional' | 'ejercicios' | 'antropometria' | 'registroDiario'>): DatosDelPeriodo {
  const diario = d.registroDiario?.estado === 'COMPARTIDO' ? d.registroDiario.dias : null;
  return {
    comidas: (d.coberturaNutricional?.records ?? 0) > 0,
    sesiones: (d.ejercicios ?? []).some((e) => e.sessions > 0),
    medidas: new Set((d.antropometria ?? []).filter((m) => m.observations > 0).map((m) => m.metricCode)),
    registroDiario: new Set(diario ? (Object.entries({ steps: diario.pasos, weightKg: diario.peso, sleepHours: diario.sueno }) as [CampoDelRegistroDiario, number][]).filter(([, n]) => n > 0).map(([c]) => c) : []),
  };
}

/** Si una serie tiene datos en el período; `null` si no cuenta (lo indicado, o una serie que este website no conoce). */
function serieConDatos(id: string, p: DatosDelPeriodo): boolean | null {
  const s = serieDisponible(id);
  if (s?.marca === 'INDICADO') return null;
  if (id.startsWith('antropometria.')) return p.medidas.has(id.slice('antropometria.'.length));
  if (s?.fuente.tipo === 'REGISTRO_DIARIO') return p.registroDiario.has(s.fuente.campo);
  if (id.startsWith('nutricion.')) return p.comidas;
  if (id.startsWith('entrenamiento.')) return p.sesiones;
  return null;
}

/**
 * Si un gráfico tiene datos de la persona en el período: cada área de sus series tiene que tener alguno (un cruce de
 * comidas y peso, sin tomas, no tiene qué cruzar). Un gráfico sin series que cuenten (el perfil por sitio, las dos etapas)
 * se mira por su área; uno que este website no conoce, o un armado sin series que cuenten, no se apaga: ante la duda, se
 * ofrece.
 */
export function conDatosEnElPeriodo(graph: GraficoDelEnfoque, p: DatosDelPeriodo, registro: RegistroDeGraficos): boolean {
  const g = graph.kind === 'SUGGESTED' ? registro.grafico(graph.chartId) : null;
  if (graph.kind === 'SUGGESTED' && !g) return true;
  const series = graph.kind === 'CUSTOM' ? graph.series.map((s) => s.metricId) : [...g!.series, ...(graph.bodyMetric ? [graph.bodyMetric] : [])];
  const porArea = new Map<string, boolean>();
  for (const id of series) {
    const hay = serieConDatos(id, p);
    if (hay === null) continue;
    const area = id.slice(0, id.indexOf('.'));
    porArea.set(area, (porArea.get(area) ?? false) || hay);
  }
  if (porArea.size > 0) return [...porArea.values()].every(Boolean);
  if (g?.area === 'NUTRICION') return p.comidas;
  if (g?.area === 'ENTRENAMIENTO') return p.sesiones;
  if (g?.area === 'ANTROPOMETRIA') return p.medidas.size > 0;
  // Las dos etapas comparan lo registrado de cada etapa: las calorías o un ejercicio (`dosEtapasOfrecida`).
  if (g?.area === 'CRUCE') return p.comidas || p.sesiones;
  return true;
}

/** De dónde viene un gráfico de la lista de «Empezar». */
export type OrigenDelCandidato = 'BANDEJA' | 'ENFOQUE' | 'SUGERIDO' | 'AGREGADO';

/** Un gráfico de la lista de «Empezar», con su origen y si tiene datos en el período. */
export interface CandidatoParaEmpezar extends OpcionDelSelector {
  readonly origen: OrigenDelCandidato;
  readonly conDatos: boolean;
  /** Solo los de la bandeja: la nota que escribió al marcarlo, si escribió una. Al empezar, es la explicación del hallazgo. */
  readonly nota?: string;
}

// ─── La bandeja «Para la revisión» al empezar el informe ────────────────────────────────────────────────────

/** El rótulo de lo que viene de la bandeja, en la lista de «Empezar». */
export const ROTULO_DE_LA_BANDEJA = 'Lo que marcaste para la revisión';

/** Un gráfico de la bandeja como opción de «Empezar», con su nota. */
export interface OpcionDeLaBandeja extends OpcionDelSelector {
  readonly nota: string;
}

/** Lo que guarda la bandeja de cada elegido (`ElegidoDeLaBandeja`), sin depender de React. */
interface ElegidoParaEmpezar {
  readonly chart: GraficoAdjuntable;
  readonly graph?: GraficoDelEnfoque;
  readonly titulo?: string;
  readonly note: string;
}

/**
 * Lo de la bandeja que puede empezar el informe, en su orden. Un hallazgo solo lleva gráficos de Analizar (el contrato
 * del informe): las piezas del Resumen (un código, sin `graph`) no entran, y se devuelven por su nombre para decirlo en
 * la pantalla (siguen yendo en la revisión sin informe).
 */
export function deLaBandeja(elegidos: readonly ElegidoParaEmpezar[]): { readonly opciones: OpcionDeLaBandeja[]; readonly queNoEntran: string[] } {
  const opciones: OpcionDeLaBandeja[] = [];
  const queNoEntran: string[] = [];
  for (const e of elegidos) {
    if (e.chart === GRAFICO_DE_ANALIZAR && e.graph) {
      opciones.push({ clave: claveDelGraficoAdjunto(e), graph: e.graph, titulo: e.titulo ?? 'Gráfico de Analizar', detalle: 'marcado para la revisión', nota: e.note });
    } else if (e.chart !== GRAFICO_DE_ANALIZAR) queNoEntran.push(NOMBRE_DEL_GRAFICO_DE_LA_REVISION[e.chart].titulo);
  }
  return { opciones, queNoEntran };
}

/** Lo que se dice de las piezas del Resumen que quedaron en la bandeja: no entran en el informe y, al registrar, se van. */
export function textoDeLoQueNoEntra(nombres: readonly string[]): string {
  const comillas = nombres.map((n) => `«${n}»`);
  const lista = comillas.length <= 1 ? (comillas[0] ?? '') : `${comillas.slice(0, -1).join(', ')} y ${comillas[comillas.length - 1]}`;
  const uno = nombres.length === 1;
  return `${lista}, que marcaste en el Resumen, ${uno ? 'no entra' : 'no entran'} en el informe: el informe lleva gráficos de Analizar. Para ${uno ? 'usarlo' : 'usarlos'}, hacé la revisión sin informe; al registrar esta, la bandeja se vacía.`;
}

/**
 * Los que vienen tildados al abrir «Empezar»: los de la bandeja, en su orden, hasta los hallazgos que quedan. Uno que ya
 * es un hallazgo del informe (se volvió a «Empezar», o se retomó el borrador) no se tilda: se sumaría dos veces.
 */
export function marcadosAlEmpezar(bandeja: readonly Pick<OpcionDelSelector, 'clave'>[], enElInforme: ReadonlySet<string>, lugar: number): Set<string> {
  return new Set(
    bandeja
      .filter((o) => !enElInforme.has(o.clave))
      .slice(0, Math.max(0, lugar))
      .map((o) => o.clave),
  );
}

/**
 * DL-245 · el orden de la lista de «Empezar» (pedido de Elián del 2026-12-14):
 * 0. **Lo que marcó «Para la revisión»** (la bandeja de esa persona y esa área), en el orden de la bandeja y con su nota:
 *    lo eligió él mientras miraba los gráficos, así que va primero y tildado (`marcadosAlEmpezar`). Antes, solo lo usaba
 *    la revisión sin informe y con informe se perdía.
 * 1. **Los del enfoque** que el profesional eligió para la persona, en su orden, tengan o no datos (los eligió él; los que
 *    no tienen lo dicen, pero no se mueven).
 * 2. **Los sugeridos del área con datos** en el período, sin repetir los del enfoque.
 * 3. **Los que sumó con «Agregar otros gráficos»**, que eligió a mano.
 * 4. **Al final, apagados, los sugeridos sin datos** en el período («Sin datos en este período»).
 * Ninguno se repite: el primero que lo trae se queda con él. Fuera de la bandeja, nada viene marcado (CA-01).
 */
export function candidatosParaEmpezar(
  delEnfoque: readonly OpcionDelSelector[],
  sugeridos: readonly OpcionDelSelector[],
  agregados: readonly OpcionDelSelector[],
  conDatos: (o: OpcionDelSelector) => boolean,
  bandeja: readonly OpcionDeLaBandeja[] = [],
): CandidatoParaEmpezar[] {
  const vistos = new Set<string>();
  const sumar = (o: OpcionDelSelector, origen: OrigenDelCandidato, datos: boolean): CandidatoParaEmpezar[] => {
    if (vistos.has(o.clave)) return [];
    vistos.add(o.clave);
    return [{ clave: o.clave, graph: o.graph, titulo: o.titulo, detalle: o.detalle, origen, conDatos: datos }];
  };
  const sugeridosConDatos = sugeridos.map((o) => ({ o, datos: conDatos(o) }));
  return [
    ...bandeja.flatMap((o) => sumar(o, 'BANDEJA', conDatos(o)).map((c) => (o.nota.trim() ? { ...c, nota: o.nota.trim() } : c))),
    ...delEnfoque.flatMap((o) => sumar(o, 'ENFOQUE', conDatos(o))),
    ...sugeridosConDatos.filter((x) => x.datos).flatMap((x) => sumar(x.o, 'SUGERIDO', true)),
    ...agregados.flatMap((o) => sumar(o, 'AGREGADO', conDatos(o))),
    ...sugeridosConDatos.filter((x) => !x.datos).flatMap((x) => sumar(x.o, 'SUGERIDO', false)),
  ];
}

/** Si un candidato va apagado: un sugerido sin datos. Lo que eligió el profesional (la bandeja, el enfoque, lo agregado) nunca. */
export const vaApagado = (c: Pick<CandidatoParaEmpezar, 'origen' | 'conDatos'>): boolean => c.origen === 'SUGERIDO' && !c.conDatos;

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
export function motivoDelArmado(graph: GraficoDelEnfoque, area: AreaDelSelector): string | null {
  if (graph.kind !== 'CUSTOM' || graph.series.length === 0 || vaEnLaRevision(graph, area)) return null;
  const otra = area === 'NUTRICION' ? 'ENTRENAMIENTO' : 'NUTRICION';
  return `Con series de ${NOMBRE_DEL_AREA[otra]} y ninguna de ${NOMBRE_DEL_AREA[area]}, va en una revisión de ${NOMBRE_DEL_AREA[otra]}. Para esta, sumá una serie de ${NOMBRE_DEL_AREA[area]}.`;
}

/** Por qué no se puede elegir la opción, o `null`: ya se llegó al tope, falta elegir o ya está elegida. */
export function motivoParaNoSumar(opcion: Pick<OpcionDelSelector, 'clave'> | null, elegidos: ReadonlySet<string>, tope: number): string | null {
  if (elegidos.size >= tope) return `Ya elegiste ${tope}: para sumar otro, sacá uno.`;
  if (!opcion) return 'Elegí un gráfico de la lista.';
  if (elegidos.has(opcion.clave)) return 'Ese gráfico ya está elegido.';
  return null;
}
