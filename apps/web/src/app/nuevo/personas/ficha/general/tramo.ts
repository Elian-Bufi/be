/**
 * Un tramo de las fechas que se miran: se marca sobre una banda, las demás dicen lo suyo de esos mismos días, y se lleva a la revisión con
 * el gráfico y una frase. Sin React ni red (`test/nuevo-ficha-general.test.mjs`).
 * - **Puede ir de una banda a otra:** van las dos y las que haya en el medio, juntas y sobre los mismos días.
 * - **Va con un gráfico de los que BE ya dibuja en una revisión** (`mesa/bandas.ts`): lo que se marca acá se ve igual en la mesa, en el
 *   informe y en la presentación. De lo que todavía no tiene uno, se dice.
 */
import { areaDelGraficoDeAnalizar, claveDelGraficoAdjunto, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO, type GraficoDelEnfoque } from '@be/domain';
import type { AreaConRevision } from '../revisiones/lectura';
import { graficoDeLaBanda } from '../revisiones/mesa/bandas';
import { EN_LA_BANDEJA } from '../revisiones/mesa/reglas';
import { nombreCorto } from './antropometria';
import type { Sesion, Unidad } from './entrenamiento';
import type { Macro, Muestra, Rango } from './mirada';
import { nombreDeLaBanda } from './vistas';

export const entreDos = (a: string, b: string): Rango => (a <= b ? { desde: a, hasta: b } : { desde: b, hasta: a });
export const adentroDe = (t: Rango, de: Rango): boolean => t.desde >= de.desde && t.hasta <= de.hasta;

/** En qué anota la carga de ese ejercicio: la última vez que la anotó. */
export function enQueUnidad(sesiones: readonly Sesion[], ejercicio: string): Unidad {
  const con = sesiones.flatMap((s) => s.ejercicios.filter((e) => e.id === ejercicio).flatMap((e) => e.series.flatMap((x) => x.unidad ?? [])));
  return con.at(-1) ?? 'kg';
}

export interface DeQuienEs {
  /** El que se ve en una banda que no dice cuál. */
  readonly elDeSiempre: string | null;
  readonly unidadDe: (ejercicio: string) => Unidad;
  readonly comoSeLlama: (ejercicio: string) => string | null;
  /** El código de la suma de pliegues que tiene esa persona. */
  readonly pliegues: string | null;
}
const MACRO: Readonly<Record<Macro, 'PROTEIN' | 'CARBOHYDRATE' | 'FAT'>> = { proteinas: 'PROTEIN', carbohidratos: 'CARBOHYDRATE', grasas: 'FAT' };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const deUnaMedida = (codigo: string): GraficoDelEnfoque =>
  codigo === 'peso'
    ? (graficoDeLaBanda('peso', null) as GraficoDelEnfoque)
    : { kind: 'CUSTOM', title: nombreCorto(codigo).slice(0, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO).trim(), series: [{ metricId: `antropometria.${codigo}`, exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' };

/** Con qué gráfico va a la revisión lo que muestra una banda, y cómo se llama. `null`: BE todavía no lo dibuja ahí. */
export function graficoParaLaRevision(m: Muestra, de: DeQuienEs): { readonly grafico: GraficoDelEnfoque; readonly nombre: string } | null {
  if (m.area === 'nutricion') {
    const nombre = nombreDeLaBanda(m, de.comoSeLlama);
    if (m.que === 'macros') return { grafico: { kind: 'SUGGESTED', chartId: 'nutricion.macros-en-paneles', exercise: null, bodyMetric: null }, nombre };
    return { grafico: graficoDeLaBanda(m.que === 'kcal' ? 'ENERGY' : MACRO[m.que], null) as GraficoDelEnfoque, nombre };
  }
  if (m.area === 'antropometria') {
    // El peso en partes es de acá: en la revisión va el peso.
    const codigo = m.que === 'medida' ? m.medida : m.que === 'pliegues' ? de.pliegues : 'peso';
    return codigo ? { grafico: deUnaMedida(codigo), nombre: m.que === 'pliegues' ? nombreDeLaBanda(m, de.comoSeLlama) : nombreCorto(codigo) } : null;
  }
  if (m.que === 'todos' || m.que === 'musculo') return null;
  const id = m.ejercicio ?? de.elDeSiempre;
  if (!id || !UUID.test(id)) return null;
  const [clave, unidad, llamado] = [`e:${id}`, de.unidadDe(id), de.comoSeLlama(id) ?? 'Un ejercicio'];
  if (m.que === 'rm') return { grafico: { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'FIXED', exerciseKey: clave, unit: unidad, setIndex: null }, bodyMetric: null }, nombre: `${llamado}: 1RM estimado` };
  if (m.que === 'series')
    return { grafico: { kind: 'CUSTOM', title: `${llamado}: series`.slice(0, LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO).trim(), series: [{ metricId: 'entrenamiento.series-registradas', exerciseKey: clave, setIndex: null, unit: null }], mode: 'PANELS' }, nombre: `${llamado}: series` };
  return { grafico: graficoDeLaBanda('carga', { clave, unidad }) as GraficoDelEnfoque, nombre: `${llamado}: carga, repeticiones y RIR` };
}

export interface ParaLlevar {
  readonly clave: string;
  readonly nombre: string;
  readonly grafico: GraficoDelEnfoque;
  /** El área cuya revisión lo lleva; `null`, cualquiera de las dos. */
  readonly area: AreaConRevision | null;
  /** Es el de una de las bandas que se marcaron. */
  readonly esEse: boolean;
}
/** Lo que se puede llevar de las bandas que se ven, sin repetir, y los nombres de lo que no. */
export function loQueSePuedeLlevar(bandas: readonly Muestra[], [primera, ultima]: readonly [number, number], de: DeQuienEs): { readonly van: readonly ParaLlevar[]; readonly noVan: readonly string[] } {
  const van: ParaLlevar[] = [];
  const noVan: string[] = [];
  bandas.forEach((m, i) => {
    const esEse = i >= primera && i <= ultima;
    const suyo = graficoParaLaRevision(m, de);
    if (!suyo) return noVan.push(nombreDeLaBanda(m, de.comoSeLlama));
    const clave = claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: suyo.grafico });
    const ya = van.findIndex((x) => x.clave === clave);
    if (ya >= 0) return esEse && van.splice(ya, 1, { ...van[ya]!, esEse: true });
    const suArea = areaDelGraficoDeAnalizar(suyo.grafico);
    van.push({ clave, ...suyo, area: suArea === EN_LA_BANDEJA.nutricion ? 'nutricion' : suArea === EN_LA_BANDEJA.entrenamiento ? 'entrenamiento' : null, esEse });
  });
  return { van, noVan };
}
export const paraEsaRevision = (van: readonly ParaLlevar[], area: AreaConRevision): ParaLlevar[] => van.filter((x) => x.area === null || x.area === area);
