/**
 * El Resumen de Entrenamiento para quien entrena (Dirección, 1/12: «hay que colocar las herramientas donde las requiere el
 * profesional»). Un entrenador no decide con «hizo 3 sesiones»: mira si progresan los ejercicios, lo indicado frente a lo
 * registrado, lo que contó la persona, cuánto duraron las sesiones y las series por músculo. Todo sale de lo que el Resumen
 * ya lee (API-TRN-21 de 28 días) y de pocas lecturas más, dichas en `resumen.tsx`; acá está solo la aritmética, sin React
 * ni red, para probarla con sus bordes (`apps/web/test/resumen-del-entrenador.test.mjs`).
 *
 * Reglas que valen para todo el archivo:
 * - **El día es el civil de la ejecución** (`date`, que la API calcula en la zona de la persona). Nunca se corta el instante
 *   UTC: una sesión de las 23:30 en Argentina ya es del día siguiente en UTC.
 * - **El registro que rige** es la corrección vigente o el original (`registroVigente`, por `effectiveView`); una cadena de
 *   correcciones que no se resuelve no aporta nada.
 * - **El calentamiento no cuenta** (`registradasEfectivas`, DL-178), ni en las series, ni en la mejor serie, ni en el 1RM.
 * - **Lo dudoso no entra en ninguna cuenta y se dice cuánto quedó afuera** (Dirección, 18/11): una serie con 0 repeticiones
 *   o con una carga que nadie levanta, una sesión de más de 4 h, un descanso de más de 10 min.
 * - **Sin datos no es cero:** lo que no tiene registro es `null` y se dice; nunca «0 series» por no saber.
 * - **Lado a lado, sin restar lo indicado de lo registrado** y sin calificar a la persona. La diferencia de una semana a la
 *   otra del mismo ejercicio sí se dice, en su unidad («+5 kg»), nunca en %.
 * - Este archivo solo importa '@be/domain': la prueba lo carga tal cual con Node.
 */
import {
  COPY_NOTACION_DEL_ESFUERZO,
  distribucionPorMusculo,
  fechaCivil,
  fechasDeLasFases,
  fechasPrevistas,
  numero,
  ordenDeZona,
  registradasEfectivas,
  registroVigente,
  RIR_MAXIMO_DE_LA_ESTIMACION,
  sumarDias,
  textoDelEsfuerzo,
  TOPE_DE_LA_ESTIMACION,
  valorDeEpleyALaVista,
  ventanasDeLasSesiones,
  type AgendaDeEntrenamiento,
  type EjecucionDeEntrenamiento,
  type FaseParaPlanificar,
  type NotacionDelEsfuerzo,
  type ObjetivosDeLaVersion,
  type PlanificacionDelPlan,
  type SerieEjecutadaApi,
} from '@be/domain';

type Unidad = 'kg' | 'lb';
interface Carga {
  readonly value: number;
  readonly unit: Unidad;
}

/** Un tramo de días civiles, los dos extremos incluidos. */
export interface Tramo {
  readonly desde: string;
  readonly hasta: string;
}

const enTramo = (fecha: string, t: Tramo): boolean => fecha >= t.desde && fecha <= t.hasta;

/** La mediana: con datos sueltos que pueden tener un extremo, la media se corre y la mediana no (Dirección, 18/11). */
export function mediana(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

// ─── Lo dudoso ────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Los límites de lo creíble (Dirección, 18/11). No corrigen nada: lo que pasa el límite queda afuera de las cuentas y se
 * dice cuánto. La carga máxima es la de una serie de una persona, no un récord: más que eso es un error de tipeo (800 en
 * lugar de 80).
 */
export const LIMITES_CREIBLES = {
  cargaMaxima: { kg: 500, lb: 1100 } as Readonly<Record<Unidad, number>>,
  descansoMaximoMs: 10 * 60 * 1000,
  sesionMaximaMinutos: 4 * 60,
} as const;

/** Si una serie registrada es dudosa: 0 repeticiones escritas o una carga fuera de lo creíble. */
export function esSerieDudosa(s: Pick<SerieEjecutadaApi, 'completedRepetitions' | 'load'>): boolean {
  if (s.completedRepetitions === 0) return true;
  return s.load !== null && s.load.value > LIMITES_CREIBLES.cargaMaxima[s.load.unit];
}

// ─── Las series de trabajo ────────────────────────────────────────────────────────────────────────────────────────────

/** Una serie efectiva del registro que rige, con su ejercicio y su sesión. */
export interface SerieDeTrabajo {
  readonly executionId: string;
  /** El día civil de la ejecución (nunca el del instante en UTC). */
  readonly fecha: string;
  readonly occurredAt: string;
  readonly planId: string;
  /**
   * La identidad del ejercicio hecho: `e:<exerciseId>` (el del catálogo, el de la prescripción) o, si se hizo otro en su
   * lugar, `v:<versionId>` del que se hizo: una sustitución no suma al prescripto (09v10:1116-1121).
   */
  readonly clave: string;
  /** El ejercicio del catálogo, si se sabe (sin sustitución): abre su historial y trae sus zonas. */
  readonly exerciseId: string | null;
  readonly nombre: string;
  readonly prescriptionId: string;
  readonly serie: SerieEjecutadaApi;
}

/**
 * Las series efectivas de las sesiones registradas, separadas en las que entran y las dudosas. Una sesión «no
 * realizada», resumida (sin series) o con correcciones que no se resuelven no aporta series.
 */
export function seriesDeTrabajo(ejecuciones: readonly EjecucionDeEntrenamiento[]): { readonly series: SerieDeTrabajo[]; readonly dudosas: SerieDeTrabajo[] } {
  const series: SerieDeTrabajo[] = [];
  const dudosas: SerieDeTrabajo[] = [];
  for (const x of ejecuciones) {
    if (x.effectiveView.kind === 'NOT_RESOLVABLE') continue;
    const r = registroVigente(x);
    if (r.sessionCondition === 'NOT_COMPLETED' || r.granularity !== 'SET') continue;
    for (const e of r.exercises) {
      if (!e.sets || e.sets.length === 0) continue;
      const prescripcion = x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId) ?? null;
      const sustituido = e.substituted || !prescripcion;
      const base = {
        executionId: x.executionId,
        fecha: x.date,
        occurredAt: x.occurredAt,
        planId: x.planId,
        clave: sustituido ? `v:${e.performedExerciseVersionId}` : `e:${prescripcion!.exerciseId}`,
        exerciseId: sustituido ? null : prescripcion!.exerciseId,
        nombre: sustituido ? e.performedExerciseName : e.prescribedExerciseName,
        prescriptionId: e.prescriptionId,
      };
      for (const s of registradasEfectivas(e.sets, prescripcion?.sets ?? [])) (esSerieDudosa(s) ? dudosas : series).push({ ...base, serie: s });
    }
  }
  return { series, dudosas };
}

