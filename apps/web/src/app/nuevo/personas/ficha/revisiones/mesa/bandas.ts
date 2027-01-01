/**
 * Las bandas de la mesa: qué se puede mirar al preparar una revisión, con qué gráfico queda guardado lo que se marca en cada una y qué
 * gráfico es el de algo que ya estaba guardado. Sin React ni red (`test/nuevo-revisiones-mesa.test.mjs`).
 * - **Cada banda es un gráfico de los que BE ya sabe dibujar:** lo que se marca acá se ve igual en el informe y en la presentación.
 * - **Las tres del ejercicio son de su última serie y van juntas en un solo gráfico,** el mismo que usa el informe: marcar en una es marcar
 *   en las tres.
 */
import { enumerarZonas, graficoSugerido, type GraficoDelEnfoque } from '@be/domain';
import { MACROS_DE_LA_SERIE, NOMBRE_DE_LA_METRICA, TONO_DE_LA_METRICA, type EjercicioQueSeMira, type Metrica } from '../series';

export type Banda = Metrica | 'peso' | 'carga' | 'repeticiones' | 'rir';
export const BANDAS_DEL_EJERCICIO = ['carga', 'repeticiones', 'rir'] as const satisfies readonly Banda[];
export type BandaDelEjercicio = (typeof BANDAS_DEL_EJERCICIO)[number];
export const esDelEjercicio = (b: Banda): b is BandaDelEjercicio => (BANDAS_DEL_EJERCICIO as readonly Banda[]).includes(b);
export const esDeComidas = (b: Banda): b is Metrica => b === 'ENERGY' || (MACROS_DE_LA_SERIE as readonly Banda[]).includes(b);

export const NOMBRE_DE_LA_BANDA: Readonly<Record<Banda, string>> = { ...NOMBRE_DE_LA_METRICA, peso: 'Peso', carga: 'Carga', repeticiones: 'Repeticiones', rir: 'RIR' };
/** `data-tono`. */
export const TONO_DE_LA_BANDA: Readonly<Record<Banda, string>> = { ...TONO_DE_LA_METRICA, peso: 'antropometria', carga: 'entrenamiento', repeticiones: 'entrenamiento', rir: 'entrenamiento' };

/** Las versiones del plan para el dibujo: las del mismo día van en una sola marca («plan v1 y v2»). De dos áreas son dos planes: un solo número los haría uno. */
export function versionesPorDia<A extends string>(versiones: readonly { readonly area: A; readonly dia: string; readonly numero: number | null }[]): { readonly dia: string; readonly area: A | null; readonly texto: string }[] {
  return [...new Set(versiones.map((v) => v.dia))].map((dia) => {
    const suyas = versiones.filter((v) => v.dia === dia);
    if (new Set(suyas.map((v) => v.area)).size > 1) return { dia, area: null, texto: 'los dos planes' };
    const numeros = [...new Set(suyas.flatMap((v) => (v.numero === null ? [] : [v.numero])))].sort((a, b) => a - b).map((n) => `v${n}`);
    return { dia, area: suyas[0]!.area, texto: ['plan', enumerarZonas(numeros)].filter(Boolean).join(' ') };
  });
}

// ─── Con qué gráfico queda ────────────────────────────────────────────────────────────────────

const SERIE: Readonly<Record<Exclude<Banda, 'ENERGY' | BandaDelEjercicio>, string>> = {
  PROTEIN: 'nutricion.proteinas',
  CARBOHYDRATE: 'nutricion.carbohidratos',
  FAT: 'nutricion.grasas',
  peso: 'antropometria.peso',
};
const ENERGIA = 'nutricion.energia-por-dia';
export const DEL_EJERCICIO = 'entrenamiento.carga-repeticiones-y-rir';

/** El gráfico de una banda; `null`, si es del ejercicio y no hay ninguno. */
export function graficoDeLaBanda(b: Banda, ejercicio: Pick<EjercicioQueSeMira, 'clave' | 'unidad'> | null): GraficoDelEnfoque | null {
  if (b === 'ENERGY') return { kind: 'SUGGESTED', chartId: ENERGIA, exercise: null, bodyMetric: null };
  if (!esDelEjercicio(b)) return { kind: 'CUSTOM', title: b === 'peso' ? 'Peso' : `${NOMBRE_DE_LA_BANDA[b]} por día`, series: [{ metricId: SERIE[b], exerciseKey: null, setIndex: null, unit: b === 'peso' ? 'kg' : null }], mode: 'PANELS' };
  // Sin número de serie es la última de cada sesión.
  return ejercicio && { kind: 'SUGGESTED', chartId: DEL_EJERCICIO, exercise: { kind: 'FIXED', exerciseKey: ejercicio.clave, unit: ejercicio.unidad, setIndex: null }, bodyMetric: null };
}

export interface BandasDeUnGrafico {
  readonly bandas: readonly Banda[];
  readonly ejercicio: Pick<EjercicioQueSeMira, 'clave' | 'unidad'> | null;
}
/** Las bandas con que se dibuja un gráfico guardado; `null`, si es de otros y se dice solo su nombre. */
export function bandasDelGrafico(g: GraficoDelEnfoque): BandasDeUnGrafico | null {
  if (g.kind === 'SUGGESTED') {
    if (g.chartId === ENERGIA) return { bandas: ['ENERGY'], ejercicio: null };
    const e = g.chartId === DEL_EJERCICIO ? g.exercise : null;
    return e?.kind === 'FIXED' && e.setIndex === null ? { bandas: BANDAS_DEL_EJERCICIO, ejercicio: { clave: e.exerciseKey, unidad: e.unit ?? 'kg' } } : null;
  }
  const [una, otra] = g.series;
  if (!una || otra) return null;
  const banda = una.metricId === 'nutricion.energia' ? 'ENERGY' : ((Object.keys(SERIE) as (keyof typeof SERIE)[]).find((b) => SERIE[b] === una.metricId) ?? null);
  return banda && { bandas: [banda], ejercicio: null };
}

const DE_OTRO_LADO: Readonly<Record<string, string>> = {
  'entrenamiento.la-vez-pasada': 'La sesión y la anterior',
  'entrenamiento.fuerza-estimada': '1RM estimado',
  [DEL_EJERCICIO]: 'Carga, repeticiones y RIR',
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
/** Cómo se llama un ejercicio por su clave; `null`, si no tiene sesiones en lo que se leyó. */
export type ComoSeLlama = (clave: string) => string | null;
/** El nombre corto: la medida sola o, si es de un ejercicio, el ejercicio. */
export function nombreDeLaMedida(g: GraficoDelEnfoque, comoSeLlama: ComoSeLlama): string {
  const suyas = bandasDelGrafico(g);
  return (suyas && (suyas.ejercicio ? comoSeLlama(suyas.ejercicio.clave) : NOMBRE_DE_LA_BANDA[suyas.bandas[0] as Banda])) ?? nombreDelGrafico(g);
}
/** Varias medidas en una frase: «Calorías y Peso», «Peso y Sentadilla». */
export function enQueMedidas(graficos: readonly GraficoDelEnfoque[], comoSeLlama: ComoSeLlama): string {
  const nombres = graficos.map((g) => nombreDeLaMedida(g, comoSeLlama));
  return nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : (nombres[0] ?? '');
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
