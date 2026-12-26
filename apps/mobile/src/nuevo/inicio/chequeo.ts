/**
 * El chequeo semanal en Inicio (DL-261): qué se eligió, qué falta y qué se manda. Las preguntas, sus palabras y las fechas
 * son de `@be/domain`; acá no hay pantalla.
 */
import { COPY_CHEQUEO, enumerarNombres, PREGUNTAS_DEL_CHEQUEO, sumarDiasCiviles, type ChequeoRespondido, type LoQueMasCosto, type MiChequeo, type NivelDelChequeo, type ResponderChequeoRequest } from '@be/domain';
import { diaYMes } from '../../formato';

/** Lo que se lleva elegido. Nada viene elegido de antes. */
export interface LoElegido {
  readonly hunger: NivelDelChequeo | null;
  readonly energy: NivelDelChequeo | null;
  readonly rest: NivelDelChequeo | null;
  readonly hardest: LoQueMasCosto | null;
  readonly mensaje: string;
}

export const SIN_ELEGIR: LoElegido = { hunger: null, energy: null, rest: null, hardest: null, mensaje: '' };

export const loElegidoDe = (a: ChequeoRespondido | null): LoElegido => (a ? { hunger: a.hunger, energy: a.energy, rest: a.rest, hardest: a.hardest, mensaje: a.message ?? '' } : SIN_ELEGIR);

/** Lo que falta tocar para poder enviar, con su nombre. El mensaje es opcional: no cuenta. */
export function loQueFalta(e: LoElegido): string[] {
  return ([...PREGUNTAS_DEL_CHEQUEO, 'hardest'] as const).filter((p) => e[p] === null).map((p) => COPY_CHEQUEO.pregunta[p]);
}

/** «Te falta Energía y Lo que más te costó.»; `null` si está completo o si todavía no se tocó nada. */
export function lineaDeLoQueFalta(e: LoElegido): string | null {
  const falta = loQueFalta(e);
  return falta.length === 0 || falta.length === 4 ? null : `Te falta: ${enumerarNombres(falta.map((f, i) => (i === 0 ? f : f.toLocaleLowerCase('es-AR'))))}.`;
}

/** Lo que se manda, o `null` si falta algo. */
export function loQueSeManda(date: string, e: LoElegido): ResponderChequeoRequest | null {
  const { hunger, energy, rest, hardest } = e;
  if (!hunger || !energy || !rest || !hardest) return null;
  return { date, hunger, energy, rest, hardest, message: e.mensaje.trim() || null };
}

/** Si cambió algo de lo que ya se había mandado: sin cambios, no hay nada para enviar. */
export function hayCambiosEnElChequeo(antes: ChequeoRespondido | null, e: LoElegido): boolean {
  const era = loElegidoDe(antes);
  return era.hunger !== e.hunger || era.energy !== e.energy || era.rest !== e.rest || era.hardest !== e.hardest || era.mensaje.trim() !== e.mensaje.trim();
}

/** «Del 21 al 27 de diciembre»; entre dos meses, «Del 28 de diciembre al 3 de enero». */
export function laSemanaDe(hasta: string): string {
  const desde = sumarDiasCiviles(hasta, -6);
  return `Del ${desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8, 10)) : diaYMes(desde)} al ${diaYMes(hasta)}`;
}

/** Lo que contó, cada dato con su nombre y con la palabra que tocó. */
export const datosDelChequeo = (a: ChequeoRespondido): (readonly [string, string])[] => [
  ...PREGUNTAS_DEL_CHEQUEO.map((p) => [COPY_CHEQUEO.pregunta[p], COPY_CHEQUEO.nivel[p][a[p]]] as const),
  [COPY_CHEQUEO.pregunta.hardest, COPY_CHEQUEO.costo[a.hardest]],
];

/** Lo que contó otras semanas: sin el que está a la vista. */
export const lasAnteriores = (m: MiChequeo): MiChequeo['history'] => m.history.filter((h) => h.date !== m.current?.date);