// ─── El 1RM estimado ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Si una serie sirve para estimar el 1RM con Epley (el método de BE, `estimacion-de-fuerza.ts`): con carga, de 1
 * repetición en adelante, con el RIR escrito de 0 a 2 y hasta 12 repeticiones equivalentes. Lo tildado sin escribir y lo
 * que vino del plan no es fuerza de la persona (RM-01): no entra. Sin RIR no se supone uno (RM-08).
 */
export function entraEnElUnoRM(s: SerieEjecutadaApi): s is SerieEjecutadaApi & { load: Carga; completedRepetitions: number; rir: number } {
  if (s.recordedAs === 'AS_PLANNED') return false;
  const o = s.fieldOrigins;
  if (o && (o.load === 'PLAN' || o.completedRepetitions === 'PLAN' || o.rir === 'PLAN')) return false;
  if (!s.load || !(s.load.value > 0)) return false;
  const reps = s.completedRepetitions;
  if (reps === null || !Number.isInteger(reps) || reps < 1) return false;
  if (s.rir === null || s.rir < 0 || s.rir > RIR_MAXIMO_DE_LA_ESTIMACION) return false;
  return reps + s.rir <= TOPE_DE_LA_ESTIMACION;
}

/** El 1RM de una serie que entra, al medio kilo (o a la libra), como lo muestra BE. */
export const unoRMDe = (s: { load: Carga; completedRepetitions: number; rir: number }): number =>
  valorDeEpleyALaVista({ carga: s.load.value, repeticiones: s.completedRepetitions, rir: s.rir, unidad: s.load.unit });

// ─── «Qué cambió esta semana, por ejercicio» ─────────────────────────────────────────────────────────────────────────

/** Cuántos ejercicios muestra el tablero; los demás se cuentan. */
export const EJERCICIOS_DEL_TABLERO = 5;

export interface SerieALaVista {
  readonly carga: Carga | null;
  readonly repeticiones: number;
  readonly rir: number | null;
  /** Tildada sin escribir: son los valores del plan. */
  readonly cargaRapida: boolean;
}

export interface SemanaDelEjercicio {
  readonly sesiones: number;
  /** Las series efectivas registradas (las dudosas, afuera). */
  readonly series: number;
  /** La serie de más carga (a igual carga, la de más repeticiones), en la unidad de la semana. */
  readonly mejor: SerieALaVista | null;
  /** El mejor de las sesiones: de cada sesión, la serie que entra con más carga (RM-34), nunca «la mayor estimación». */
  readonly unoRM: Carga | null;
}

export type CambioDelEjercicio =
  | { readonly tipo: 'nuevo' }
  /**
   * Sin registros en los 7 anteriores, pero sí antes (una rutina que alterna ejercicios cada semana): no es «nuevo». `ultima`,
   * el último día con registros antes de esos 7.
   */
  | { readonly tipo: 'sin-la-anterior'; readonly ultima: string }
  | { readonly tipo: 'sin-registros-esta-semana' }
  | { readonly tipo: 'otra-unidad' }
  /** Una de las dos semanas no tiene repeticiones escritas: no hay con qué comparar (no es «sin cambio»). */
  | { readonly tipo: 'sin-dato' }
  | { readonly tipo: 'sin-cambio'; readonly de: 'unoRM' | 'carga' | 'repeticiones' }
  | { readonly tipo: 'diferencia'; readonly de: 'unoRM' | 'carga' | 'repeticiones'; readonly valor: number; readonly unidad: string };

export interface FilaDelTablero {
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  readonly estaSemana: SemanaDelEjercicio | null;
  readonly anterior: SemanaDelEjercicio | null;
  readonly cambio: CambioDelEjercicio;
  /** Una semana por tramo, de la más vieja a esta: el 1RM estimado si alguna semana lo tiene; si no, la mejor carga. */
  readonly tendencia: readonly (number | null)[];
  readonly queDibuja: 'unoRM' | 'carga' | null;
  readonly unidad: Unidad | null;
  /** Lo indicado en la última sesión registrada del ejercicio: «3 × 8–10 · RIR 2». */
  readonly indicado: string | null;
  /** Marcas neutras para decidir rápido; nunca un juicio. */
  readonly marcas: readonly string[];
  readonly notacion: NotacionDelEsfuerzo;
}

