/**
 * Los registros de un período, día por día, para el gráfico de «Registros». Son cuentas solas, sin pantalla, con las reglas
 * de BE:
 * - **Un día sin cantidades no es un cero:** queda vacío.
 * - **BE no sabe si un día está completo;** sabe si todos sus registros tienen cantidades (`entero`). Los demás son un
 *   subtotal, y así se dibujan.
 * - **La media sale solo de los días enteros,** y hoy no entra: sigue en curso.
 * - Si a un registro que suma le falta un macro, ese día no tiene ese macro.
 */
import type { RegistroDeComida } from '@be/domain';
import { barritasDelDia } from '../../barritas-del-dia';
import type { NutrienteDeLaFranja } from '../../franja-de-macros';
import { sumarDias } from '../inicio/dia';

export type NutrienteDeLaSerie = NutrienteDeLaFranja;

export interface DiaDeLaSerie {
  readonly fecha: string;
  /** Los registros vigentes de ese día y cuántos tienen cantidades. */
  readonly registros: number;
  readonly suman: number;
  /** Todos sus registros tienen cantidades. */
  readonly entero: boolean;
  readonly valores: Readonly<Record<NutrienteDeLaSerie, number | null>>;
}

/** Todos los días entre `desde` y `hasta`, también los que no tienen nada. */
export function diasDeLaSerie(registros: readonly RegistroDeComida[], desde: string, hasta: string): DiaDeLaSerie[] {
  const porFecha = new Map<string, RegistroDeComida[]>();
  for (const r of registros) porFecha.set(r.localDate, [...(porFecha.get(r.localDate) ?? []), r]);
  const dias: DiaDeLaSerie[] = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    const d = barritasDelDia(porFecha.get(f) ?? [], null, null);
    const valores = Object.fromEntries(d.barritas.map((b) => [b.nutriente, b.registrado])) as Record<NutrienteDeLaSerie, number | null>;
    dias.push({ fecha: f, registros: d.registros, suman: d.suman, entero: d.registros > 0 && d.suman === d.registros, valores });
  }
  return dias;
}

const cuentaParaLaMedia = (d: DiaDeLaSerie, n: NutrienteDeLaSerie, hoy: string): boolean => d.entero && d.fecha < hoy && d.valores[n] !== null;

export interface MediaDeLaSerie {
  readonly media: number;
  readonly dias: number;
}

export function mediaDe(dias: readonly DiaDeLaSerie[], n: NutrienteDeLaSerie, hoy: string): MediaDeLaSerie | null {
  const valores = dias.filter((d) => cuentaParaLaMedia(d, n, hoy)).map((d) => d.valores[n]!);
  return valores.length === 0 ? null : { media: valores.reduce((a, b) => a + b, 0) / valores.length, dias: valores.length };
}

/** El lunes de la semana de una fecha civil. */
export function lunesDe(fecha: string): string {
  const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return sumarDias(fecha, -((dia + 6) % 7));
}

export interface MediaDeLaSemana extends MediaDeLaSerie {
  /** El primer y el último día de esa semana que caen adentro del período. */
  readonly desde: string;
  readonly hasta: string;
}

/** Con menos días enteros que estos, la semana no tiene media: un día suelto no la representa. */
export const DIAS_PARA_UNA_MEDIA = 3;

export function mediasPorSemana(dias: readonly DiaDeLaSerie[], n: NutrienteDeLaSerie, hoy: string): MediaDeLaSemana[] {
  const semanas = new Map<string, DiaDeLaSerie[]>();
  for (const d of dias) semanas.set(lunesDe(d.fecha), [...(semanas.get(lunesDe(d.fecha)) ?? []), d]);
  return [...semanas.values()].flatMap((s) => {
    const m = mediaDe(s, n, hoy);
    return m !== null && m.dias >= DIAS_PARA_UNA_MEDIA ? [{ ...m, desde: s[0]!.fecha, hasta: s[s.length - 1]!.fecha }] : [];
  });
}

export interface EscalaDeLaSerie {
  readonly min: number;
  readonly max: number;
  readonly marcas: readonly number[];
}

/** Una escala con marcas redondas que contiene todos los valores. No arranca en cero: no son barras. */
export function escalaDe(valores: readonly number[]): EscalaDeLaSerie | null {
  if (valores.length === 0) return null;
  const menor = Math.min(...valores);
  const mayor = Math.max(...valores);
  const aire = Math.max((mayor - menor) * 0.08, mayor * 0.04, 1);
  const desde = Math.max(0, menor - aire);
  const hasta = mayor + aire;
  const crudo = (hasta - desde) / 3;
  const orden = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * orden).find((p) => p >= crudo)!;
  const min = Math.floor(desde / paso) * paso;
  const marcas: number[] = [];
  for (let m = min; ; m += paso) {
    marcas.push(Math.round(m * 1000) / 1000);
    if (m >= hasta) break;
  }
  return { min, max: marcas[marcas.length - 1]!, marcas };
}

/** Las fechas que se escriben abajo: la primera, la última y las del medio, bien repartidas. */
export function fechasDelEje(dias: readonly string[], cuantas: number): readonly number[] {
  if (dias.length <= cuantas) return dias.map((_, i) => i);
  return Array.from({ length: cuantas }, (_, k) => Math.round((k * (dias.length - 1)) / (cuantas - 1)));
}

/** El día con algo registrado más cerca de `indice`, o `null` si no hay ninguno. */
export function diaConDatosMasCerca(dias: readonly DiaDeLaSerie[], indice: number): number | null {
  let mejor: number | null = null;
  dias.forEach((d, i) => {
    if (d.registros > 0 && (mejor === null || Math.abs(i - indice) < Math.abs(mejor - indice))) mejor = i;
  });
  return mejor;
}

/** El anterior o el siguiente con algo registrado. */
export function moverPorLosDias(dias: readonly DiaDeLaSerie[], indice: number, hacia: -1 | 1): number | null {
  for (let i = indice + hacia; i >= 0 && i < dias.length; i += hacia) if (dias[i]!.registros > 0) return i;
  return null;
}
