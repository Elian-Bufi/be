/**
 * Preparar una revisión: qué se va escribiendo, qué le falta para registrarla y qué se manda. Sin React ni red
 * (`test/nuevo-revisiones-mesa.test.mjs`).
 * - **Cada cosa que se ve es un hallazgo** de los que ya guarda BE (`informe-de-revision.ts`): qué se vio, contado para la persona, con
 *   su gráfico y el tramo que se marcó. Así el informe y la presentación salen de lo mismo.
 * - **Nada viene marcado ni decidido.** BE propone el período, y se dice de dónde sale.
 * - **Lo que no entra en el borrador de BE** (los registros marcados y el objetivo nuevo) queda en la pestaña, y «sin fecha» se vuelve a
 *   elegir.
 */
import {
  claveDelGraficoAdjunto,
  conLetras,
  DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO,
  diasEntreFechas,
  graficosDelInformeComoAdjuntos,
  informeComoTexto,
  informeParaGuardar,
  areaDelGraficoDeAnalizar,
  LARGO_DEL_TITULO_DEL_HALLAZGO,
  MAXIMO_DE_GRAFICOS_ALINEADOS,
  MAXIMO_DE_HALLAZGOS,
  RECAP_POR_DEFECTO,
  sumarDias,
  type ConfiguracionDelRecap,
  type DecisionDelBorrador,
  type GraficoAdjunto,
  type GraficoDelEnfoque,
  type Hallazgo,
  type InformeDeRevision,
  type InstantaneaDeLosGraficos,
  type RegistrarRevisionDeEntrenamientoRequest,
  type RegistrarRevisionRequest,
  type Senal,
} from '@be/domain';
import { DIAS_DE_UNA_REVISION, periodoPreparado } from '../../../../../pro/advisees/periodo-de-la-revision';
import { conIdLocal, idLocalDe, mover, reponerEnSuLugar, type ConIdLocal } from '../../../../../pro/advisees/informe/armado-reglas';
import type { ElegidoDeLaBandeja } from '../../../../../pro/advisees/resumen-del-area/bandeja';
import { fechaQueResulta, loQueFalta as loQueFaltaDeLaFecha, NADA_ELEGIDO, sePregunta, type EleccionDeLaProxima } from '../../../../../../lib/cuando-la-revisas';
import type { AreaConRevision, Resultado, RevisionHecha } from '../lectura';
import { delAl, elDiaLargo, type Tramo } from '../tiempo';
import { SIN_OBJETIVO_NUEVO, type ObjetivoEscrito } from './objetivo';

/** Cómo se llama cada área en el informe y en «Para la revisión». */
export const EN_EL_INFORME: Readonly<Record<AreaConRevision, 'nutrition' | 'training'>> = { nutricion: 'nutrition', entrenamiento: 'training' };
export const EN_LA_BANDEJA = { nutricion: 'NUTRICION', entrenamiento: 'ENTRENAMIENTO' } as const satisfies Record<AreaConRevision, string>;

// ─── Lo que se va escribiendo ─────────────────────────────────────────────────────────────────

/** Algo que se vio, con un identificador de esta pantalla: no cambia al moverlo ni al deshacer, y no viaja. */
export type Visto = ConIdLocal<Hallazgo>;
/** El objetivo que se cambia al decidir «Cambiar el objetivo», ya listo para mandar. Cada área tiene el suyo. */
export type ObjetivoNuevo = NonNullable<RegistrarRevisionRequest['nextAction']['objective']> | NonNullable<RegistrarRevisionDeEntrenamientoRequest['nextAction']['objective']>;
export type CuerpoDelRegistro = RegistrarRevisionRequest | RegistrarRevisionDeEntrenamientoRequest;

