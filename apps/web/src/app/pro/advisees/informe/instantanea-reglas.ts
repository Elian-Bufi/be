/**
 * DL-240 · la instantánea de los gráficos del informe, sin React: cómo se dibuja un gráfico guardado (las series ya
 * calculadas el día que se registró el informe) en las salidas. Un carril por serie, alineados sobre el mismo eje de
 * fechas del período del hallazgo; un día sin dato corta la línea (no es cero); las señales, sobre todos los carriles.
 */
import { puntosDeLaSerie, type GraficoDeLaInstantanea, type InstantaneaDeLosGraficos } from '@be/domain';

export interface Medidas {
  readonly ancho: number;
  /** El alto de cada carril (sin el eje de fechas). */
  readonly altoDelCarril: number;
  readonly margenIzquierdo: number;
  readonly margenDerecho: number;
  /** El alto del eje de fechas, debajo del último carril. */
  readonly altoDelEje: number;
  /** El espacio arriba de cada carril para su nombre. */
  readonly altoDelRotulo: number;
}

export const MEDIDAS_POR_OMISION: Medidas = { ancho: 960, altoDelCarril: 150, margenIzquierdo: 56, margenDerecho: 28, altoDelEje: 30, altoDelRotulo: 26 };
/** El recap: más angosto y más alto, para que en la imagen de 1080 la letra se lea en el teléfono. */
export const MEDIDAS_DEL_RECAP: Medidas = { ancho: 760, altoDelCarril: 330, margenIzquierdo: 92, margenDerecho: 36, altoDelEje: 52, altoDelRotulo: 48 };

const dia = (f: string) => Date.parse(`${f}T12:00:00Z`) / 86_400_000;

export interface CarrilDibujado {
  readonly etiqueta: string;
  readonly unidad: string;
  readonly arriba: number;
  /** Los tramos de la línea: dos puntos seguidos se unen solo si no hay un día sin dato entre ellos. */
  readonly tramos: readonly (readonly { readonly x: number; readonly y: number }[])[];
  readonly puntos: readonly { readonly x: number; readonly y: number; readonly fecha: string; readonly valor: number }[];
  /** Los días sin dato, como marcas huecas sobre la base del carril. */
  readonly huecos: readonly number[];
  readonly minimo: number;
  readonly maximo: number;
  readonly yDe: (v: number) => number;
}

export interface GraficoDibujado {
  readonly alto: number;
  readonly xDe: (fecha: string) => number;
  readonly porDia: number;
  readonly carriles: readonly CarrilDibujado[];
  /** Las fechas del eje: el principio, el final y algunas del medio, sin que se pisen. */
  readonly marcasDelEje: readonly { readonly x: number; readonly fecha: string }[];
}

/** La geometría del gráfico guardado, en el ancho pedido. */
export function geometriaDeLaInstantanea(g: GraficoDeLaInstantanea, m: Medidas = MEDIDAS_POR_OMISION): GraficoDibujado {
  const inicio = dia(g.period.start);
  const dias = Math.max(1, dia(g.period.end) - inicio + 1);
  const util = m.ancho - m.margenIzquierdo - m.margenDerecho;
  const porDia = util / dias;
  const xDe = (f: string) => m.margenIzquierdo + (dia(f) - inicio + 0.5) * porDia;
  const carriles = g.series.map((s, k): CarrilDibujado => {
    const arriba = k * (m.altoDelCarril + m.altoDelRotulo) + m.altoDelRotulo;
    // Los valores van en un texto, un lugar por día desde el comienzo del período (DL-240).
    const deLaSerie = puntosDeLaSerie(s.values, g.period);
    const valores = deLaSerie.flatMap(([, v]) => (v === null ? [] : [v]));
    const minimo = valores.length ? Math.min(0, ...valores) : 0;
    const maximoBruto = valores.length ? Math.max(...valores) : 1;
    const maximo = maximoBruto === minimo ? minimo + 1 : maximoBruto * 1.08;
    const yDe = (v: number) => arriba + m.altoDelCarril - ((v - minimo) / (maximo - minimo)) * m.altoDelCarril;
    const enOrden = deLaSerie;
    const tramos: { x: number; y: number }[][] = [];
    const puntos: { x: number; y: number; fecha: string; valor: number }[] = [];
    const huecos: number[] = [];
    let actual: { x: number; y: number }[] = [];
    let anterior: number | null = null;
    for (const [f, v] of enOrden) {
      if (v === null) {
        huecos.push(xDe(f));
        if (actual.length) tramos.push(actual);
        actual = [];
        anterior = null;
        continue;
      }
      // Un día del período que no está en la serie también corta la línea.
      if (anterior !== null && dia(f) - anterior > 1 && actual.length) {
        tramos.push(actual);
        actual = [];
      }
      const p = { x: xDe(f), y: yDe(v) };
      actual.push(p);
      puntos.push({ ...p, fecha: f, valor: v });
      anterior = dia(f);
    }
    if (actual.length) tramos.push(actual);
    return { etiqueta: s.label, unidad: s.unit, arriba, tramos, puntos, huecos, minimo, maximo, yDe };
  });
  const alto = g.series.length * (m.altoDelCarril + m.altoDelRotulo) + m.altoDelEje;
  const cuantas = Math.max(2, Math.min(7, Math.floor(util / 160)));
  const marcasDelEje = Array.from({ length: cuantas }, (_, k) => {
    const d = Math.round(inicio + (k * (dias - 1)) / (cuantas - 1));
    const fecha = new Date(d * 86_400_000).toISOString().slice(0, 10);
    return { x: xDe(fecha), fecha };
  });
  return { alto, xDe, porDia, carriles, marcasDelEje };
}

/** El gráfico de un hallazgo en la instantánea, por su clave; `null` si no se guardó (se dibuja en vivo). */
export const graficoDeLaInstantanea = (instantanea: InstantaneaDeLosGraficos | null | undefined, clave: string): GraficoDeLaInstantanea | null => instantanea?.charts.find((c) => c.key === clave) ?? null;

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «27 nov». */
export const fechaDelEje = (f: string): string => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;
/** Un valor del eje, corto: «1.200», «12,5». */
export const valorDelEje = (v: number): string => v.toLocaleString('es-AR', { maximumFractionDigits: v >= 100 ? 0 : 1 });
