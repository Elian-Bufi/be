/**
 * Los registros de Entrenamiento, sin React ni red (`test/nuevo-entrenamiento-registros.test.mjs`): qué dice la fila de cada sesión,
 * qué filtros la dejan pasar y cómo se dicen. Lo que se compara con lo indicado sale del dominio (`componerLasSesiones`).
 * - **No saber no es no tener:** si lo indicado de una sesión no se pudo leer, no está «con diferencias» y tampoco «sin diferencias»: se
 *   cuenta aparte. Lo mismo con las notas.
 * - **Un ejercicio anotado en una frase no tiene series que contar:** no entra en «9 de 11 series».
 */
import { componerLasSesiones, numero, sumarDias, type FilaDeSesion, type NotaDeLaSesion, type NotacionDelEsfuerzo, type ObjetivosDeLaVersion, type PlanConObjetivos } from '@be/domain';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import type { LosFiltros, QueTienen } from './direccion';
import { enElTramo, enLetras, enUnaLinea, SEMANAS_DEL_CUERPO, type EjercicioHecho, type SesionHecha } from './lectura';
import type { LoHecho } from './usar-lo-hecho';

export interface SesionEnLaLista {
  readonly sesion: SesionHecha;
  /** Lo indicado y lo registrado de cada serie, como lo dice el dominio. */
  readonly fila: FilaDeSesion;
}

export const objetivosDe = (plan: PlanConObjetivos): ObjetivosDeLaVersion =>
  new Map(plan.blocks.flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)]).flatMap((s) => s.prescriptions.map((p) => [p.prescriptionId, p.sets] as const)));

/** De la más nueva a la más vieja. `indicado`: lo de cada versión; vacío, todavía no se leyó. */
export function enLaLista(lo: Pick<LoHecho, 'ejecuciones' | 'sesiones'>, indicado: ReadonlyMap<string, PlanConObjetivos | null>, notacion: NotacionDelEsfuerzo): SesionEnLaLista[] {
  const objetivos = new Map([...indicado].map(([planId, plan]) => [planId, plan ? objetivosDe(plan) : null] as const));
  const sinEsfuerzo = new Set([...indicado].flatMap(([planId, plan]) => (plan?.askSetEffort === false ? [planId] : [])));
  const filas = new Map(componerLasSesiones(lo.ejecuciones, objetivos, notacion, sinEsfuerzo).map((f) => [f.id, f]));
  return lo.sesiones.flatMap((sesion) => {
    const fila = filas.get(sesion.id);
    return fila ? [{ sesion, fila }] : [];
  });
}

/** «9 de 11 series». `null`: no la hizo, o la anotó sin series. Una adicional no suma: no estaba indicada. Un cardio tampoco: se indica
 * por minutos, aunque el plan lo guarde como una serie. */
export function cuantasDeCuantas({ sesion, fila }: SesionEnLaLista): string | null {
  const sinSeries = new Set(sesion.ejercicios.flatMap((e) => (e.indicadas === 0 ? [e.prescriptionId] : [])));
  const estados = fila.ejercicios.filter((e) => !sinSeries.has(e.prescriptionId)).flatMap((e) => e.series.map((s) => s.estado));
  const registradas = estados.filter((e) => e === 'REGISTRADA').length;
  const indicadas = registradas + estados.filter((e) => e === 'SIN_REGISTRAR').length;
  return indicadas === 0 ? null : `${numero(registradas)} de ${numero(indicadas)} ${indicadas === 1 ? 'serie' : 'series'}`;
}

/** Lo que hizo en un ejercicio, para su lugar en la fila: «67,5 kg × 10, 9, 8», lo que escribió o que no registró nada. */
export function loQueDice(e: EjercicioHecho, hecha: boolean): { readonly texto: string; readonly falta: boolean } | null {
  const linea = enUnaLinea(e);
  if (linea) return { texto: [linea.cuanto, linea.como].filter(Boolean).join(' '), falta: false };
  if (e.enUnaFrase) return { texto: e.enUnaFrase, falta: false };
  return hecha ? { texto: 'sin registrar', falta: true } : null;
}

