/** Las semanas de un plan y de sus fases, en palabras y leídas de lo escrito, sin React. */
export const TOPE_DEL_PLAN = 104;
export const TOPE_DE_UNA_FASE = 52;

/** Un número entero de semanas, o `null` si el campo está vacío o no se entiende. */
export function leerSemanas(s: string, maximo: number): number | null {
  const n = Number(s.trim());
  return s.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= maximo ? n : null;
}
export const enSemanas = (n: number): string => (n === 1 ? '1 semana' : `${n} semanas`);

/** Cómo quedan las fases contra lo que dura el plan. */
export function comoSuman(suman: number, dura: number | null): string | null {
  if (!dura || suman === 0) return null;
  if (suman === dura) return `Las fases suman ${enSemanas(suman)}: justo.`;
  return suman < dura ? `Las fases suman ${suman} de las ${dura} semanas.` : `Las fases suman ${enSemanas(suman)}, ${suman - dura} más que el plan. Así no se puede activar.`;
}
