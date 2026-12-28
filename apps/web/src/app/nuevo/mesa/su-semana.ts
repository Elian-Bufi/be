/**
 * Cómo viene la persona, para tenerlo a la vista mientras se arma su próximo plan: lo que contestó en su último chequeo semanal (DL-261)
 * y en cuántas semanas se repite. Sin React (`test/nuevo-mesa-como-viene.test.mjs`).
 * - **Son sus respuestas, contadas.** BE no dice por qué ni qué cambiar.
 * - **Se cuentan las semanas del plan que hoy usa,** que es el que se está por cambiar; si todavía no contestó ninguna con ese plan,
 *   todas las que haya, y se dice.
 * - **Una semana sin responder no cuenta:** no se sabe.
 */
import { COPY_CHEQUEO, diasDelChequeo, PREGUNTAS_DEL_CHEQUEO, type ChequeoDeLaPersona, type LoQueContoDeSuSemana } from '@be/domain';

type Pregunta = (typeof PREGUNTAS_DEL_CHEQUEO)[number] | 'hardest';

export interface UnaRespuesta {
  readonly clave: Pregunta;
  readonly pregunta: string;
  readonly respuesta: string;
  /** Si conviene mirarla al armar el plan. */
  readonly resalta: boolean;
  /** En cuántas de las que se cuentan contestó lo mismo. `null`: hay una sola, o fue solo esta. */
  readonly veces: number | null;
}
export interface ComoViene {
  /** Los días de los que habló la última vez. */
  readonly dias: { readonly desde: string; readonly hasta: string };
  readonly respuestas: readonly UnaRespuesta[];
  readonly mensaje: string | null;
  /** Cuántas semanas se cuentan, y si son las del plan que hoy usa. */
  readonly semanas: number;
  readonly conEstePlan: boolean;
}

/** Lo que se sale de lo común en cada pregunta. */
const RESALTA: Readonly<Record<Pregunta, (r: LoQueContoDeSuSemana) => boolean>> = {
  hunger: (r) => r.hunger !== 'MEDIUM',
  energy: (r) => r.energy === 'LOW',
  rest: (r) => r.rest === 'LOW',
  hardest: (r) => r.hardest !== 'NOTHING',
};
const dicha = (p: Pregunta, r: LoQueContoDeSuSemana): string => (p === 'hardest' ? COPY_CHEQUEO.costo[r.hardest] : COPY_CHEQUEO.nivel[p][r[p]]);

/** `desde`: el día en que empezó a usar su plan de hoy. `null` en todo: todavía no contestó ninguno. */
export function comoViene({ weeks }: Pick<ChequeoDeLaPersona, 'weeks'>, desde: string | null): ComoViene | null {
  const contestadas = weeks.flatMap((s) => (s.answer ? [{ date: s.date, r: s.answer }] : []));
  const ultima = contestadas.at(-1);
  if (!ultima) return null;
  const deEste = desde === null ? [] : contestadas.filter((s) => diasDelChequeo(s.date).desde >= desde);
  const cuentan = deEste.length > 0 ? deEste : contestadas;
  return {
    dias: diasDelChequeo(ultima.date),
    respuestas: ([...PREGUNTAS_DEL_CHEQUEO, 'hardest'] as const).map((p) => {
      const veces = cuentan.filter((s) => s.r[p] === ultima.r[p]).length;
      return { clave: p, pregunta: p === 'hardest' ? 'Lo que más le costó' : COPY_CHEQUEO.pregunta[p], respuesta: dicha(p, ultima.r), resalta: RESALTA[p](ultima.r), veces: veces > 1 ? veces : null };
    }),
    mensaje: ultima.r.message,
    semanas: cuentan.length,
    conEstePlan: deEste.length > 0,
  };
}

/** «Se cuentan las 4 semanas que contestó con el plan de hoy.»; `null`: con una sola no hay qué contar. */
export const queSeCuenta = ({ semanas, conEstePlan }: ComoViene): string | null => (semanas < 2 ? null : `Se cuentan las ${semanas} semanas que contestó${conEstePlan ? ' con el plan de hoy' : ''}.`);
