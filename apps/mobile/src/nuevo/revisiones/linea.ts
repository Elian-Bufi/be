/**
 * La línea de las revisiones: qué período miró cada una y cuándo es la próxima, un renglón por área. La geometría, sin
 * pantalla.
 *
 * Los tramos que se tocan se separan un poco para que se vea que son dos revisiones; nunca se corren de fecha.
 */
import { fechaCivilDeUnInstante } from '../../formato';
import { cambiaElPlan } from '../../revision-en-tarjeta';
import { sumarDias } from '../inicio/dia';
import { diasDelPeriodo } from './dibujo';
import type { AreaDeLaRevision, EnLaLista, LoQueViene } from './relato';

/** Cuánto para atrás se muestra como mucho, y cuánto para adelante. */
export const DIAS_PARA_ATRAS = 182;
export const DIAS_PARA_ADELANTE = 60;
const AIRE = 1.5;
const MINIMO = 4;

export interface TramoDeLaLinea {
  readonly id: string;
  readonly x0: number;
  readonly x1: number;
  /** El día en que se registró, que es donde va su círculo. */
  readonly fin: number;
  /** Si cambió el plan: va lleno. Si lo dejó igual, vacío. Es el mismo signo que ve el profesional en la web. */
  readonly cambio: boolean;
  readonly ultima: boolean;
}
export interface CarrilDeLaLinea {
  readonly area: AreaDeLaRevision;
  readonly tramos: readonly TramoDeLaLinea[];
  /** Dónde cae la próxima fecha, o `null` si no hay. `paso`: la fecha ya pasó. */
  readonly proxima: { readonly x: number; readonly paso: boolean } | null;
}
export interface LineaDeLasRevisiones {
  readonly carriles: readonly CarrilDeLaLinea[];
  readonly hoy: number;
  /** El primer día de cada mes que entra. */
  readonly meses: readonly { readonly fecha: string; readonly x: number }[];
}

const primeroDelMesQueSigue = (fecha: string): string => {
  const [a, m] = [Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7))];
  return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`;
};

export function componerLaLinea({ lista, viene, hoy, ancho }: { readonly lista: readonly EnLaLista[]; readonly viene: readonly LoQueViene[]; readonly hoy: string; readonly ancho: number }): LineaDeLasRevisiones | null {
  if (lista.length === 0 || ancho <= 0) return null;
  const tope = sumarDias(hoy, -DIAS_PARA_ATRAS);
  const primero = lista.reduce((m, x) => (x.r.period.start < m ? x.r.period.start : m), hoy);
  const desde = primero < tope ? tope : primero;
  const lejos = sumarDias(hoy, DIAS_PARA_ADELANTE);
  const ultimo = viene.reduce((m, v) => (v.fecha > m ? v.fecha : m), hoy);
  // Unos días más a la derecha, para que el último punto no quede en el borde.
  const hasta = sumarDias(ultimo > lejos ? lejos : ultimo, 6);
  const total = diasDelPeriodo({ start: desde, end: hasta });
  /** El borde izquierdo de un día. */
  const x = (fecha: string): number => ((diasDelPeriodo({ start: desde, end: fecha < desde ? desde : fecha > hasta ? hasta : fecha }) - 1) / total) * ancho;
  const dia = ancho / total;
  const carriles = (['NUTRICION', 'ENTRENAMIENTO'] as const).flatMap((area): CarrilDeLaLinea[] => {
    const suyas = lista.filter((e) => e.area === area).sort((a, b) => (a.r.recordedAt < b.r.recordedAt ? -1 : 1));
    if (suyas.length === 0) return [];
    const tramos = suyas
      .filter((e) => e.r.period.end >= desde)
      .map((e, i, todas) => {
        const x0 = x(e.r.period.start) + AIRE;
        const registrada = fechaCivilDeUnInstante(e.r.recordedAt);
        return {
          id: e.r.reviewId,
          x0,
          x1: Math.max(x0 + MINIMO, x(e.r.period.end) + dia - AIRE),
          fin: x(registrada) + dia / 2,
          cambio: cambiaElPlan(e.r.result),
          ultima: i === todas.length - 1,
        };
      });
    const v = viene.find((p) => p.area === area);
    // Fuera de la vista no se dibuja: un punto en el borde diría otra fecha.
    const proxima = v && v.fecha >= desde && v.fecha <= hasta ? { x: x(v.fecha) + dia / 2, paso: v.fecha < hoy } : null;
    return [{ area, tramos, proxima }];
  });
  const meses: { fecha: string; x: number }[] = [];
  for (let f = desde.endsWith('-01') ? desde : primeroDelMesQueSigue(desde); f <= hasta; f = primeroDelMesQueSigue(f)) meses.push({ fecha: f, x: x(f) });
  return { carriles, hoy: x(hoy) + dia / 2, meses };
}

/**
 * Dos listas que se piden por páginas, juntas y en orden: mientras a una le falte pedir, lo que es más viejo que su última
 * todavía no se muestra, porque puede haber algo en el medio.
 */
export function lasQueYaTienenOrden(listas: readonly { readonly items: readonly EnLaLista[]; readonly faltan: boolean }[]): EnLaLista[] {
  const todas = listas.flatMap((l) => l.items).sort((a, b) => (a.r.recordedAt < b.r.recordedAt ? 1 : a.r.recordedAt > b.r.recordedAt ? -1 : 0));
  const cortes = listas.filter((l) => l.faltan && l.items.length > 0).map((l) => l.items.reduce((m, e) => (e.r.recordedAt < m ? e.r.recordedAt : m), l.items[0]!.r.recordedAt));
  const corte = cortes.reduce((m, c) => (c > m ? c : m), '');
  return todas.filter((e) => e.r.recordedAt >= corte);
}
