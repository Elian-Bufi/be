/**
 * Lo registrado en el período de una revisión, día por día: qué comió o qué entrenó, lo que tenía indicado y cuáles se marcan como mirados.
 * Sin React ni red (`test/nuevo-revisiones-registros.test.mjs`).
 * - **Lo indicado de cada sesión es lo de su plan de ese día,** y va al lado de lo hecho, serie por serie (`compararEjecucion`, la misma
 *   cuenta de siempre). Se dicen los dos: no hay una nota, ni verde, ni rojo.
 * - **Lo que no se anotó no es cero** ni «no lo hizo»: dice que no hay registro.
 * - **Marcar es decir «esto miré».** Lo que se marca viaja con la revisión; nada viene marcado.
 */
import {
  cantidad,
  cardioDe,
  cardioEnPalabras,
  compararEjecucion,
  duracionParaMostrar,
  esElMismoEjercicio,
  esPorTiempo,
  ETIQUETA_DE_UNIDAD,
  etiquetaDeCondicionRegistrada,
  fechaCivil,
  identidadDeVersiones,
  numero,
  registroVigente,
  sumarDias,
  tiempoDeLaSerie,
  type ComparacionDeEjercicio,
  type EjecucionDeEntrenamiento,
  type FilaDeSerie,
  type Ingesta,
  type ObjetivosDeLaVersion,
  type PuntoAnalitico,
  type VersionDePlan,
} from '@be/domain';
import { diaDeLaSemana } from '../../../../../../lib/fecha-en-palabras';
import { horaEnZona } from '../../../../../../lib/formato';
import { diasDelPeriodo, referenciasMarcadas, versionesDelPlan, type CandidataDeEvidencia, type NombresDeLosRegistros } from '../../../../../pro/advisees/evidencia';
import { saberDelDia } from '../../../../../pro/advisees/graficos/nutricion/dias-de-nutricion';
import type { ContextoDelPeriodo } from '../../../../datos/revisiones';
import type { AreaConRevision } from '../lectura';
import { elEscalonDe, enSuUnidad, type Escalon, type Metrica } from '../series';
import { elDiaCorto, type Tramo } from '../tiempo';

const JUNTO = '\u00a0';
export const COMO_SE_LLAMAN: Readonly<Record<AreaConRevision, NombresDeLosRegistros>> = { nutricion: ['comida', 'comidas'], entrenamiento: ['sesión', 'sesiones'] };

// ─── Lo que se puede marcar ───────────────────────────────────────────────────────────────────

/** Los registros del período, las versiones del plan que rigieron y el objetivo: lo que BE acepta como evidencia de esta revisión. */
export function lasCandidatas(c: ContextoDelPeriodo, hoy: string): CandidataDeEvidencia[] {
  const { period, activePlanVersions, objective } = c.es;
  const registros: CandidataDeEvidencia[] =
    c.area === 'nutricion' ? c.es.registeredIntakes.map((i) => ({ tipo: 'EXECUTION', id: i.executionId, dia: i.localDate, texto: horaEnZona(i.occurredAt, i.timeZone) })) : c.es.registeredExecutions.map((x) => ({ tipo: 'EXECUTION', id: x.executionId, dia: x.date, texto: x.plannedSession.label }));
  return [
    ...registros,
    ...versionesDelPlan(activePlanVersions.flatMap((v) => (v.activatedAt ? [{ planId: v.planId, dia: elDiaCorto(fechaCivil(v.activatedAt, period.timeZone), hoy), hora: horaEnZona(v.activatedAt, period.timeZone), vigente: v.isEffective }] : []))),
    ...(objective ? [{ tipo: 'OBJECTIVE_VERSION' as const, id: objective.versionId, dia: null, texto: 'El objetivo vigente' }] : []),
  ];
}
export { referenciasMarcadas };

// ─── El calendario ────────────────────────────────────────────────────────────────────────────