export interface LoEscrito {
  readonly periodo: Tramo;
  readonly vistos: readonly Visto[];
  readonly recap: ConfiguracionDelRecap;
  readonly resultado: Resultado | null;
  readonly porQue: string;
  /** Qué cambia; al cerrar el seguimiento, con qué se cierra. */
  readonly sigue: string;
  readonly cuando: EleccionDeLaProxima;
  /** Los registros que se marcaron como mirados, por su identificador. No entran en el borrador de BE. */
  readonly marcados: ReadonlySet<string>;
  /** Lo que se escribe al cambiar el objetivo. Tampoco entra en el borrador de BE. */
  readonly objetivo: ObjetivoEscrito;
}
/** Lo que BE no guarda en el borrador: queda en la pestaña, y sigue ahí aunque el borrador se vuelva a leer. */
export type DeEstaPestana = Pick<LoEscrito, 'marcados' | 'objetivo'>;
export const deEstaPestana = (e: DeEstaPestana | null): DeEstaPestana => ({ marcados: e?.marcados ?? new Set(), objetivo: e?.objetivo ?? SIN_OBJETIVO_NUEVO });
/** Si al recargar la página se perdería algo que se escribió o se marcó, aunque el borrador esté guardado. */
export const quedaSoloAca = (e: LoEscrito): boolean => e.marcados.size > 0 || (e.resultado === 'CHANGE_OBJECTIVE' && Object.values(e.objetivo).some((v) => v !== null && v !== ''));
export const enBlanco = (periodo: Tramo): LoEscrito => ({ periodo, vistos: [], recap: RECAP_POR_DEFECTO, resultado: null, porQue: '', sigue: '', cuando: NADA_ELEGIDO, ...deEstaPestana(null) });

// ─── El período ───────────────────────────────────────────────────────────────────────────────

/** Desde la última revisión de esa área hasta hoy. Sin ninguna, desde que empezó. Nunca más de lo que entra en una revisión. */
export function periodoDeEntrada(revisiones: readonly Pick<RevisionHecha, 'instante'>[], comienzo: string | null, hoy: string): Tramo {
  const preparado = periodoPreparado(revisiones.map((r) => ({ recordedAt: r.instante })), hoy);
  if (preparado) return { desde: preparado.desde, hasta: preparado.hasta };
  const minimo = sumarDias(hoy, 1 - DIAS_DE_UNA_REVISION);
  return { desde: comienzo === null || comienzo > hoy ? sumarDias(hoy, -27) : comienzo < minimo ? minimo : comienzo, hasta: hoy };
}
/** «del 14 de diciembre a hoy», «del 9 al 14 de diciembre». */
export function elPeriodoEnPalabras({ desde, hasta }: Tramo, hoy: string): string {
  if (hasta === hoy) return desde === hoy ? 'de hoy' : `del ${elDiaLargo(desde, hoy)} a hoy`;
  if (desde === hasta) return `del ${elDiaLargo(desde, hoy)}`;
  // Del mismo mes, el mes se dice una sola vez; del mismo año, el año también.
  return `del ${desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8)) : elDiaLargo(desde, desde.slice(0, 4) === hasta.slice(0, 4) ? desde : hoy)} al ${elDiaLargo(hasta, hoy)}`;
}
/** Por qué un período no sirve; `null`, sirve. */
export function porQueNoEsUnPeriodo({ desde, hasta }: Tramo, hoy: string): string | null {
  if (!desde || !hasta) return 'Elegí las dos fechas.';
  if (desde > hasta) return 'Termina antes de empezar.';
  if (hasta > hoy) return 'No puede terminar después de hoy.';
  return diasEntreFechas(desde, hasta) + 1 > DIAS_DE_UNA_REVISION ? `Una revisión mira hasta ${DIAS_DE_UNA_REVISION} días.` : null;
}

// ─── Lo que se vio ────────────────────────────────────────────────────────────────────────────

export const HASTA_CUANTOS = MAXIMO_DE_HALLAZGOS;
/** Un tramo marcado, como señal: un día solo es un punto. */
export const laSenal = ({ desde, hasta }: Tramo, nombre: string | null = null): Senal => (desde === hasta ? { kind: 'POINT', at: { kind: 'DAY', date: desde }, label: nombre } : { kind: 'RANGE', start: desde, end: hasta, label: nombre });
/** Los días de una señal; `null` si no es de días (una toma, una sesión). */
export const losDiasDe = (s: Senal): Tramo | null => (s.kind === 'RANGE' ? { desde: s.start, hasta: s.end } : s.at.kind === 'DAY' ? { desde: s.at.date, hasta: s.at.date } : null);

