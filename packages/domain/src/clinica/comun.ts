/**
 * Lo que comparten todas las cuentas de BE Clínica.
 *
 * - Una cuenta devuelve algo solo si sus entradas son válidas. Si no, dice qué falta: nunca un número de compromiso.
 * - Las fechas son civiles (`AAAA-MM-DD`) y no pasan por el huso horario.
 */
import { diasEntreFechas, esFechaCivil } from '../fechas-civiles';
import type { IdFuenteClinica } from './fuentes';

export { esFechaCivil };

export type Sexo = 'mujer' | 'varon';

/** Lo que no se pudo calcular, con el motivo para mostrarlo. */
export interface SinCuenta {
  readonly ok: false;
  readonly motivo: string;
}
/** Lo que se pudo calcular. `noDice` viaja con el número: el que lo muestra lo tiene a mano. */
export type ConCuenta<T> = { readonly ok: true; readonly fuentes: readonly IdFuenteClinica[]; readonly noDice: string } & Readonly<T>;
export type Cuenta<T> = ConCuenta<T> | SinCuenta;

export const sinCuenta = (motivo: string): SinCuenta => ({ ok: false, motivo });

/** El motivo por el que un número no entra, o `null` si entra. */
export function fueraDeLoQueEntra(nombre: string, valor: number, desde: number, hasta: number): string | null {
  if (!Number.isFinite(valor)) return `${nombre}: falta el número.`;
  if (valor < desde || valor > hasta) return `${nombre}: la cuenta acepta de ${conComa(desde)} a ${conComa(hasta)}.`;
  return null;
}
export const primerMotivo = (...motivos: readonly (string | null)[]): string | null => motivos.find((m) => m !== null) ?? null;

/** Redondeo a `decimales`, la mitad para arriba. `1,005` da `1,01`: se corrige el error de la coma flotante. */
export function redondear(valor: number, decimales = 0): number {
  const corrido = Number(`${valor}e${decimales}`);
  if (!Number.isFinite(corrido)) return Math.round(valor * 10 ** decimales) / 10 ** decimales;
  const r = Number(`${Math.sign(corrido) * Math.round(Math.abs(corrido))}e${-decimales}`);
  return r === 0 ? 0 : r;
}
export const conComa = (valor: number, decimales?: number): string => (decimales === undefined ? String(valor) : valor.toFixed(decimales)).replace('.', ',');

/** Días de `desde` a `hasta`. `null` si alguna fecha no existe. */
export const diasEntre = (desde: string, hasta: string): number | null => (esFechaCivil(desde) && esFechaCivil(hasta) ? diasEntreFechas(desde, hasta) : null);
export function sumarDias(fecha: string, dias: number): string | null {
  const desde1970 = diasEntre('1970-01-01', fecha);
  return desde1970 === null ? null : new Date((desde1970 + dias) * 86_400_000).toISOString().slice(0, 10);
}
/** Años cumplidos ese día. `null` si la fecha no existe o es anterior al nacimiento. */
export function edadEn(nacimiento: string, fecha: string): number | null {
  const dias = diasEntre(nacimiento, fecha);
  if (dias === null || dias < 0) return null;
  return Number(fecha.slice(0, 4)) - Number(nacimiento.slice(0, 4)) - (fecha.slice(5) < nacimiento.slice(5) ? 1 : 0);
}

/** Un dato de hace más de un año se muestra con su aviso. Un año es hasta el mismo día del año siguiente. */
export function esViejo(fecha: string, hoy: string): boolean {
  if (!esFechaCivil(fecha) || !esFechaCivil(hoy)) return true;
  return hoy > `${String(Number(fecha.slice(0, 4)) + 1).padStart(4, '0')}${fecha.slice(4)}`;
}
