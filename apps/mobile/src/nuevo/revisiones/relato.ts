/**
 * Una revisión contada en partes, sin dibujo: qué decidió el profesional, qué vio en los registros de la persona, qué avanzó,
 * por qué lo decidió y cuándo es la próxima. Una idea por parte, como una presentación: nunca el informe entero de corrido.
 *
 * - **Todo sale de lo registrado:** la revisión, su informe si lo tiene y los registros propios. Lo que no está, no se dice.
 * - **Cada marca del profesional lleva su letra,** la misma en el aro, en el gráfico, en la presentación y en el PDF.
 * - **Sin juicios ni puntajes:** una cuenta lleva su base y nunca un porcentaje (REG-06-117 y 125).
 */
import {
  COPY_REVISIONES_PROPIAS,
  claveDelGraficoDelInforme,
  ETIQUETA_DE_RESULTADO,
  NOMBRE_DEL_GRAFICO_DE_LA_REVISION,
  nombreCortoDeMetrica,
  numero,
  serieDisponible,
  type GraficoDelEnfoque,
  type HallazgoLeido,
  type InformeParaLasSalidas,
  type Revision,
  type RevisionDeEntrenamiento,
} from '@be/domain';
import { diaYMes, fechaCorta, fechaLarga } from '../../formato';
import { cambiaElPlan } from '../../revision-en-tarjeta';
import { diasDelPeriodo, marcasDelPeriodo, type Periodo, type SerieGuardada } from './dibujo';

export type AreaDeLaRevision = 'NUTRICION' | 'ENTRENAMIENTO';
export type RevisionPropia = Revision | RevisionDeEntrenamiento;
export type ResultadoDeLaRevision = Revision['result'];

export interface Frase {
  readonly antes: string;
  readonly realce: string;
}

export const NOMBRE_DEL_AREA: Readonly<Record<AreaDeLaRevision, string>> = { NUTRICION: 'Nutrición', ENTRENAMIENTO: 'Entrenamiento' };

/** Lo que se decidió, en una frase para la persona. */
export const LO_QUE_DECIDIO: Readonly<Record<ResultadoDeLaRevision, Frase>> = {
  MAINTAIN: { antes: 'Tu plan', realce: 'sigue igual' },
  ADJUST: { antes: 'Tu plan', realce: 'se ajusta' },
  REPLACE: { antes: 'Viene', realce: 'un plan nuevo' },
  RESCHEDULE_REVIEW: { antes: 'La próxima,', realce: 'otro día' },
  CHANGE_OBJECTIVE: { antes: 'Cambia', realce: 'tu objetivo' },
  FINALIZE: { antes: 'Se cierra', realce: 'este seguimiento' },
};

export const POR_QUE: Readonly<Record<ResultadoDeLaRevision, Frase>> = {
  MAINTAIN: { antes: 'Por qué', realce: 'sigue igual' },
  ADJUST: { antes: 'Por qué', realce: 'se ajusta' },
  REPLACE: { antes: 'Por qué', realce: 'un plan nuevo' },
  RESCHEDULE_REVIEW: { antes: 'Por qué', realce: 'otro día' },
  CHANGE_OBJECTIVE: { antes: 'Por qué', realce: 'cambia' },
  FINALIZE: { antes: 'Por qué', realce: 'se cierra' },
};

// ─── Las partes ────────────────────────────────────────────────────────────────────────────

export type Parte =
  | { readonly tipo: 'decision' }
  | { readonly tipo: 'hallazgo'; readonly hallazgo: HallazgoLeido }
  /** Una revisión sin informe: lo que el profesional escribió que observó, con sus gráficos nombrados. */
  | { readonly tipo: 'observacion' }
  | { readonly tipo: 'avance' }
  | { readonly tipo: 'por-que' }
  | { readonly tipo: 'proxima' };

export const claveDeLaParte = (p: Parte): string => (p.tipo === 'hallazgo' ? `hallazgo-${p.hallazgo.number}` : p.tipo);

