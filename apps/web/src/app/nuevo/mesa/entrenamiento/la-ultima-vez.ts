/**
 * Lo que la persona hizo la última vez con cada ejercicio, al lado de lo que se le está por pedir, y cuáles están para subirle la carga.
 * Sin React ni red (`test/nuevo-mesa-ultima-vez.test.mjs`). Qué es «una vez» y qué se puede comparar lo dice el dominio (`vecesPasadas`).
 *
 * **Para subir** no es una nota: es una cuenta. Hizo todas las series que pide el plan, con el tope de las repeticiones, con el esfuerzo
 * pedido o más liviano y con la carga pedida o más. Si falta un dato, no se dice nada. Subirla es de quien arma el plan.
 * - **Se compara con la última vez de esa sesión:** con un día liviano y otro pesado, lo que hizo en uno no dice nada del otro.
 * - **Lo que tildó sin escribir no alcanza:** son los números del plan, no los suyos.
 * - **Lo que escribió al terminar se lee antes:** los números no dicen si algo le molestó. No se interpreta: se muestra, y ese queda sin
 *   tildar. Mientras no se sabe si escribió algo, tampoco se tilda.
 */
import {
  cambiaAlgo,
  cantidad,
  cardioDe,
  COPY_NOTACION_DEL_ESFUERZO,
  esfuerzoEnCampo,
  fechaEnPocasPalabras,
  implementoDelEjercicio,
  loQueSeHizo,
  marcaDelPlan,
  numero,
  objetivosEfectivos,
  pasoDeLasCargas,
  redondeoDelEjercicio,
  textoDeLaSerie,
  vecesPasadas,
  type EjecucionDeEntrenamiento,
  type NotacionDelEsfuerzo,
  type NotaDeLaSesion,
  type SerieDeLaVezPasada,
  type VezPasada,
} from '@be/domain';
import { prescripcionesDe, type Citados, type Estado, type PrescripcionE } from './borrador';
import { conElEjercicio, sesionesEn } from './cambios';
import type { Lugar } from './historia';
import { laQueRige } from './progresion';
import { esCalentamiento, vaEnPorcentaje, type UnidadDeCarga } from './series';

/** Cuántas veces se ven adentro de un ejercicio. */
export const CUANTAS_VECES = 4;

/** Las últimas veces de cada ejercicio del borrador, por su identificador del catálogo. */
export type LasVeces = ReadonlyMap<string, readonly VezPasada[]>;
export const lasVecesDe = (ejecuciones: readonly EjecucionDeEntrenamiento[], ids: readonly string[], hoy: string): LasVeces => new Map(ids.map((id) => [id, vecesPasadas(ejecuciones, id, { cuantas: CUANTAS_VECES, hasta: hoy })]));

/** «8», o «8 / 8 / 7» si cambian. Una que falta se dice: no se corre la de otra a su lugar. */
const sinRepetir = (valores: readonly string[]): string => (new Set(valores).size === 1 ? valores[0]! : valores.join(' / '));
const juntas = (valores: readonly (number | null)[]): string => sinRepetir(valores.map((v) => (v === null ? '—' : numero(v, 2))));

/** Las series de a una, en la notación del plan. Si falta alguna, cada una lleva su número: no se corre una al lugar de otra. */
export function deAUna(series: readonly SerieDeLaVezPasada[], notacion: NotacionDelEsfuerzo): string {
  const seguidas = series.every((s, n) => s.numero === n + 1);
  return series.map((s) => `${seguidas ? '' : `serie ${numero(s.numero)}: `}${textoDeLaSerie(s, notacion)}`).join(', ');
}
/** Lo que hay que saber de esa vez para leerla: qué no escribió ella, con qué ejercicio fue, y si se cargó o se corrigió después. */
export function loQueAclara(v: VezPasada): readonly string[] {
  const series = v.como.tipo === 'series' ? v.como.series : [];
  const sinEscribir = series.filter((s) => s.cargaRapida).length > 1 ? 'tildadas sin escribir' : 'tildada sin escribir';
  return [...new Set(series.flatMap((s) => marcaDelPlan(s, sinEscribir) ?? [])), ...(v.como.tipo === 'series' && v.como.enLugarDe ? [`en lugar de ${v.como.enLugarDe}`] : []), ...(v.cargadaOtroDia ? ['cargada otro día'] : []), ...(v.corregida ? ['corregida'] : [])];
}
/** «3 × 8 · 60 kg · RIR 2», como el renglón de lo que se pide. Lo que no se puede juntar así va de a una serie. */
export function enUnRenglon(v: VezPasada, notacion: NotacionDelEsfuerzo): string {
  if (v.como.tipo !== 'series') return loQueSeHizo(v, 'profesional');
  const { series } = v.como;
  const unidades = new Set(series.flatMap((s) => (s.carga ? [s.carga.unit] : [])));
  if (unidades.size > 1 || series.some((s) => s.repeticiones === null)) return deAUna(series, notacion);
  const cargas = series.map((s) => s.carga?.value ?? null);
  const esfuerzos = series.map((s) => s.rir);
  const partes = [`${series.length} × ${juntas(series.map((s) => s.repeticiones))}`];
  if (unidades.size === 1) partes.push(`${juntas(cargas)} ${[...unidades][0]}`);
  if (esfuerzos.some((r) => r !== null)) partes.push(`${COPY_NOTACION_DEL_ESFUERZO.etiqueta[notacion]} ${sinRepetir(esfuerzos.map((r) => (r === null ? '—' : esfuerzoEnCampo(r, notacion))))}`);
  return partes.join(' · ');
}
export const cuandoFue = (v: Pick<VezPasada, 'fecha'>, hoy: string): string => fechaEnPocasPalabras(v.fecha, hoy);

