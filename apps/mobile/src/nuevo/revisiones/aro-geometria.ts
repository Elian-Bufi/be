/**
 * El aro de una revisión, sin dibujo: una vuelta son los días que miró el profesional, uno al lado del otro. Empieza arriba y
 * sigue como un reloj; entre el último día y el primero queda un hueco, para que se lea dónde empieza y dónde termina.
 *
 * Los ángulos van en vueltas, como en los demás aros (`../aro/geometria.ts`).
 */
import type { Arco } from '../aro/geometria';
import { diasDelPeriodo, fechasDelPeriodo, type MarcaDelProfesional, type Periodo } from './dibujo';

/** Lo que queda abierto arriba, en vueltas. */
export const ABERTURA = 0.036;
/** De lo que le toca a cada día, cuánto se deja sin pintar: con muchos días, casi nada. */
const aire = (dias: number): number => (dias > 62 ? 0.14 : 0.26);

const lugar = (i: number, dias: number): number => ABERTURA / 2 + (i / dias) * (1 - ABERTURA);

export interface DiaDelAro extends Arco {
  readonly fecha: string;
  readonly medio: number;
}

/** Cada día del período con su pedazo de aro. */
export function diasDelAro(p: Periodo): DiaDelAro[] {
  const n = diasDelPeriodo(p);
  const libre = (((1 - ABERTURA) / n) * aire(n)) / 2;
  return fechasDelPeriodo(p).map((fecha, i) => ({ fecha, desde: lugar(i, n) + libre, hasta: lugar(i + 1, n) - libre, medio: lugar(i + 0.5, n) }));
}

/** El pedazo de aro de una marca, con el lugar de su letra. */
export function marcaEnElAro(m: Pick<MarcaDelProfesional, 'desde' | 'hasta'>, p: Periodo): DiaDelAro {
  const dias = diasDelAro(p);
  const desde = dias.find((d) => d.fecha === m.desde) ?? dias[0]!;
  const hasta = dias.find((d) => d.fecha === m.hasta) ?? dias[dias.length - 1]!;
  return { fecha: m.desde, desde: desde.desde, hasta: hasta.hasta, medio: (desde.medio + hasta.medio) / 2 };
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const nombreDelMes = (f: string): string => MESES[Number(f.slice(5, 7)) - 1]!;
/** Desde cuántos días se nombran los meses y ya no los lunes. */
const LARGO = 45;

export interface FechaDelAro {
  readonly fecha: string;
  readonly texto: string;
  /** Dónde va escrita. */
  readonly medio: number;
  /** Dónde empieza ese mes, para separarlo del anterior. Un lunes no lleva. */
  readonly corte: number | null;
}

/**
 * Lo que se escribe adentro del aro. En un mes, los lunes con su día, y el mes en el primero y donde cambia; en un período más
 * largo, cada mes al medio de lo suyo: con doce fechas alrededor no se lee ninguna.
 */
export function fechasDelAro(p: Periodo, R: number, letra = 1): FechaDelAro[] {
  const dias = diasDelAro(p);
  const vuelta = 2 * Math.PI * R;
  if (dias.length > LARGO) {
    const meses = new Map<string, DiaDelAro[]>();
    for (const d of dias) meses.set(d.fecha.slice(0, 7), [...(meses.get(d.fecha.slice(0, 7)) ?? []), d]);
    return [...meses.values()].flatMap((suyos, i): FechaDelAro[] => {
      const [primero, ultimo] = [suyos[0]!, suyos[suyos.length - 1]!];
      if ((ultimo.hasta - primero.desde) * vuelta < 40 * letra) return [];
      return [{ fecha: primero.fecha, texto: nombreDelMes(primero.fecha), medio: (primero.medio + ultimo.medio) / 2, corte: i === 0 ? null : primero.desde }];
    });
  }
  const lunes = dias.filter((d) => new Date(`${d.fecha}T00:00:00Z`).getUTCDay() === 1);
  const entre = lunes.length > 1 ? (lunes[1]!.medio - lunes[0]!.medio) * vuelta : Infinity;
  const cada = [1, 2, 4].find((n) => n * entre >= 48 * letra) ?? 8;
  const elegidos = lunes.filter((d, i) => i % cada === 0 && d.medio > 0.04 && d.medio < 0.96);
  return elegidos.map((d, i) => {
    const anterior = elegidos[i - 1];
    const conMes = !anterior || anterior.fecha.slice(5, 7) !== d.fecha.slice(5, 7);
    return { fecha: d.fecha, texto: `${Number(d.fecha.slice(8, 10))}${conMes ? ` ${nombreDelMes(d.fecha)}` : ''}`, medio: d.medio, corte: null };
  });
}

/** Cuánto se corre hacia adentro un texto para no tocar la línea: a los costados necesita su ancho; arriba y abajo, su alto. */
export function adentroDelAro(texto: string, medio: number, letra = 1): number {
  const angulo = medio * 2 * Math.PI;
  return (Math.abs(Math.sin(angulo)) * texto.length * 3.7 + Math.abs(Math.cos(angulo)) * 8) * letra + 5;
}

/** Corre las letras que quedarían encimadas alrededor del aro. En vueltas, sin cambiarles el orden. */
export function separarEnElAro(medios: readonly number[], minimo: number): number[] {
  const orden = medios.map((m, i) => ({ m, i })).sort((a, b) => a.m - b.m);
  const puestas = orden.map((o) => o.m);
  for (let k = 1; k < puestas.length; k++) puestas[k] = Math.max(puestas[k]!, puestas[k - 1]! + minimo);
  // Si la última pasó del final, vuelven para atrás las que haga falta.
  for (let k = puestas.length - 1; k >= 0; k--) puestas[k] = Math.min(puestas[k]!, k === puestas.length - 1 ? Math.max(1, orden[k]!.m) : puestas[k + 1]! - minimo);
  const final = new Array<number>(medios.length);
  orden.forEach((o, k) => (final[o.i] = puestas[k]!));
  return final;
}

/** El aro que espera la próxima revisión: de la última a la que viene, con lo que ya pasó y lo que falta. */
export function esperaEnElAro(desde: string, hasta: string, hoy: string): { readonly dias: readonly (DiaDelAro & { readonly paso: boolean; readonly esHoy: boolean })[] } {
  const p = desde < hasta ? { start: desde, end: hasta } : { start: hasta, end: hasta };
  return { dias: diasDelAro(p).map((d) => ({ ...d, paso: d.fecha < hoy, esHoy: d.fecha === hoy })) };
}