/** Si un tramo es más largo que lo que muestra un gráfico de la revisión: BE no lo acepta. */
export const noEntraEnUnGrafico = ({ desde, hasta }: Tramo): boolean => diasEntreFechas(desde, hasta) + 1 > DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO;

/** Los días que muestra el gráfico: los de la revisión, estirados hasta donde llegue lo marcado. */
export function losDiasDelGrafico(revision: Tramo, marcados: readonly Tramo[]): { start: string; end: string } {
  const desde = [revision.desde, ...marcados.map((t) => t.desde)].sort()[0] as string;
  const hasta = [revision.hasta, ...marcados.map((t) => t.hasta)].sort().at(-1) as string;
  const entran = DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO - 1;
  if (diasEntreFechas(desde, hasta) <= entran) return { start: desde, end: hasta };
  // Un gráfico tiene un tope de días: si no entra todo, manda lo que se marcó, hasta su último día.
  const ultimo = marcados.map((t) => t.hasta).sort().at(-1) ?? hasta;
  const inicio = [desde, sumarDias(ultimo, -entran)].sort()[1] as string;
  const fin = sumarDias(inicio, entran);
  return { start: inicio, end: fin < hasta ? fin : hasta };
}
const unVisto = (titulo: string, explicacion: string, graficos: readonly GraficoDelEnfoque[], periodo: { start: string; end: string }, senales: readonly Senal[]): Visto =>
  conIdLocal<Hallazgo>({ title: titulo, explanation: explicacion, evidence: { kind: 'CHARTS', charts: graficos.slice(0, MAXIMO_DE_GRAFICOS_ALINEADOS), period: periodo }, signals: [...senales] });
/** Lo que se marcó en un gráfico, para escribir qué se vio. Sin tramo, el período entero. */
export const vistoEn = (graficos: readonly GraficoDelEnfoque[], revision: Tramo, tramo: Tramo | null): Visto => unVisto('', '', graficos, losDiasDelGrafico(revision, tramo ? [tramo] : []), tramo ? [laSenal(tramo)] : []);

const enSenales = (senales: readonly Senal[]): Tramo[] => senales.flatMap((s) => losDiasDe(s) ?? []);
/** Con otras señales, el gráfico muestra lo que haga falta. */
export function conSenales(v: Visto, revision: Tramo, senales: readonly Senal[]): Visto {
  return { ...v, signals: [...senales], evidence: v.evidence?.kind === 'CHARTS' ? { ...v.evidence, period: losDiasDelGrafico(revision, enSenales(senales)) } : v.evidence };
}
export function conGraficos(v: Visto, graficos: readonly GraficoDelEnfoque[]): Visto {
  return v.evidence?.kind === 'CHARTS' && graficos.length > 0 ? { ...v, evidence: { ...v.evidence, charts: graficos.slice(0, MAXIMO_DE_GRAFICOS_ALINEADOS) } } : v;
}
export const losGraficosDe = (v: Pick<Hallazgo, 'evidence'>): readonly GraficoDelEnfoque[] => (v.evidence?.kind === 'CHARTS' ? v.evidence.charts : []);
export const claveDelGrafico = (graph: GraficoDelEnfoque): string => claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph });

/**
 * Cambia la lista de lo que se vio. El resumen en imágenes nombra algunos por su número: al sacar o mover uno, cada nombre sigue al suyo,
 * y el que ya no está se va. Sin eso BE no deja guardar.
 */
export function conVistos(e: LoEscrito, vistos: readonly Visto[]): LoEscrito {
  const items = e.recap.items.flatMap((x) => {
    const era = e.vistos[x.finding - 1];
    const ahora = era ? vistos.findIndex((v) => idLocalDe(v) === idLocalDe(era)) : -1;
    return ahora < 0 ? [] : [{ ...x, finding: ahora + 1 }];
  });
  return { ...e, vistos, recap: { ...e.recap, items } };
}
export const sumarVisto = (e: LoEscrito, v: Visto): LoEscrito => (e.vistos.length >= HASTA_CUANTOS ? e : conVistos(e, [...e.vistos, v]));
export const cambiarVisto = (e: LoEscrito, id: string, cambio: (v: Visto) => Visto): LoEscrito => conVistos(e, e.vistos.map((v) => (idLocalDe(v) === id ? cambio(v) : v)));
export const sacarVisto = (e: LoEscrito, id: string): LoEscrito => conVistos(e, e.vistos.filter((v) => idLocalDe(v) !== id));
export const reponerVisto = (e: LoEscrito, v: Visto, donde: number): LoEscrito => (e.vistos.length >= HASTA_CUANTOS ? e : conVistos(e, reponerEnSuLugar(e.vistos, v, donde)));
export const moverVisto = (e: LoEscrito, id: string, paso: -1 | 1): LoEscrito => {
  const i = e.vistos.findIndex((v) => idLocalDe(v) === id);
  return conVistos(e, mover(e.vistos, i, i + paso));
};

