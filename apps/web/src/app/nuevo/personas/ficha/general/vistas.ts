/**
 * Las vistas: qué bandas se miran juntas, con un nombre. Las de BE, para empezar, y las que cada profesional guarda. Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`).
 * - **Se guardan como un enfoque** (API-GRF, `ContenidoDelEnfoqueSchema`): qué se mira y nunca un dato. Sirven con cualquier persona, y
 *   las que se armaron en la versión anterior se abren acá.
 * - **Donde ya había un gráfico para lo mismo se usa ese,** así la versión anterior también lo dibuja. Lo que solo existe acá lleva su
 *   propio identificador: el contrato los admite, y quien no lo conoce lo saltea.
 * - **«El ejercicio que más hace» se guarda así,** sin decir cuál: con otra persona es otro.
 */
import { esZonaMuscular, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO, nombreDeZona, type ContenidoDelEnfoque, type EjercicioDelGrafico, type GraficoDelEnfoque, type ReferenciaDeMetrica } from '@be/domain';
import type { Area } from '../../lectura';
import { nombreCorto } from './antropometria';
import { BANDAS_COMO_MUCHO, claveDe, DEL_EJERCICIO, MACROS, type DelEjercicio, type Muestra } from './mirada';
import { NOMBRE_DE_LA_MEDIDA } from './nutricion';

// ─── Cómo se llama lo que muestra una banda ───────────────────────────────────────────────────

const DEL_EJERCICIO_EN_PALABRAS: Readonly<Record<DelEjercicio, string>> = { carga: 'carga', rm: '1RM estimado', reps: 'repeticiones', rir: 'RIR', series: 'series' };
const DE_LAS_TOMAS_EN_PALABRAS = { kilos: 'El peso, en partes', porcentaje: 'El peso, de cada 100', pliegues: 'Suma de pliegues' } as const;
const EL_QUE_MAS_HACE = 'el ejercicio que más hace';
/** `ejercicio`: cómo se llama cada uno; de uno que no se conoce, se dice qué se mira de él. */
export function nombreDeLaBanda(m: Muestra, ejercicio: (id: string) => string | null): string {
  if (m.area === 'nutricion') return m.que === 'macros' ? 'Los tres macros' : NOMBRE_DE_LA_MEDIDA[m.que];
  if (m.area === 'antropometria') return m.que === 'medida' ? nombreCorto(m.medida) : DE_LAS_TOMAS_EN_PALABRAS[m.que];
  if (m.que === 'todos') return 'Series por semana';
  if (m.que === 'musculo') return `Series de ${(nombreDeZona(m.zona) ?? m.zona).toLocaleLowerCase('es')}`;
  const de = m.ejercicio === null ? EL_QUE_MAS_HACE : (ejercicio(m.ejercicio) ?? 'un ejercicio');
  return `${de.charAt(0).toLocaleUpperCase('es')}${de.slice(1)}: ${DEL_EJERCICIO_EN_PALABRAS[m.que]}`;
}

// ─── De las bandas a lo que se guarda ─────────────────────────────────────────────────────────

const DE_NUTRICION = { kcal: 'nutricion.energia', proteinas: 'nutricion.proteinas', carbohidratos: 'nutricion.carbohidratos', grasas: 'nutricion.grasas' } as const;
const DEL_EJERCICIO_FIJO: Readonly<Record<DelEjercicio, string>> = {
  carga: 'entrenamiento.carga',
  rm: 'entrenamiento.1rm-estimado',
  reps: 'entrenamiento.repeticiones',
  rir: 'entrenamiento.rir',
  series: 'entrenamiento.series-registradas',
};
const DEL_QUE_MAS_HACE: Readonly<Record<DelEjercicio, string>> = {
  carga: 'entrenamiento.carga-repeticiones-y-rir',
  rm: 'entrenamiento.fuerza-estimada',
  reps: 'entrenamiento.repeticiones-de-cada-serie',
  rir: 'entrenamiento.rir-indicado-y-registrado',
  series: 'entrenamiento.series-de-cada-sesion',
};
const DE_UN_MUSCULO = 'entrenamiento.series-del-musculo-';
const DE_LAS_TOMAS = { kilos: 'antropometria.peso-en-partes', porcentaje: 'antropometria.peso-en-partes-de-cien', pliegues: 'antropometria.suma-de-los-pliegues' } as const;
const EL_PRIMERO: EjercicioDelGrafico = { kind: 'MOST_RECORDED', rank: 1 };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const sugerido = (chartId: string, exercise: EjercicioDelGrafico | null = null): GraficoDelEnfoque => ({ kind: 'SUGGESTED', chartId, exercise, bodyMetric: null });
const armado = (title: string, metricId: string, exerciseKey: string | null = null): GraficoDelEnfoque => ({
  kind: 'CUSTOM',
  title: title.slice(0, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO).trim(),
  series: [{ metricId, exerciseKey, setIndex: null, unit: null }],
  mode: 'PANELS',
});