const cortado = (nombre: string): string => nombre.split(/ con | en |, | \(/)[0]!;
/** «Sentadilla trasera», de «Sentadilla trasera con barra». Si otro ejercicio quedaría igual, los dos van con el nombre entero. */
export function nombresCortos(ejercicios: readonly { readonly clave: string; readonly nombre: string }[]): ReadonlyMap<string, string> {
  const veces = new Map<string, number>();
  for (const { nombre } of ejercicios) veces.set(cortado(nombre), (veces.get(cortado(nombre)) ?? 0) + 1);
  return new Map(ejercicios.map(({ clave, nombre }) => [clave, veces.get(cortado(nombre)) === 1 ? cortado(nombre) : nombre]));
}

// ─── Los filtros ──────────────────────────────────────────────────────────────────────────────

/** Las notas, por sesión; `null`, no se leyeron. */
export type LasNotas = ReadonlyMap<string, readonly NotaDeLaSesion[]> | null;

function tiene({ sesion, fila }: SesionEnLaLista, que: QueTienen, notas: LasNotas): boolean {
  switch (que) {
    case 'diferencias':
      return (fila.conDiferencias ?? 0) > 0;
    case 'no-pudo':
      return fila.conDesvioONoRealizada;
    case 'sin-registrar':
      return fila.sinRegistrar > 0;
    case 'nota':
      return (notas?.get(sesion.id)?.length ?? 0) > 0;
  }
}

const pasaSinMirarQueTiene = ({ sesion: s }: SesionEnLaLista, f: LosFiltros): boolean =>
  (!f.desde || s.fecha >= f.desde) && (!f.hasta || s.fecha <= f.hasta) && (!f.version || s.planId === f.version) && (!f.con || s.ejercicios.some((e) => e.clave === f.con && (e.registrado || !s.hecha)));

export const lasQuePasan = (todas: readonly SesionEnLaLista[], f: LosFiltros, notas: LasNotas): SesionEnLaLista[] => todas.filter((x) => pasaSinMirarQueTiene(x, f) && (!f.que || tiene(x, f.que, notas)));

/** De cuántas, de las que pasan lo demás, no se sabe si tienen diferencias: no se pudo leer lo indicado ese día. */
export const deCuantasNoSeSabe = (todas: readonly SesionEnLaLista[], f: LosFiltros): number => (f.que === 'diferencias' ? todas.filter((x) => pasaSinMirarQueTiene(x, f) && x.fila.clase === 'POR_SERIE' && !x.fila.seLeyoLoIndicado).length : 0);

/** «del 3 nov al 20 nov», «desde el 3 nov»; `null`, sin fechas. */
export function lasFechasDe({ desde, hasta }: Pick<LosFiltros, 'desde' | 'hasta'>, hoy: string): string | null {
  if (desde && hasta) return desde === hasta ? `el ${diaDelAnioEnCurso(desde, hoy)}` : `del ${diaDelAnioEnCurso(desde, hoy)} al ${diaDelAnioEnCurso(hasta, hoy)}`;
  return desde ? `desde el ${diaDelAnioEnCurso(desde, hoy)}` : hasta ? `hasta el ${diaDelAnioEnCurso(hasta, hoy)}` : null;
}

export const QUE_TIENE: readonly { readonly valor: QueTienen; readonly texto: string; readonly detalle: string }[] = [
  { valor: 'diferencias', texto: 'Distinto de lo indicado', detalle: 'Alguna serie quedó por encima o por debajo en repeticiones o en esfuerzo. La carga no cuenta: es una sugerencia.' },
  { valor: 'no-pudo', texto: 'No pudo, o la cambió', detalle: 'Lo que la persona avisó al registrarla.' },
  { valor: 'sin-registrar', texto: 'Series sin registrar', detalle: 'No quiere decir que no las haya hecho: no hay dato.' },
  { valor: 'nota', texto: 'Con algo que escribió', detalle: 'Lo que te contó al terminar.' },
];

export const nombreDeLaVersion = (numeroDe: ReadonlyMap<string, number>, planId: string): string => (numeroDe.has(planId) ? `Versión ${numero(numeroDe.get(planId)!)} del plan` : 'Una versión del plan');

export interface Puesto {
  readonly clave: 'fechas' | 'version' | 'con' | 'que';
  readonly texto: string;
  /** Los filtros sin ese. */
  readonly sin: LosFiltros;
}
/** Los filtros puestos, cada uno con cómo sacarlo. */
export function losPuestos(f: LosFiltros, lo: Pick<LoHecho, 'ejercicios' | 'numeroDe'>, hoy: string): Puesto[] {
  const fechas = lasFechasDe(f, hoy);
  const nombre = f.con ? (lo.ejercicios.find((e) => e.clave === f.con)?.nombre ?? 'Un ejercicio que no está en estas sesiones') : null;
  return [
    ...(fechas ? [{ clave: 'fechas', texto: `${fechas[0]!.toUpperCase()}${fechas.slice(1)}`, sin: { ...f, desde: null, hasta: null } } as const] : []),
    ...(nombre ? [{ clave: 'con', texto: nombre, sin: { ...f, con: null } } as const] : []),
    ...(f.que ? [{ clave: 'que', texto: QUE_TIENE.find((q) => q.valor === f.que)!.texto, sin: { ...f, que: null } } as const] : []),
    ...(f.version ? [{ clave: 'version', texto: nombreDeLaVersion(lo.numeroDe, f.version), sin: { ...f, version: null } } as const] : []),
  ];
}

/** Con las fechas al revés no hay ninguna sesión posible. */
export const fechasAlReves = ({ desde, hasta }: Pick<LosFiltros, 'desde' | 'hasta'>): boolean => desde !== null && hasta !== null && desde > hasta;

// ─── En una frase ─────────────────────────────────────────────────────────────────────────────

export interface LasUltimasSemanas {
  readonly hechas: number;
  readonly noPudo: number;
  /** El día de la última que hizo. */
  readonly ultima: string | null;
}
export function lasUltimasSemanas(sesiones: readonly SesionHecha[], hoy: string): LasUltimasSemanas {
  const desde = sumarDias(hoy, 1 - SEMANAS_DEL_CUERPO * 7);
  return {
    hechas: enElTramo(sesiones, desde, hoy).length,
    noPudo: sesiones.filter((s) => s.noPudo && s.fecha >= desde && s.fecha <= hoy).length,
    ultima: sesiones.find((s) => s.hecha)?.fecha ?? null,
  };
}
/** «una vez», «tres veces» */
export const cuantasVeces = (n: number): string => `${enLetras(n)} ${n === 1 ? 'vez' : 'veces'}`;