export interface DiaDelPeriodo {
  readonly dia: string;
  /** Los registros de ese día, por su identificador. */
  readonly registros: readonly string[];
  /** Falso: hay algo sin registrar o la sesión se anotó como no realizada. Se dibuja hueco. */
  readonly entero: boolean;
}
/** Los que quedan huecos: en Nutrición, los días con algo sin registrar; en Entrenamiento, los que solo tienen sesiones no realizadas. */
export function losDiasHuecos(c: ContextoDelPeriodo, kcal: readonly PuntoAnalitico[] | null): ReadonlySet<string> {
  if (c.area === 'nutricion') return new Set((kcal ?? []).flatMap((p) => (p.dateEnd === null && saberDelDia(p) === 'CON_ALGO_QUE_FALTA' ? [p.date] : [])));
  const hechas = new Set(c.es.registeredExecutions.filter((x) => registroVigente(x).sessionCondition !== 'NOT_COMPLETED').map((x) => x.date));
  return new Set(c.es.registeredExecutions.map((x) => x.date).filter((d) => !hechas.has(d)));
}
export function losDiasDe(periodo: Tramo, candidatas: readonly CandidataDeEvidencia[], huecos: ReadonlySet<string>): DiaDelPeriodo[] {
  const porDia = new Map<string, string[]>();
  for (const c of candidatas) if (c.dia) porDia.set(c.dia, [...(porDia.get(c.dia) ?? []), c.id]);
  return diasDelPeriodo(periodo.desde, periodo.hasta).map((dia) => ({ dia, registros: porDia.get(dia) ?? [], entero: !huecos.has(dia) }));
}
/** De lunes a domingo; `null`, un día de afuera del período. */
export function enSemanas(dias: readonly DiaDelPeriodo[]): (DiaDelPeriodo | null)[][] {
  const primero = dias[0];
  if (!primero) return [];
  const conLugar: (DiaDelPeriodo | null)[] = [...Array.from({ length: diaDeLaSemana(primero.dia) }, () => null), ...dias];
  while (conLugar.length % 7 !== 0) conLugar.push(null);
  return Array.from({ length: conLugar.length / 7 }, (_, i) => conLugar.slice(i * 7, i * 7 + 7));
}
/** El que se muestra: el elegido si está en el período y, si no, el último con registros. */
export const elDiaQueSeMira = (dias: readonly DiaDelPeriodo[], pedido: string | null): string | null => (dias.find((d) => d.dia === pedido) ?? dias.findLast((d) => d.registros.length > 0) ?? dias.at(-1))?.dia ?? null;
/** Con las flechas, como en un almanaque. `null`: la tecla no es de acá, o se sale del período. */
export function elDiaConLaTecla(dia: string, tecla: string, { desde, hasta }: Tramo): string | null {
  const pasos: Readonly<Record<string, string>> = { ArrowLeft: sumarDias(dia, -1), ArrowRight: sumarDias(dia, 1), ArrowUp: sumarDias(dia, -7), ArrowDown: sumarDias(dia, 7), Home: desde, End: hasta };
  const va = pasos[tecla];
  return va && va >= desde && va <= hasta ? va : null;
}

// ─── Un día de comidas ────────────────────────────────────────────────────────────────────────

export interface ComidaDelDia {
  readonly id: string;
  /** «08:10 · Desayuno», «21:30 · Fuera del plan». */
  readonly nombre: string;
  /** Qué comió: la opción que eligió con sus cantidades, o lo que escribió. */
  readonly que: string | null;
  /** Lo que se cambió después, o lo que anotó. */
  readonly aparte: string | null;
}
type Opcion = VersionDePlan['dayTypes'][number]['meals'][number]['options'][number];

/** Sin su versión del plan (todavía no llegó, o no se pudo leer) una comida dice su hora y que es del plan. */
export function lasComidasDe(dia: string, registradas: readonly Ingesta[], planes: ReadonlyMap<string, VersionDePlan>): ComidaDelDia[] {
  return registradas
    .filter((i) => i.localDate === dia)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .map((i) => {
      const comida = planes
        .get(i.planId)
        ?.dayTypes.flatMap((d) => d.meals)
        .find((m) => m.mealId === i.mealId);
      const opcion = comida?.options.find((o) => o.optionId === i.optionId);
      const nombre = i.origin === 'OUTSIDE_PRESCRIPTION' ? 'Fuera del plan' : comida?.label.trim() || 'Comida del plan';
      const estimada = i.effectiveView.kind === 'CORRECTED' ? 'Con las cantidades estimadas después.' : null;
      return { id: i.executionId, nombre: `${horaEnZona(i.occurredAt, i.timeZone)} · ${nombre}`, que: i.description ? [i.description, i.portionDescription].filter(Boolean).join(', ') : opcion ? laOpcion(opcion, i) : null, aparte: [i.observation, estimada].filter(Boolean).join(' ') || null };
    });
}
/** «Tostadas con palta: pan 60 g, palta 40 g», con lo que dijo que comió y no con lo indicado. */
function laOpcion(o: Opcion, { consumedItems }: Ingesta): string {
  const nombre = o.recipe?.name ?? o.label.trim();
  const queComio = consumedItems.flatMap((x) => {
    const item = o.items.find((y) => y.itemId === x.itemId);
    return item ? [`${item.name}${x.quantity ? ` ${cantidad(x.quantity.value, ETIQUETA_DE_UNIDAD[x.quantity.unit]).replace(' ', JUNTO)}` : ''}`] : [];
  });
  return [nombre, queComio.join(', ')].filter(Boolean).join(': ');
}

