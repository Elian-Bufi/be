/**
 * Las cuentas de la portada, sobre la persona de muestra (`muestra.ts`). Sin React ni navegador: las mira la prueba.
 *
 * Los días se cuentan desde el inicio del seguimiento de la muestra: el 0 es el 28 de septiembre de 2026; antes, en negativo.
 */
const DIA_EN_MS = 86_400_000;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;

/** Desde un día hasta otro, los dos incluidos. */
export type Tramo = readonly [desde: number, hasta: number];
export type Movimiento = 'todo' | 'sentadilla';

export interface Toma {
  readonly d: number;
  readonly peso: number;
  readonly grasa: number;
  /** `null`: en esa toma faltó un pliegue y el músculo no se separa del resto. */
  readonly musculo: number | null;
  readonly resto: number | null;
  readonly medidas: Readonly<Record<'brazo' | 'cintura' | 'cadera' | 'muslo' | 'pantorrilla', number>>;
}

export interface Seguimiento {
  readonly inicio: string;
  readonly desde: number;
  readonly hoy: number;
  /** Las calorías de cada día, desde `desde`; `null` si el registro de ese día no está completo. */
  readonly kcal: readonly (number | null)[];
  /** Lo que movió en cada semana, en kilos: `[semana, kilos]`. */
  readonly kilos: readonly (readonly [number, number])[];
  /** La serie más pesada de cada sesión: `[día, kilos, repeticiones]`. */
  readonly sentadilla: readonly (readonly [number, number, number])[];
  /** Desde qué día rige cada objetivo de calorías. */
  readonly objetivos: readonly (readonly [number, number])[];
  readonly tomas: readonly Toma[];
}

/** Con el punto de los miles, también en cuatro cifras, y la coma decimal. Igual en el servidor y en el navegador. */
export function nn(v: number, decimales = 1): string {
  const [entero = '', resto] = Math.abs(v).toFixed(decimales).split('.');
  const cola = resto?.replace(/0+$/, '') ?? '';
  return `${v < 0 ? '−' : ''}${entero.replace(/\B(?=(\d{3})+$)/g, '.')}${cola ? `,${cola}` : ''}`;
}

export const redondo = (v: number): number => Math.round(v * 10) / 10;
export const enLista = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

export function fecha(s: Seguimiento, d: number): string {
  const f = new Date(Date.parse(`${s.inicio}T00:00:00Z`) + d * DIA_EN_MS);
  return `${f.getUTCDate()} ${MESES[f.getUTCMonth()]}`;
}
const anioDel = (s: Seguimiento, d: number): number => new Date(Date.parse(`${s.inicio}T00:00:00Z`) + d * DIA_EN_MS).getUTCFullYear();
/** Un día suelto, con su año si no es el de hoy. */
export const fechaConAnio = (s: Seguimiento, d: number): string => `${fecha(s, d)}${anioDel(s, d) === anioDel(s, s.hoy) ? '' : ` ${anioDel(s, d)}`}`;
/** Con el año cuando no es el de hoy: sin él, un año entero se lee como una semana. */
export function deCuandoACuando(s: Seguimiento, [a, b]: Tramo): string {
  const [de, al, este] = [anioDel(s, a), anioDel(s, b), anioDel(s, s.hoy)];
  if (de !== al) return `${fecha(s, a)} ${de} a ${fecha(s, b)}`;
  return `${fecha(s, a)} a ${fecha(s, b)}${al === este ? '' : ` ${al}`}`;
}

/** Los primeros días de cada mes que caen en el tramo, para el eje. */
export function meses(s: Seguimiento, [a, b]: Tramo): readonly { readonly d: number; readonly nombre: string }[] {
  const l: { d: number; nombre: string }[] = [];
  const cero = Date.parse(`${s.inicio}T00:00:00Z`);
  for (let d = a; d <= b; d += 1) {
    const f = new Date(cero + d * DIA_EN_MS);
    if (f.getUTCDate() === 1) l.push({ d, nombre: MESES[f.getUTCMonth()] ?? '' });
  }
  return l;
}

export const objetivoDel = (s: Seguimiento, d: number): number | null => [...s.objetivos].reverse().find(([desde]) => desde <= d)?.[1] ?? null;

/** Los objetivos que rigieron en el tramo, en orden: también el que empezó y terminó en el medio. */
export function objetivosDel(s: Seguimiento, [a, b]: Tramo): readonly number[] {
  const primero = objetivoDel(s, a);
  return [...(primero === null ? [] : [primero]), ...s.objetivos.filter(([d]) => d > a && d <= b).map(([, k]) => k)];
}

/** El promedio de los días con el registro completo; `null` si no hay ninguno. */
export function caloriasDel(s: Seguimiento, [a, b]: Tramo): { readonly promedio: number | null; readonly dias: number } {
  const l = s.kcal.slice(Math.max(0, a - s.desde), Math.max(0, b - s.desde + 1)).filter((v): v is number => v !== null);
  return { promedio: l.length ? Math.round(l.reduce((x, v) => x + v, 0) / l.length) : null, dias: l.length };
}

