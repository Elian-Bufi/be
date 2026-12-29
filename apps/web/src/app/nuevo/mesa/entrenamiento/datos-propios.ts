/**
 * El tempo, el agarre y los demás datos propios de un ejercicio, sin React (`test/nuevo-mesa-entrenamiento-datos.test.mjs`). Se guardan donde
 * los guardaba el editor anterior (`professionalParameters`), con el mismo nombre: lo que se escribió allá se ve acá, y la app ya los lee.
 */
import { cardioDe, parametrosDelCardio } from '@be/domain';
import type { PrescripcionE } from './borrador';

type Dato = NonNullable<PrescripcionE['professionalParameters']>[number];

export const TOPE_DE_UN_DATO = 120;
/** Los que admite un ejercicio. */
const TOPE_DE_DATOS = 12;
const DEL_CARDIO: ReadonlySet<string> = new Set(parametrosDelCardio({ duracionMinutos: 1, distancia: { valor: 1, unidad: 'km' }, intensidad: { tipo: 'ZONA', zona: 1 } }).map((q) => q.label));
const suyos = (p: PrescripcionE): readonly Dato[] => p.professionalParameters ?? [];
const igual = (a: string, b: string): boolean => a.trim().toLocaleLowerCase('es') === b.toLocaleLowerCase('es');
const enNumero = (n: number): string => (Number.isFinite(n) ? n.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '');
const valorDe = (d: Dato): string => `${typeof d.value === 'number' ? enNumero(d.value) : d.value}${d.unit ? ` ${d.unit}` : ''}`;

export type DatoConLugar = 'Tempo' | 'Agarre';
const CON_LUGAR: readonly DatoConLugar[] = ['Tempo', 'Agarre'];

export function elDato(p: PrescripcionE, rotulo: DatoConLugar): string {
  const d = suyos(p).find((x) => igual(x.label, rotulo));
  return d ? valorDe(d) : '';
}
export const cabeOtroDato = (p: PrescripcionE): boolean => suyos(p).length < TOPE_DE_DATOS;

/** Vacío, se saca. Los demás quedan como estaban, y en su orden. */
export function conElDato(p: PrescripcionE, rotulo: DatoConLugar, texto: string): PrescripcionE {
  const lista = suyos(p);
  const n = lista.findIndex((x) => igual(x.label, rotulo));
  if (texto.trim() === '') return n < 0 ? p : { ...p, professionalParameters: lista.filter((_, m) => m !== n) };
  if (n < 0 && !cabeOtroDato(p)) return p;
  const nuevo: Dato = { label: rotulo, value: texto, unit: null };
  return { ...p, professionalParameters: n < 0 ? [...lista, nuevo] : lista.map((x, m) => (m === n ? nuevo : x)) };
}

export interface OtroDato {
  readonly lugar: number;
  readonly texto: string;
}
/** Los que se pusieron en el editor anterior y acá no tienen un lugar propio. Los del cardio ya se ven en lo suyo. */
export function losOtros(p: PrescripcionE): readonly OtroDato[] {
  const cardio = cardioDe(p) !== null;
  return suyos(p).flatMap((d, lugar) => ((!cardio && CON_LUGAR.some((r) => igual(d.label, r))) || (cardio && DEL_CARDIO.has(d.label)) ? [] : [{ lugar, texto: `${d.label.trim() || 'Sin nombre'}: ${valorDe(d).trim() || 'sin completar'}` }]));
}
export const sinElOtro = (p: PrescripcionE, lugar: number): PrescripcionE => ({ ...p, professionalParameters: suyos(p).filter((_, m) => m !== lugar) });

/** Como los lee la persona en la app: «Tempo: bajar en 3 segundos». */
export function enPalabras(p: PrescripcionE): readonly string[] {
  const conLugar = cardioDe(p) ? [] : CON_LUGAR.map((r) => [r, elDato(p, r).trim()] as const).filter(([, v]) => v);
  return [...conLugar.map(([r, v]) => `${r}: ${v}`), ...losOtros(p).map((o) => o.texto)];
}