/** Con otro período, lo que se marcó sigue: el gráfico de cada cosa se vuelve a acomodar. */
export function conPeriodo(e: LoEscrito, periodo: Tramo): LoEscrito {
  return { ...e, periodo, vistos: e.vistos.map((v) => (v.evidence?.kind === 'CHARTS' ? { ...v, evidence: { ...v.evidence, period: losDiasDelGrafico(periodo, enSenales(v.signals)) } } : v)) };
}

/** Cada señal con su letra (A, B, C…) en toda la revisión: la que después nombra el informe. */
export interface Marcado {
  readonly letra: string;
  readonly visto: string;
  readonly dias: Tramo;
  readonly graficos: readonly GraficoDelEnfoque[];
}
export const loMarcado = (vistos: readonly Visto[]): Marcado[] =>
  conLetras(vistos).flatMap((h, i) =>
    h.signals.flatMap((s) => {
      const dias = losDiasDe(s);
      return dias ? [{ letra: s.letter, visto: idLocalDe(vistos[i] as Visto), dias, graficos: losGraficosDe(h) }] : [];
    }),
  );
export const lasLetrasDe = (vistos: readonly Visto[], i: number): string[] => conLetras(vistos)[i]?.signals.map((s) => s.letter) ?? [];

/** Lo que se marcó «Para la revisión» en la ficha entra solo, con su frase. Lo que no es un gráfico de estos queda donde estaba. */
export function deLoMarcadoEnLaFicha(elegidos: readonly ElegidoDeLaBandeja[], e: LoEscrito): { readonly escrito: LoEscrito; readonly entraron: readonly ElegidoDeLaBandeja[] } {
  const entraron: ElegidoDeLaBandeja[] = [];
  let escrito = e;
  for (const x of elegidos) {
    if (!x.graph || escrito.vistos.length >= HASTA_CUANTOS) continue;
    const frase = x.note.trim();
    const cabe = frase.length <= LARGO_DEL_TITULO_DEL_HALLAZGO;
    escrito = sumarVisto(escrito, unVisto(cabe ? frase : '', cabe ? '' : frase, [x.graph], x.period, []));
    entraron.push(x);
  }
  return { escrito, entraron };
}

// ─── El borrador que guarda BE ────────────────────────────────────────────────────────────────

export interface BorradorLeido {
  readonly period: { readonly start: string; readonly end: string };
  readonly report: { readonly findings: readonly Hallazgo[]; readonly recap: ConfiguracionDelRecap };
  readonly decision: DecisionDelBorrador | null;
}
export interface CuerpoDelBorrador {
  readonly period: { readonly start: string; readonly end: string };
  readonly report: InformeDeRevision;
  readonly decision: DecisionDelBorrador;
}
const enInforme = (e: LoEscrito): InformeDeRevision => informeParaGuardar({ findings: [...e.vistos], recap: e.recap });
export const laFecha = (e: Pick<LoEscrito, 'cuando' | 'resultado'>, hoy: string): string | null => (e.resultado !== null && !sePregunta(e.resultado) ? null : (fechaQueResulta(e.cuando, hoy) ?? null));
export const paraGuardar = (e: LoEscrito, hoy: string): CuerpoDelBorrador => ({
  period: { start: e.periodo.desde, end: e.periodo.hasta },
  report: enInforme(e),
  decision: { result: e.resultado, rationale: e.porQue, nextAction: { description: e.sigue, nextReviewAt: laFecha(e, hoy) } },
});
export function deLoGuardado(b: BorradorLeido, antes: DeEstaPestana | null = null): LoEscrito {
  const fecha = b.decision?.nextAction.nextReviewAt ?? null;
  return {
    periodo: { desde: b.period.start, hasta: b.period.end },
    vistos: b.report.findings.map((h) => conIdLocal<Hallazgo>({ ...h })),
    recap: b.report.recap,
    resultado: b.decision?.result ?? null,
    porQue: b.decision?.rationale ?? '',
    sigue: b.decision?.nextAction.description ?? '',
    cuando: fecha ? { tipo: 'FECHA', fecha } : NADA_ELEGIDO,
    ...deEstaPestana(antes),
  };
}
/** Lo mismo escrito de la misma manera, venga de la pantalla o de BE, que devuelve cada dato en otro orden. */
export const huella = (cuerpo: CuerpoDelBorrador): string => JSON.stringify(enOrden(cuerpo));
const enOrden = (x: unknown): unknown =>
  Array.isArray(x) ? x.map(enOrden) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, enOrden(v)])) : x;
