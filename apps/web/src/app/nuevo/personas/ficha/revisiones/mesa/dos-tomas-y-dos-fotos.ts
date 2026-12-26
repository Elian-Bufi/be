/**
 * Lo que se vio en dos tomas o en dos fotos: con cuáles empieza, qué se le cambia y si todavía están. Sin React ni red
 * (`test/nuevo-revisiones-tomas-y-fotos.test.mjs`).
 * - **La más nueva es siempre la segunda.** Al elegir una que se cruza con la otra, se dan vuelta.
 * - **Se señala una medida, y no un tramo:** la letra va sobre la toma más nueva.
 * - **Lo elegido no se cambia solo.** Si una foto se retiró o una toma ya no está, se dice, y otra se elige a mano.
 */
import { MAXIMO_DE_MEDIDAS_DE_LA_FIGURA, MAXIMO_DE_SENALES_POR_HALLAZGO, type Hallazgo, type PoseDeChequeo, type Senal } from '@be/domain';
import type { ChequeoDelComparador } from '../../../../../../lib/fotos-de-chequeo';
import { conIdLocal } from '../../../../../pro/advisees/informe/armado-reglas';
import { deATomas, lasDe, lasPrimeras, type Medida, type Par, type Toma } from '../../antropometria/lectura';
import { laFotoDe, loQueSeCompara } from '../../antropometria/lectura-de-las-fotos';
import { elDiaCorto } from '../tiempo';
import type { Visto } from './reglas';

type Evidencia = NonNullable<Hallazgo['evidence']>;
export type DosTomas = Extract<Evidencia, { kind: 'FIGURE' }>;
export type DosFotos = Extract<Evidencia, { kind: 'PHOTOS' }>;
export type Cual = 'antes' | 'despues';

export const lasTomasDe = (v: Pick<Hallazgo, 'evidence'>): DosTomas | null => (v.evidence?.kind === 'FIGURE' ? v.evidence : null);
export const lasFotosDe = (v: Pick<Hallazgo, 'evidence'>): DosFotos | null => (v.evidence?.kind === 'PHOTOS' ? v.evidence : null);

/** Lo que se sabe de esa persona. `null`: todavía no se leyó, o no se pudo; de eso no se dice que falta. */
export interface LoQueHay {
  /** De la más vieja a la más nueva. */
  readonly tomas: readonly Toma[] | null;
  readonly chequeos: readonly ChequeoDelComparador[] | null;
}

// ─── Dos tomas ────────────────────────────────────────────────────────────────────────────────

const CUANTAS_DE_ENTRADA = 4;
/** Las que se ofrecen: lo que se midió en alguna de las dos. Lo que se calcula no es de la figura. */
export const lasQueSeOfrecen = (medidas: readonly Medida[], e: Pick<DosTomas, 'currentTakeId' | 'comparedTakeId'>): Par[] => deATomas(lasDe(medidas, null), e.comparedTakeId, e.currentTakeId);

/** Con cuáles empieza: las que se pueden restar; si no hay ninguna, las que tenga la más nueva. */
function deEntrada(medidas: readonly Medida[], antes: string, despues: string): string[] {
  const pares = lasQueSeOfrecen(medidas, { currentTakeId: despues, comparedTakeId: antes });
  const conResta = pares.filter((p) => p.cambio);
  return lasPrimeras((conResta.length > 0 ? conResta : pares.filter((p) => p.despues.tipo !== 'falta')).map((p) => p.medida), null, CUANTAS_DE_ENTRADA).map((m) => m.clave);
}

/**
 * La última toma hasta donde llega la revisión y la anterior con la que se pueda comparar algo: una toma corta, de solo el peso, no
 * deja afuera a la más completa si no comparten ninguna medida. `null`: no hay dos.
 */
export function vistoEnTomas(tomas: readonly Toma[], medidas: readonly Medida[], hasta: string): Visto | null {
  const hastaAhi = tomas.filter((t) => t.dia <= hasta);
  const suyas = hastaAhi.length > 1 ? hastaAhi : tomas;
  const despues = suyas.at(-1);
  const anteriores = suyas.slice(0, -1).reverse();
  const antes = despues && (anteriores.find((t) => lasQueSeOfrecen(medidas, { currentTakeId: despues.id, comparedTakeId: t.id }).some((p) => p.cambio && p.medida.clave !== 'talla')) ?? anteriores[0]);
  if (!despues || !antes) return null;
  const measures = deEntrada(medidas, antes.id, despues.id);
  return measures.length === 0 ? null : conIdLocal<Hallazgo>({ title: '', explanation: '', evidence: { kind: 'FIGURE', currentTakeId: despues.id, comparedTakeId: antes.id, measures }, signals: [] });
}