export interface Tablero {
  readonly filas: readonly FilaDelTablero[];
  /** Los ejercicios con registros en las dos semanas que no entraron en el tablero. */
  readonly mas: number;
  /** Las series dudosas que quedaron afuera, en las semanas del tablero. */
  readonly dudosas: number;
}

function laMejor(series: readonly SerieDeTrabajo[]): SerieDeTrabajo | null {
  let mejor: SerieDeTrabajo | null = null;
  for (const s of series) {
    const reps = s.serie.completedRepetitions;
    if (reps === null || reps < 1) continue;
    if (!mejor) {
      mejor = s;
      continue;
    }
    const c = s.serie.load?.value ?? -1;
    const m = mejor.serie.load?.value ?? -1;
    if (c > m || (c === m && reps > (mejor.serie.completedRepetitions ?? 0))) mejor = s;
  }
  return mejor;
}

/** La unidad de una semana: la de la serie más reciente con carga. Entre kg y lb no se compara ni se convierte (RM-29). */
function unidadDe(series: readonly SerieDeTrabajo[]): Unidad | null {
  const conCarga = series.filter((s) => s.serie.load !== null);
  if (conCarga.length === 0) return null;
  return [...conCarga].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.serie.setIndex - a.serie.setIndex)[0]!.serie.load!.unit;
}

function semanaDelEjercicio(series: readonly SerieDeTrabajo[]): SemanaDelEjercicio | null {
  if (series.length === 0) return null;
  const unidad = unidadDe(series);
  // Con una unidad, solo las series en esa unidad (o sin carga) compiten por la mejor: 80 lb no es más que 50 kg.
  const comparables = unidad ? series.filter((s) => s.serie.load === null || s.serie.load.unit === unidad) : series;
  const m = laMejor(comparables);
  let unoRM: number | null = null;
  for (const executionId of new Set(series.map((s) => s.executionId))) {
    // RM-34: de cada sesión, la serie que entra con más carga (a igual carga, la primera).
    let elegida: (SerieEjecutadaApi & { load: Carga; completedRepetitions: number; rir: number }) | null = null;
    for (const s of series) {
      if (s.executionId !== executionId || !entraEnElUnoRM(s.serie) || s.serie.load.unit !== unidad) continue;
      if (!elegida || s.serie.load.value > elegida.load.value) elegida = s.serie;
    }
    if (elegida) unoRM = Math.max(unoRM ?? 0, unoRMDe(elegida));
  }
  return {
    sesiones: new Set(series.map((s) => s.executionId)).size,
    series: series.length,
    mejor: m ? { carga: m.serie.load, repeticiones: m.serie.completedRepetitions!, rir: m.serie.rir, cargaRapida: m.serie.recordedAs === 'AS_PLANNED' } : null,
    unoRM: unoRM !== null && unidad ? { value: unoRM, unit: unidad } : null,
  };
}

function cambioEntre(esta: SemanaDelEjercicio | null, anterior: SemanaDelEjercicio | null): CambioDelEjercicio {
  if (!esta) return { tipo: 'sin-registros-esta-semana' };
  if (!anterior) return { tipo: 'nuevo' };
  const diferencia = (de: 'unoRM' | 'carga' | 'repeticiones', a: number, b: number, unidad: string): CambioDelEjercicio =>
    a === b ? { tipo: 'sin-cambio', de } : { tipo: 'diferencia', de, valor: Math.round((a - b) * 100) / 100, unidad };
  if (esta.unoRM && anterior.unoRM) {
    if (esta.unoRM.unit !== anterior.unoRM.unit) return { tipo: 'otra-unidad' };
    return diferencia('unoRM', esta.unoRM.value, anterior.unoRM.value, esta.unoRM.unit);
  }
  const a = esta.mejor;
  const b = anterior.mejor;
  if (!a || !b) return { tipo: 'sin-dato' };
  if (a.carga && b.carga) {
    if (a.carga.unit !== b.carga.unit) return { tipo: 'otra-unidad' };
    if (a.carga.value !== b.carga.value) return diferencia('carga', a.carga.value, b.carga.value, a.carga.unit);
    return diferencia('repeticiones', a.repeticiones, b.repeticiones, 'rep.');
  }
  if (!a.carga && !b.carga) return diferencia('repeticiones', a.repeticiones, b.repeticiones, 'rep.');
  return { tipo: 'otra-unidad' };
}

/** Los meses cortos del website («sept»), como en el resto de las pantallas. */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'] as const;
/** «9 nov», de una fecha civil (sin pasar por el instante: el día no se corre). */
const diaYMesCorto = (fecha: string): string => `${Number(fecha.slice(8, 10))} ${MESES[Number(fecha.slice(5, 7)) - 1]}`;

const SIGNO_MENOS = '−';
const conSigno = (v: number, decimales = 2): string => `${v > 0 ? '+' : SIGNO_MENOS}${numero(Math.abs(v), decimales)}`;