export function partesDeLaRevision(informe: InformeParaLasSalidas | null): Parte[] {
  const loQueVio: Parte[] = informe ? informe.findings.map((hallazgo) => ({ tipo: 'hallazgo', hallazgo })) : [{ tipo: 'observacion' }];
  const conAvance = informe !== null && avances(informe).length > 0;
  return [{ tipo: 'decision' }, ...loQueVio, ...(conAvance ? [{ tipo: 'avance' } as const] : []), { tipo: 'por-que' }, { tipo: 'proxima' }];
}

/** En qué parte se cuenta una letra: la del hallazgo que la tiene. */
export function parteDeLaLetra(partes: readonly Parte[], letra: string): number | null {
  const i = partes.findIndex((p) => p.tipo === 'hallazgo' && p.hallazgo.signals.some((s) => s.letter === letra));
  return i < 0 ? null : i;
}

/** Todas las marcas del informe con fecha, sobre el período que se revisó. */
export const marcasDelInforme = (informe: InformeParaLasSalidas | null, periodo: Periodo) => (informe ? marcasDelPeriodo(informe.findings.flatMap((h) => h.signals), periodo) : []);

// ─── El título de arriba ────────────────────────────────────────────────────────────────────

/** Lo que mide una letra del título de arriba, y lo que ocupan en esa fila volver, la ayuda y las novedades. */
const LETRA_DEL_TITULO = 8.9;
const BOTONES_DE_ARRIBA = 162;

/** «Entrenamiento, 1 ene». Si no entra, se va el área, que está en la primera parte: la fecha dice cuál de todas es y no se corta. */
export function tituloDeLaRevision(area: string, fecha: string, ancho: number): string {
  const entran = (ancho - BOTONES_DE_ARRIBA) / LETRA_DEL_TITULO;
  return [`${area}, ${fecha}`, `Revisión, ${fecha}`].find((t) => t.length <= entran) ?? fecha;
}

// ─── Lo que miró ───────────────────────────────────────────────────────────────────────────

/** Un número y su unidad no se separan al cambiar de renglón: «47,5 kg». Para los títulos que escribe el profesional. */
export const sinPartirLaMedida = (texto: string): string => texto.replace(/(\d) (?=(?:kg|g|mg|lb|cm|mm|kcal|ml|l|rep|reps|min|seg|%)(?![\p{L}\d]))/gu, '$1\u00a0');

/** Una fecha en medio de una frase: el día y su mes no se parten en dos renglones. */
const fechaJunta = (f: string): string => fechaCorta(f).replaceAll(' ', '\u00a0');

/** «Julieta Arce miró 31 días, del 9 nov al 9 dic.» De un solo día, «miró un día, el 14 dic.» */
export const loQueMiro = (r: Pick<RevisionPropia, 'author' | 'period'>): string => {
  const n = diasDelPeriodo(r.period);
  return `${r.author.displayName} miró ${n === 1 ? `un día, el ${fechaJunta(r.period.end)}` : `${n} días, del ${fechaJunta(r.period.start)} al ${fechaJunta(r.period.end)}`}.`;
};

/**
 * Cuántos días del período tienen algo registrado. En Nutrición, sobre todos los días; en Entrenamiento, sin esa base: no
 * todos los días se entrena. De un solo día no hay cuenta: se dice qué hay.
 */
export function diasConRegistro(area: AreaDeLaRevision, periodo: Periodo, dias: ReadonlySet<string>): { readonly cuenta: string | null; readonly texto: string } {
  const cuantos = [...dias].filter((d) => d >= periodo.start && d <= periodo.end).length;
  const n = diasDelPeriodo(periodo);
  if (n === 1) {
    if (area === 'NUTRICION') return { cuenta: null, texto: cuantos > 0 ? 'Ese día tiene comidas registradas' : 'Ese día no tiene comidas registradas' };
    return { cuenta: null, texto: cuantos > 0 ? 'Ese día tiene una sesión registrada' : 'Ese día no tiene una sesión registrada' };
  }
  if (area === 'NUTRICION') return { cuenta: `${cuantos} de ${n} días`, texto: 'con comidas registradas' };
  return { cuenta: String(cuantos), texto: cuantos === 1 ? 'día con una sesión registrada' : 'días con una sesión registrada' };
}

