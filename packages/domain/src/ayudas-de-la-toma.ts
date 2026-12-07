/**
 * Las ayudas de la carga de una toma (crítica externa del 2026-12-07, «Nueva toma»), sin React:
 * - **Lo que le falta a cada método elegido** para calcularse con lo escrito: antes había solo la cuenta por familia («3
 *   de 7») y la lista de lo que pide el método. Ahora, por método, cuántas de sus mediciones faltan y cuáles, y «Listo
 *   para calcular» cuando no falta nada. No califica la toma: dice qué falta escribir.
 * - **La edad propuesta.** BE no guarda la fecha de nacimiento (`mayoria-de-edad.ts`): la edad es una medición de cada
 *   toma. Si la toma anterior la tiene, se propone la de esa toma más los años completos desde su fecha, como propuesta
 *   para confirmar; sin una edad anterior, no se inventa ninguna.
 */
import { FAMILIA_DE_METRICA } from './nombres-de-metricas';
import { medicionConArticulo } from './resultados-antropometricos';
import { nombreCortoDeMetrica } from './tomas-de-antropometria';

/** Las familias que se cuentan («2 de 4 pliegues»): lo demás (peso, talla, edad) se nombra suelto, con su artículo. */
const FAMILIAS_QUE_SE_CUENTAN = [
  ['PLIEGUES', 'pliegue', 'pliegues'],
  ['PERIMETROS', 'perímetro', 'perímetros'],
  ['DIAMETROS', 'diámetro', 'diámetros'],
] as const;

/** «a», «a y b», «a, b y c». */
function enumerar(partes: readonly string[]): string {
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}

const enMinuscula = (t: string): string => t.charAt(0).toLocaleLowerCase('es-AR') + t.slice(1);

export interface LoQueFaltaParaCalcular {
  /** Si con lo escrito el método ya se puede calcular. */
  readonly listo: boolean;
  /** Las mediciones que pide y no tienen un valor escrito, en el orden en que las pide. */
  readonly faltan: readonly string[];
  /** «Listo para calcular.» o «Faltan 2 de 4 pliegues: tricipital y subescapular.» */
  readonly texto: string;
}

/**
 * Lo que le falta a un método para calcularse: de cada familia, cuántas de las que pide faltan y cuáles; lo suelto, con su
 * artículo. `pide` es lo que pide el método (`medicionesDelPrograma`), y `conDato`, las mediciones con un valor escrito.
 * - «Faltan 2 de 4 pliegues: tricipital y subescapular.» (una sola familia, nada suelto)
 * - «Faltan 2 de 4 pliegues (tricipital y subescapular) y la edad.»
 * - «Falta la edad.» · «Listo para calcular.»
 */
export function loQueFaltaParaCalcular(pide: readonly string[], conDato: ReadonlySet<string>): LoQueFaltaParaCalcular {
  const faltan = pide.filter((c) => !conDato.has(c));
  if (faltan.length === 0) return { listo: true, faltan, texto: 'Listo para calcular.' };
  const contadas = FAMILIAS_QUE_SE_CUENTAN.flatMap(([familia, uno, varios]) => {
    const deLaFamilia = pide.filter((c) => FAMILIA_DE_METRICA[c] === familia);
    const sinDato = deLaFamilia.filter((c) => !conDato.has(c));
    if (sinDato.length === 0) return [];
    return [{ cuenta: `${sinDato.length} de ${deLaFamilia.length} ${deLaFamilia.length === 1 ? uno : varios}`, nombres: enumerar(sinDato.map((c) => enMinuscula(nombreCortoDeMetrica(c, familia)))) }];
  });
  const contada = (c: string) => FAMILIAS_QUE_SE_CUENTAN.some(([familia]) => FAMILIA_DE_METRICA[c] === familia);
  const sueltas = faltan.filter((c) => !contada(c)).map((c) => (c === 'edad' ? 'la edad' : medicionConArticulo(c)));
  const verbo = faltan.length === 1 ? 'Falta' : 'Faltan';
  const unaFamiliaSola = contadas.length === 1 && sueltas.length === 0;
  const partes = unaFamiliaSola ? [`${contadas[0]!.cuenta}: ${contadas[0]!.nombres}`] : [...contadas.map((x) => `${x.cuenta} (${x.nombres})`), ...sueltas];
  return { listo: false, faltan, texto: `${verbo} ${enumerar(partes)}.` };
}

const esDia = (f: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(f);

/** Los años completos entre dos fechas civiles (`AAAA-MM-DD`): los aniversarios que ya pasaron. Nunca negativo. */
export function aniosCompletos(desde: string, hasta: string): number {
  if (!esDia(desde) || !esDia(hasta) || hasta < desde) return 0;
  const [a1, m1, d1] = desde.split('-').map(Number) as [number, number, number];
  const [a2, m2, d2] = hasta.split('-').map(Number) as [number, number, number];
  return a2 - a1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

export interface EdadPropuesta {
  /** La edad que se propone, en años enteros. */
  readonly edad: number;
  /** La edad escrita en la toma anterior, y su fecha civil. */
  readonly anterior: { readonly edad: number; readonly fecha: string };
  /** Los años completos desde la toma anterior hasta la fecha de esta. */
  readonly anios: number;
}

/**
 * La edad que se propone para una toma nueva: la de la toma anterior más los años completos desde su fecha hasta la de
 * esta. `null` si la anterior no tiene una edad válida (no se inventa) o si esta toma es anterior a aquella. Es una
 * propuesta: quien carga la confirma o la cambia, porque sin la fecha de nacimiento el cumpleaños puede caer en el medio.
 */
export function edadPropuesta(anterior: { readonly edad: number | null; readonly fecha: string } | null, fechaDeLaToma: string): EdadPropuesta | null {
  if (!anterior || anterior.edad === null || !Number.isFinite(anterior.edad) || anterior.edad <= 0) return null;
  if (!esDia(anterior.fecha) || !esDia(fechaDeLaToma) || fechaDeLaToma < anterior.fecha) return null;
  const anios = aniosCompletos(anterior.fecha, fechaDeLaToma);
  const edad = Math.trunc(anterior.edad) + anios;
  return { edad, anterior: { edad: anterior.edad, fecha: anterior.fecha }, anios };
}