function graficoDe(m: Muestra, titulo: string): GraficoDelEnfoque | null {
  if (m.area === 'nutricion') return m.que === 'kcal' ? sugerido('nutricion.energia-por-dia') : m.que === 'macros' ? sugerido('nutricion.macros-en-paneles') : armado(titulo, DE_NUTRICION[m.que]);
  if (m.area === 'antropometria') return m.que === 'medida' ? armado(titulo, `antropometria.${m.medida}`) : sugerido(DE_LAS_TOMAS[m.que]);
  if (m.que === 'todos') return armado(titulo, DEL_EJERCICIO_FIJO.series);
  if (m.que === 'musculo') return armado(titulo, `${DE_UN_MUSCULO}${m.zona}`);
  if (m.ejercicio === null) return sugerido(DEL_QUE_MAS_HACE[m.que], EL_PRIMERO);
  return UUID.test(m.ejercicio) ? armado(titulo, DEL_EJERCICIO_FIJO[m.que], `e:${m.ejercicio}`) : null;
}

/** Lo que se guarda. `null`, si ninguna de esas bandas se puede guardar. */
export function contenidoDe(bandas: readonly Muestra[], ejercicio: (id: string) => string | null): ContenidoDelEnfoque | null {
  const charts = sinRepetir(bandas).flatMap((m) => graficoDe(m, nombreDeLaBanda(m, ejercicio)) ?? []);
  return charts.length > 0 ? { schemaVersion: 1, charts } : null;
}

// ─── De lo guardado a las bandas ──────────────────────────────────────────────────────────────

function sinRepetir(bandas: readonly Muestra[]): Muestra[] {
  const vistas = new Set<string>();
  return bandas.filter((m) => !vistas.has(claveDe(m)) && vistas.add(claveDe(m)));
}

/** Los gráficos de la versión anterior que miran lo mismo que una banda, o que dos. */
const DE_ANTES: Readonly<Record<string, DelEjercicio>> = { 'entrenamiento.la-vez-pasada': 'carga', 'entrenamiento.perfil-carga-repeticiones': 'reps' };
const KCAL: Muestra = { area: 'nutricion', que: 'kcal' };
const PESO: Muestra = { area: 'antropometria', que: 'medida', medida: 'peso' };
const SIN_EJERCICIO: Readonly<Record<string, readonly Muestra[]>> = {
  'nutricion.energia-por-dia': [KCAL],
  'nutricion.indicado-y-registrado-por-dia': [KCAL],
  'nutricion.macros-en-paneles': [{ area: 'nutricion', que: 'macros' }],
  'antropometria.masa-grasa-por-metodo': [{ area: 'antropometria', que: 'kilos' }],
  'antropometria.perfil-por-sitio': [{ area: 'antropometria', que: 'pliegues' }],
  'cruce.energia-y-peso': [KCAL, PESO],
  [DE_LAS_TOMAS.kilos]: [{ area: 'antropometria', que: 'kilos' }],
  [DE_LAS_TOMAS.porcentaje]: [{ area: 'antropometria', que: 'porcentaje' }],
  [DE_LAS_TOMAS.pliegues]: [{ area: 'antropometria', que: 'pliegues' }],
};
const delEjercicio = (de: Readonly<Record<DelEjercicio, string>>, id: string): DelEjercicio | undefined => DEL_EJERCICIO.find((q) => de[q] === id);
const deLaClave = (clave: string): string | null => (clave.startsWith('e:') ? clave.slice(2) : null);

function deUnaSerie({ metricId, exerciseKey }: ReferenciaDeMetrica): Muestra | null {
  const codigo = metricId.slice(metricId.indexOf('.') + 1);
  if (metricId === DE_NUTRICION.kcal) return KCAL;
  const macro = MACROS.find((q) => DE_NUTRICION[q] === metricId);
  if (macro) return { area: 'nutricion', que: macro };
  if (metricId.startsWith('antropometria.')) return { area: 'antropometria', que: 'medida', medida: codigo };
  if (metricId.startsWith(DE_UN_MUSCULO)) {
    const zona = metricId.slice(DE_UN_MUSCULO.length);
    return esZonaMuscular(zona) ? { area: 'entrenamiento', que: 'musculo', zona } : null;
  }
  const que = delEjercicio(DEL_EJERCICIO_FIJO, metricId);
  if (!que) return null;
  if (exerciseKey === null) return que === 'series' ? { area: 'entrenamiento', que: 'todos' } : null;
  const ejercicio = deLaClave(exerciseKey);
  return ejercicio ? { area: 'entrenamiento', que, ejercicio } : null;
}

