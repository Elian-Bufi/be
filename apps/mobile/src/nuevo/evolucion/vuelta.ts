/**
 * El año en el aro, sin dibujo. Una vuelta es el período que se lee (un año): arriba está la toma que se mira y las demás
 * van en su fecha, a escala. Dos tomas separadas por tres meses quedan lejos; dos de la misma semana, pegadas.
 *
 * Los ángulos van en vueltas, como en el aro del día (`../aro/geometria.ts`): 0 es arriba.
 */
import { fechaCorta } from '../../formato';
import { sumarDias } from '../inicio/dia';

export interface PeriodoDeLaVuelta {
  readonly start: string;
  readonly end: string;
}

const DIA = 86_400_000;
const enDias = (fecha: string): number => Date.parse(`${fecha.slice(0, 10)}T12:00:00Z`) / DIA;

/** Los días que entran en una vuelta: el período y un aire, para que hoy y el primer día no queden en el mismo lugar. */
export const diasDeLaVuelta = (p: PeriodoDeLaVuelta): number => Math.max(1, Math.round(enDias(p.end) - enDias(p.start)) + 1);

/** Dónde va una fecha, de 0 a 1, desde el primer día del período. */
export const vueltaDeLaFecha = (fecha: string, p: PeriodoDeLaVuelta): number => (enDias(fecha) - enDias(p.start)) / diasDeLaVuelta(p);

export interface MesDeLaVuelta {
  /** El primer día del mes: «2026-03-01». */
  readonly fecha: string;
  readonly vuelta: number;
}

/** El mes de una fecha, abreviado como en el resto de la app: «sept». */
export const mesCorto = (fecha: string): string => fechaCorta(fecha).split(' ')[1]!;

/** El primer día de cada mes que cae adentro del período. */
export function mesesDeLaVuelta(p: PeriodoDeLaVuelta): MesDeLaVuelta[] {
  const meses: MesDeLaVuelta[] = [];
  let [anio, mes] = p.start.split('-').map(Number) as [number, number];
  for (;;) {
    const fecha = `${anio}-${String(mes).padStart(2, '0')}-01`;
    if (fecha > p.end) return meses;
    if (fecha >= p.start) meses.push({ fecha, vuelta: vueltaDeLaFecha(fecha, p) });
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
}

/** Lo que separa dos lugares del aro por el camino corto: el final de la vuelta toca el principio. */
const separacion = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 1;
  return Math.min(d, 1 - d);
};

/**
 * Los meses del aro. Un día 1, el período va de un 1 de enero al otro, y en el aro los dos caen pegados: queda el último,
 * que es el de ahora. En un gráfico recto son las dos puntas y van los dos (`mesesDelEje`).
 */
export function mesesDelAro(p: PeriodoDeLaVuelta): MesDeLaVuelta[] {
  const meses = mesesDeLaVuelta(p);
  const ultimo = meses.at(-1);
  return meses.filter((m) => m === ultimo || separacion(m.vuelta, ultimo!.vuelta) * diasDeLaVuelta(p) > 7);
}

/**
 * Los meses que se escriben abajo de un gráfico del año, con su lugar en puntos: todos si entran o, si no, uno cada dos o
 * cada tres. El último mes que empezó va siempre.
 */
export function mesesDelEje(p: PeriodoDeLaVuelta, ancho: number, lugarDeCadaUno: number): readonly { readonly fecha: string; readonly x: number }[] {
  const meses = mesesDeLaVuelta(p);
  const cada = Math.max(1, Math.ceil((lugarDeCadaUno * diasDeLaVuelta(p)) / 30.4 / Math.max(1, ancho)));
  return meses.filter((_, i) => (meses.length - 1 - i) % cada === 0).map((m) => ({ fecha: m.fecha, x: m.vuelta * ancho }));
}

/** Una raya por semana, desde el primer día: las que caen pegadas a un mes no van. */
export function semanasDeLaVuelta(p: PeriodoDeLaVuelta, meses = mesesDelAro(p)): number[] {
  const rayas: number[] = [];
  const cerca = 2.5 / diasDeLaVuelta(p);
  for (let f = p.start; f <= p.end; f = sumarDias(f, 7)) {
    const v = vueltaDeLaFecha(f, p);
    if (meses.every((m) => separacion(m.vuelta, v) > cerca)) rayas.push(v);
  }
  return rayas;
}

/** La toma que queda más cerca de un ángulo de la pantalla, con el aro girado `giro` vueltas; `null` si no hay ninguna. */
export function tomaMasCercana(vueltas: readonly number[], enPantalla: number, giro: number): number | null {
  let mejor: number | null = null;
  let distancia = Infinity;
  vueltas.forEach((v, i) => {
    const d = (((v + giro - enPantalla) % 1) + 1) % 1;
    const corta = Math.min(d, 1 - d);
    if (corta < distancia - 1e-9) {
      distancia = corta;
      mejor = i;
    }
  });
  return mejor;
}
