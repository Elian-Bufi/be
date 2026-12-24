/**
 * Dos días de comidas, uno al lado del otro, en números y sin React (`test/nuevo-comidas.test.mjs`).
 * - **Se compara un día de cada una,** comida contra comida por su nombre. Una comida que tiene una sola de las dos se ve
 *   igual, y del otro lado dice que no la tiene.
 * - **La diferencia es entre promedios:** lo que da cada comida, en promedio, según lo que se elija. Lo que va de lo menos a lo
 *   más se muestra al lado, para que el promedio no lo esconda.
 * - **La tilde dice cuál queda más cerca del objetivo** que la persona ya tiene; la flecha, cuál tiene más. Ninguna dice cuál
 *   conviene.
 */
import { normalizarTexto } from '@be/domain';
import { quienTieneMas, type QuienTieneMas } from '../comparacion';
import { acumular, conSuUnidad, enEnteros, MACROS, rangoCortito, type CaminoDelDia, type ComidaLeida, type DiaLeido, type Nutriente } from './lectura';

export type Lado = 'a' | 'b';

// ─── Comida contra comida ─────────────────────────────────────────────────────────────────────

export interface ParDeComidas {
  readonly clave: string;
  readonly nombre: string;
  readonly a: ComidaLeida | null;
  readonly b: ComidaLeida | null;
}

/** Las comidas de los dos días, emparejadas por el nombre, en el orden del día. */
export function comidasDeLasDos(a: DiaLeido, b: DiaLeido): ParDeComidas[] {
  const libres = [...b.comidas];
  const pares: { a: ComidaLeida | null; b: ComidaLeida | null }[] = a.comidas.map((c) => {
    const i = libres.findIndex((x) => normalizarTexto(x.nombre) === normalizarTexto(c.nombre));
    return { a: c, b: i < 0 ? null : libres.splice(i, 1)[0] };
  });
  // Las que solo tiene la segunda van después de la que las precede en su día.
  for (const c of libres) {
    const antes = b.comidas.slice(0, b.comidas.indexOf(c)).reverse().find((x) => pares.some((p) => p.b === x));
    pares.splice(antes ? pares.findIndex((p) => p.b === antes) + 1 : 0, 0, { a: null, b: c });
  }
  return pares.map((p, i) => ({ clave: String(i), nombre: (p.a ?? p.b)!.nombre, ...p }));
}

/** Cómo se va sumando el día de un lado, sobre las comidas de los dos: en una que no tiene, sigue a la misma altura. */
export function caminoEnLasDos(pares: readonly ParDeComidas[], lado: Lado, n: Nutriente): CaminoDelDia | null {
  const suyas = pares.map((p) => p[lado]);
  if (suyas.every((c) => c === null) || suyas.some((c) => c !== null && c.rango[n].tipo === 'sin-dato')) return null;
  const de = (f: (c: ComidaLeida) => string) => acumular(suyas.map((c) => (c === null ? 0 : Number(f(c)))));
  return {
    menos: de((c) => tramo(c, n).min),
    mas: de((c) => tramo(c, n).max),
    promedio: de((c) => c.promedio[n] ?? '0'),
  };
}
const tramo = (c: ComidaLeida, n: Nutriente) => c.rango[n] as Extract<ComidaLeida['rango'][Nutriente], { tipo: 'rango' }>;

// ─── La tabla: cuánto da cada comida con cada una ─────────────────────────────────────────────

/** De cuánto a cuánto, y el promedio, para dibujarlo. */
export interface Tramo {
  readonly min: number;
  readonly max: number;
  readonly promedio: number;
  readonly dice: string;
}
export interface FilaPorComida {
  readonly clave: string;
  readonly nombre: string;
  /** `no-la-tiene`: ese día no lleva esa comida. `sin-dato`: la lleva, y le falta algo para sumarla. */
  readonly a: Tramo | 'no-la-tiene' | 'sin-dato';
  readonly b: Tramo | 'no-la-tiene' | 'sin-dato';
  /** Cuánto más da la segunda, en promedio; negativo si da menos. */
  readonly diferencia: number | null;
}

function tramoDe(de: Pick<ComidaLeida, 'rango' | 'promedio'> | null, n: Nutriente): FilaPorComida['a'] {
  if (!de) return 'no-la-tiene';
  const r = de.rango[n];
  if (r.tipo === 'sin-dato' || de.promedio[n] === null) return 'sin-dato';
  return { min: Number(r.min), max: Number(r.max), promedio: Number(de.promedio[n]), dice: rangoCortito(r) ?? '' };
}
const cuantoDa = (t: FilaPorComida['a']): number | null => (t === 'no-la-tiene' ? 0 : t === 'sin-dato' ? null : t.promedio);

export function filasPorComida(a: DiaLeido, b: DiaLeido, pares: readonly ParDeComidas[], n: Nutriente): { readonly comidas: readonly FilaPorComida[]; readonly dia: FilaPorComida; /** Hasta dónde llega el dibujo de las comidas, y el del día. */ readonly tope: number; readonly topeDelDia: number } {
  const fila = (clave: string, nombre: string, x: Pick<ComidaLeida, 'rango' | 'promedio'> | null, y: Pick<ComidaLeida, 'rango' | 'promedio'> | null): FilaPorComida => {
    const [deA, deB] = [tramoDe(x, n), tramoDe(y, n)];
    const [daA, daB] = [cuantoDa(deA), cuantoDa(deB)];
    return { clave, nombre, a: deA, b: deB, diferencia: daA === null || daB === null ? null : daB - daA };
  };
  const comidas = pares.map((p) => fila(p.clave, p.nombre, p.a, p.b));
  const dia = fila('dia', 'El día', a, b);
  const masAlto = (filas: readonly FilaPorComida[]) => Math.max(1, ...filas.flatMap((f) => [f.a, f.b].map((t) => (typeof t === 'string' ? 0 : t.max))));
  return { comidas, dia, tope: masAlto(comidas), topeDelDia: masAlto([dia]) };
}

