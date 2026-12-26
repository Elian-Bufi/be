/**
 * Las bandas de la mesa: qué se puede mirar al preparar una revisión, con qué gráfico queda guardado lo que se marca en cada una y qué
 * gráfico es el de algo que ya estaba guardado. Sin React ni red (`test/nuevo-revisiones-mesa.test.mjs`).
 * - **Cada banda es un gráfico de los que BE ya sabe dibujar:** lo que se marca acá se ve igual en el informe y en la presentación.
 * - **Las tres del ejercicio son de su primera serie,** la que se compara entre sesiones sin promediar ni elegir máximos.
 */
import { graficoSugerido, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO, type GraficoDelEnfoque } from '@be/domain';
import { MACROS_DE_LA_SERIE, NOMBRE_DE_LA_METRICA, TONO_DE_LA_METRICA, type EjercicioQueSeMira, type Metrica } from '../series';

export type Banda = Metrica | 'peso' | 'carga' | 'repeticiones' | 'rir';
export const BANDAS_DEL_EJERCICIO = ['carga', 'repeticiones', 'rir'] as const satisfies readonly Banda[];
export type BandaDelEjercicio = (typeof BANDAS_DEL_EJERCICIO)[number];
export const esDelEjercicio = (b: Banda): b is BandaDelEjercicio => (BANDAS_DEL_EJERCICIO as readonly Banda[]).includes(b);
export const esDeComidas = (b: Banda): b is Metrica => b === 'ENERGY' || (MACROS_DE_LA_SERIE as readonly Banda[]).includes(b);

export const NOMBRE_DE_LA_BANDA: Readonly<Record<Banda, string>> = { ...NOMBRE_DE_LA_METRICA, peso: 'Peso', carga: 'Carga', repeticiones: 'Repeticiones', rir: 'RIR' };
/** `data-tono`. */
export const TONO_DE_LA_BANDA: Readonly<Record<Banda, string>> = { ...TONO_DE_LA_METRICA, peso: 'antropometria', carga: 'entrenamiento', repeticiones: 'entrenamiento', rir: 'entrenamiento' };

// ─── Con qué gráfico queda ────────────────────────────────────────────────────────────────────

const SERIE: Readonly<Record<Exclude<Banda, 'ENERGY'>, string>> = {
  PROTEIN: 'nutricion.proteinas',
  CARBOHYDRATE: 'nutricion.carbohidratos',
  FAT: 'nutricion.grasas',
  peso: 'antropometria.peso',
  carga: 'entrenamiento.carga',
  repeticiones: 'entrenamiento.repeticiones',
  rir: 'entrenamiento.rir',
};
const ENERGIA = 'nutricion.energia-por-dia';
const recortado = (titulo: string): string => (titulo.length <= LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO ? titulo : `${titulo.slice(0, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO - 1).trimEnd()}…`);

/** El gráfico de una banda; `null`, si es del ejercicio y no hay ninguno. */
export function graficoDeLaBanda(b: Banda, ejercicio: Pick<EjercicioQueSeMira, 'clave' | 'nombre' | 'unidad'> | null): GraficoDelEnfoque | null {
  if (b === 'ENERGY') return { kind: 'SUGGESTED', chartId: ENERGIA, exercise: null, bodyMetric: null };
  if (!esDelEjercicio(b)) return { kind: 'CUSTOM', title: b === 'peso' ? 'Peso' : `${NOMBRE_DE_LA_BANDA[b]} por día`, series: [{ metricId: SERIE[b], exerciseKey: null, setIndex: null, unit: b === 'peso' ? 'kg' : null }], mode: 'PANELS' };
  if (!ejercicio) return null;
  return { kind: 'CUSTOM', title: recortado(`${NOMBRE_DE_LA_BANDA[b]} · ${ejercicio.nombre}`), series: [{ metricId: SERIE[b], exerciseKey: ejercicio.clave, setIndex: 1, unit: b === 'carga' ? ejercicio.unidad : null }], mode: 'PANELS' };
}

/** La banda con que se dibuja un gráfico guardado; `null`, si es de otros y se dice solo su nombre. */
export function bandaDelGrafico(g: GraficoDelEnfoque): { readonly banda: Banda; readonly ejercicio: string | null } | null {
  if (g.kind === 'SUGGESTED') return g.chartId === ENERGIA ? { banda: 'ENERGY', ejercicio: null } : null;
  const [una, otra] = g.series;
  if (!una || otra || (una.setIndex ?? 1) !== 1) return null;
  const banda = una.metricId === 'nutricion.energia' ? 'ENERGY' : ((Object.keys(SERIE) as (keyof typeof SERIE)[]).find((b) => SERIE[b] === una.metricId) ?? null);
  return banda ? { banda, ejercicio: una.exerciseKey } : null;
}

