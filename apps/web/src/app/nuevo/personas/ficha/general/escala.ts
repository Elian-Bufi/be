/**
 * Las cuentas de los dibujos de General: el tiempo de izquierda a derecha, el mismo para todas las bandas, y los valores de abajo hacia
 * arriba, cada banda con los suyos. Sin React ni red (`test/nuevo-ficha-general.test.mjs`).
 */
import { diasEntreFechas, lunesDe } from '@be/domain';
import { MESES_CORTOS, sumarDias, sumarMeses } from '../../../../../lib/fecha-en-palabras';
import { marcasRedondas } from '../../../../pro/advisees/graficos/ejes';
import type { Rango } from './mirada';

/** Un eje de días enteros: cada cosa va en el medio del suyo. */
export interface Eje extends Rango {
  /** El último día que se dibuja: con lo que viene, después de hoy. */
  readonly fin: string;
  readonly dias: number;
  readonly ancho: number;
  /** Lo que ocupa un día. */
  readonly dia: number;
}
/** Con menos lugar por día, cada cosa se dibuja de su semana. */
const DE_CERCA = 3;
export const deLejos = (e: Eje): boolean => e.dia < DE_CERCA;

/** `conLoQueViene`: si las fechas llegan a hoy, un aire después para la próxima revisión. En una pantalla angosta no va. */
export function ejeDe({ desde, hasta }: Rango, hoy: string, ancho: number, conLoQueViene: boolean): Eje {
  const deAntes = diasEntreFechas(desde, hasta) + 1;
  const fin = hasta >= hoy && conLoQueViene ? sumarDias(hoy, Math.max(4, Math.round(deAntes * 0.13))) : hasta;
  const dias = diasEntreFechas(desde, fin) + 1;
  return { desde, hasta, fin, dias, ancho, dia: ancho / dias };
}
export const enX = (e: Eje, dia: string): number => (diasEntreFechas(e.desde, dia) + 0.5) * e.dia;
/** Donde empieza un día. */
export const bordeDe = (e: Eje, dia: string): number => diasEntreFechas(e.desde, dia) * e.dia;
/** El día que está debajo del puntero, sin pasarse de lo que ya pasó. */
export function diaEn(e: Eje, x: number): string {
  const n = Math.min(diasEntreFechas(e.desde, e.hasta), Math.max(0, Math.floor(x / e.dia)));
  return sumarDias(e.desde, n);
}
/** Mueve el cursor sin salirse de las fechas. */
export function moverElDia({ desde, hasta }: Rango, dia: string | null, cuanto: number): string {
  if (dia === null) return cuanto > 0 ? desde : hasta;
  const nuevo = sumarDias(dia, cuanto);
  return nuevo < desde ? desde : nuevo > hasta ? hasta : nuevo;
}

// ─── Las marcas de arriba ─────────────────────────────────────────────────────────────────────

export interface MarcaDelTiempo {
  readonly dia: string;
  readonly texto: string;
}
/** Lo que separa dos marcas, como mínimo, en veces la letra. */
const ENTRE_MARCAS = 5.75;
/**
 * De cerca, los lunes; de lejos, el primero de cada mes. Las que entran sin pisarse, y ninguna encima de hoy. La primera de otro año
 * lo dice.
 */
export function marcasDelTiempo(e: Eje, hoy: string, letra: number): MarcaDelTiempo[] {
  const lugar = letra * ENTRE_MARCAS;
  const porMes = e.dias > 120;
  const candidatos: string[] = [];
  if (porMes) for (let d = `${e.desde.slice(0, 7)}-01`; d <= e.hasta; d = sumarMeses(d, 1)) candidatos.push(d);
  else for (let d = lunesDe(e.desde); d <= e.hasta; d = sumarDias(d, 7)) candidatos.push(d);
  const adentro = candidatos.filter((d) => d >= e.desde);
  if (adentro.length === 0) return [{ dia: e.desde, texto: enElEje(e.desde, false) }];
  const cada = Math.max(1, Math.ceil(lugar / (((porMes ? 30.4 : 7) * e.dia))));
  const conHoy = hoy >= e.desde && hoy <= e.fin ? enX(e, hoy) : null;
  return adentro
    .filter((d, i) => i % cada === 0 && (conHoy === null || conHoy - bordeDe(e, d) > lugar * 0.9) && e.ancho - bordeDe(e, d) > letra * (porMes ? 2.5 : 4.2))
    .map((d, i, todas) => ({ dia: d, texto: enElEje(d, porMes, i > 0 && d.slice(0, 4) !== todas[i - 1].slice(0, 4)) }));
}
const enElEje = (d: string, porMes: boolean, otroAnio = false): string => {
  const mes = MESES_CORTOS[Number(d.slice(5, 7)) - 1];
  return porMes ? `${mes}${otroAnio ? ` ${d.slice(0, 4)}` : ''}` : `${Number(d.slice(8))} ${mes}`;
};