/** La última vez de un ejercicio de la sesión que se arma. `deOtra`: la que hay es de otro día del plan, y no se compara con este. */
export interface SuUltimaVez {
  readonly vez: VezPasada;
  readonly deOtra: boolean;
}
/**
 * Un ejercicio que está en un solo lugar de la semana tiene una sola última vez. Si está en varios, la suya es la de esa indicación o la
 * de esa sesión, por su nombre; un nombre que se repite no alcanza para saber cuál.
 */
export function suUltimaVez(e: Estado, lugar: Lugar, p: PrescripcionE, citados: Citados, veces: LasVeces): SuUltimaVez | null {
  const cual = (x: PrescripcionE): string | null => citados[x.exerciseVersionId]?.exerciseId ?? null;
  const [id, sesiones] = [cual(p), sesionesEn(e.bloques, lugar)];
  const suyas = id === null ? [] : (veces.get(id) ?? []);
  if (suyas.length === 0) return null;
  const donde = sesiones.flatMap((s) => s.prescriptions.filter((x) => cual(x) === id).map(() => s.label?.trim() ?? ''));
  if (donde.length <= 1) return { vez: suyas[0]!, deOtra: false };
  const nombre = sesiones[lugar.sesion]?.label?.trim() ?? '';
  const porNombre = nombre !== '' && donde.filter((x) => x === nombre).length === 1;
  const vez = suyas.find((v) => (p.prescriptionId !== undefined && v.prescriptionId === p.prescriptionId) || (porNombre && v.sesion.trim() === nombre));
  return vez ? { vez, deOtra: false } : { vez: suyas[0]!, deOtra: true };
}

// ─── Para subir ───────────────────────────────────────────────────────────────────────────────

/** Lo que escribió de cada sesión. `null`: todavía no se sabe, o no se pudo leer. */
export type LasNotas = ReadonlyMap<string, readonly Pick<NotaDeLaSesion, 'text'>[]> | null;
export const loQueEscribio = (notas: LasNotas, sesion: string): readonly string[] => (notas?.get(sesion) ?? []).map((n) => n.text);
/** Si puede subirse sin mirar nada más. */
export const sinNadaQueLeer = (notas: LasNotas, sesion: string): boolean => notas !== null && loQueEscribio(notas, sesion).length === 0;

export interface ParaSubir {
  /** La sesión de la que sale la cuenta. */
  readonly ejecucion: string;
  /** La que pide el plan, y la que quedaría. */
  readonly de: number;
  readonly a: number;
  readonly unidad: UnidadDeCarga;
  readonly porQue: string;
}
/** El tope de lo que piden las repeticiones. `null`: va por tiempo, o no dice cuántas. */
function elTope(r: PrescripcionE['sets'][number]['repetitions']): number | null {
  if (!r || 'seconds' in r) return null;
  const n = 'value' in r ? r.value : r.max;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}
/**
 * Mucho más de lo pedido no es un paso arriba: casi siempre la carga se contaba distinto ese día (en total, y no por mancuerna), y el
 * registro no dice cómo.
 */
const ES_OTRA_CUENTA = 1.5;
/** Las repeticiones y, si se piden, el RIR los escribió ella. La carga puede venir del plan: es la que tenía que usar. */
const loEscribio = (s: SerieDeLaVezPasada, conRir: boolean): boolean => !s.cargaRapida && !s.delPlan.includes('completedRepetitions') && !(conRir && s.delPlan.includes('rir'));
const loHizo = (s: SerieDeLaVezPasada, pide: { readonly reps: number; readonly carga: number; readonly rir: number | null }, unidad: UnidadDeCarga): boolean =>
  loEscribio(s, pide.rir !== null) && s.repeticiones !== null && s.repeticiones >= pide.reps && s.carga !== null && s.carga.unit === unidad && s.carga.value >= pide.carga && s.carga.value < pide.carga * ES_OTRA_CUENTA && (pide.rir === null || (s.rir !== null && s.rir >= pide.rir));

