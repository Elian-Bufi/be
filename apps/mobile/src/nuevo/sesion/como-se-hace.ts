/**
 * El tempo, el agarre y los demás datos que el profesional escribió de un ejercicio («Tempo: bajar en 3 segundos»). Se
 * necesitan mientras se hace la serie, así que van junto a lo que pide; la nota y todo entero están en «Técnica».
 */
import { numero, type PrescripcionConObjetivos } from '@be/domain';

export const comoSeHace = (p: Pick<PrescripcionConObjetivos, 'professionalParameters'>): readonly string[] =>
  p.professionalParameters.map((q) => `${q.label}: ${typeof q.value === 'number' ? numero(q.value) : q.value}${q.unit ? ` ${q.unit}` : ''}`);
