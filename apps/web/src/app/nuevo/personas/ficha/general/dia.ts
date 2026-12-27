/**
 * Un día entero de una persona: lo que comió, lo que entrenó y lo demás que pasó. Sin React ni red (`test/nuevo-ficha-linea.test.mjs`).
 * - **Lo que no anotó no es un cero** ni quiere decir que no lo hizo.
 * - **Lo indicado va al lado de lo registrado,** sin restarlos ni calificar.
 */
import { numero, rasgosDeUnHecho, tiempoDeLaSerie, type EntradaDeLineaDeTiempo, type RasgoDeUnHecho } from '@be/domain';
import { fechaCompleta } from '../../../../../lib/fecha-en-palabras';
import { diaCivil, rangoCivil } from '../../../../../lib/formato';
import { renglonDelHecho } from '../../../../pro/advisees/seguimiento/hecho-en-un-renglon';
import type { Area } from '../../lectura';
import type { Indicado, Serie } from './entrenamiento';
import type { Rango } from './mirada';

/** «Miércoles 9 de diciembre»; el año, si no es este. */
export function tituloDelDia(dia: string, hoy: string): string {
  const entera = fechaCompleta(dia);
  const texto = dia.slice(0, 4) === hoy.slice(0, 4) ? entera.replace(/ de \d{4}$/, '') : entera;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** «Del 9 al 14 de diciembre», como en toda la ficha; un día solo se dice una vez. */
export const lasFechas = ({ desde, hasta }: Rango): string => (desde === hasta ? diaCivil(desde) : rangoCivil(desde, hasta));
/** Un día vacío no dice qué hizo. Habla solo de lo que esa persona comparte. */
export function noQuiereDecir(areas: readonly Area[]): string {
  const que = [areas.includes('nutricion') ? 'comido' : null, areas.includes('entrenamiento') ? 'entrenado' : null].filter((q) => q !== null).join(' o ');
  return que ? ` No quiere decir que no haya ${que}: no lo anotó.` : '';
}
/** La API manda las calorías sin el punto de los miles. */
export const conMiles = (valor: string): string => valor.replace(/^\d{4,}(?= kcal)/, (n) => numero(Number(n)));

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
      return { entrada, nombre, que: dato, kcal: ((k) => k && conMiles(k))(detalle(entrada, 'Calorías registradas')), rasgos: rasgosDeUnHecho(entrada) };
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
export function laSerie({ carga, unidad, reps, segundos }: Pick<Serie, 'carga' | 'unidad' | 'reps' | 'segundos'>): string {
  const peso = carga === null ? null : `${numero(carga, 2)}\u00a0${unidad ?? 'kg'}`;
  const tiempo = reps === null && segundos ? tiempoDeLaSerie(segundos) : null;
  if (peso && reps !== null) return `${peso} × ${numero(reps)}`;
  if (peso) return tiempo ? `${peso}, ${tiempo}` : peso;
  if (tiempo) return tiempo;
  return reps === null ? 'Sin datos' : `${numero(reps)} ${reps === 1 ? 'repetición' : 'repeticiones'}`;
}
/** «Indicado: 4 series de 8 a 10, RIR 2.» «Indicado: 3 series de 40 s.» «Indicado: duración 15 min.» `null`, no hay nada indicado para decir. */
export function loIndicado({ series, reps, segundos, rir, parametros, esCardio }: Indicado): string | null {
  const de = segundos !== null ? ` de ${tiempoDeLaSerie(segundos)}` : reps === null ? '' : reps.min === reps.max ? ` de ${numero(reps.min)}` : ` de ${numero(reps.min)} a ${numero(reps.max)}`;
  const partes = [
    series > 0 && !esCardio ? `${numero(series)} ${series === 1 ? 'serie' : 'series'}${de}` : null,
    rir === null ? null : `RIR ${numero(rir)}`,
    // «Tiempo: 35 s» va en el medio de una frase.
    ...parametros.map((p) => p.replace(/^(.)([^:]*): /, (_, a: string, b: string) => `${a.toLocaleLowerCase('es')}${b} `)),
  ].filter((p) => p !== null);
  return partes.length === 0 ? null : `Indicado: ${partes.join(', ')}.`;
}
