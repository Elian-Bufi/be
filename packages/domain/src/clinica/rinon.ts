/**
 * El filtrado del riñón: cuánto limpia, en qué casillero cae y cómo cambió.
 *
 * Ninguna de estas cuentas dice «enfermedad renal»: eso pide que se sostenga más de tres meses y que lo mire un médico.
 */
import { diasEntre, edadEn, fueraDeLoQueEntra, primerMotivo, redondear, sinCuenta, type Cuenta, type Sexo } from './comun';

/** `trazable` lo dice el informe del laboratorio: con qué patrón midió la creatinina. */
export type FormulaDelFiltrado = 'ckd-epi-2021' | 'mdrd-4';
export const NOMBRE_DE_LA_FORMULA: Readonly<Record<FormulaDelFiltrado, string>> = { 'ckd-epi-2021': 'CKD-EPI 2021', 'mdrd-4': 'MDRD-4' };

export interface CreatininaConEdad {
  /** mg/dl */
  readonly creatinina: number;
  readonly edad: number;
  readonly sexo: Sexo;
}

const ckdEpi2021 = ({ creatinina, edad, sexo }: CreatininaConEdad): number => {
  const mujer = sexo === 'mujer';
  const k = creatinina / (mujer ? 0.7 : 0.9);
  return 142 * Math.min(k, 1) ** (mujer ? -0.241 : -0.302) * Math.max(k, 1) ** -1.2 * 0.9938 ** edad * (mujer ? 1.012 : 1);
};
/** Con 186: la versión para creatinina no trazable. La de 175 es para la trazable, y ahí corresponde la otra fórmula. */
const mdrd4 = ({ creatinina, edad, sexo }: CreatininaConEdad): number => 186 * creatinina ** -1.154 * edad ** -0.203 * (sexo === 'mujer' ? 0.742 : 1);

const noEntra = (e: CreatininaConEdad): string | null =>
  primerMotivo(fueraDeLoQueEntra('La creatinina', e.creatinina, 0.1, 25), fueraDeLoQueEntra('La edad', e.edad, 18, 110), Number.isInteger(e.edad) ? null : 'La edad va en años cumplidos.');

const NO_DICE_DEL_FILTRADO = 'Es una estimación. No sirve con el cuerpo en un extremo de peso o de músculo, en el embarazo ni con el riñón cambiando de un día para el otro. Un solo valor no es un diagnóstico.';

export interface Filtrado {
  /** ml/min/1,73 m², entero: así se informa. */
  readonly filtrado: number;
  readonly formula: FormulaDelFiltrado;
}
/** Con creatinina trazable, CKD-EPI 2021; si no lo es, MDRD-4. Si el informe no lo dice, no se elige por él. */
export function filtrado(e: CreatininaConEdad & { readonly trazable: boolean | null }): Cuenta<Filtrado> {
  const mal = noEntra(e);
  if (mal) return sinCuenta(mal);
  if (e.trazable === null) return sinCuenta('El informe no dice si la creatinina es trazable: sin eso no se sabe qué fórmula corresponde.');
  const formula: FormulaDelFiltrado = e.trazable ? 'ckd-epi-2021' : 'mdrd-4';
  return { ok: true, filtrado: redondear((e.trazable ? ckdEpi2021 : mdrd4)(e)), formula, fuentes: e.trazable ? ['ckdar', 'niddk', 'ckdarNo'] : ['ckdar', 'ckdarNo'], noDice: NO_DICE_DEL_FILTRADO };
}

export type EtapaG = 'G1' | 'G2' | 'G3a' | 'G3b' | 'G4' | 'G5';
export type EtapaA = 'A1' | 'A2' | 'A3';
export const etapaG = (fg: number): EtapaG => (fg >= 90 ? 'G1' : fg >= 60 ? 'G2' : fg >= 45 ? 'G3a' : fg >= 30 ? 'G3b' : fg >= 15 ? 'G4' : 'G5');
/** La albúmina en mg/g: de 30 a 300 inclusive es A2. */
export const etapaA = (mgPorGramo: number): EtapaA => (mgPorGramo < 30 ? 'A1' : mgPorGramo <= 300 ? 'A2' : 'A3');