/** Si hay algo escrito, más allá del período que propone BE. */
export const hayAlgo = (e: LoEscrito): boolean => e.vistos.length > 0 || e.resultado !== null || e.porQue.trim() !== '' || e.sigue.trim() !== '' || e.cuando.tipo !== 'NADA' || e.marcados.size > 0;
/** «2 cosas que viste, y Ajustar»: lo que tiene un borrador, en una línea. */
export function enPocasPalabras(e: LoEscrito, nombreDe: (r: Resultado) => string): string {
  const vistos = e.vistos.length === 0 ? 'nada de lo que se vio' : e.vistos.length === 1 ? '1 cosa que se vio' : `${e.vistos.length} cosas que se vieron`;
  return `${vistos}, ${e.resultado ? `y «${nombreDe(e.resultado)}»` : 'sin decidir'}`;
}

// ─── Lo que falta ─────────────────────────────────────────────────────────────────────────────

export interface LoQueFalta {
  /** El `id` del lugar adonde se lleva. */
  readonly lugar: string;
  readonly texto: string;
}
export const LUGAR = { vistos: 'mesa-lo-que-viste', resultado: 'mesa-que-decidis', porQue: 'mesa-por-que', sigue: 'mesa-que-cambia', cuando: 'mesa-cuando', registros: 'mesa-registros' } as const;
export const lugarDelVisto = (id: string, cual: 'titulo' | 'explicacion' | 'evidencia'): string => `mesa-${id}-${cual}`;

/**
 * En el orden de la pantalla. `conInforme` en falso, la API pide al menos un registro marcado; `delObjetivo`, lo que le falta al objetivo
 * nuevo (`objetivo.ts`), que cuenta solo si se decidió cambiarlo. `porQueYaNoEsta`, si una toma o una foto elegida hoy no está.
 */
export function loQueFalta(e: LoEscrito, { conInforme, delObjetivo, hoy, porQueYaNoEsta }: { readonly conInforme: boolean; readonly delObjetivo: readonly LoQueFalta[]; readonly hoy: string; readonly porQueYaNoEsta?: (v: Visto) => string | null }): LoQueFalta[] {
  const falta: LoQueFalta[] = [];
  const una = (n: number): string => (e.vistos.length === 1 ? 'lo que viste' : `la ${n}`);
  if (e.vistos.length === 0) falta.push({ lugar: LUGAR.vistos, texto: 'Contá al menos una cosa que viste.' });
  e.vistos.forEach((v, i) => {
    const id = idLocalDe(v);
    const noEsta = porQueYaNoEsta?.(v) ?? null;
    if (noEsta) falta.push({ lugar: lugarDelVisto(id, 'evidencia'), texto: noEsta });
    if (v.title.trim() === '') falta.push({ lugar: lugarDelVisto(id, 'titulo'), texto: e.vistos.length === 1 ? 'Falta qué viste.' : `Falta qué viste en ${una(i + 1)}.` });
    if (v.explanation.trim() === '') falta.push({ lugar: lugarDelVisto(id, 'explicacion'), texto: `Falta contar ${una(i + 1)}.` });
    if (v.evidence === null) falta.push({ lugar: lugarDelVisto(id, 'titulo'), texto: e.vistos.length === 1 ? 'Lo que viste no tiene dónde mirar: sacalo y volvé a marcarlo.' : `La ${i + 1} no tiene dónde mirar: sacala y volvé a marcarla.` });
  });
  if (!conInforme && e.marcados.size === 0) falta.push({ lugar: LUGAR.registros, texto: 'Marcá al menos un registro de los que miraste.' });
  if (e.resultado === null) falta.push({ lugar: LUGAR.resultado, texto: 'Elegí qué decidís.' });
  if (e.resultado === 'CHANGE_OBJECTIVE') falta.push(...delObjetivo);
  if (e.porQue.trim() === '') falta.push({ lugar: LUGAR.porQue, texto: 'Falta por qué lo decidís.' });
  if (e.sigue.trim() === '') falta.push({ lugar: LUGAR.sigue, texto: e.resultado === 'FINALIZE' ? 'Falta con qué se cierra.' : 'Falta qué sigue ahora.' });
  if (e.resultado !== null && sePregunta(e.resultado)) {
    const texto = loQueFaltaDeLaFecha(e.cuando, hoy, e.resultado);
    if (texto) falta.push({ lugar: LUGAR.cuando, texto });
  }
  return falta;
}