function deUnGrafico(g: GraficoDelEnfoque, suyos: readonly string[]): readonly Muestra[] {
  if (g.kind === 'CUSTOM') return g.series.flatMap((s) => deUnaSerie(s) ?? []);
  if (g.bodyMetric) return [{ area: 'antropometria', que: 'medida', medida: g.bodyMetric.slice(g.bodyMetric.indexOf('.') + 1) }];
  /** El primero va sin decir cuál; el segundo y el tercero, si los tiene. */
  const con = (que: DelEjercicio): readonly Muestra[] => {
    if (g.exercise === null || (g.exercise.kind === 'MOST_RECORDED' && g.exercise.rank === 1)) return [{ area: 'entrenamiento', que, ejercicio: null }];
    const ejercicio = g.exercise.kind === 'FIXED' ? deLaClave(g.exercise.exerciseKey) : (suyos[g.exercise.rank - 1] ?? null);
    return ejercicio ? [{ area: 'entrenamiento', que, ejercicio }] : [];
  };
  if (g.chartId === 'cruce.carbohidratos-y-fuerza') return [{ area: 'nutricion', que: 'carbohidratos' }, ...con('rm')];
  const que = delEjercicio(DEL_QUE_MAS_HACE, g.chartId) ?? DE_ANTES[g.chartId];
  return que ? con(que) : (SIN_EJERCICIO[g.chartId] ?? []);
}

/**
 * Si ese gráfico, guardado como lo que se ve, ya no sería el mismo: no tiene banda, es un cruce, dibuja varias series juntas, mira una serie o una
 * unidad en especial, o pide «el segundo que más hace», que con otra persona es otro.
 */
const cambiaria = (g: GraficoDelEnfoque, bandas: readonly Muestra[]): boolean =>
  bandas.length !== 1 || (g.kind === 'CUSTOM' ? g.series.length > 1 || g.series.some((s) => s.setIndex !== null || s.unit !== null) : g.exercise?.kind === 'MOST_RECORDED' && g.exercise.rank !== 1);

export interface BandasDeUnaVista {
  readonly bandas: readonly Muestra[];
  /** Cuántas cosas suyas se perderían si se guardara lo que se ve encima de ella. */
  readonly sePierden: number;
}
/** `suyos`: los ejercicios de esa persona, del que más hace al que menos. */
export function bandasDe(contenido: ContenidoDelEnfoque, suyos: readonly string[]): BandasDeUnaVista {
  const deCadaUno = contenido.charts.map((g) => ({ g, bandas: deUnGrafico(g, suyos) }));
  const todas = sinRepetir(deCadaUno.flatMap((x) => x.bandas));
  return { bandas: todas.slice(0, BANDAS_COMO_MUCHO), sePierden: deCadaUno.filter((x) => cambiaria(x.g, x.bandas)).length + Math.max(0, todas.length - BANDAS_COMO_MUCHO) };
}

// ─── Las de BE, para empezar ──────────────────────────────────────────────────────────────────

export interface VistaDeBe {
  readonly clave: string;
  readonly nombre: string;
  readonly bandas: readonly Muestra[];
}
/** Cuántos ejercicios entran en «Sus ejercicios principales». */
const PRINCIPALES = 3;
/**
 * Las que sirven con esa persona: las de las áreas que se ven y con lo que hay registrado. Una que mostraría una sola banda no es una
 * vista.
 */
export function vistasDeBe({ areas, suyos, medidas }: { readonly areas: readonly Area[]; readonly suyos: readonly { readonly id: string; readonly conCarga: boolean }[]; readonly medidas: readonly string[] }): VistaDeBe[] {
  const tiene = (medida: string): Muestra[] => (medidas.includes(medida) ? [{ area: 'antropometria', que: 'medida', medida }] : []);
  const conCarga = suyos.filter((e) => e.conCarga).slice(0, PRINCIPALES);
  const todas: VistaDeBe[] = [
    { clave: 'principales', nombre: 'Sus ejercicios principales', bandas: conCarga.map((e) => ({ area: 'entrenamiento', que: 'carga', ejercicio: e.id })) },
    { clave: 'peso-y-cintura', nombre: 'Peso y cintura', bandas: [KCAL, ...tiene('peso'), ...tiene('perimetro-cintura')] },
    { clave: 'proteinas-y-carga', nombre: 'Proteínas y carga', bandas: [{ area: 'nutricion', que: 'proteinas' }, { area: 'entrenamiento', que: 'carga', ejercicio: null }, { area: 'antropometria', que: 'kilos' }] },
  ];
  const seVe = (m: Muestra): boolean => areas.includes(m.area) && (m.area !== 'antropometria' || medidas.length > 0) && (m.area !== 'entrenamiento' || suyos.length > 0);
  return todas.map((v) => ({ ...v, bandas: v.bandas.filter(seVe) })).filter((v) => v.bandas.length > 1);
}

/** Si dos listas de bandas muestran lo mismo, en el mismo orden. */
export const sonLasMismas = (a: readonly Muestra[], b: readonly Muestra[]): boolean => a.map(claveDe).join() === b.map(claveDe).join();
