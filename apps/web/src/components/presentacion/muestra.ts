/**
 * Los datos de muestra de la portada (maqueta A, aprobada por Dirección el 2026-12-02): una persona inventada para esta
 * página, con 12 semanas en las tres áreas (del 7 sep al 29 nov de 2026) y cuatro semanas de noviembre en detalle. No son
 * de nadie: cada gráfico lo dice («Datos de muestra»). Los usan el instrumento (`muestra-en-el-tiempo.tsx`), las láminas
 * (`lamina-de-muestra.tsx`) y sus tablas (`datos-de-la-lamina.tsx`), en el servidor y en el navegador: todo es fijo, así
 * que lo que se arma en uno es lo mismo que en el otro (el azar de las comidas sale de una semilla).
 */
import { epley } from '@be/domain';

export const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;
const DIA_DE_LA_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const;

/** Un número con el punto de los miles y la coma decimal; el menos, con su signo tipográfico. */
export function numero(v: number, decimales = 0): string {
  const [entero, decimal] = Math.abs(v).toFixed(decimales).split('.');
  const conMiles = entero!.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '−' : '') + (decimal ? `${conMiles},${decimal}` : conMiles);
}

/** Una carga en kg: con un decimal solo si lo tiene (50, 52,5). */
export const kg = (v: number) => numero(v, v % 1 ? 1 : 0);

/** Una diferencia con su signo: +1,2, −0,4, ±0. */
export const conSigno = (v: number, decimales = 0) => (v > 0 ? '+' : v < 0 ? '' : '±') + numero(v, decimales);

/** «7 sep». */
export const fechaCorta = (f: Date) => `${f.getDate()} ${MES[f.getMonth()]}`;

/** «lun 2 nov». */
export const fechaConDia = (f: Date) => `${DIA_DE_LA_SEMANA[f.getDay()]} ${f.getDate()} ${MES[f.getMonth()]}`;

export const diaDeLaSemana = (f: Date) => DIA_DE_LA_SEMANA[f.getDay()];

// ─── Las 12 semanas (el instrumento y los carriles de la portada) ─────────────────────────────────

export const SEMANAS = 12;
const INICIO = new Date(2026, 8, 7);

/** El día `mas` de la semana `i` (0 = el lunes 7 sep). */
export function diaDeLaSemanaN(i: number, mas = 0): Date {
  const f = new Date(INICIO);
  f.setDate(f.getDate() + 7 * i + mas);
  return f;
}

/** Sesiones de entrenamiento por semana. */
export const SESIONES_POR_SEMANA = [3, 3, 2, 3, 3, 2, 3, 3, 3, 3, 2, 3] as const;

export const DOCE_SEMANAS = {
  kcal: [2010, 2060, 1940, 2110, 1980, 1900, 1930, 1870, 1840, 1890, 1810, 1850],
  diasConRegistro: [6, 7, 5, 6, 7, 6, 5, 7, 6, 6, 4, 6],
  objetivo: [2000, 2000, 2000, 1900, 1900, 1900, 1900, 1900, 1900, 1900, 1900, 1900],
  carga: [47.5, 50, 50, 47.5, 47.5, 47.5, 50, 50, 50, 52.5, 52.5, 55],
  repeticiones: [7, 6, 7, 8, 7, 8, 7, 7, 7, 6, 7, 6],
  rir: [2, 1, 1, 1, 2, 2, 2, 1, 1, 2, 1, 1],
} as const;

/** Las semanas con toma y, en cada una, la cintura (cm) y la suma de 8 pliegues (mm). */
export const TOMAS_POR_SEMANA: ReadonlyMap<number, readonly [number, number]> = new Map([
  [0, [78.4, 96.0]],
  [4, [77.6, 92.5]],
  [8, [76.9, 89.0]],
  [11, [76.5, 87.0]],
]);

export const versionDeNutricion = (i: number) => (i >= 3 ? 'plan v4, desde el 28 sep' : 'plan v3');
export const versionDeEntrenamiento = (i: number) => (i >= 6 ? 'plan v2, desde el 19 oct' : 'plan v1');

/** El 1RM estimado, con la misma cuenta que BE: Epley con las repeticiones más las que quedaban en reserva (DL-171). */
export const fuerzaEstimada = (carga: number, repeticiones: number, rir: number) => epley(carga, repeticiones + rir);

// ─── Noviembre en detalle (las láminas) ───────────────────────────────────────────────────────────

const NOVIEMBRE = new Date(2026, 10, 2);

/** El día `i` desde el lunes 2 nov. */
export function diaDeNoviembre(i: number): Date {
  const f = new Date(NOVIEMBRE);
  f.setDate(f.getDate() + i);
  return f;
}