const DE_OTRO_LADO: Readonly<Record<string, string>> = {
  'entrenamiento.la-vez-pasada': 'La sesión y la anterior',
  'entrenamiento.fuerza-estimada': '1RM estimado',
  'entrenamiento.carga-repeticiones-y-rir': 'Carga, repeticiones y RIR',
  'entrenamiento.rir-indicado-y-registrado': 'RIR indicado y registrado',
  'entrenamiento.perfil-carga-repeticiones': 'Carga por repeticiones',
  [ENERGIA]: 'Calorías por día',
  'nutricion.macros-en-paneles': 'Los macros por día',
  'nutricion.macros-por-kilo': 'Los macros por kilo de peso',
  'nutricion.indicado-y-registrado-por-dia': 'Lo indicado y lo registrado',
  'antropometria.desde-el-inicio': 'Una medida desde el inicio',
  'antropometria.perfil-por-sitio': 'Las medidas de dos tomas',
  'antropometria.masa-grasa-por-metodo': 'Masa grasa según cada método',
  'cruce.dos-etapas': 'Dos etapas del plan',
  'cruce.carbohidratos-y-fuerza': 'Carbohidratos y 1RM estimado',
  'cruce.energia-y-peso': 'Calorías y peso',
};
export const nombreDelGrafico = (g: GraficoDelEnfoque): string => (g.kind === 'CUSTOM' ? g.title : (DE_OTRO_LADO[g.chartId] ?? 'Un gráfico'));
/** El nombre corto: la medida sola, si no es de un ejercicio. */
export function nombreDeLaMedida(g: GraficoDelEnfoque): string {
  const suya = bandaDelGrafico(g);
  return suya && !esDelEjercicio(suya.banda) ? NOMBRE_DE_LA_BANDA[suya.banda] : nombreDelGrafico(g);
}
/** Varias medidas en una frase: «Calorías y Peso», «Carga y Repeticiones · Sentadilla». El ejercicio que se repite va una sola vez. */
export function enQueMedidas(graficos: readonly GraficoDelEnfoque[]): string {
  const nombres = graficos.map(nombreDeLaMedida);
  const ejercicio = (n: string): string | null => (n.includes(' · ') ? n.slice(n.indexOf(' · ')) : null);
  const cortos = nombres.map((n, i) => (ejercicio(n) !== null && nombres.slice(i + 1).some((otro) => ejercicio(otro) === ejercicio(n)) ? n.slice(0, n.indexOf(' · ')) : n));
  return cortos.length > 1 ? `${cortos.slice(0, -1).join(', ')} y ${cortos.at(-1)}` : (cortos[0] ?? '');
}
/** De qué área es un gráfico, para saber si se están juntando dos. */
export function areaDeUnGrafico(g: GraficoDelEnfoque): string | null {
  const de = g.kind === 'SUGGESTED' ? (graficoSugerido(g.chartId)?.area ?? null) : (g.series[0]?.metricId.split('.')[0]?.toUpperCase() ?? null);
  return de === 'CRUCE' ? null : de;
}

// ─── Qué bandas se ven ────────────────────────────────────────────────────────────────────────

export type QueComidas = 'kcal' | 'macros' | 'proteinas' | 'carbohidratos' | 'grasas';
export const QUE_COMIDAS: readonly { readonly valor: QueComidas; readonly texto: string }[] = [
  { valor: 'kcal', texto: 'Calorías' },
  { valor: 'macros', texto: 'Los tres macros' },
  { valor: 'proteinas', texto: 'Proteínas' },
  { valor: 'carbohidratos', texto: 'Carbohidratos' },
  { valor: 'grasas', texto: 'Grasas' },
];
const DE_COMIDAS: Readonly<Record<QueComidas, readonly Metrica[]>> = { kcal: ['ENERGY'], macros: MACROS_DE_LA_SERIE, proteinas: ['PROTEIN'], carbohidratos: ['CARBOHYDRATE'], grasas: ['FAT'] };
export const queAreas = ['nutricion', 'entrenamiento', 'las-dos'] as const;
export type QueAreas = (typeof queAreas)[number];
export function lasBandas(ve: QueAreas, comidas: QueComidas, { conPeso, conEjercicio }: { readonly conPeso: boolean; readonly conEjercicio: boolean }): Banda[] {
  const [deNutricion, deEntrenamiento] = [ve !== 'entrenamiento', ve !== 'nutricion'];
  return [...(deNutricion ? DE_COMIDAS[comidas] : []), ...(deNutricion && conPeso ? (['peso'] as const) : []), ...(deEntrenamiento && conEjercicio ? BANDAS_DEL_EJERCICIO : [])];
}

/** Cuánto tiempo se ve, en semanas o el año entero. Si lo que se revisa empezó antes, va más. */
export const CUANTO = ['4', '8', '12', 'anio'] as const;
export type Cuanto = (typeof CUANTO)[number];
export const cuantoDeEntrada = (diasDelPeriodo: number): Cuanto => (diasDelPeriodo <= 12 * 7 ? '12' : 'anio');