/** «+5 kg en el 1RM estimado», «+2 rep. con la misma carga», «sin cambio», «nuevo esta semana». */
export function textoDelCambio(c: CambioDelEjercicio, cuando: string = 'esta semana'): string {
  switch (c.tipo) {
    case 'nuevo':
      return `nuevo ${cuando}`;
    case 'sin-la-anterior':
      return `sin registros en los 7 anteriores; antes, el ${diaYMesCorto(c.ultima)}`;
    case 'sin-registros-esta-semana':
      return `sin registros ${cuando}`;
    case 'otra-unidad':
      return 'en otra unidad: no se compara';
    case 'sin-dato':
      return 'sin repeticiones escritas para comparar';
    case 'sin-cambio':
      return 'sin cambio';
    case 'diferencia':
      if (c.de === 'unoRM') return `${conSigno(c.valor)} ${c.unidad} en el 1RM estimado`;
      if (c.de === 'carga') return `${conSigno(c.valor)} ${c.unidad} en la mejor serie`;
      return `${conSigno(c.valor, 0)} rep. en la mejor serie`;
  }
}

/** «80 kg × 8 · RIR 2», «12 rep.» sin carga; con «carga rápida» si se tildó sin escribir. */
export function textoDeLaSerie(s: SerieALaVista, notacion: NotacionDelEsfuerzo): string {
  const base = s.carga ? `${numero(s.carga.value, 2)} ${s.carga.unit} × ${numero(s.repeticiones)}` : `${numero(s.repeticiones)} rep.`;
  const esfuerzo = textoDelEsfuerzo(s.rir, notacion);
  return [base, esfuerzo, s.cargaRapida ? 'carga rápida' : null].filter(Boolean).join(' · ');
}

/** El RIR indicado para una serie: el objetivo de esa serie (API-SER-01) o, sin objetivos, la intensidad en RIR de la prescripción. */
function rirIndicado(x: EjecucionDeEntrenamiento, prescriptionId: string, setIndex: number, objetivos: ReadonlyMap<string, ObjetivosDeLaVersion> | null): number | null {
  const deLaSerie = objetivos?.get(x.planId)?.get(prescriptionId)?.find((s) => s.setIndex === setIndex);
  if (deLaSerie) return deLaSerie.target.rir;
  const p = x.plannedSession.prescriptions.find((q) => q.prescriptionId === prescriptionId);
  return p?.intensity?.criterion === 'RIR' ? p.intensity.target.value : null;
}

/** Lo indicado de una prescripción en una sesión: «3 × 8–10 · RIR 2» (las series efectivas, sin el calentamiento). */
function indicadoDe(x: EjecucionDeEntrenamiento, prescriptionId: string, objetivos: ReadonlyMap<string, ObjetivosDeLaVersion> | null, notacion: NotacionDelEsfuerzo): string | null {
  const p = x.plannedSession.prescriptions.find((q) => q.prescriptionId === prescriptionId);
  if (!p) return null;
  const efectivas = p.sets.filter((s) => s.setKind !== 'WARM_UP');
  if (efectivas.length === 0) return null;
  const primera = efectivas[0]!;
  const r = primera.repetitions;
  const reps = r ? ('value' in r ? numero(r.value) : `${numero(r.min)}–${numero(r.max)}`) : null;
  const rir = rirIndicado(x, prescriptionId, primera.setIndex, objetivos);
  const intensidad = rir !== null ? textoDelEsfuerzo(rir, notacion) : p.intensity?.criterion === 'PERCENT_RM' ? `${numero(p.intensity.target.value, 1)} % RM` : null;
  return [reps ? `${efectivas.length} × ${reps}` : `${efectivas.length} ${efectivas.length === 1 ? 'serie' : 'series'}`, intensidad].filter(Boolean).join(' · ');
}

/**
 * Las marcas del ejercicio en la semana, neutras: dónde quedó el esfuerzo escrito frente al indicado, serie por serie, y si
 * la mejor carga se repite. Ubican; la lectura es del profesional.
 */
function marcasDe(
  esta: readonly SerieDeTrabajo[],
  porSemana: readonly (SemanaDelEjercicio | null)[],
  ejecuciones: ReadonlyMap<string, EjecucionDeEntrenamiento>,
  objetivos: ReadonlyMap<string, ObjetivosDeLaVersion> | null,
  notacion: NotacionDelEsfuerzo,
): string[] {
  const marcas: string[] = [];
  let masCerca = 0;
  let masLejos = 0;
  for (const s of esta) {
    // Solo el RIR que escribió la persona: lo tildado o lo que vino del plan es el indicado, no lo registrado.
    if (s.serie.rir === null || s.serie.recordedAs === 'AS_PLANNED' || s.serie.fieldOrigins?.rir === 'PLAN') continue;
    const x = ejecuciones.get(s.executionId);
    const indicado = x ? rirIndicado(x, s.prescriptionId, s.serie.setIndex, objetivos) : null;
    if (indicado === null) continue;
    if (s.serie.rir < indicado) masCerca += 1;
    else if (s.serie.rir > indicado) masLejos += 1;
  }
  const series = (n: number) => (n === 1 ? '1 serie' : `${n} series`);
  const sigla = COPY_NOTACION_DEL_ESFUERZO.etiqueta[notacion];
  // En RPE la escala va al revés: un RIR más bajo es un RPE más alto.
  if (masCerca > 0) marcas.push(`${sigla} registrado más ${notacion === 'RPE' ? 'alto' : 'bajo'} que el indicado en ${series(masCerca)}`);
  if (masLejos > 0) marcas.push(`${sigla} registrado más ${notacion === 'RPE' ? 'bajo' : 'alto'} que el indicado en ${series(masLejos)}`);
  // La misma mejor carga en las últimas semanas seguidas (desde esta para atrás), si son 3 o más.
  const ultima = porSemana[porSemana.length - 1]?.mejor?.carga ?? null;
  if (ultima) {
    let seguidas = 0;
    for (let k = porSemana.length - 1; k >= 0; k--) {
      const c = porSemana[k]?.mejor?.carga;
      if (!c || c.unit !== ultima.unit || c.value !== ultima.value) break;
      seguidas += 1;
    }
    if (seguidas >= 3) marcas.push(`misma mejor carga (${numero(ultima.value, 2)} ${ultima.unit}) en las últimas ${seguidas} semanas`);
  }
  return marcas;
}