/** Cambia una de las dos. Las medidas elegidas quedan si alguna de las dos las tiene; las señaladas, también. */
export function conOtraToma(v: Visto, cual: Cual, id: string, tomas: readonly Toma[], medidas: readonly Medida[]): Visto {
  const e = lasTomasDe(v);
  if (!e) return v;
  const otra = cual === 'antes' ? e.currentTakeId : e.comparedTakeId;
  if (otra === id) return v;
  const lugar = (x: string): number => tomas.findIndex((t) => t.id === x);
  // La otra ya no está: no hay con qué cruzarse.
  const derecho = lugar(otra) < 0 || (cual === 'antes' ? lugar(id) < lugar(otra) : lugar(id) > lugar(otra));
  const [antes, despues] = (cual === 'antes') === derecho ? [id, otra] : [otra, id];
  const hay = new Set(lasQueSeOfrecen(medidas, { currentTakeId: despues, comparedTakeId: antes }).map((p) => p.medida.clave));
  const quedan = e.measures.filter((m) => hay.has(m));
  const measures = quedan.length > 0 ? quedan : deEntrada(medidas, antes, despues);
  return measures.length === 0 ? v : conSusSenales({ ...v, evidence: { kind: 'FIGURE', currentTakeId: despues, comparedTakeId: antes, measures } });
}
/** Las señales van sobre la toma más nueva, y solo en medidas que se muestran. */
function conSusSenales(v: Visto): Visto {
  const e = lasTomasDe(v);
  if (!e) return v;
  return { ...v, signals: v.signals.flatMap((s): Senal[] => (s.kind === 'POINT' && s.siteKey && e.measures.includes(s.siteKey) ? [{ ...s, at: { kind: 'TAKE', takeId: e.currentTakeId } }] : [])) };
}

/** Siempre queda una: sin ninguna, no hay nada que mirar. */
export function conMedidas(v: Visto, claves: readonly string[]): Visto {
  const e = lasTomasDe(v);
  const measures = [...new Set(claves)].slice(0, MAXIMO_DE_MEDIDAS_DE_LA_FIGURA);
  return e && measures.length > 0 ? conSusSenales({ ...v, evidence: { ...e, measures } }) : v;
}

const enLaMedida = (s: Senal, clave: string): boolean => s.kind === 'POINT' && s.siteKey === clave;
export const letraDeLaMedida = (v: Pick<Hallazgo, 'signals'>, letras: readonly string[], clave: string): string | null => letras[v.signals.findIndex((s) => enLaMedida(s, clave))] ?? null;
/** Señala una medida o, si ya lo estaba, la deja como las demás. */
export function senalar(v: Visto, clave: string): Visto {
  const e = lasTomasDe(v);
  if (!e || !e.measures.includes(clave)) return v;
  if (v.signals.some((s) => enLaMedida(s, clave))) return { ...v, signals: v.signals.filter((s) => !enLaMedida(s, clave)) };
  return v.signals.length >= MAXIMO_DE_SENALES_POR_HALLAZGO ? v : { ...v, signals: [...v.signals, { kind: 'POINT', at: { kind: 'TAKE', takeId: e.currentTakeId }, siteKey: clave, label: null }] };
}

// ─── Dos fotos ────────────────────────────────────────────────────────────────────────────────

/** El par de una pose, como lo elige Antropometría. Con uno que ya no está, el primero con el último. `null`: no hay dos. */
function elPar(chequeos: readonly ChequeoDelComparador[], pose: PoseDeChequeo | null, antes: string | null, despues: string | null): Pick<DosFotos, 'pose' | 'checkAId' | 'checkBId'> | null {
  const c = loQueSeCompara(chequeos, { como: 'lado', pose, antes, despues });
  return c.antes && c.despues && c.antes.id !== c.despues.id ? { pose: c.pose, checkAId: c.antes.id, checkBId: c.despues.id } : null;
}
export function vistoEnFotos(chequeos: readonly ChequeoDelComparador[]): Visto | null {
  const par = elPar(chequeos, null, null, null);
  return par && conIdLocal<Hallazgo>({ title: '', explanation: '', evidence: { kind: 'PHOTOS', ...par, mode: 'SIDE_BY_SIDE' }, signals: [] });
}
/** Las poses que se pueden comparar: las que tienen dos chequeos. */
export const posesDeADos = (chequeos: readonly ChequeoDelComparador[], poses: readonly PoseDeChequeo[]): PoseDeChequeo[] => poses.filter((p) => chequeos.filter((c) => laFotoDe(c, p) !== null).length > 1);
export function conOtrasFotos(v: Visto, chequeos: readonly ChequeoDelComparador[], cambio: { readonly pose?: PoseDeChequeo; readonly antes?: string | null; readonly despues?: string | null }): Visto {
  const e = lasFotosDe(v);
  const par = e && elPar(chequeos, cambio.pose ?? e.pose, cambio.antes ?? e.checkAId, cambio.despues ?? e.checkBId);
  return e && par ? { ...v, evidence: { ...e, ...par } } : v;
}
export const conManera = (v: Visto, mode: DosFotos['mode']): Visto => {
  const e = lasFotosDe(v);
  return e ? { ...v, evidence: { ...e, mode } } : v;
};

