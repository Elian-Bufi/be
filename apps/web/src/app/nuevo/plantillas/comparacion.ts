/**
 * Dos semanas de entrenamiento, una al lado de la otra, en números y sin React (`test/nuevo-plantillas.test.mjs`).
 * - **La flecha dice quién tiene más, no quién es mejor.** Verde si es bastante más (un 20 % o más); amarilla si es un poco
 *   (de un 5 % en adelante). Con menos diferencia no hay flecha.
 * - **Lo que una de las dos no dice se muestra con una raya,** y no se compara contra cero: el tiempo de una que no indica los
 *   descansos, o las series de una que no dice cuántas son.
 */
import { numero, type PatronDeMovimiento } from '@be/domain';
import { enHoras, matrizDeLaSemana, resumenDeLaSemana, sinMusculos, type EjercicioLeido, type SemanaLeida, type ZonasDeLosEjercicios } from './lectura';

export type Lado = 'a' | 'b';
export interface QuienTieneMas {
  readonly lado: Lado;
  readonly cuanto: 'bastante' | 'un-poco';
}
export const DESDE_BASTANTE = 0.2;
export const DESDE_UN_POCO = 0.05;

export function quienTieneMas(a: number | null, b: number | null): QuienTieneMas | null {
  if (a === null || b === null || a === b) return null;
  const [menor, mayor] = a < b ? [a, b] : [b, a];
  // El 20 % justo es bastante aunque la división dé 0,19999…
  const proporcion = menor === 0 ? Infinity : Math.round((mayor / menor - 1) * 1000) / 1000;
  if (proporcion < DESDE_UN_POCO) return null;
  return { lado: a > b ? 'a' : 'b', cuanto: proporcion >= DESDE_BASTANTE ? 'bastante' : 'un-poco' };
}

// ─── Lo que tiene una semana ──────────────────────────────────────────────────────────────────

export interface LoQueTiene {
  readonly dias: number;
  /** Toda la semana y la sesión más larga, en minutos; `null` si no se puede estimar. */
  readonly minutos: number | null;
  readonly masLarga: number | null;
  readonly series: number;
  /** Cuántos ejercicios no dicen cuántas series llevan: con uno, `series` es de ahí para arriba. */
  readonly sinDecir: number;
  readonly ejercicios: number;
  /** El descanso entre series, en segundos, en promedio de las que lo indican. */
  readonly descanso: number | null;
  readonly enReserva: number | null;
  readonly delMaximo: number | null;
  /** Los grupos sin una sola serie contada, y los ejercicios que no se sabe qué trabajan. */
  readonly sinTrabajar: readonly string[];
  readonly sinMusculos: readonly string[];
}

const promedio = (l: readonly number[]): number | null => (l.length === 0 ? null : l.reduce((x, y) => x + y, 0) / l.length);
const efectivasDe = (e: EjercicioLeido) => e.series.filter((s) => !s.aproximacion);

export function loQueTiene(semana: SemanaLeida, zonas: ZonasDeLosEjercicios): LoQueTiene {
  const r = resumenDeLaSemana(semana);
  const ejercicios = semana.sesiones.flatMap((s) => s.ejercicios);
  const series = ejercicios.flatMap(efectivasDe);
  return {
    dias: semana.dias ?? r.sesiones,
    minutos: r.minutos?.total ?? null,
    masLarga: r.minutos?.max ?? null,
    series: r.series,
    sinDecir: r.sinSeries,
    ejercicios: r.ejerciciosDistintos,
    descanso: promedio(series.flatMap((s) => (s.descanso === null ? [] : [s.descanso]))),
    enReserva: promedio(series.flatMap((s) => (s.rir === null ? [] : [s.rir]))),
    // Cada ejercicio pesa por las series que lleva, como en las repeticiones en reserva.
    delMaximo: promedio(ejercicios.flatMap((e) => (e.porcentajeDelMaximo === null ? [] : Array.from({ length: e.efectivas ?? 0 }, () => e.porcentajeDelMaximo as number)))),
    sinTrabajar: matrizDeLaSemana(semana, zonas).flatMap((f) => (f.total === 0 ? [f.nombre.toLowerCase()] : [])),
    sinMusculos: sinMusculos(ejercicios, zonas),
  };
}

// ─── Cara a cara ──────────────────────────────────────────────────────────────────────────────

export interface FilaDeLaComparacion {
  readonly clave: string;
  readonly que: string;
  readonly a: string;
  readonly b: string;
  readonly mas: QuienTieneMas | null;
}