// ─── Lo que vio en cada gráfico ────────────────────────────────────────────────────────────

/** Una serie de un gráfico del hallazgo, lista para dibujarse sola. */
export interface VistaDelGrafico {
  readonly clave: string;
  /** El gráfico del que salió: el mismo para todas sus series. */
  readonly grafico: string;
  /** Lo que mide, entero: «Carga registrada en la última serie». */
  readonly nombre: string;
  /** Lo que mide, en una palabra: «Carga». */
  readonly corto: string;
  /** De qué es, si las series no lo dicen: «Sentadilla con barra». */
  readonly de: string | null;
  /** El ejercicio, cuando el título guardado no lo nombra: su nombre se busca en el catálogo. */
  readonly ejercicioId: string | null;
  /** De qué serie de la sesión sale el valor: la última o la que fijó el profesional. */
  readonly aclara: string | null;
  readonly serie: SerieGuardada;
  readonly periodo: Periodo;
}

const mayuscula = (t: string): string => t.charAt(0).toLocaleUpperCase('es-AR') + t.slice(1);
const enMinuscula = (t: string): string => t.toLocaleLowerCase('es-AR');

/**
 * De qué es un gráfico, sin repetir lo que ya dicen sus series: «Sentadilla · Carga, repeticiones y RIR» es «Sentadilla», y
 * «Calorías y proteínas» no agrega nada. Una pregunta («¿Cuántas calorías registró…?») se la hacía el profesional.
 */
function deQueEs(titulo: string, series: readonly string[]): string | null {
  const nombre = titulo.split(' · ')[0]!.trim();
  if (nombre === '' || nombre.startsWith('¿')) return null;
  return series.every((s) => enMinuscula(nombre).includes(enMinuscula(s))) ? null : nombre;
}

/** El nombre de cada serie en una palabra; si dos se llamarían igual, cada una con el suyo entero. */
function nombresCortos(series: readonly SerieGuardada[]): string[] {
  const cortos = series.map((s) => serieDisponible(s.metricId, s.unit)?.definicion.nombreCorto ?? mayuscula(s.label));
  return cortos.map((c, i) => (cortos.filter((otro) => otro === c).length > 1 && series[i]!.label ? mayuscula(series[i]!.label) : c));
}

/** Qué ejercicio y qué serie eligió el profesional para lo que se guardó, si los fijó. */
function loQueFijo(graph: GraficoDelEnfoque, metricId: string): { readonly ejercicioId: string | null; readonly serie: number | null } {
  const suyas = graph.kind === 'CUSTOM' ? graph.series.filter((s) => s.metricId === metricId) : graph.exercise?.kind === 'FIXED' ? [graph.exercise] : [];
  // Con la misma medida de dos ejercicios no se sabe de cuál es cada una: no se nombra ninguno.
  const [unica] = suyas.length === 1 ? suyas : [];
  return { ejercicioId: unica?.exerciseKey?.startsWith('e:') ? unica.exerciseKey.slice(2) : null, serie: unica?.setIndex ?? null };
}

/** De qué serie sale cada valor. Un informe de antes dice «en la serie» y no cuál: el número lo tiene el gráfico elegido. */
function deQueSerie(rotulo: string, fijada: number | null): string | null {
  if (/\ben la última serie\b/i.test(rotulo)) return 'En la última serie de cada sesión';
  const numero = /\ben la serie (\d+)\b/i.exec(rotulo)?.[1] ?? fijada;
  return numero === null ? null : `En la serie ${numero} de cada sesión`;
}