/** Un lado de lo que se eligió: su foto, si sigue, y de qué día es, si se sabe. */
export interface UnLado {
  readonly foto: string | null;
  readonly dia: string | null;
}
export function losLados(e: DosFotos, chequeos: readonly ChequeoDelComparador[]): readonly [UnLado, UnLado] {
  const lado = (id: string): UnLado => {
    const c = chequeos.find((x) => x.id === id) ?? null;
    return { foto: laFotoDe(c, e.pose), dia: c?.fecha ?? null };
  };
  return [lado(e.checkAId), lado(e.checkBId)];
}

// ─── Qué se dice ──────────────────────────────────────────────────────────────────────────────

/** Lo que se eligió y hoy no está: por eso no se puede registrar. Nada, si no se sabe. */
export function porQueYaNoEsta(v: Pick<Hallazgo, 'evidence'>, { tomas, chequeos }: LoQueHay): string | null {
  const [t, f] = [lasTomasDe(v), lasFotosDe(v)];
  if (t && tomas && [t.comparedTakeId, t.currentTakeId].some((id) => !tomas.some((x) => x.id === id))) return 'Una de las tomas ya no está: elegí otra.';
  if (f && chequeos && losLados(f, chequeos).some((l) => l.foto === null)) return 'Una de las fotos ya no está: elegí otras, o sacá esto que viste.';
  return null;
}
/**
 * Lo que se eligió y es de después de donde llega la revisión: se dice, y no se saca. Pasa cuando sin esa no había dos para comparar,
 * o cuando se la eligió a mano. Nada, si no se sabe.
 */
export function porQueEsPosterior(v: Pick<Hallazgo, 'evidence'>, { tomas, chequeos }: LoQueHay, hasta: string, hoy: string): string | null {
  const [t, f] = [lasTomasDe(v), lasFotosDe(v)];
  const decir = (dias: readonly (string | null)[], una: string, dos: string): string | null => {
    const despues = dias.filter((d) => d !== null && d > hasta);
    if (despues.length === 0) return null;
    return despues.length === dias.length && dias.length > 1 ? `${dos} de después del período que revisás.` : `${una} del ${elDiaCorto(despues[0] ?? '', hoy)} es de después del período que revisás.`;
  };
  if (t && tomas) return decir([t.comparedTakeId, t.currentTakeId].map((id) => tomas.find((x) => x.id === id)?.dia ?? null), 'La toma', 'Las dos tomas son');
  if (f && chequeos) return decir(losLados(f, chequeos).map((l) => (l.foto === null ? null : l.dia)), 'La foto', 'Las dos fotos son');
  return null;
}
/** «30 oct y 14 dic». Vacío si no es de dos tomas ni de dos fotos, o si todavía no se sabe. */
export function losDosDias(v: Pick<Hallazgo, 'evidence'>, { tomas, chequeos }: LoQueHay, hoy: string): string {
  const [t, f] = [lasTomasDe(v), lasFotosDe(v)];
  // Una toma trae su hora solo cuando hay otra del mismo día: «30 oct y 30 oct» no dice cuál es cuál.
  if (t && tomas) return [t.comparedTakeId, t.currentTakeId].map((id) => tomas.find((x) => x.id === id)).filter((x) => x !== undefined).map((x) => `${elDiaCorto(x.dia, hoy)}${x.hora ? `, ${x.hora}` : ''}`).join(' y ');
  const dias = f && chequeos ? losLados(f, chequeos).map((l) => l.dia) : [];
  return dias
    .filter((d) => d !== null)
    .map((d) => elDiaCorto(d, hoy))
    .join(' y ');
}