/**
 * El tablero semanal (aprobado por Dirección el 18/11): por ejercicio, esta semana frente a la anterior. `semanas` son los
 * tramos de 7 días de la lectura, del más viejo a esta semana (la última); la tendencia usa todos, la comparación los dos
 * últimos. Van primero los ejercicios con más series esta semana.
 */
export function tableroPorEjercicio(d: {
  readonly ejecuciones: readonly EjecucionDeEntrenamiento[];
  readonly semanas: readonly Tramo[];
  readonly notacionPorPlan?: ReadonlyMap<string, NotacionDelEsfuerzo>;
  readonly objetivos?: ReadonlyMap<string, ObjetivosDeLaVersion> | null;
  readonly maximo?: number;
}): Tablero {
  const { series, dudosas } = seriesDeTrabajo(d.ejecuciones);
  const esta = d.semanas[d.semanas.length - 1];
  const anterior = d.semanas.length > 1 ? d.semanas[d.semanas.length - 2]! : null;
  if (!esta) return { filas: [], mas: 0, dudosas: 0 };
  const enLasDos = (fecha: string) => enTramo(fecha, esta) || (anterior !== null && enTramo(fecha, anterior));
  const porEjecucion = new Map(d.ejecuciones.map((x) => [x.executionId, x] as const));
  const claves = [...new Set(series.filter((s) => enLasDos(s.fecha)).map((s) => s.clave))];
  const filas = claves.map((clave): FilaDelTablero & { readonly orden: readonly [number, number] } => {
    const delEjercicio = series.filter((s) => s.clave === clave);
    const porSemana = d.semanas.map((t) => semanaDelEjercicio(delEjercicio.filter((s) => enTramo(s.fecha, t))));
    const deEsta = porSemana[porSemana.length - 1] ?? null;
    const deAnterior = anterior ? (porSemana[porSemana.length - 2] ?? null) : null;
    const ultima = [...delEjercicio].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0]!;
    const notacion = d.notacionPorPlan?.get(ultima.planId) ?? 'RIR';
    const conUnoRM = porSemana.some((s) => s?.unoRM);
    const unidad = unidadDe(delEjercicio);
    const tendencia = porSemana.map((s) => {
      if (!s) return null;
      if (conUnoRM) return s.unoRM && s.unoRM.unit === unidad ? s.unoRM.value : null;
      return s.mejor?.carga && s.mejor.carga.unit === unidad ? s.mejor.carga.value : null;
    });
    const x = porEjecucion.get(ultima.executionId)!;
    // Sin registros en los 7 anteriores pero sí antes: no es «nuevo» (una rutina que alterna ejercicios de semana a semana).
    const ultimaAntes = anterior && deEsta && !deAnterior ? delEjercicio.reduce<string | null>((m, s) => (s.fecha < anterior.desde && (m === null || s.fecha > m) ? s.fecha : m), null) : null;
    return {
      clave,
      exerciseId: ultima.exerciseId,
      nombre: ultima.nombre,
      estaSemana: deEsta,
      anterior: deAnterior,
      cambio: ultimaAntes ? { tipo: 'sin-la-anterior', ultima: ultimaAntes } : anterior ? cambioEntre(deEsta, deAnterior) : deEsta ? { tipo: 'nuevo' } : { tipo: 'sin-registros-esta-semana' },
      tendencia,
      queDibuja: tendencia.some((v) => v !== null) ? (conUnoRM ? 'unoRM' : 'carga') : null,
      unidad,
      indicado: clave.startsWith('e:') ? indicadoDe(x, ultima.prescriptionId, d.objetivos ?? null, notacion) : null,
      marcas: marcasDe(delEjercicio.filter((s) => enTramo(s.fecha, esta)), porSemana, porEjecucion, d.objetivos ?? null, notacion),
      notacion,
      orden: [deEsta?.series ?? 0, deAnterior?.series ?? 0],
    };
  });
  filas.sort((a, b) => b.orden[0] - a.orden[0] || b.orden[1] - a.orden[1] || a.nombre.localeCompare(b.nombre, 'es'));
  const maximo = d.maximo ?? EJERCICIOS_DEL_TABLERO;
  return {
    filas: filas.slice(0, maximo).map(({ orden: _orden, ...f }) => f),
    mas: Math.max(0, filas.length - maximo),
    dudosas: dudosas.filter((s) => enLasDos(s.fecha)).length,
  };
}

/** Las semanas que mira el tablero: 4, como en el Resumen (la tendencia), y las dos últimas se comparan. */
export const SEMANAS_DEL_TABLERO = 4;