export type ColorDeLaGrilla = 'verde' | 'amarillo' | 'naranja' | 'rojo';
const COLOR: Readonly<Record<EtapaG, readonly [ColorDeLaGrilla, ColorDeLaGrilla, ColorDeLaGrilla]>> = {
  G1: ['verde', 'amarillo', 'naranja'],
  G2: ['verde', 'amarillo', 'naranja'],
  G3a: ['amarillo', 'naranja', 'rojo'],
  G3b: ['naranja', 'rojo', 'rojo'],
  G4: ['rojo', 'rojo', 'rojo'],
  G5: ['rojo', 'rojo', 'rojo'],
};
const VECES: Readonly<Record<EtapaG, readonly [string, string, string]>> = {
  G1: ['1', '1', '3'],
  G2: ['1', '1', '3'],
  G3a: ['1', '2', '3'],
  G3b: ['2', '3', '3'],
  G4: ['3', '3', '4 o más'],
  G5: ['4 o más', '4 o más', '4 o más'],
};
export interface CasilleroDelRinon {
  readonly g: EtapaG;
  readonly a: EtapaA;
  readonly color: ColorDeLaGrilla;
  /** Cada cuánto lo mira la vía argentina. `null` en el casillero verde: ahí no hay seguimiento por el riñón. */
  readonly enArgentina: 'cada 6 meses' | 'cada 3 meses' | null;
  /** La guía internacional: cuántas veces por año. */
  readonly vecesPorAnio: string;
  /** La vía argentina pide que lo vea nefrología. */
  readonly pideNefrologia: boolean;
}
export function casilleroDelRinon(e: { readonly filtrado: number; readonly albumina: number }): Cuenta<CasilleroDelRinon> {
  const mal = primerMotivo(fueraDeLoQueEntra('El filtrado', e.filtrado, 1, 200), fueraDeLoQueEntra('La albúmina en orina', e.albumina, 0, 30_000));
  if (mal) return sinCuenta(mal);
  const g = etapaG(redondear(e.filtrado));
  const a = etapaA(e.albumina);
  const i = a === 'A1' ? 0 : a === 'A2' ? 1 : 2;
  const alta = g === 'G3b' || g === 'G4' || g === 'G5' || a === 'A3';
  return {
    ok: true,
    g,
    a,
    color: COLOR[g][i],
    enArgentina: COLOR[g][i] === 'verde' ? null : alta ? 'cada 3 meses' : 'cada 6 meses',
    vecesPorAnio: VECES[g][i],
    pideNefrologia: alta,
    fuentes: ['viarenal', 'kdigo', 'kdigoDef'],
    noDice: 'Un casillero no es un diagnóstico: tiene que sostenerse más de tres meses, y lo confirma un médico.',
  };
}

export interface CreatininaConFecha {
  readonly fecha: string;
  readonly creatinina: number;
  readonly trazable: boolean | null;
}
export interface CambioDelFiltrado {
  readonly antes: number;
  readonly ahora: number;
  readonly formula: FormulaDelFiltrado;
  readonly dias: number;
  /** Cuánto cambió, sobre el primero, en porcentaje. */
  readonly porcentaje: number;
  /** Por año. `null` con menos de 90 días: estirar tan poco tiempo a un año inventa una tendencia. */
  readonly porAnio: number | null;
  readonly pasaLaViaArgentina: boolean;
  readonly pasaElVeintePorCiento: boolean;
}
/**
 * Dos análisis de la misma persona, cada uno con la edad que tenía ese día y con la misma fórmula.
 * La baja de más de 5 por año se mira con la cuenta exacta; lo que se muestra va redondeado.
 */
export function cambioDelFiltrado(e: { readonly nacimiento: string; readonly sexo: Sexo; readonly antes: CreatininaConFecha; readonly ahora: CreatininaConFecha }): Cuenta<CambioDelFiltrado> {
  const dias = diasEntre(e.antes.fecha, e.ahora.fecha);
  const edades = [edadEn(e.nacimiento, e.antes.fecha), edadEn(e.nacimiento, e.ahora.fecha)] as const;
  if (dias === null || edades[0] === null || edades[1] === null) return sinCuenta('Falta una fecha, o es anterior al nacimiento.');
  if (dias <= 0) return sinCuenta('El primer análisis tiene que ser anterior al segundo.');
  if (e.antes.trazable !== e.ahora.trazable) return sinCuenta('Los dos análisis no se pueden comparar: la creatinina se midió de distinta manera.');
  const a = filtrado({ creatinina: e.antes.creatinina, edad: edades[0], sexo: e.sexo, trazable: e.antes.trazable });
  const b = filtrado({ creatinina: e.ahora.creatinina, edad: edades[1], sexo: e.sexo, trazable: e.ahora.trazable });
  if (!a.ok) return a;
  if (!b.ok) return b;
  const cuenta = e.antes.trazable ? ckdEpi2021 : mdrd4;
  const exacto = [cuenta({ creatinina: e.antes.creatinina, edad: edades[0], sexo: e.sexo }), cuenta({ creatinina: e.ahora.creatinina, edad: edades[1], sexo: e.sexo })] as const;
  const porcentaje = ((exacto[1] - exacto[0]) / exacto[0]) * 100;
  const porAnio = dias < 90 ? null : ((exacto[1] - exacto[0]) / dias) * 365.25;
  const ordenG = ['G1', 'G2', 'G3a', 'G3b', 'G4', 'G5'];
  return {
    ok: true,
    antes: a.filtrado,
    ahora: b.filtrado,
    formula: a.formula,
    dias,
    porcentaje: redondear(porcentaje),
    porAnio: porAnio === null ? null : redondear(porAnio, 1),
    pasaLaViaArgentina: (porAnio !== null && porAnio < -5) || ordenG.indexOf(etapaG(b.filtrado)) > ordenG.indexOf(etapaG(a.filtrado)),
    pasaElVeintePorCiento: porcentaje < -20,
    fuentes: ['viarenalBaja', 'san21', 'ckdar', 'kdigo20'],
    noDice: 'No dice por qué bajó ni si va a seguir bajando. Dos puntos no son una tendencia: los del medio también cuentan.',
  };
}
