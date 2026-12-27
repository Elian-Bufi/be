/**
 * Un día entero de una persona: lo que comió, lo que entrenó y lo demás que pasó. Sin React ni red (`test/nuevo-ficha-linea.test.mjs`).
 * - **Lo que no anotó no es un cero** ni quiere decir que no lo hizo.
 * - **Lo indicado va al lado de lo registrado,** sin restarlos ni calificar.
 */
import { numero, rasgosDeUnHecho, type EntradaDeLineaDeTiempo, type RasgoDeUnHecho } from '@be/domain';
import { fechaCompleta } from '../../../../../lib/fecha-en-palabras';
import { renglonDelHecho } from '../../../../pro/advisees/seguimiento/hecho-en-un-renglon';
import type { EjercicioHecho, Serie } from './entrenamiento';

/** «Miércoles 9 de diciembre»; el año, si no es este. */
export function tituloDelDia(dia: string, hoy: string): string {
  const entera = fechaCompleta(dia);
  const texto = dia.slice(0, 4) === hoy.slice(0, 4) ? entera.replace(/ de \d{4}$/, '') : entera;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export interface ComidaDelDia {
  readonly entrada: EntradaDeLineaDeTiempo;
  readonly nombre: string;
  readonly que: string | null;
  /** «512 kcal», como lo dice la API. */
  readonly kcal: string | null;
  readonly rasgos: readonly RasgoDeUnHecho[];
}
const detalle = (e: EntradaDeLineaDeTiempo, rotulo: string): string | null => e.details.find((d) => d.label === rotulo)?.value ?? null;
const cuandoFue = (e: EntradaDeLineaDeTiempo): number => (e.occurredAt === null ? Infinity : Date.parse(e.occurredAt));
const enOrden = (a: EntradaDeLineaDeTiempo, b: EntradaDeLineaDeTiempo): number => {
  const [x, y] = [cuandoFue(a), cuandoFue(b)];
  return x === y ? a.timelineEntryId.localeCompare(b.timelineEntryId) : x < y ? -1 : 1;
};

export function comidasDelDia(entradas: readonly EntradaDeLineaDeTiempo[]): ComidaDelDia[] {
  return entradas
    .filter((e) => e.eventType === 'MEAL_RECORDED')
    .sort(enOrden)
    .map((entrada) => {
      const { nombre, dato } = renglonDelHecho(entrada, () => '');
      return { entrada, nombre, que: dato, kcal: detalle(entrada, 'Calorías registradas'), rasgos: rasgosDeUnHecho(entrada) };
    });
}
/** Lo que ese día no fue ni una comida ni una sesión: una toma, una revisión, un plan que empezó, un formulario. */
export const loDemasDelDia = (entradas: readonly EntradaDeLineaDeTiempo[]): EntradaDeLineaDeTiempo[] => entradas.filter((e) => e.eventType !== 'MEAL_RECORDED' && e.eventType !== 'TRAINING_SESSION_RECORDED').sort(enOrden);
/** Por qué no hizo una sesión, o qué cambió, si lo contó. */
export const motivoDe = (entradas: readonly EntradaDeLineaDeTiempo[], sesion: string): string | null => {
  const e = entradas.find((x) => x.eventType === 'TRAINING_SESSION_RECORDED' && x.source.id === sesion);
  return e ? detalle(e, 'Motivo') : null;
};
/** Las sesiones de las que no hay series para mostrar: una anulada, o una que no se pudo resolver. */
export const sesionesSueltas = (entradas: readonly EntradaDeLineaDeTiempo[], conSeries: readonly string[]): EntradaDeLineaDeTiempo[] =>
  entradas.filter((e) => e.eventType === 'TRAINING_SESSION_RECORDED' && !conSeries.includes(e.source.id)).sort(enOrden);

/** El día con algo anotado más cercano, para cada lado. */
export function vecinosDe(dias: Iterable<string>, dia: string): { readonly antes: string | null; readonly despues: string | null } {
  let antes: string | null = null;
  let despues: string | null = null;
  for (const d of dias) {
    if (d < dia && (antes === null || d > antes)) antes = d;
    if (d > dia && (despues === null || d < despues)) despues = d;
  }
  return { antes, despues };
}

/** «67,5 kg × 8», «8 repeticiones». */
export function laSerie({ carga, unidad, reps }: Pick<Serie, 'carga' | 'unidad' | 'reps'>): string {
  const peso = carga === null ? null : `${numero(carga, 2)}\u00a0${unidad ?? 'kg'}`;
  if (peso && reps !== null) return `${peso} × ${numero(reps)}`;
  if (peso) return peso;
  return reps === null ? 'Sin datos' : `${numero(reps)} ${reps === 1 ? 'repetición' : 'repeticiones'}`;
}
/** «Indicado: 4 series de 8 a 10, RIR 2.» `null`, el plan no lo tenía. */
export function loIndicado({ series, indicadas, rirIndicado }: Pick<EjercicioHecho, 'series' | 'indicadas' | 'rirIndicado'>): string | null {
  if (indicadas === 0) return null;
  const franjas = new Set(series.map((s) => (s.repsIndicadas ? `${s.repsIndicadas.min}-${s.repsIndicadas.max}` : '')));
  const una = franjas.size === 1 ? (series[0]?.repsIndicadas ?? null) : null;
  const de = una === null ? '' : una.min === una.max ? ` de ${numero(una.min)}` : ` de ${numero(una.min)} a ${numero(una.max)}`;
  return `Indicado: ${numero(indicadas)} ${indicadas === 1 ? 'serie' : 'series'}${de}${rirIndicado === null ? '' : `, RIR ${numero(rirIndicado)}`}.`;
}