/**
 * Las semanas del tablero en el período de una revisión (Dirección, 2/12): siempre tramos de 7 días que terminan con el
 * período, aunque empiecen antes de él. Con un período de 8 días, la última semana es la del final y «los 7 anteriores»
 * caen casi enteros antes del período: compararla con el único día que le sobra al período decía «sin registros» antes y
 * «nuevo» a ejercicios de hace meses. `antes`: los días previos al período que hay que leer para cubrirlas, o `null`.
 */
export function semanasDelTableroDelPeriodo(periodo: Tramo): { readonly semanas: readonly Tramo[]; readonly antes: Tramo | null } {
  const semanas = Array.from({ length: SEMANAS_DEL_TABLERO }, (_, k) => {
    const hasta = sumarDias(periodo.hasta, -(SEMANAS_DEL_TABLERO - 1 - k) * 7);
    return { desde: sumarDias(hasta, -6), hasta };
  });
  const inicio = semanas[0]!.desde;
  return { semanas, antes: inicio < periodo.desde ? { desde: inicio, hasta: sumarDias(periodo.desde, -1) } : null };
}

// ─── Lo previsto por la agenda ────────────────────────────────────────────────────────────────────────────────────────

export interface VigenciaDeUnaVersion {
  readonly planId: string;
  readonly desde: string;
  readonly hasta: string;
}

/**
 * Desde y hasta qué día civil rigió cada versión dentro del período: desde su activación (en la zona de la persona) hasta
 * el día anterior a la activación de la siguiente, o hasta el fin del período. Una versión que ya no rige y no tiene
 * sucesora en la lista la reemplazó otra después del período: rige hasta el fin.
 */
export function vigenciasDeLasVersiones(versiones: readonly { readonly planId: string; readonly activatedAt: string | null }[], zona: string, periodo: Tramo): VigenciaDeUnaVersion[] {
  const activadas = versiones
    .filter((v): v is { planId: string; activatedAt: string } => v.activatedAt !== null)
    .sort((a, b) => a.activatedAt.localeCompare(b.activatedAt));
  return activadas.flatMap((v, i) => {
    const desde = fechaCivil(v.activatedAt, zona);
    const siguiente = activadas[i + 1];
    const hasta = siguiente ? sumarDias(fechaCivil(siguiente.activatedAt, zona), -1) : periodo.hasta;
    const t = { planId: v.planId, desde: desde < periodo.desde ? periodo.desde : desde, hasta: hasta > periodo.hasta ? periodo.hasta : hasta };
    return t.desde <= t.hasta ? [t] : [];
  });
}

/** Lo que hace falta de una versión leída (API-SER-01) para su agenda: los días, las fases y sus sesiones. */
export interface PlanParaLaAgenda {
  readonly agenda: AgendaDeEntrenamiento | null;
  readonly planning?: PlanificacionDelPlan | null;
  readonly blocks: readonly FaseParaPlanificar[];
}

/** Si el plan tiene días asignados: sin días, la agenda no prevé ninguna fecha (las Plantillas de BE vienen así). */
export const tieneDias = (p: PlanParaLaAgenda | null | undefined): boolean => !!p?.agenda && p.agenda.sessions.some((s) => s.weekdays.length > 0);

/**
 * Las sesiones previstas por semana (`fechasPrevistas`, con las ventanas de las fases): en cada tramo, las de la versión
 * que regía cada día. Una semana en la que no regía ninguna versión con días es `null` (no se sabe), no un cero. Una
 * versión que no se pudo leer (`undefined` en `planes`) deja sus días sin saber.
 */
export function previstasPorSemana(semanas: readonly Tramo[], vigencias: readonly VigenciaDeUnaVersion[], planes: ReadonlyMap<string, PlanParaLaAgenda | null>): { readonly valores: (number | null)[]; readonly conDias: boolean } {
  const conDias = vigencias.some((v) => tieneDias(planes.get(v.planId)));
  if (!conDias) return { valores: semanas.map(() => null), conDias: false };
  const valores = semanas.map((t) => {
    let total: number | null = null;
    for (const v of vigencias) {
      const plan = planes.get(v.planId);
      if (!plan || !tieneDias(plan)) continue;
      const desde = v.desde > t.desde ? v.desde : t.desde;
      const hasta = v.hasta < t.hasta ? v.hasta : t.hasta;
      if (desde > hasta) continue;
      total = (total ?? 0) + fechasPrevistas(plan.agenda!, desde, hasta, ventanasDeLasSesiones(plan.planning, plan.blocks)).length;
    }
    return total;
  });
  return { valores, conDias };
}