/** Lo registrado un día al lado de su objetivo, en cada métrica. */
export interface NumeroDelDia {
  readonly metrica: Metrica;
  /** `null`: ese día no tiene ninguna cantidad. */
  readonly valor: string | null;
  /** El objetivo que regía ese día. */
  readonly de: string | null;
  /** Falso: es al menos eso, porque hay algo sin registrar o el día sigue. */
  readonly entero: boolean;
}
export function losNumerosDelDia(dia: string, hoy: string, series: readonly { readonly metrica: Metrica; readonly puntos: readonly PuntoAnalitico[]; readonly objetivo: readonly Escalon[] }[]): NumeroDelDia[] {
  return series.map(({ metrica, puntos, objetivo }) => {
    const p = puntos.find((x) => x.date === dia && x.dateEnd === null);
    const escalon = elEscalonDe(objetivo, dia);
    return { metrica, valor: p && p.value !== null ? enSuUnidad(p.value, metrica) : null, de: escalon && enSuUnidad(escalon.valor, metrica), entero: dia < hoy && !!p && p.value !== null && saberDelDia(p) !== 'CON_ALGO_QUE_FALTA' };
  });
}

// ─── Una sesión, serie por serie ──────────────────────────────────────────────────────────────

/** Lo que dice una serie: arriba la carga y las repeticiones, abajo el esfuerzo. */
export interface EnUnaSerie {
  readonly arriba: string;
  readonly abajo: string | null;
}
export interface SerieDelDia {
  readonly numero: number;
  /** `null`: no estaba en el plan. */
  readonly indicado: EnUnaSerie | null;
  /** `null`: no hay registro de esa serie. */
  readonly hecho: EnUnaSerie | null;
}
export interface EjercicioDelDia {
  readonly clave: string;
  readonly nombre: string;
  /** Para la foto: el que hizo; si no se sabe cuál es, el que tenía indicado. */
  readonly exerciseId: string;
  readonly enLugarDe: string | null;
  /** Vacía si no se anotó serie por serie: van `indicado` y `hecho` enteros. */
  readonly series: readonly SerieDelDia[];
  readonly indicado: string | null;
  readonly hecho: string;
  readonly nota: string | null;
}
export interface SesionDelDia {
  readonly id: string;
  readonly nombre: string;
  readonly condicion: string;
  readonly hecha: boolean;
  readonly aparte: string | null;
  readonly ejercicios: readonly EjercicioDelDia[];
}