// ─── De abajo hacia arriba ────────────────────────────────────────────────────────────────────

export interface Alto {
  readonly arriba: number;
  readonly abajo: number;
  readonly minimo: number;
  readonly maximo: number;
  /** Los valores que llevan su línea y su número. */
  readonly marcas: readonly number[];
}
/** Lo menos que abarca la escala, sobre el valor: si no, de 63,6 a 63,5 kg la línea cruzaría la banda entera como si se desplomara. */
const LO_MENOS_QUE_ABARCA = 0.04;
/** El lugar de los valores entre dos alturas del dibujo, con marcas redondas. `desdeCero`, para lo que se dibuja con columnas. */
export function altoDe(valores: readonly number[], arriba: number, abajo: number, desdeCero = false): Alto {
  if (valores.length === 0) return { arriba, abajo, minimo: 0, maximo: 1, marcas: [] };
  const [bajo, alto] = [desdeCero ? 0 : Math.min(...valores), Math.max(...valores, ...(desdeCero ? [1] : []))];
  const falta = desdeCero || alto === bajo ? 0 : Math.max(0, (Math.abs(alto + bajo) / 2) * LO_MENOS_QUE_ABARCA - (alto - bajo));
  const [min, max] = [bajo - falta / 2, alto + falta / 2];
  // Uno solo, o todos iguales: va al medio, con el mismo aire arriba y abajo.
  const aire = max === min ? Math.max(Math.abs(max) * 0.05, 0.5) : (max - min) * 0.1;
  const { valores: marcas } = marcasRedondas(min, max);
  return { arriba, abajo, minimo: desdeCero ? 0 : min - aire, maximo: max + aire, marcas: marcas.filter((m) => m > (desdeCero ? 0 : min - aire) && m < max + aire) };
}
export const enY = (a: Alto, valor: number): number => a.abajo - ((valor - a.minimo) / (a.maximo - a.minimo)) * (a.abajo - a.arriba);

export interface Caja {
  readonly x1: number;
  readonly x2: number;
  readonly y1: number;
  readonly y2: number;
}
export const seTocan = (a: Caja, b: Caja): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
/** De los lugares donde puede ir un número, el que tapa menos. Si empatan, el que vino primero. `null`, sin ninguno. */
export function elMasLibre<T extends Caja>(lugares: readonly T[], ocupado: readonly { readonly caja: Caja; readonly pesa: number }[]): T | null {
  let mejor: { readonly lugar: T; readonly tapa: number } | null = null;
  for (const lugar of lugares) {
    const tapa = ocupado.reduce((t, o) => (seTocan(lugar, o.caja) ? t + o.pesa : t), 0);
    if (!mejor || tapa < mejor.tapa) mejor = { lugar, tapa };
  }
  return mejor?.lugar ?? null;
}

/** Corre los rótulos lo justo para que no se pisen, sin salirse. Van en el orden en que vienen. */
export function sinPisarse(alturas: readonly number[], separacion: number, arriba: number, abajo: number): number[] {
  const orden = alturas.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  let piso = arriba;
  for (const o of orden) {
    o.y = Math.max(o.y, piso);
    piso = o.y + separacion;
  }
  let techo = abajo;
  for (const o of [...orden].reverse()) {
    o.y = Math.min(o.y, techo);
    techo = o.y - separacion;
  }
  const lugares = [...alturas];
  for (const o of orden) lugares[o.i] = o.y;
  return lugares;
}