/** Las series que se guardaron para este hallazgo, en el orden en que las puso el profesional, y cuántos gráficos faltan. */
export function vistasDelHallazgo(informe: InformeParaLasSalidas, hallazgo: HallazgoLeido): { readonly vistas: readonly VistaDelGrafico[]; readonly sinValores: number } {
  if (hallazgo.evidence.kind !== 'CHARTS') return { vistas: [], sinValores: 0 };
  const guardados = informe.chartData?.charts ?? [];
  let sinValores = 0;
  const vistas = hallazgo.evidence.charts.flatMap(({ graph, availability }): VistaDelGrafico[] => {
    const clave = claveDelGraficoDelInforme(graph);
    const grafico = availability === 'AVAILABLE' ? guardados.find((g) => g.key === clave) : undefined;
    if (!grafico) {
      sinValores++;
      return [];
    }
    const cortos = nombresCortos(grafico.series);
    const de = deQueEs(grafico.title, cortos);
    return grafico.series.map((serie, i) => {
      const fijo = loQueFijo(graph, serie.metricId);
      const nombre = mayuscula(serie.label || cortos[i]!);
      return {
        clave: `${clave}|${serie.metricId}|${i}`,
        grafico: clave,
        nombre: fijo.serie !== null && /\ben la serie$/i.test(nombre) ? `${nombre} ${fijo.serie}` : nombre,
        corto: cortos[i]!,
        de,
        ejercicioId: de === null ? fijo.ejercicioId : null,
        aclara: deQueSerie(serie.label, fijo.serie),
        serie,
        periodo: grafico.period,
      };
    });
  });
  return { vistas, sinValores };
}

/** Si el nombre ya dice la unidad («RIR registrado»), no se repite al lado del número. */
export const unidadALaVista = (nombre: string, unidad: string): string => (unidad && nombre.toLocaleLowerCase('es-AR').split(/[^\p{L}\p{N}%/·]+/u).includes(unidad.toLocaleLowerCase('es-AR')) ? '' : unidad);

/** Una carga va con dos: con discos de 1,25, 46,25 kg no es 46,3. */
const DECIMALES_DE_LA_CARGA = 2;

/** Un valor con los decimales de su métrica: «1.850», «62,5», «46,25». */
export const valorEscrito = (serie: Pick<SerieGuardada, 'metricId' | 'unit'>, v: number): string =>
  numero(v, serie.metricId === 'entrenamiento.carga' ? DECIMALES_DE_LA_CARGA : (serieDisponible(serie.metricId, serie.unit)?.definicion.decimales ?? 1));

/** «Del 1 al 4 dic», «Del 28 nov al 4 dic» o «5 dic». */
export function tramoEscrito(desde: string, hasta: string): string {
  if (desde === hasta) return fechaCorta(desde);
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  return `Del ${mismoMes ? Number(desde.slice(8, 10)) : fechaCorta(desde)} al ${fechaCorta(hasta)}`;
}

/** Los gráficos que un profesional adjuntó a una revisión sin informe: su nombre, su período y su nota. */
export function graficosAdjuntos(r: Pick<RevisionPropia, 'attachedCharts'>): { readonly nombre: string; readonly periodo: string; readonly nota: string }[] {
  return (r.attachedCharts ?? []).map((g) => ({
    nombre: g.chart === 'ANALYSIS' ? (g.graph?.kind === 'CUSTOM' ? g.graph.title : 'Un gráfico de tu seguimiento') : (NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart]?.titulo ?? 'Un gráfico de tu seguimiento'),
    periodo: tramoEscrito(g.period.start, g.period.end),
    nota: g.note.trim(),
  }));
}

// ─── Lo que avanzó ─────────────────────────────────────────────────────────────────────────

export interface Avance {
  readonly clave: string;
  readonly nombre: string;
  readonly antes: number;
  readonly ahora: number;
  readonly unidad: string;
  readonly decimales: number;
  /** «−1,2 kg», «+5 kg». */
  readonly cambio: string;
  readonly desde: string | null;
  readonly hasta: string | null;
  readonly tipo: 'cuerpo' | 'fuerza' | 'constancia';
}

const conSigno = (d: number, unidad: string, decimales = 1): string => `${d > 0 ? '+' : d < 0 ? '−' : ''}${numero(Math.abs(d), decimales)}${unidad ? ` ${unidad}` : ''}`;

