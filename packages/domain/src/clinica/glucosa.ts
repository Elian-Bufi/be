/**
 * La glucosa medida en casa: por dedo y por sensor.
 *
 * - **La meta la elige quien la atiende.** BE trae las dos de la guía y no decide cuál le toca a una persona.
 * - **Las dos fuentes no cortan igual.** Para la guía argentina, «baja» es 70 o menos; para el consenso de los sensores, menos de 70. Cada
 *   cuenta usa la suya y lo dice.
 * - Sin datos que alcancen no hay porcentaje: se dice cuánto falta.
 */
import { esFechaCivil, fueraDeLoQueEntra, primerMotivo, redondear, sinCuenta, sumarDias, type Cuenta } from './comun';

const MINUTOS_DEL_DIA = 1440;
/** Lo que puede leer un aparato de casa. */
const POSIBLE: readonly [number, number] = [20, 600];

/** «07:30» en minutos. `null` si no es una hora. */
export function enMinutos(hora: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** La mitad quedó por debajo y la mitad por encima. */
function corte(ordenados: readonly number[], parte: number): number {
  const i = (ordenados.length - 1) * parte;
  const abajo = Math.floor(i);
  const arriba = Math.ceil(i);
  return ordenados[abajo]! + (ordenados[arriba]! - ordenados[abajo]!) * (i - abajo);
}
const enOrden = (l: readonly number[]): readonly number[] => [...l].sort((a, b) => a - b);

// ─── Por dedo ───
export type MomentoDelDedo = 'antes-de-comer' | 'dos-horas-despues' | 'otro';
export interface TomaDelDedo {
  readonly fecha: string;
  /** «07:30». */
  readonly hora: string;
  readonly valor: number;
  readonly momento: MomentoDelDedo;
}
/** Las dos columnas de la guía de 2019. `vulnerable` es la palabra de la guía: la elige quien la atiende. */
export type MetaDelDedo = 'general' | 'vulnerable';
export const METAS_DEL_DEDO: Readonly<Record<MetaDelDedo, { readonly antes: { readonly desde: number | null; readonly hasta: number; readonly incluye: boolean }; readonly despues: number }>> = {
  general: { antes: { desde: 90, hasta: 130, incluye: true }, despues: 180 },
  vulnerable: { antes: { desde: null, hasta: 150, incluye: false }, despues: 210 },
};
/** «Niveles iguales o menores a 70». */
export const BAJA_EN_LA_GUIA = 70;

export interface GrupoDelDedo {
  readonly cuantas: number;
  readonly mitad: number | null;
  /** `null` si nadie eligió la meta. */
  readonly enMeta: number | null;
}
export interface GlucosaDelDedo {
  readonly antes: GrupoDelDedo;
  readonly despues: GrupoDelDedo;
  readonly bajas: readonly TomaDelDedo[];
}
export function glucosaDelDedo(tomas: readonly TomaDelDedo[], meta: MetaDelDedo | null): Cuenta<GlucosaDelDedo> {
  if (!tomas.length) return sinCuenta('Todavía no hay ninguna medición.');
  for (const t of tomas) {
    const mal = primerMotivo(esFechaCivil(t.fecha) && enMinutos(t.hora) !== null ? null : 'Hay una medición sin fecha o sin hora.', fueraDeLoQueEntra('La glucosa', t.valor, ...POSIBLE));
    if (mal) return sinCuenta(mal);
  }
  const grupo = (momento: MomentoDelDedo, entra: ((n: number) => boolean) | null): GrupoDelDedo => {
    const van = enOrden(tomas.filter((t) => t.momento === momento).map((t) => t.valor));
    return { cuantas: van.length, mitad: van.length ? redondear(corte(van, 0.5)) : null, enMeta: entra ? van.filter((n) => n > BAJA_EN_LA_GUIA && entra(n)).length : null };
  };
  const m = meta ? METAS_DEL_DEDO[meta] : null;
  return {
    ok: true,
    antes: grupo('antes-de-comer', m ? (n) => n >= (m.antes.desde ?? 0) && (m.antes.incluye ? n <= m.antes.hasta : n < m.antes.hasta) : null),
    despues: grupo('dos-horas-despues', m ? (n) => n < m.despues : null),
    bajas: tomas.filter((t) => t.valor <= BAJA_EN_LA_GUIA),
    fuentes: ['dmDedo', 'dmDedoDespues', 'dmBaja', 'dmDedoParaQuien'],
    noDice: 'No dice qué cambiar. La meta es la que eligió quien la atiende, y un número suelto no habla de todo el día.',
  };
}

// ─── Por sensor ───
export interface LecturaDelSensor {
  readonly fecha: string;
  /** Minutos desde las 0. */
  readonly minuto: number;
  readonly valor: number;
  /** El aparato marcó «bajo» o «alto» y no dio el número: `valor` es su límite. */
  readonly limite?: '<' | '>';
}
export const FRANJAS_DEL_SENSOR = ['muy-baja', 'baja', 'en-rango', 'alta', 'muy-alta'] as const;
export type FranjaDelSensor = (typeof FRANJAS_DEL_SENSOR)[number];
/** Los cortes del consenso: 54, 70, 180 y 250. */
export const franjaDelSensor = (valor: number): FranjaDelSensor => (valor < 54 ? 'muy-baja' : valor < 70 ? 'baja' : valor <= 180 ? 'en-rango' : valor <= 250 ? 'alta' : 'muy-alta');

/** `mayor`: la fila del consenso para personas mayores o con más riesgo. También la elige quien la atiende. */
export type MetaDelSensor = 'general' | 'mayor';
export interface MetaCumplida {
  readonly que: 'en-rango' | 'debajo-de-70' | 'debajo-de-54' | 'arriba-de-180' | 'arriba-de-250';
  readonly pide: 'mas' | 'menos';
  readonly de: number;
  readonly dio: number;
  readonly llega: boolean;
}
const METAS_DEL_SENSOR: Readonly<Record<MetaDelSensor, readonly Pick<MetaCumplida, 'que' | 'pide' | 'de'>[]>> = {
  general: [
    { que: 'en-rango', pide: 'mas', de: 70 },
    { que: 'debajo-de-70', pide: 'menos', de: 4 },
    { que: 'debajo-de-54', pide: 'menos', de: 1 },
    { que: 'arriba-de-180', pide: 'menos', de: 25 },
    { que: 'arriba-de-250', pide: 'menos', de: 5 },
  ],
  mayor: [
    { que: 'en-rango', pide: 'mas', de: 50 },
    { que: 'debajo-de-70', pide: 'menos', de: 1 },
    { que: 'arriba-de-250', pide: 'menos', de: 10 },
  ],
};
export interface TiempoDelSensor {
  readonly desde: string;
  readonly hasta: string;
  /** De cada cien lecturas que tendría que haber en 14 días, cuántas hay. */
  readonly datos: number;
  /** De cada cien lecturas, cuántas cayeron en cada franja. */
  readonly partes: Readonly<Record<FranjaDelSensor, number>>;
  readonly promedio: number;
  /** Cuánto se mueve alrededor del promedio, de cada cien. El consenso propone hasta 36. */
  readonly varia: number;
  readonly metas: readonly MetaCumplida[] | null;
}
const DIAS_DEL_SENSOR = 14;
const DATOS_QUE_HACEN_FALTA = 70;

const lecturaQueNoEntra = (l: LecturaDelSensor): string | null =>
  primerMotivo(
    esFechaCivil(l.fecha) && Number.isInteger(l.minuto) && l.minuto >= 0 && l.minuto < MINUTOS_DEL_DIA ? null : 'Hay una lectura sin fecha o sin hora.',
    fueraDeLoQueEntra('La glucosa', l.valor, ...POSIBLE),
    // Un «bajo» con límite en 80 no dice en qué franja cae.
    (l.limite === '<' && l.valor > 54) || (l.limite === '>' && l.valor < 250) ? 'Hay una lectura que el aparato no pudo medir, y no se sabe en qué franja cae.' : null,
  );
/** Una por casillero: si el aparato mandó dos veces la misma, se cuenta una. */
function sinRepetir(lecturas: readonly LecturaDelSensor[], cada: number): readonly LecturaDelSensor[] {
  return [...new Map(lecturas.map((l) => [`${l.fecha} ${Math.floor(l.minuto / cada)}`, l])).values()];
}
const franjaDe = (l: LecturaDelSensor): FranjaDelSensor => (l.limite === '<' ? 'muy-baja' : l.limite === '>' ? 'muy-alta' : franjaDelSensor(l.valor));

/** `cada`: cada cuántos minutos guarda una lectura ese aparato. */
export function tiempoDelSensor(todas: readonly LecturaDelSensor[], cada: 1 | 5 | 10 | 15, meta: MetaDelSensor | null): Cuenta<TiempoDelSensor> {
  for (const l of todas) {
    const mal = lecturaQueNoEntra(l);
    if (mal) return sinCuenta(mal);
  }
  const hasta = todas.map((l) => l.fecha).sort().at(-1);
  if (!hasta) return sinCuenta('Todavía no hay ninguna lectura del sensor.');
  const desde = sumarDias(hasta, 1 - DIAS_DEL_SENSOR)!;
  const van = sinRepetir(todas.filter((l) => l.fecha >= desde), cada);
  const datos = (van.length / ((DIAS_DEL_SENSOR * MINUTOS_DEL_DIA) / cada)) * 100;
  if (datos < DATOS_QUE_HACEN_FALTA) return sinCuenta(`Hay datos del ${Math.floor(datos)} por ciento de los últimos 14 días, y hacen falta al menos 70 para leerlos juntos. Se puede mirar día por día.`);
  const cuantas = (f: FranjaDelSensor) => van.filter((l) => franjaDe(l) === f).length;
  const deCien = (n: number) => (n / van.length) * 100;
  const n = Object.fromEntries(FRANJAS_DEL_SENSOR.map((f) => [f, cuantas(f)])) as Record<FranjaDelSensor, number>;
  const valores = van.map((l) => l.valor);
  const promedio = valores.reduce((s, v) => s + v, 0) / valores.length;
  const desvio = Math.sqrt(valores.reduce((s, v) => s + (v - promedio) ** 2, 0) / Math.max(1, valores.length - 1));
  const dio: Readonly<Record<MetaCumplida['que'], number>> = {
    'en-rango': deCien(n['en-rango']),
    'debajo-de-70': deCien(n.baja + n['muy-baja']),
    'debajo-de-54': deCien(n['muy-baja']),
    'arriba-de-180': deCien(n.alta + n['muy-alta']),
    'arriba-de-250': deCien(n['muy-alta']),
  };
  return {
    ok: true,
    desde,
    hasta,
    datos: Math.floor(datos),
    partes: Object.fromEntries(FRANJAS_DEL_SENSOR.map((f) => [f, redondear(deCien(n[f]), 1)])) as Record<FranjaDelSensor, number>,
    promedio: redondear(promedio),
    varia: redondear((desvio / promedio) * 100),
    // Se compara sin redondear: 69,96 no es 70.
    metas: meta ? METAS_DEL_SENSOR[meta].map((m) => ({ ...m, dio: redondear(dio[m.que], 1), llega: m.pide === 'mas' ? dio[m.que] > m.de : dio[m.que] < m.de })) : null,
    fuentes: ['sensorDias', 'sensorMetas', 'sensorMayores', 'sensorVaria'],
    noDice: 'No dice por qué sube o baja, ni qué cambiar. En un embarazo las metas son otras.',
  };
}

/** Un casillero del día: entre qué valores estuvo la mitad de las veces, y entre cuáles nueve de cada diez. */
export interface MomentoDelDia {
  readonly minuto: number;
  readonly dias: number;
  readonly p5: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
  readonly p95: number;
}
/**
 * Todos los días puestos uno encima del otro, a la misma hora. Un casillero con pocos días no se dibuja: `null`, y ahí la línea se corta.
 */
export function unDiaPromedio(lecturas: readonly LecturaDelSensor[], cada = 30, diasQueHacenFalta = 5): readonly (MomentoDelDia | null)[] {
  const sanas = lecturas.filter((l) => lecturaQueNoEntra(l) === null);
  return Array.from({ length: Math.floor(MINUTOS_DEL_DIA / cada) }, (_, i) => {
    const van = sanas.filter((l) => Math.floor(l.minuto / cada) === i);
    const dias = new Set(van.map((l) => l.fecha)).size;
    if (dias < diasQueHacenFalta) return null;
    const o = enOrden(van.map((l) => l.valor));
    const p = (parte: number) => redondear(corte(o, parte));
    return { minuto: i * cada, dias, p5: p(0.05), p25: p(0.25), p50: p(0.5), p75: p(0.75), p95: p(0.95) };
  });
}

export interface DiasComparados {
  readonly con: readonly (MomentoDelDia | null)[];
  readonly sin: readonly (MomentoDelDia | null)[];
  readonly diasCon: number;
  readonly diasSin: number;
}
const DIAS_PARA_COMPARAR = 4;
/** Los días en que pasó algo (entrenó, por ejemplo) contra los demás. Muestra los dos; que uno venga del otro no lo dice. */
export function compararDias(lecturas: readonly LecturaDelSensor[], losDeAlgo: readonly string[]): Cuenta<DiasComparados> {
  const dias = new Set(lecturas.map((l) => l.fecha));
  const algo = new Set(losDeAlgo.filter((f) => dias.has(f)));
  const [diasCon, diasSin] = [algo.size, dias.size - algo.size];
  if (diasCon < DIAS_PARA_COMPARAR || diasSin < DIAS_PARA_COMPARAR) return sinCuenta(`Hacen falta al menos ${DIAS_PARA_COMPARAR} días de cada lado para compararlos. Hay ${diasCon} y ${diasSin}.`);
  return {
    ok: true,
    con: unDiaPromedio(lecturas.filter((l) => algo.has(l.fecha)), 30, DIAS_PARA_COMPARAR),
    sin: unDiaPromedio(lecturas.filter((l) => !algo.has(l.fecha)), 30, DIAS_PARA_COMPARAR),
    diasCon,
    diasSin,
    fuentes: [],
    noDice: 'Son pocos días, y en ellos cambian más cosas que una. Que coincida no quiere decir que una cosa venga de la otra.',
  };
}