/** «1:50»: un descanso en minutos y segundos, redondeado a 5 segundos (es un promedio). */
export function enMinutosYSegundos(segundos: number): string {
  const s = Math.round(segundos / 5) * 5;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const RAYA = '—';
const conDecimal = (n: number): string => numero(Math.round(n * 10) / 10);

export function caraACara(a: LoQueTiene, b: LoQueTiene): FilaDeLaComparacion[] {
  const fila = (clave: string, que: string, de: (x: LoQueTiene) => number | null, texto: (n: number) => string, conFlecha = true): FilaDeLaComparacion => {
    const [x, y] = [de(a), de(b)];
    return { clave, que, a: x === null ? RAYA : texto(x), b: y === null ? RAYA : texto(y), mas: conFlecha ? quienTieneMas(x, y) : null };
  };
  const series = (x: LoQueTiene): string => (x.sinDecir === 0 ? numero(x.series) : x.series === 0 ? RAYA : `más de ${numero(x.series)}`);
  const filas = [
    fila('dias', 'Días por semana', (x) => x.dias, numero),
    fila('tiempo', 'Tiempo por semana', (x) => x.minutos, enHoras),
    fila('larga', 'La sesión más larga', (x) => x.masLarga, enHoras),
    { clave: 'series', que: 'Series por semana', a: series(a), b: series(b), mas: a.sinDecir + b.sinDecir === 0 ? quienTieneMas(a.series, b.series) : null },
    fila('ejercicios', 'Ejercicios distintos', (x) => x.ejercicios, numero),
    fila('descanso', 'Descanso, en promedio', (x) => x.descanso, enMinutosYSegundos),
    // Estas dos dicen cómo se indica la intensidad: tener más no es tener más trabajo, y van sin flecha.
    fila('reserva', 'Repeticiones en reserva', (x) => x.enReserva, conDecimal, false),
    fila('maximo', '% del 1RM', (x) => x.delMaximo, conDecimal, false),
  ];
  const nada = (l: readonly string[]) => (l.length === 0 ? 'ninguno' : l.join(', '));
  const noSeSabe = a.sinMusculos.length + b.sinMusculos.length > 0;
  return [
    ...filas.filter((f) => f.a !== RAYA || f.b !== RAYA),
    { clave: 'sin-trabajar', que: noSeSabe ? 'Sin series contadas' : 'Sin trabajar', a: nada(a.sinTrabajar), b: nada(b.sinTrabajar), mas: null },
    ...(noSeSabe ? [{ clave: 'sin-musculos', que: 'Ejercicios sin músculos cargados', a: nada(a.sinMusculos), b: nada(b.sinMusculos), mas: null }] : []),
  ];
}

// ─── Las cuentas de a pares ───────────────────────────────────────────────────────────────────

/** Una cuenta de las dos semanas: cuántas series tiene cada una de algo. */
export interface ParDeSeries {
  readonly clave: string;
  readonly nombre: string;
  readonly a: number;
  readonly b: number;
  /** De esas, cuántas son de ejercicios en los que el músculo solo acompaña: cada una cuenta media. */
  readonly mediasA?: number;
  readonly mediasB?: number;
}
const conAlgo = (l: readonly ParDeSeries[]) => l.filter((x) => x.a > 0 || x.b > 0);

/** Los ocho grupos, siempre todos: lo que ninguna trabaja también se tiene que ver. */
export function seriesPorGrupo(a: SemanaLeida, b: SemanaLeida, zonas: ZonasDeLosEjercicios): ParDeSeries[] {
  const deB = matrizDeLaSemana(b, zonas);
  const enLaSemana = (l: readonly number[]) => l.reduce((x, y) => x + y, 0);
  return matrizDeLaSemana(a, zonas).map((f, i) => ({ clave: f.clave, nombre: f.nombre, a: f.total, b: deB[i].total, mediasA: enLaSemana(f.mediasPorDia), mediasB: enLaSemana(deB[i].mediasPorDia) }));
}

/** Según cuántas repeticiones llevan. Con un rango vale su punto medio, para abajo: de 8 a 12 son 10; de 10 a 15, 12. Las que van por tiempo se cuentan aparte. */
export const POR_REPETICIONES = [
  { clave: 'hasta-5', nombre: 'Hasta 5', hasta: 5 },
  { clave: 'de-6-a-8', nombre: 'De 6 a 8', hasta: 8 },
  { clave: 'de-9-a-12', nombre: 'De 9 a 12', hasta: 12 },
  { clave: 'desde-13', nombre: '13 o más', hasta: Infinity },
] as const;
export function seriesPorRepeticiones(a: SemanaLeida, b: SemanaLeida): ParDeSeries[] {
  const efectivas = (s: SemanaLeida) => s.sesiones.flatMap((x) => x.ejercicios.flatMap(efectivasDe));
  const porTiempo = (s: SemanaLeida): number => efectivas(s).filter((x) => x.tiempo !== null).length;
  const contar = (s: SemanaLeida, cual: (reps: number | null) => boolean): number =>
    efectivas(s).filter((x) => x.tiempo === null && cual(x.repeticiones ? Math.floor((x.repeticiones.min + x.repeticiones.max) / 2) : null)).length;
  const filas = POR_REPETICIONES.map((r, i) => {
    const desde = i === 0 ? -Infinity : POR_REPETICIONES[i - 1].hasta;
    const entra = (n: number | null) => n !== null && n > desde && n <= r.hasta;
    return { clave: r.clave, nombre: r.nombre, a: contar(a, entra), b: contar(b, entra) };
  });
  return conAlgo([...filas, { clave: 'por-tiempo', nombre: 'Por tiempo', a: porTiempo(a), b: porTiempo(b) }, { clave: 'sin-indicar', nombre: 'Sin repeticiones', a: contar(a, (n) => n === null), b: contar(b, (n) => n === null) }]);
}

/** Qué movimiento es cada ejercicio, según su clasificación en el catálogo. */
export type MovimientoDeCadaUno = ReadonlyMap<string, PatronDeMovimiento | null>;
export const MOVIMIENTOS: readonly { readonly clave: string; readonly nombre: string; readonly patrones: readonly (PatronDeMovimiento | null)[] }[] = [
  { clave: 'empuje', nombre: 'Empuje', patrones: ['PUSH'] },
  { clave: 'traccion', nombre: 'Tracción', patrones: ['PULL'] },
  { clave: 'rodilla', nombre: 'Rodilla', patrones: ['SQUAT', 'LUNGE'] },
  { clave: 'cadera', nombre: 'Cadera', patrones: ['HINGE'] },
  { clave: 'core', nombre: 'Core', patrones: ['CORE'] },
  { clave: 'otros', nombre: 'Otros', patrones: ['OTHER', 'CARDIO', null] },
];
export function seriesPorMovimiento(a: SemanaLeida, b: SemanaLeida, movimientos: MovimientoDeCadaUno): ParDeSeries[] {
  const contar = (s: SemanaLeida, patrones: readonly (PatronDeMovimiento | null)[]): number =>
    s.sesiones
      .flatMap((x) => x.ejercicios)
      .filter((e) => patrones.includes((e.exerciseId ? movimientos.get(e.exerciseId) : null) ?? null))
      .reduce((n, e) => n + (e.efectivas ?? 0), 0);
  return conAlgo(MOVIMIENTOS.map((m) => ({ clave: m.clave, nombre: m.nombre, a: contar(a, m.patrones), b: contar(b, m.patrones) })));
}

// ─── Con qué ejercicios ───────────────────────────────────────────────────────────────────────

export interface EjercicioDeLaLista {
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
}
const quienEs = (e: EjercicioLeido): string => e.exerciseId ?? `n:${e.nombre}`;
/** Los ejercicios de una semana, cada uno una vez, en el orden en que aparecen. */
export const ejerciciosDeLaSemana = (s: SemanaLeida): EjercicioDeLaLista[] => [
  ...new Map(s.sesiones.flatMap((x) => x.ejercicios.map((e) => [quienEs(e), { clave: quienEs(e), exerciseId: e.exerciseId, nombre: e.nombre }] as const))).values(),
];

export function ejerciciosDeLasDos(a: SemanaLeida, b: SemanaLeida): { readonly soloA: readonly EjercicioDeLaLista[]; readonly enLasDos: readonly EjercicioDeLaLista[]; readonly soloB: readonly EjercicioDeLaLista[] } {
  const [deA, deB] = [ejerciciosDeLaSemana(a), ejerciciosDeLaSemana(b)];
  const [enA, enB] = [new Set(deA.map((e) => e.clave)), new Set(deB.map((e) => e.clave))];
  return { soloA: deA.filter((e) => !enB.has(e.clave)), enLasDos: deA.filter((e) => enB.has(e.clave)), soloB: deB.filter((e) => !enA.has(e.clave)) };
}
