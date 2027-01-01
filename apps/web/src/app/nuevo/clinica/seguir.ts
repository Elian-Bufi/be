/** Las cuentas de las pantallas del seguimiento: escalas, horas y frases. Lo que es de salud lo decide el dominio. */
import { conComa, type ParteDelLatido, type Tramo } from '@be/domain/dist/clinica';
import { cuando } from './lectura';

export const escala = (min: number, max: number, desde: number, hasta: number) => (v: number): number => desde + ((v - min) / (max - min)) * (hasta - desde);
/** «07:30». */
export const reloj = (minuto: number): string => `${String(Math.floor(minuto / 60) % 24).padStart(2, '0')}:${String(Math.round(minuto) % 60).padStart(2, '0')}`;
/** De cada cien, en horas del día: «18 h 7 min». */
export function enHoras(deCien: number): string {
  const m = Math.round((deCien / 100) * 1440);
  const [h, r] = [Math.floor(m / 60), m % 60];
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
}
/** «14 dic» o «14 dic 2026». */
export const sinAnio = (fecha: string): string => cuando(fecha).replace(/\s\d{4}$/, '');
const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const diaDeLaSemana = (fecha: string): string => SEMANA[new Date(`${fecha}T12:00:00Z`).getUTCDay()]!;

/** Una línea que se corta donde no hay dato. */
export function linea(puntos: readonly (readonly [number, number] | null)[]): string {
  let d = '';
  let sigue = false;
  for (const p of puntos) {
    if (p) d += `${sigue ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    sigue = p !== null;
  }
  return d;
}
/** La franja entre dos líneas, en tantos pedazos como haga falta. */
export function franja(puntos: readonly (readonly [x: number, arriba: number, abajo: number] | null)[]): string {
  const pedazos: (readonly [number, number, number])[][] = [[]];
  for (const p of puntos) {
    if (p) pedazos.at(-1)!.push(p);
    else if (pedazos.at(-1)!.length) pedazos.push([]);
  }
  return pedazos
    .filter((l) => l.length > 1)
    .map((l) => `M${l.map(([x, a]) => `${x.toFixed(1)} ${a.toFixed(1)}`).join('L')}L${[...l].reverse().map(([x, , b]) => `${x.toFixed(1)} ${b.toFixed(1)}`).join('L')}Z`)
    .join('');
}
/** Un pedazo de aro, de `de` a `a` vueltas, desde arriba y como las agujas. */
export function arco(cx: number, cy: number, r: number, de: number, a: number): string {
  const p = (t: number) => `${(cx + r * Math.sin(2 * Math.PI * t)).toFixed(2)} ${(cy - r * Math.cos(2 * Math.PI * t)).toFixed(2)}`;
  const fin = Math.min(a, de + 0.9999);
  return `M${p(de)}A${r} ${r} 0 ${fin - de > 0.5 ? 1 : 0} 1 ${p(fin)}`;
}
export const conUnidad = (v: number, unidad: string): string => `${conComa(v)} ${unidad}`;

// ─── El latido ───
/** Cada parte, con las palabras para contársela a la persona. */
export const PARTES_DEL_LATIDO: Readonly<Record<ParteDelLatido, { readonly nombre: string; readonly letra: string; readonly pasa: string; readonly esComo: string }>> = {
  p: { nombre: 'La orden sale', letra: 'P', pasa: 'Un grupito de células, arriba, da la orden. Las dos cámaras de arriba la reciben y empujan la sangre hacia abajo.', esComo: 'Como una piedra en el agua: la onda sale de un punto y llega a los bordes.' },
  pausa: { nombre: 'Espera', letra: '', pasa: 'La orden se frena un instante en el medio. Ese rato deja que las cámaras de abajo se terminen de llenar.', esComo: 'Como esperar a que se llene el balde antes de levantarlo.' },
  qrs: { nombre: 'El latido fuerte', letra: 'QRS', pasa: 'La orden baja por unos cables finos y llega a las dos cámaras grandes casi a la vez. Ese es el latido que se siente en la muñeca.', esComo: 'Como cuando todos reman juntos.' },
  meseta: { nombre: 'Aprieta', letra: '', pasa: 'Las cámaras grandes siguen apretadas y la sangre sale hacia los pulmones y el resto del cuerpo.', esComo: 'Como el puño que queda cerrado un momento.' },
  t: { nombre: 'Se recarga', letra: 'T', pasa: 'Las cámaras grandes se preparan para la próxima orden.', esComo: 'Como una linterna que vuelve a cargarse.' },
  descanso: { nombre: 'Descansa', letra: '', pasa: 'No hay ninguna orden. El corazón se vuelve a llenar.', esComo: 'El descanso entre un paso y el que sigue.' },
};
export interface UnLatido {
  readonly desde: number;
  readonly dura: number;
  readonly tramos: readonly Tramo[];
  /** Sin la orden ordenada de arriba: no hay onda P. */
  readonly sinP?: boolean;
}
export const latidosParejos = (cuantos: number, dura: number, tramos: readonly Tramo[]): readonly UnLatido[] => Array.from({ length: cuantos }, (_, i) => ({ desde: i * dura, dura, tramos }));
/** Para comparar: latidos a distinta distancia y sin onda P. Son distancias inventadas, del dibujo; no son de nadie. */
export function latidosIrregulares(tramos: readonly Tramo[]): readonly UnLatido[] {
  let desde = 0;
  return [610, 940, 560, 790].map((dura) => {
    const l: UnLatido = { desde, dura, sinP: true, tramos: tramos.map((t) => (t.parte === 'descanso' ? { ...t, hasta: dura } : t)).filter((t) => t.hasta > t.desde) };
    desde += dura;
    return l;
  });
}
/** En qué parte del latido cae ese momento, y cuánto de esa parte pasó (de 0 a 1). */
export function dondeVa(latidos: readonly UnLatido[], ms: number): { readonly cual: number; readonly parte: ParteDelLatido; readonly va: number; readonly enElLatido: number } {
  const cual = Math.max(0, latidos.findIndex((l) => ms < l.desde + l.dura));
  const l = latidos[ms >= latidos.at(-1)!.desde ? latidos.length - 1 : cual]!;
  const enElLatido = Math.min(l.dura - 0.01, Math.max(0, ms - l.desde));
  const t = l.tramos.find((x) => enElLatido < x.hasta) ?? l.tramos.at(-1)!;
  return { cual: latidos.indexOf(l), parte: t.parte, va: Math.min(1, Math.max(0, (enElLatido - t.desde) / (t.hasta - t.desde))), enElLatido };
}