/** La fase de hoy: «Semana 3 de 4 · Base». `null` sin fechas en la planificación o fuera de las fases. */
export function faseDeHoy(planning: PlanificacionDelPlan | null | undefined, bloques: readonly (FaseParaPlanificar & { readonly label?: string })[], hoy: string): { readonly semana: number; readonly de: number; readonly nombre: string } | null {
  const fases = fechasDeLasFases(planning, bloques);
  for (const f of fases) {
    if (!f || hoy < f.desde || hoy > f.hasta) continue;
    const dias = Math.round((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${f.desde}T00:00:00Z`)) / 86_400_000);
    const nombre = bloques[f.posicion]?.label?.trim() || `Fase ${f.posicion + 1}`;
    return { semana: Math.floor(dias / 7) + 1, de: f.semanas, nombre };
  }
  return null;
}

export const textoDeLaFase = (f: { readonly semana: number; readonly de: number; readonly nombre: string }): string => `Semana ${f.semana} de ${f.de} · ${f.nombre}`;

// ─── Las series efectivas por músculo ─────────────────────────────────────────────────────────────────────────────────

export interface ZonaDeLasSemanas {
  readonly zoneId: string;
  readonly nombre: string;
  /** Las series efectivas de cada tramo (1 principal, ½ secundaria); `null` si en ese tramo no tuvo ninguna. */
  readonly porTramo: readonly (number | null)[];
}

/**
 * Las series efectivas registradas por zona en cada tramo, con la regla de `distribucionPorMusculo` (1 si la zona es
 * principal en el ejercicio, ½ si es secundaria). Cada sesión registrada cuenta una vez: es lo que se hizo, no lo que
 * prevé la semana. `zonas`: las zonas vigentes de cada ejercicio del catálogo (API-EJE-05), por `exerciseId` en
 * minúsculas. Lo que no tiene zonas cargadas se cuenta aparte: no se reparte a ojo.
 */
export function seriesPorMusculo(
  series: readonly SerieDeTrabajo[],
  zonas: ReadonlyMap<string, readonly { readonly zoneId: string; readonly role: 'PRIMARY' | 'SECONDARY' }[]>,
  tramos: readonly Tramo[],
): { readonly zonas: readonly ZonaDeLasSemanas[]; readonly sinZonas: readonly number[] } {
  const sinZonas = tramos.map(() => 0);
  const repartos = tramos.map((t, k) => {
    const delTramo = series.filter((s) => enTramo(s.fecha, t));
    const porSesion = new Map<string, Map<string, number>>();
    for (const s of delTramo) {
      const z = s.exerciseId ? zonas.get(s.exerciseId.toLowerCase()) : undefined;
      if (!z || z.length === 0) {
        sinZonas[k]! += 1;
        continue;
      }
      const ejercicios = porSesion.get(s.executionId) ?? new Map<string, number>();
      ejercicios.set(s.exerciseId!.toLowerCase(), (ejercicios.get(s.exerciseId!.toLowerCase()) ?? 0) + 1);
      porSesion.set(s.executionId, ejercicios);
    }
    return distribucionPorMusculo([...porSesion.values()].map((ejercicios) => ({ dias: [], ejercicios: [...ejercicios].map(([id, n]) => ({ zonas: zonas.get(id) ?? [], seriesEfectivas: n })) })));
  });
  // El orden del catálogo, de la cabeza a los pies, juntando las zonas de todos los tramos.
  const orden: { zoneId: string; nombre: string }[] = [];
  for (const r of repartos) for (const z of r.zonas) if (!orden.some((o) => o.zoneId === z.zoneId)) orden.push({ zoneId: z.zoneId, nombre: z.nombre });
  orden.sort((a, b) => ordenDeZona(a.zoneId) - ordenDeZona(b.zoneId));
  return {
    zonas: orden.map((z) => ({ zoneId: z.zoneId, nombre: z.nombre, porTramo: repartos.map((r) => r.zonas.find((x) => x.zoneId === z.zoneId)?.series ?? null) })),
    sinZonas,
  };
}

/** De dónde es un ejercicio, para decir quién le carga las zonas: los del catálogo de BE, Administración; los propios, quien los creó. */
export type OrigenDelEjercicio = 'catalogo' | 'propio';

/** La procedencia de la ficha (API-EJE-05) en lo que importa acá: lo cargado a mano por un profesional es propio. */
export const origenDeLaProcedencia = (p: 'BE_SYNTHETIC_SEED' | 'PROFESSIONAL_MANUAL' | 'CONTROLLED_IMPORT'): OrigenDelEjercicio => (p === 'PROFESSIONAL_MANUAL' ? 'propio' : 'catalogo');

/**
 * Las series de un tramo que no se reparten por músculo, según de dónde es su ejercicio (Dirección, 2/12: «los de la
 * muestra son del catálogo de BE»). `otros`: una sustitución (se hizo otro ejercicio) o un ejercicio sin ficha leída.
 * `fichas`: por `exerciseId` en minúsculas.
 */
export function seriesSinZonasPorOrigen(
  series: readonly SerieDeTrabajo[],
  fichas: ReadonlyMap<string, { readonly origen: OrigenDelEjercicio; readonly zonas: readonly unknown[] }>,
  tramo: Tramo,
): { readonly catalogo: number; readonly propios: number; readonly otros: number } {
  let catalogo = 0;
  let propios = 0;
  let otros = 0;
  for (const s of series) {
    if (!enTramo(s.fecha, tramo)) continue;
    const f = s.exerciseId ? fichas.get(s.exerciseId.toLowerCase()) : undefined;
    if (f && f.zonas.length > 0) continue;
    if (!f) otros += 1;
    else if (f.origen === 'propio') propios += 1;
    else catalogo += 1;
  }
  return { catalogo, propios, otros };
}

/** «7,5 series», «1 serie», «—» sin series en ese tramo (no es cero: no hubo registro de esa zona). */
export const textoDeSeriesDeLaZona = (n: number | null): string => (n === null ? '—' : `${numero(n, 1)} ${n === 1 ? 'serie' : 'series'}`);

// ─── Lo que contó la persona ──────────────────────────────────────────────────────────────────────────────────────────

/** Cuántas notas muestra el Resumen; las demás están en Registros. */
export const NOTAS_DEL_RESUMEN = 4;

export interface NotaALaVista {
  readonly noteId: string;
  readonly executionId: string;
  readonly fecha: string;
  /** El nombre de la sesión, si está entre las leídas. */
  readonly sesion: string | null;
  readonly texto: string;
}

/**
 * Las últimas notas que la persona dejó al registrar (API-TRN-25-LISTA), de la sesión más nueva a la más vieja y, en la
 * misma sesión, de la nota más nueva a la más vieja. BE no interpreta lo que dicen: se muestran tal cual.
 */
export function ultimasNotas(
  notas: readonly { readonly noteId: string; readonly executionId: string; readonly text: string; readonly recordedAt: string; readonly executionDate: string }[],
  ejecuciones: readonly Pick<EjecucionDeEntrenamiento, 'executionId' | 'plannedSession'>[],
  cuantas: number = NOTAS_DEL_RESUMEN,
): NotaALaVista[] {
  const nombre = new Map(ejecuciones.map((x) => [x.executionId, x.plannedSession.label] as const));
  return [...notas]
    .sort((a, b) => b.executionDate.localeCompare(a.executionDate) || b.recordedAt.localeCompare(a.recordedAt))
    .slice(0, cuantas)
    .map((n) => ({ noteId: n.noteId, executionId: n.executionId, fecha: n.executionDate, sesion: nombre.get(n.executionId) ?? null, texto: n.text }));
}

// ─── La duración, el esfuerzo de la sesión y los descansos ───────────────────────────────────────────────────────────

/** Cuántas sesiones muestra «Duración y esfuerzo». */
export const SESIONES_DEL_RESUMEN = 5;

export interface SesionConSuTiempo {
  readonly executionId: string;
  readonly fecha: string;
  readonly sesion: string;
  /** Los minutos de la sesión (API-ESF-02), del cronómetro o escritos por la persona; `null` si no hay. */
  readonly minutos: number | null;
  readonly deDonde: 'TIMER' | 'DECLARED' | null;
  /** El esfuerzo de la sesión, de 0 a 10 (Foster); `null` si no lo respondió. */
  readonly esfuerzo: number | null;
}

/**
 * Las últimas sesiones registradas con sus minutos y su esfuerzo (lo que responde la persona al terminar). Una duración de
 * más de 4 h queda afuera y se cuenta como dudosa; la sesión sigue en la lista, sin minutos.
 */
export function sesionesConSuTiempo(
  ejecuciones: readonly Pick<EjecucionDeEntrenamiento, 'executionId' | 'date' | 'occurredAt' | 'plannedSession'>[],
  esfuerzos: readonly { readonly executionId: string; readonly rating: number; readonly durationMinutes: number | null; readonly durationSource: 'TIMER' | 'DECLARED' | null }[],
  cuantas: number = SESIONES_DEL_RESUMEN,
): { readonly sesiones: SesionConSuTiempo[]; readonly dudosas: number } {
  const porSesion = new Map(esfuerzos.map((e) => [e.executionId, e] as const));
  let dudosas = 0;
  const sesiones = [...ejecuciones]
    .sort((a, b) => b.date.localeCompare(a.date) || b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, cuantas)
    .map((x) => {
      const e = porSesion.get(x.executionId) ?? null;
      const dudosa = e?.durationMinutes != null && e.durationMinutes > LIMITES_CREIBLES.sesionMaximaMinutos;
      if (dudosa) dudosas += 1;
      return {
        executionId: x.executionId,
        fecha: x.date,
        sesion: x.plannedSession.label,
        minutos: dudosa ? null : (e?.durationMinutes ?? null),
        deDonde: dudosa ? null : (e?.durationSource ?? null),
        esfuerzo: e?.rating ?? null,
      };
    });
  return { sesiones, dudosas };
}

export interface DescansosDeLaSesion {
  /** La mediana de los descansos medidos con el cronómetro, en milisegundos; `null` sin ninguno. */
  readonly medianaMedida: number | null;
  /** La mediana del descanso indicado en el plan para esas mismas series, en milisegundos; `null` si no hay indicado. */
  readonly medianaIndicada: number | null;
  readonly medidos: number;
  /** Los descansos de más de 10 min: quedan afuera de la mediana. */
  readonly dudosos: number;
}

/**
 * Los descansos de una sesión (API-TIE-03): solo los medidos de punta a punta (`MEASURED`), sin los de más de 10 min, en
 * mediana (un descanso largo por una charla no corre la cuenta). Lo indicado, la mediana de lo recomendado para esos
 * mismos descansos, lado a lado y sin restar.
 */
export function descansosDeLaSesion(rests: readonly { readonly duration: { readonly ms: number | null; readonly quality: string }; readonly recommendedSeconds: number | null }[]): DescansosDeLaSesion {
  const medidos = rests.filter((r) => r.duration.quality === 'MEASURED' && r.duration.ms !== null);
  const creibles = medidos.filter((r) => r.duration.ms! <= LIMITES_CREIBLES.descansoMaximoMs);
  return {
    medianaMedida: mediana(creibles.map((r) => r.duration.ms!)),
    medianaIndicada: mediana(creibles.flatMap((r) => (r.recommendedSeconds === null ? [] : [r.recommendedSeconds * 1000]))),
    medidos: creibles.length,
    dudosos: medidos.length - creibles.length,
  };
}

/** «3 datos dudosos sin contar», o nada. */
export const textoDeLosDudosos = (n: number): string | null => (n <= 0 ? null : n === 1 ? '1 dato dudoso sin contar' : `${n} datos dudosos sin contar`);