/** Un azar fijo (Park-Miller): la misma semilla da la misma muestra en el servidor y en el navegador. */
function semilla(s: number) {
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Las cuatro comidas del plan y las calorías de su opción. */
export const COMIDAS = [
  ['Desayuno', 420],
  ['Almuerzo', 640],
  ['Merienda', 310],
  ['Cena', 560],
] as const;

/** Cómo quedó cada comida: registrada, «comió algo diferente» o sin registro. */
export type Comida = 'registrada' | 'diferente' | 'sin-registro';

/** 28 días × 4 comidas. */
export const COMIDAS_DE_NOVIEMBRE: readonly (readonly Comida[])[] = (() => {
  const azar = semilla(11);
  const dias: Comida[][] = [];
  for (let d = 0; d < 28; d++) {
    const finde = d % 7 >= 5;
    dias.push(
      COMIDAS.map((_, k) => {
        const u = azar();
        if (u < (finde ? 0.16 : 0.07)) return 'sin-registro';
        if (u < (finde ? 0.36 : 0.13) && k !== 0) return 'diferente';
        return 'registrada';
      }),
    );
  }
  return dias;
})();

const VARIACION = (() => {
  const azar = semilla(5);
  return Array.from({ length: 28 * 4 }, () => Math.round((azar() - 0.5) * 9) * 10);
})();

/** Las calorías de las opciones del plan registradas en el día `i`. */
export function kcalDelDia(i: number): number {
  return COMIDAS_DE_NOVIEMBRE[i]!.reduce((s, e, k) => s + (e === 'registrada' ? COMIDAS[k]![1] + VARIACION[i * 4 + k]! : 0), 0);
}

export const RANGO_DEL_PLAN = [1800, 2000] as const;

/** La sentadilla trasera con barra, dos sesiones por semana: el día, lo indicado [kg, rep] y lo hecho en cada serie. */
export const SERIES_DE_NOVIEMBRE: readonly { dia: number; plan: readonly [number, number]; hecho: readonly (readonly [number, number])[] }[] = [
  { dia: 0, plan: [50, 7], hecho: [[50, 7], [50, 7], [50, 7], [50, 7]] },
  { dia: 3, plan: [50, 7], hecho: [[50, 7], [50, 7], [50, 7], [50, 7]] },
  { dia: 7, plan: [52.5, 6], hecho: [[52.5, 6], [52.5, 6], [52.5, 6], [50, 6]] },
  { dia: 10, plan: [52.5, 6], hecho: [[52.5, 6], [52.5, 6], [52.5, 6], [52.5, 6]] },
  { dia: 14, plan: [52.5, 7], hecho: [[52.5, 7], [52.5, 7], [52.5, 7], [52.5, 6]] },
  { dia: 17, plan: [52.5, 7], hecho: [[52.5, 7], [52.5, 7], [52.5, 7], [52.5, 7]] },
  { dia: 21, plan: [55, 6], hecho: [[55, 6], [55, 6], [55, 6], [52.5, 6]] },
  { dia: 24, plan: [55, 6], hecho: [[55, 6], [55, 6], [55, 6], [55, 6]] },
];

/** Las cuatro tomas de antropometría. */
export const TOMAS = [
  { fecha: new Date(2026, 8, 7), peso: 74.2, grasa: 14.0, cintura: 78.4, pliegues: 96.0 },
  { fecha: new Date(2026, 9, 5), peso: 73.6, grasa: 13.1, cintura: 77.6, pliegues: 92.5 },
  { fecha: new Date(2026, 10, 2), peso: 73.1, grasa: 12.4, cintura: 76.9, pliegues: 89.0 },
  { fecha: new Date(2026, 10, 23), peso: 72.8, grasa: 11.8, cintura: 76.5, pliegues: 87.0 },
] as const;

export const masaLibre = (t: (typeof TOMAS)[number]) => Math.round((t.peso - t.grasa) * 10) / 10;
export const porcentajeDeGrasa = (t: (typeof TOMAS)[number]) => (t.grasa / t.peso) * 100;

/** El registro diario de noviembre: pasos, horas de sueño y peso (cuando se pesó). */
export const REGISTRO_DIARIO: readonly { pasos: number | null; sueno: number | null; peso: number | null }[] = (() => {
  const azar = semilla(23);
  const pesos: Record<number, number> = { 0: 73.4, 3: 73.3, 7: 73.2, 10: 73.2, 14: 73.0, 17: 73.1, 21: 72.9, 24: 72.9, 27: 72.8 };
  const dias = [];
  for (let d = 0; d < 28; d++) {
    const finde = d % 7 >= 5;
    let pasos: number | null = Math.round((finde ? 5200 : 8200) + azar() * (finde ? 3800 : 3700));
    const sueno = Math.round(((finde ? 7.4 : 6.6) + azar() * 1.1) * 10) / 10;
    if (d === 12) pasos = null;
    dias.push({ pasos, sueno: d === 19 ? null : sueno, peso: pesos[d] ?? null });
  }
  return dias;
})();