/**
 * `null` si no hay qué decir. Tampoco se dice nada si el ejercicio ya tiene cómo avanzar (una progresión, o un porcentaje del 1RM), ni si
 * sus series llevan cargas distintas: ahí no hay una sola carga que subir.
 */
export function paraSubir(e: Estado, q: { readonly lugar: Lugar; readonly ejercicio: number }, p: PrescripcionE, vez: VezPasada | undefined, nombre: string, hoy: string): ParaSubir | null {
  if (!vez || vez.como.tipo !== 'series' || !vez.comparable) return null;
  if (cardioDe(p) || vaEnPorcentaje(p) || cambiaAlgo(laQueRige(e, q).regla)) return null;
  const pide = objetivosEfectivos(p).flatMap((o, n) => {
    const s = p.sets[n]!;
    return esCalentamiento(s) ? [] : [{ reps: elTope(s.repetitions), carga: o.suggestedLoad ?? null, rir: o.rir ?? null }];
  });
  const carga = pide[0]?.carga;
  if (!carga || !(carga.value > 0) || pide.some((x) => x.carga?.value !== carga.value || x.carga.unit !== carga.unit)) return null;
  const { series } = vez.como;
  if (series.length < pide.length) return null;
  if (!pide.every((x, n) => x.reps !== null && loHizo(series[n]!, { reps: x.reps, carga: carga.value, rir: x.rir }, carga.unit))) return null;
  const paso = pasoDeLasCargas(redondeoDelEjercicio(e.planificacion, p.prescriptionId), implementoDelEjercicio(nombre, p.loadBasis ?? null), carga.value, carga.unit);
  const pedidas = pide.length === 1 ? 'la serie' : `las ${pide.length} series`;
  return { ejecucion: vez.executionId, de: carga.value, a: Math.round((carga.value + paso) * 100) / 100, unidad: carga.unit, porQue: `Hizo ${pedidas} con lo que pide el plan: ${enUnRenglon(vez, e.notacion)}, ${cuandoFue(vez, hoy)}.` };
}
export const cuantoSube = (s: ParaSubir): string => `+${cantidad(Math.round((s.a - s.de) * 100) / 100, s.unidad)}`;

export interface UnoParaSubir extends ParaSubir {
  readonly ejercicio: number;
  readonly sesion: number;
  readonly clave: string;
  readonly nombre: string;
}
/** Los de todas las sesiones de la fase que se mira. */
export function losQueEstanParaSubir(e: Estado, lugar: Lugar, citados: Citados, nombreDe: (version: string) => string, veces: LasVeces, hoy: string): readonly UnoParaSubir[] {
  return sesionesEn(e.bloques, lugar).flatMap((s, sesion) =>
    s.prescriptions.flatMap((p, ejercicio) => {
      const nombre = nombreDe(p.exerciseVersionId);
      const suya = suUltimaVez(e, { ...lugar, sesion }, p, citados, veces);
      const uno = suya && !suya.deOtra ? paraSubir(e, { lugar: { ...lugar, sesion }, ejercicio }, p, suya.vez, nombre, hoy) : null;
      return uno ? [{ ...uno, ejercicio, sesion, nombre, clave: p.prescriptionId ?? `${sesion}|${ejercicio}` }] : [];
    }),
  );
}

/** Sube solo la carga de las series de trabajo: las aproximaciones quedan con la suya, dicha en cada una. */
export function conMasCarga(p: PrescripcionE, { a, unidad }: Pick<ParaSubir, 'a' | 'unidad'>): PrescripcionE {
  const llevaban = objetivosEfectivos(p);
  const { suggestedLoad: _comun, ...sinLaComun } = p;
  return { ...sinLaComun, sets: p.sets.map((s, n) => ({ ...s, suggestedLoad: esCalentamiento(s) ? (llevaban[n]!.suggestedLoad ?? null) : { value: a, unit: unidad } })) };
}
export const subirlos = (e: Estado, lugar: Lugar, cuales: readonly Pick<UnoParaSubir, 'sesion' | 'ejercicio' | 'a' | 'unidad'>[]): Estado => cuales.reduce((hasta, x) => conElEjercicio(hasta, { ...lugar, sesion: x.sesion }, x.ejercicio, (p) => conMasCarga(p, x)), e);

/** Los identificadores del catálogo de todo el borrador. */
export const losDelBorrador = (e: Estado, citados: Citados): readonly string[] => [...new Set(prescripcionesDe(e.bloques).flatMap((p) => citados[p.exerciseVersionId]?.exerciseId ?? []))].sort();