type Repeticiones = NonNullable<ComparacionDeEjercicio['prescripcion']['sets'][number]['repetitions']>;
const lasRepeticiones = (r: Repeticiones): string => (esPorTiempo(r) ? enSuEspacio(tiempoDeLaSerie(r.seconds)) : 'value' in r ? numero(r.value) : `${numero(r.min)}-${numero(r.max)}`);
const enSuEspacio = (t: string): string => t.replaceAll(' ', JUNTO);
/** «35 kg × 5», «6-8 rep.», «35 kg». Un tiempo («40 s», DL-263) ya trae su unidad. */
const cargaPorReps = (carga: string | null, reps: string | null): string | null => (carga && reps ? `${enSuEspacio(carga)} × ${reps}` : (carga && enSuEspacio(carga)) || (reps && (/\d$/.test(reps) ? `${reps}${JUNTO}rep.` : reps)));
const enUna = (arriba: string | null, rir: number | null): EnUnaSerie | null => {
  const esfuerzo = rir === null ? null : `RIR${JUNTO}${numero(rir)}`;
  return arriba ? { arriba, abajo: esfuerzo } : esfuerzo ? { arriba: esfuerzo, abajo: null } : null;
};
function loIndicadoA(c: ComparacionDeEjercicio, { planificada: p }: FilaDeSerie): EnUnaSerie | null {
  if (p.tipo === 'no-planificada') return null;
  const carga = p.objetivo ? p.objetivo.carga : c.cargaSugerida;
  const cuanta = carga ? cantidad(carga.value, carga.unit) : c.porcentajeRm ? `${numero(c.porcentajeRm.valor)} % RM` : null;
  return enUna(cargaPorReps(cuanta, p.repeticiones && lasRepeticiones(p.repeticiones)), p.objetivo ? p.objetivo.rir : c.rirObjetivo) ?? { arriba: 'Sin fijar', abajo: null };
}
function loHechoEn({ registrada: r }: FilaDeSerie): EnUnaSerie | null {
  if (r.tipo !== 'registrada') return null;
  const s = r.serie;
  const tiempo = s.durationSeconds ? duracionParaMostrar(s.durationSeconds * 1000) : null;
  return enUna(cargaPorReps(s.load && cantidad(s.load.value, s.load.unit), s.completedRepetitions === null ? null : numero(s.completedRepetitions)) ?? tiempo, s.rir) ?? { arriba: 'Sin números', abajo: null };
}
function unEjercicio(c: ComparacionDeEjercicio): EjercicioDelDia {
  const series = c.filas.map((f): SerieDelDia => ({ numero: f.numero, indicado: loIndicadoA(c, f), hecho: loHechoEn(f) }));
  const conSeries = c.filas.some((f) => f.registrada.tipo === 'registrada');
  const cardio = cardioDe(c.prescripcion);
  const tildadas = c.filas.some((f) => f.registrada.tipo === 'registrada' && f.registrada.serie.recordedAs === 'AS_PLANNED');
  const otro = c.realizado !== null && c.sustituido && !esElMismoEjercicio(c.identidad);
  const calentamiento = c.calentamiento.filter((s) => s.registrada !== null).length;
  return {
    clave: c.prescriptionId,
    nombre: c.realizado?.nombre ?? c.prescripto.nombre,
    exerciseId: c.realizado?.exerciseId ?? c.prescripto.exerciseId,
    enLugarDe: otro ? c.prescripto.nombre : null,
    series: conSeries ? series : [],
    indicado: cardio ? cardioEnPalabras(cardio) : enUnaLinea(series.map((s) => s.indicado)),
    hecho: c.resumen?.trim() || (c.realizado ? 'Anotado sin las series' : 'Sin registro'),
    nota: [conSeries ? c.resumen?.trim() : null, calentamiento > 0 ? `Más ${numero(calentamiento)} de calentamiento.` : null, tildadas ? 'Tildó series sin escribir: llevan los números del plan.' : null].filter(Boolean).join(' ') || null,
  };
}
/** «3 series de 10-12 rep. · RIR 2»; si no son todas iguales, una por una. */
function enUnaLinea(series: readonly (EnUnaSerie | null)[]): string | null {
  const cada = series.flatMap((s) => (s ? [[s.arriba, s.abajo].filter(Boolean).join(` ·${JUNTO}`)] : []));
  if (cada.length === 0) return null;
  return new Set(cada).size === 1 ? `${numero(cada.length)} ${cada.length === 1 ? 'serie' : 'series'} de ${cada[0]}` : cada.join(' / ');
}

/** Las sesiones de un día. `objetivos`: lo indicado a cada serie en cada versión del plan; sin ellos, lo de todo el ejercicio. */
export function lasSesionesDe(dia: string, ejecuciones: readonly EjecucionDeEntrenamiento[], objetivos: ReadonlyMap<string, ObjetivosDeLaVersion>, hoy: string): SesionDelDia[] {
  const versiones = identidadDeVersiones(ejecuciones);
  return ejecuciones
    .filter((x) => x.date === dia)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .map((x) => {
      const vigente = registroVigente(x);
      const hecha = vigente.sessionCondition !== 'NOT_COMPLETED';
      const filas = compararEjecucion(x, versiones, objetivos.get(x.planId));
      const corregida = filas[0]?.fuente.tipo === 'correccion' ? filas[0].fuente : null;
      const cuando = corregida ? `Corregida el ${elDiaCorto(fechaCivil(corregida.registradaEl, x.timeZone), hoy)}.` : x.effectiveView.kind === 'NOT_RESOLVABLE' ? 'Tiene correcciones que se contradicen: no se sabe cuál vale.' : null;
      return { id: x.executionId, nombre: x.plannedSession.label, condicion: etiquetaDeCondicionRegistrada(vigente), hecha, aparte: [vigente.reason?.trim(), vigente.sessionSummary?.description.trim(), cuando].filter(Boolean).join(' · ') || null, ejercicios: hecha ? filas.map(unEjercicio) : [] };
    });
}