/** «+3 kcal», «−41 kcal», «igual»: con el signo menos de verdad. `sinUnidad`, donde la columna ya la dice. */
export function diferenciaDicha(d: number | null, n: Nutriente, sinUnidad = false): string {
  if (d === null) return '—';
  const cuanto = String(Math.abs(d));
  if (enEnteros(cuanto) === '0') return 'igual';
  return `${d > 0 ? '+' : '−'}${sinUnidad ? enEnteros(cuanto) : conSuUnidad(cuanto, n)}`;
}

// ─── Cara a cara ──────────────────────────────────────────────────────────────────────────────

/** Lo que una persona tiene indicado por día. Un macro sin indicar queda en `null`. */
export type ObjetivoDelDia = Readonly<Record<Nutriente, number | null>>;

export const DESDE_POR_MUCHO = 0.1;
export const DESDE_POR_POCO = 0.02;

/**
 * Cuál queda más cerca de un objetivo. Se mide qué parte del objetivo le falta o le sobra a cada una, y se restan: desde
 * diez centésimas es por mucho; desde dos, por poco; con menos, da lo mismo y no se marca.
 */
export function quienQuedaMasCerca(a: number | null, b: number | null, objetivo: number | null): QuienTieneMas | null {
  if (a === null || b === null || objetivo === null || !(objetivo > 0)) return null;
  const [lejosA, lejosB] = [Math.abs(a - objetivo) / objetivo, Math.abs(b - objetivo) / objetivo];
  const ventaja = Math.round(Math.abs(lejosA - lejosB) * 1000) / 1000;
  if (ventaja < DESDE_POR_POCO) return null;
  return { lado: lejosA < lejosB ? 'a' : 'b', cuanto: ventaja >= DESDE_POR_MUCHO ? 'bastante' : 'un-poco' };
}

export interface FilaDeLasDos {
  readonly clave: string;
  readonly que: string;
  readonly detalle: string | null;
  readonly a: string;
  readonly b: string;
  readonly mas: QuienTieneMas | null;
  readonly masCerca: QuienTieneMas | null;
}

const enNumero = (x: string | null): number | null => (x === null ? null : Number(x));
/** Cuánto hay entre el día que menos da y el que más. */
const loQueVaria = (d: DiaLeido): number | null => (d.rango.energyKcal.tipo === 'rango' ? Number(d.rango.energyKcal.max) - Number(d.rango.energyKcal.min) : null);

/**
 * Los dos días en números. Con `objetivo` se marca cuál queda más cerca; sin él, no hay contra qué. Con `peso` (el último de
 * la persona, en kilos) se agregan las proteínas por kilo.
 */
export function caraACaraDeComidas(a: DiaLeido, b: DiaLeido, objetivo: ObjetivoDelDia | null = null, peso: number | null = null): FilaDeLasDos[] {
  const [variaA, variaB] = [loQueVaria(a), loQueVaria(b)];
  const deUnNutriente = (n: Nutriente, que: string): FilaDeLasDos => {
    const meta = objetivo?.[n] ?? null;
    const [x, y] = [enNumero(a.promedio[n]), enNumero(b.promedio[n])];
    return {
      clave: n,
      que,
      detalle: meta === null ? null : `objetivo ${conSuUnidad(String(meta), n)}`,
      a: conSuUnidad(a.promedio[n], n),
      b: conSuUnidad(b.promedio[n], n),
      mas: meta === null ? quienTieneMas(x, y) : null,
      masCerca: quienQuedaMasCerca(x, y, meta),
    };
  };
  const porKilo = (d: DiaLeido): number | null => (peso !== null && peso > 0 && d.promedio.proteinG !== null ? Number(d.promedio.proteinG) / peso : null);
  const [kiloA, kiloB] = [porKilo(a), porKilo(b)];
  const conDecimal = (x: number | null): string => (x === null ? '—' : `${x.toFixed(1).replace('.', ',')} g`);
  return [
    deUnNutriente('energyKcal', 'Calorías, en promedio'),
    {
      clave: 'varia',
      que: 'Entre el día más liviano y el más cargado',
      detalle: null,
      a: variaA === null ? '—' : conSuUnidad(String(variaA), 'energyKcal'),
      b: variaB === null ? '—' : conSuUnidad(String(variaB), 'energyKcal'),
      mas: quienTieneMas(variaA, variaB),
      masCerca: null,
    },
    ...MACROS.map((m) => deUnNutriente(m.nutriente, m.nombre)),
    ...(kiloA !== null || kiloB !== null ? [{ clave: 'por-kilo', que: 'Proteínas por kilo de peso', detalle: null, a: conDecimal(kiloA), b: conDecimal(kiloB), mas: quienTieneMas(kiloA, kiloB), masCerca: null }] : []),
  ];
}
