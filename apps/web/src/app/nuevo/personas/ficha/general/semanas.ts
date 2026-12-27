/**
 * El chequeo semanal en General (DL-261): lo que contó cada semana al lado de lo que registró en esos mismos siete días. Acá se arma;
 * `chequeo.tsx` lo dibuja. Una semana sin responder no es un cero, y que dos cosas coincidan no dice que una cause la otra.
 */
import { COPY_CHEQUEO, diasDelChequeo, hechosPorChequeo, loQueCoincide, type ChequeoDeLaPersona, type DiaDelChequeo, type SemanaDelChequeo } from '@be/domain';
import { realizada, type Sesion } from './entrenamiento';
import { sinLeerEn } from './leer';
import type { Rango } from './mirada';
import type { LoComido } from './nutricion';

export interface UnaSemana extends SemanaDelChequeo {
  /** Los siete días de los que habla. */
  readonly dias: Rango;
  /** `null`: no se ven sus sesiones, o falta leerlas. */
  readonly sesiones: number | null;
  /** Cuántos de los siete días tienen alguna comida registrada. */
  readonly conComidas: number | null;
}

export interface LoRegistrado {
  readonly sesiones: { readonly todas: readonly Sesion[]; readonly sinLeer: readonly Rango[] } | null;
  readonly comido: { readonly lo: Pick<LoComido, 'puntos'>; readonly sinLeer: readonly Rango[] } | null;
}

export function lasSemanas(semanas: ChequeoDeLaPersona['weeks'], { sesiones, comido }: LoRegistrado, hoy: string): UnaSemana[] {
  const fechas = semanas.map((s) => s.date);
  const deSesiones = sesiones && hechosPorChequeo(fechas, sesiones.todas.filter(realizada).map((s) => s.dia), hoy);
  const deComidas = comido && hechosPorChequeo(fechas, comido.lo.puntos.filter((p) => p.n > 0).map((p) => p.date), hoy);
  return semanas.map((s, i) => {
    const dias = diasDelChequeo(s.date);
    return {
      ...s,
      dias,
      sesiones: sesiones && !sinLeerEn(sesiones.sinLeer, dias) ? (deSesiones?.[i] ?? null) : null,
      conComidas: comido && !sinLeerEn(comido.sinLeer, dias) ? (deComidas?.[i] ?? null) : null,
    };
  });
}

/** La que se muestra al llegar: la última que respondió o, si no respondió ninguna, la más nueva. */
export function laDeEntrada(semanas: readonly SemanaDelChequeo[]): string | null {
  return (semanas.findLast((s) => s.answer !== null) ?? semanas.at(-1))?.date ?? null;
}

/** «los domingos», «los lunes». */
export const losDias = (d: DiaDelChequeo): string => `los ${COPY_CHEQUEO.dia[d]}${d >= 6 ? 's' : ''}`;

/** Cuándo se lo pregunta. `null` si está apagado. */
export function cuandoPregunta({ status, weekday, nextDate }: ChequeoDeLaPersona, hoy: string, elDia: (dia: string) => string): string | null {
  if (status === 'OFF' || weekday === null) return null;
  return `Se lo pregunta ${losDias(weekday)}.${nextDate === null ? '' : nextDate === hoy ? ' Hoy le toca.' : ` La próxima, el ${elDia(nextDate)}.`}`;
}

const enSesiones = (n: number): string => (n === 0 ? 'ninguna sesión' : n === 1 ? '1 sesión' : `${n} sesiones`);
const enUnaLista = (que: readonly string[]): string => (que.length < 2 ? que.join('') : `${que.slice(0, -1).join(', ')} y ${que.at(-1)}`);

/** Lo que coincide en las mismas semanas, con el número de cada una. `null` si no hay de los dos lados. */
export function loQueCoincidio(semanas: readonly UnaSemana[], elDia: (dia: string) => string): string | null {
  const lo = loQueCoincide(semanas.map((s) => ({ date: s.date, rest: s.answer?.rest ?? null, energy: s.answer?.energy ?? null, sessions: s.sesiones })));
  if (!lo) return null;
  const cada = (de: typeof lo.bajas) => enUnaLista(de.map((s) => `${elDia(s.date)} (${enSesiones(s.sessions)})`));
  // Entre comillas: es lo que tocó la persona, no una calificación de BE.
  return `Respondió descanso «${COPY_CHEQUEO.nivel.rest.LOW}» o energía «${COPY_CHEQUEO.nivel.energy.LOW}» en las semanas del ${cada(lo.bajas)}. Las otras que respondió: ${cada(lo.otras)}. Que coincidan no quiere decir que una cosa cause la otra.`;
}