/** Lo que el profesional marcó para mostrar y va hacia el objetivo: lo demás no se ofrece como un avance (RD-05). */
export function avances(informe: InformeParaLasSalidas): Avance[] {
  const { physical, strength, consistency } = informe.progress;
  const salida: Avance[] = [];
  if (physical?.availability === 'AVAILABLE') {
    for (const m of physical.measures) {
      if (!m.achievement || !m.current || !m.compared || m.current.unit !== m.compared.unit) continue;
      salida.push({
        clave: `cuerpo-${m.key}`,
        nombre: nombreCortoDeMetrica(m.key),
        antes: m.compared.value,
        ahora: m.current.value,
        unidad: m.current.unit,
        decimales: 1,
        cambio: conSigno(m.current.value - m.compared.value, m.current.unit),
        desde: physical.comparedTake?.date ?? null,
        hasta: physical.currentTake?.date ?? null,
        tipo: 'cuerpo',
      });
    }
  }
  if (strength?.availability === 'AVAILABLE') {
    const valor = (s: NonNullable<(typeof strength.exercises)[number]['first']>): number | null => (strength.metric === 'LOAD' ? s.load : s.estimated1rm);
    const decimales = strength.metric === 'LOAD' ? DECIMALES_DE_LA_CARGA : 1;
    for (const e of strength.exercises) {
      if (!e.achievement || !e.first || !e.last || e.first.unit !== e.last.unit) continue;
      const antes = valor(e.first);
      const ahora = valor(e.last);
      if (antes === null || ahora === null) continue;
      salida.push({ clave: `fuerza-${e.exerciseId}`, nombre: e.name ?? 'Un ejercicio', antes, ahora, unidad: e.last.unit, decimales, cambio: conSigno(ahora - antes, e.last.unit, decimales), desde: e.first.date, hasta: e.last.date, tipo: 'fuerza' });
    }
  }
  // La constancia se compara solo si las dos bases son iguales: «12 de 14» contra «10 de 14».
  if (consistency?.availability === 'AVAILABLE' && consistency.achievement && consistency.previous && consistency.previous.base === consistency.base) {
    salida.push({
      clave: 'constancia',
      nombre: consistency.unit === 'SESSIONS' ? `Sesiones registradas, de ${consistency.base}` : `Días con registro, de ${consistency.base}`,
      antes: consistency.previous.count,
      ahora: consistency.count,
      unidad: '',
      decimales: 0,
      cambio: conSigno(consistency.count - consistency.previous.count, ''),
      desde: null,
      hasta: null,
      tipo: 'constancia',
    });
  }
  return salida;
}

/**
 * De qué serie sale cada número de la fuerza: es la de más carga, no la última que muestra el gráfico. Un máximo estimado se
 * dice siempre: nadie lo levantó. `null` si no hay un avance de fuerza.
 */
export function deDondeSaleLaFuerza(informe: InformeParaLasSalidas): string | null {
  if (!avances(informe).some((a) => a.tipo === 'fuerza')) return null;
  return informe.progress.strength?.metric === 'LOAD' ? 'En cada ejercicio, la serie de más carga de la primera y de la última sesión.' : 'En cada ejercicio, el máximo estimado (1RM) de la primera y de la última sesión.';
}

// ─── Qué cambia y cuándo es la próxima ─────────────────────────────────────────────────────

/** Qué pasa con el plan después de la revisión: si cambia, si ya se aplicó y desde cuándo. */
export function loQueCambia(r: Pick<RevisionPropia, 'result' | 'application'>, diaDe: (instante: string) => string): { readonly titulo: string; readonly estado: string | null; readonly pendiente: boolean } {
  const titulos: Readonly<Record<ResultadoDeLaRevision, string>> = {
    MAINTAIN: 'Tu plan sigue igual',
    ADJUST: 'Tu plan, ajustado',
    REPLACE: 'Un plan nuevo',
    RESCHEDULE_REVIEW: 'Tu plan sigue igual',
    CHANGE_OBJECTIVE: 'Un objetivo nuevo',
    FINALIZE: 'Se cierra este seguimiento',
  };
  const titulo = titulos[r.result];
  if (!cambiaElPlan(r.result)) return { titulo, estado: null, pendiente: false };
  return r.application ? { titulo, estado: `Se aplicó el ${diaDe(r.application.appliedAt)}`, pendiente: false } : { titulo, estado: 'Todavía no se aplicó', pendiente: true };
}