/** Las semanas enteras del tramo, con sus kilos. */
export const kilosDel = (s: Seguimiento, [a, b]: Tramo): readonly (readonly [number, number])[] => s.kilos.filter(([w]) => w * 7 >= a && w * 7 + 6 <= b);
export const sentadillaDel = (s: Seguimiento, [a, b]: Tramo) => s.sentadilla.filter(([d]) => d >= a && d <= b);
export const tomasDel = (s: Seguimiento, [a, b]: Tramo): readonly Toma[] => s.tomas.filter((t) => t.d >= a && t.d <= b);

/** El promedio de cada semana con cuatro días completos o más: con menos, el punto no diría la semana. */
export function semanasDeCalorias(s: Seguimiento): readonly { readonly semana: number; readonly promedio: number | null }[] {
  const l: { semana: number; promedio: number | null }[] = [];
  for (let w = Math.floor(s.desde / 7); w <= Math.floor(s.hoy / 7); w += 1) {
    const { promedio, dias } = caloriasDel(s, [w * 7, w * 7 + 6]);
    l.push({ semana: w, promedio: dias >= 4 ? promedio : null });
  }
  return l;
}

/** El último día de la última semana entera: la que está en curso se ve, pero todavía no se marca. */
export const finDeLoQueSeMarca = (s: Seguimiento): number => Math.floor((s.hoy + 1) / 7) * 7 - 1;

/** Lleva lo marcado a semanas enteras, adentro del seguimiento. */
export function aSemanas(s: Seguimiento, uno: number, otro: number): Tramo {
  const [a, b] = uno < otro ? [uno, otro] : [otro, uno];
  const fin = finDeLoQueSeMarca(s);
  return [Math.max(s.desde, Math.floor(Math.min(a, fin) / 7) * 7), Math.min(fin, Math.floor(b / 7) * 7 + 6)];
}

/** Corre lo marcado una semana, o lo estira si `estira`. */
export function correr(s: Seguimiento, [a, b]: Tramo, semanas: number, estira: boolean): Tramo {
  if (estira) return aSemanas(s, a, Math.max(a, b + semanas * 7));
  const paso = Math.min(Math.max(semanas * 7, s.desde - a), finDeLoQueSeMarca(s) - b);
  return [a + paso, b + paso];
}

/** Para los gráficos chicos: dos meses alrededor de lo marcado, o lo marcado si es más. */
export function alrededor(s: Seguimiento, [a, b]: Tramo): Tramo {
  const falta = Math.max(0, 62 - (b - a));
  const desde = Math.max(s.desde, Math.min(a - Math.round(falta / 2), s.hoy - (b - a) - falta));
  return [desde, Math.min(s.hoy, desde + (b - a) + falta)];
}

/** Qué cambió entre dos tomas, en palabras. */
export function queCambio(a: Toma, b: Toma): { readonly peso: number; readonly juntas: boolean; readonly partes: readonly (readonly [string, number])[] } {
  const juntas = a.musculo === null || b.musculo === null;
  const partes: (readonly [string, number])[] = juntas
    ? [
        ['la grasa', redondo(a.grasa - b.grasa)],
        ['el músculo y el resto, juntos', redondo(a.peso - a.grasa - (b.peso - b.grasa))],
      ]
    : [
        ['la grasa', redondo(a.grasa - b.grasa)],
        ['el músculo', redondo((a.musculo ?? 0) - (b.musculo ?? 0))],
        ['el resto', redondo((a.resto ?? 0) - (b.resto ?? 0))],
      ];
  return { peso: redondo(a.peso - b.peso), juntas, partes };
}

export function respuestaDe(a: Toma, b: Toma): string {
  const { partes, juntas } = queCambio(a, b);
  const iguales = partes.filter(([, v]) => v === 0).map(([n]) => n);
  const cambian = partes.filter(([, v]) => v !== 0).map(([n, v]) => `${n}, ${nn(Math.abs(v))} kg ${v > 0 ? 'más' : 'menos'}`);
  const todo = [...(iguales.length ? [`${enLista(iguales)}, ${iguales.length > 1 ? 'iguales' : 'igual'}`] : []), ...cambian].join('; ');
  return `Según estos métodos: ${todo}.${juntas ? ' En una de las dos tomas falta un pliegue, así que el músculo no se separa.' : ''}`;
}

export type Nutriente = 'kcal' | 'proteinas' | 'carbohidratos' | 'grasas';
export type Opcion = Readonly<Record<Nutriente, number>> & { readonly nombre: string; readonly foto: string };
export interface Comida {
  readonly nombre: string;
  readonly opciones: readonly Opcion[];
}

/** Cómo se va sumando el día: lo menos, lo más y lo elegido, al terminar cada comida (el primero es 0). */
export function comoSuma(comidas: readonly Comida[], elegidas: readonly number[], n: Nutriente) {
  const [menos, mas, linea] = [[0], [0], [0]];
  comidas.forEach((c, i) => {
    const l = c.opciones.map((o) => o[n]);
    menos.push((menos[i] ?? 0) + Math.min(...l));
    mas.push((mas[i] ?? 0) + Math.max(...l));
    linea.push((linea[i] ?? 0) + (l[elegidas[i] ?? 0] ?? 0));
  });
  return { menos, mas, linea } as const;
}