// ─── Lo que se registra ───────────────────────────────────────────────────────────────────────

/** Sin el informe, los gráficos van adjuntos: cada uno una vez, y solo los de esta área o de las dos. */
function adjuntos(informe: InformeDeRevision, area: AreaConRevision): GraficoAdjunto[] {
  const vistos = new Set<string>();
  return graficosDelInformeComoAdjuntos(informe).filter((g) => {
    const clave = claveDelGraficoAdjunto(g);
    const suya = !g.graph || (areaDelGraficoDeAnalizar(g.graph) ?? EN_LA_BANDEJA[area]) === EN_LA_BANDEJA[area];
    if (vistos.has(clave) || !suya) return false;
    vistos.add(clave);
    return true;
  });
}

/** Lo que se manda, entero. Un intento que quedó sin respuesta repite este mismo, y no uno nuevo. */
export function cuerpoDelRegistro(
  e: LoEscrito & { readonly resultado: Resultado },
  {
    area,
    zona,
    hoy,
    conInforme,
    registros,
    objetivo,
    instantanea,
  }: {
    readonly area: AreaConRevision;
    readonly zona: string;
    readonly hoy: string;
    readonly conInforme: boolean;
    readonly registros: RegistrarRevisionRequest['evidenceReferences'];
    readonly objetivo: ObjetivoNuevo | null;
    /** Lo que muestran hoy sus gráficos: el informe queda con lo que se vio, aunque después se corrija un registro. */
    readonly instantanea: InstantaneaDeLosGraficos | null;
  },
): CuerpoDelRegistro {
  const informe = enInforme(e);
  const fecha = laFecha(e, hoy);
  const graficos = conInforme ? [] : adjuntos(informe, area);
  return {
    period: { start: e.periodo.desde, end: e.periodo.hasta, timeZone: zona },
    evidenceReferences: [...registros],
    interpretation: conInforme ? '' : informeComoTexto(informe),
    result: e.resultado,
    rationale: e.porQue.trim(),
    nextAction: { description: e.sigue.trim(), ...(fecha ? { nextReviewAt: fecha } : {}), ...(e.resultado === 'CHANGE_OBJECTIVE' && objetivo ? { objective: objetivo } : {}) },
    ...(conInforme ? { report: informe, ...(instantanea ? { reportChartData: instantanea } : {}) } : graficos.length > 0 ? { attachedCharts: graficos } : {}),
  } as CuerpoDelRegistro;
}

/** «A, del 9 dic al 14 dic»; sin señal, el período. */
export const deCuando = (v: Pick<Hallazgo, 'signals' | 'evidence'>, hoy: string): string => {
  const dias = enSenales(v.signals);
  if (dias.length > 0) return dias.map((t) => delAl(t.desde, t.hasta, hoy)).join(' · ');
  return v.evidence?.kind === 'CHARTS' ? delAl(v.evidence.period.start, v.evidence.period.end, hoy) : '';
};