/**
 * Lo que significa el resultado, hoy. Los textos de `ADJUST` y `REPLACE` anuncian lo que el profesional va a hacer: una vez aplicado, se
 * dice en pasado. No dice que ese plan sea el de ahora, porque después pudo venir otro.
 */
export function queSignificaHoy(r: Pick<RevisionPropia, 'result' | 'application'>): string {
  if (r.application && r.result === 'ADJUST') return 'Tu profesional ajustó tu plan y ya lo aplicó.';
  if (r.application && r.result === 'REPLACE') return 'Tu profesional preparó un plan nuevo y ya lo aplicó.';
  return COPY_REVISIONES_PROPIAS.queSignifica[r.result];
}

const enDias = (f: string): number => Math.round(Date.parse(`${f}T00:00:00Z`) / 86_400_000);

export interface ProximaRevision {
  readonly fecha: string;
  /** Cuántos días faltan desde hoy; negativo si ya pasó. */
  readonly faltan: number;
  readonly frase: Frase;
  readonly nota: string;
}

/** La próxima revisión, si se acordó una fecha. Que haya pasado no es una falta de la persona: se dice cuándo estaba prevista. */
export function proximaRevision(r: Pick<RevisionPropia, 'nextAction' | 'result'>, hoy: string): ProximaRevision | null {
  const fecha = r.nextAction.nextReviewAt;
  if (!fecha || r.result === 'FINALIZE') return null;
  const faltan = enDias(fecha) - enDias(hoy);
  const dia = fechaLarga(fecha).toLocaleLowerCase('es-AR');
  if (faltan < 0) return { fecha, faltan, frase: { antes: 'Estaba prevista', realce: `para el ${diaYMes(fecha)}` }, nota: `Era el ${dia}.` };
  return {
    fecha,
    faltan,
    frase: faltan === 0 ? { antes: 'La próxima', realce: 'es hoy' } : faltan === 1 ? { antes: 'La próxima', realce: 'es mañana' } : { antes: 'La próxima,', realce: `el ${diaYMes(fecha)}` },
    nota: faltan === 0 ? 'Es hoy.' : `Es el ${dia}. ${faltan === 1 ? 'Falta un día.' : `Faltan ${faltan} días.`}`,
  };
}

// ─── La lista ──────────────────────────────────────────────────────────────────────────────

export interface EnLaLista {
  readonly area: AreaDeLaRevision;
  readonly r: RevisionPropia;
}

/** Las de las dos áreas juntas, de la más nueva a la más vieja. */
export const porFecha = (lista: readonly EnLaLista[]): EnLaLista[] => [...lista].sort((a, b) => (a.r.recordedAt < b.r.recordedAt ? 1 : a.r.recordedAt > b.r.recordedAt ? -1 : 0));

export interface LoQueViene {
  readonly area: AreaDeLaRevision;
  readonly profesional: string;
  readonly fecha: string;
  readonly faltan: number;
}

/** De cada área, la fecha que se acordó en la última revisión: una anterior ya quedó resuelta por la que siguió. */
export function loQueViene(lista: readonly EnLaLista[], hoy: string): LoQueViene[] {
  const salida: LoQueViene[] = [];
  for (const area of ['NUTRICION', 'ENTRENAMIENTO'] as const) {
    const ultima = porFecha(lista.filter((x) => x.area === area))[0];
    const proxima = ultima ? proximaRevision(ultima.r, hoy) : null;
    if (ultima && proxima) salida.push({ area, profesional: ultima.r.author.displayName, fecha: proxima.fecha, faltan: proxima.faltan });
  }
  return salida.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
}

/** Cuándo es, para el renglón: «en 5 días», «hoy», «estaba prevista». */
export const cuandoEs = (faltan: number): string => (faltan < 0 ? 'estaba prevista' : faltan === 0 ? 'hoy' : faltan === 1 ? 'mañana' : `en ${faltan} días`);

/** Lo que dice el lector de pantalla de la primera parte. */
export const decisionParaLeer = (r: Pick<RevisionPropia, 'result'>): string => ETIQUETA_DE_RESULTADO[r.result];
