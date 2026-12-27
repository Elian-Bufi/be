/**
 * Escribir un objetivo: los macros en gramos o por kilo, y el que sale por diferencia. Sin React ni red
 * (`test/nuevo-ficha-objetivo.test.mjs`). Lo que se guarda son siempre las calorías y los gramos por día.
 * - **Pasar de gramos a kilos no cambia nada:** el número se ve redondeado, y mientras no se toque valen los gramos que había.
 * - **Por kilo, manda lo escrito:** si cambia el peso con el que se cuenta, «2 g por kilo» sigue siendo 2 y cambian los gramos.
 */
import { leerNumero, nombreNormalizadoDePlantilla, numero, type RepartoHabitual, type ResultadoDelCalculo, type VersionDeObjetivo } from '@be/domain';
import { parametrosDelCalculador, type ValoresDelCalculador } from '../../../../../pro/advisees/nutrition/calculador-del-objetivo';
import { enNumeros, type ObjetivoEscrito } from '../../revisiones/mesa/objetivo';

export type MacroEscrito = 'proteinas' | 'carbohidratos' | 'grasas';
export const MACROS_ESCRITOS = ['proteinas', 'carbohidratos', 'grasas'] as const satisfies readonly MacroEscrito[];
/** `peso` y `magra`: por kilo de peso, o de masa libre de grasa. */
export type EnQueSeEscribe = 'gramos' | 'peso' | 'magra';
export type PorDiferencia = 'carbohidratos' | 'grasas' | 'ninguno';
type DeCadaMacro = Readonly<Record<MacroEscrito, string>>;
/** Con cuántos kilos se cuenta. `null`: no se sabe. */
export type Kilos = Readonly<Record<'peso' | 'magra', number | null>>;

export interface LoQueSeEscribe {
  /** Los macros, en gramos. El que sale por diferencia puede estar viejo: vale el de `enGramos`. */
  readonly o: ObjetivoEscrito;
  readonly en: EnQueSeEscribe;
  readonly diferencia: PorDiferencia;
  readonly porKilo: DeCadaMacro;
  /** Lo que decían los campos al pasar a kilos, y los gramos de los que salió. */
  readonly pasado: { readonly kilos: number; readonly porKilo: DeCadaMacro; readonly gramos: DeCadaMacro } | null;
}

const KCAL: Readonly<Record<MacroEscrito, number>> = { proteinas: 4, carbohidratos: 4, grasas: 9 };
const VACIOS: DeCadaMacro = { proteinas: '', carbohidratos: '', grasas: '' };
const entero = (x: number): number => Math.floor(x + 0.5 + 1e-9);
const conComa = (x: number, decimales: number): string => String(Number(x.toFixed(decimales))).replace('.', ',');
const deCada = (de: (m: MacroEscrito) => string): DeCadaMacro => ({ proteinas: de('proteinas'), carbohidratos: de('carbohidratos'), grasas: de('grasas') });
const kilosDe = (en: EnQueSeEscribe, kilos: Kilos): number | null => (en === 'gramos' ? null : kilos[en]);

/** Lo que falta para llegar a las calorías, en gramos de ese macro. Si los otros ya las pasan, cero. */
function loQueQueda(o: ObjetivoEscrito, cual: Exclude<PorDiferencia, 'ninguno'>): string {
  const kcal = leerNumero(o.kcal);
  const otros = MACROS_ESCRITOS.filter((m) => m !== cual).map((m) => [m, leerNumero(o[m])] as const);
  if (kcal === null || kcal <= 0 || otros.some(([, g]) => g === null || g < 0)) return '';
  return String(Math.max(0, entero((kcal - otros.reduce((t, [m, g]) => t + (g ?? 0) * KCAL[m], 0)) / KCAL[cual])));
}

/** Lo que se está fijando, en gramos: con lo escrito por kilo ya pasado y el que sale por diferencia. */
export function enGramos({ o, en, diferencia, porKilo, pasado }: LoQueSeEscribe, kilos: Kilos): ObjetivoEscrito {
  const base = kilosDe(en, kilos);
  const gramos = (m: MacroEscrito): string => {
    if (en === 'gramos') return o[m];
    if (pasado && pasado.kilos === base && pasado.porKilo[m] === porKilo[m]) return pasado.gramos[m];
    // Sin los kilos, «2 por kilo» no es ninguna cantidad: falta.
    if (base === null) return '';
    const cuanto = leerNumero(porKilo[m]);
    // Lo que no se entiende queda como está: el campo dice por qué.
    return cuanto === null ? porKilo[m] : String(entero(cuanto * base));
  };
  const escrito = { ...o, ...deCada(gramos) };
  return diferencia === 'ninguno' ? escrito : { ...escrito, [diferencia]: loQueQueda(escrito, diferencia) };
}

export function escribirEn(f: LoQueSeEscribe, en: EnQueSeEscribe, kilos: Kilos): LoQueSeEscribe {
  const base = kilosDe(en, kilos);
  if (en === f.en || (en !== 'gramos' && base === null)) return f;
  // Se borró el peso: lo que no se tocó desde que se pasó a kilos sigue valiendo los gramos de los que salió.
  const sinKilos = f.en !== 'gramos' && kilosDe(f.en, kilos) === null;
  const { pasado } = f;
  const o = sinKilos && pasado ? { ...f.o, ...deCada((m) => (pasado.porKilo[m] === f.porKilo[m] ? pasado.gramos[m] : '')) } : enGramos(f, kilos);
  if (base === null) return { ...f, o, en, porKilo: VACIOS, pasado: null };
  const porKilo = deCada((m) => {
    const g = leerNumero(o[m]);
    return g === null ? '' : conComa(g / base, 2);
  });
  return { ...f, o, en, porKilo, pasado: { kilos: base, porKilo, gramos: deCada((m) => o[m]) } };
}

export const escribirUno = (f: LoQueSeEscribe, m: MacroEscrito, texto: string): LoQueSeEscribe => (f.en === 'gramos' ? { ...f, o: { ...f.o, [m]: texto } } : { ...f, porKilo: { ...f.porKilo, [m]: texto } });
/** Lo que dice el campo de ese macro. */
export function loQueDice(f: LoQueSeEscribe, m: MacroEscrito, kilos: Kilos): string {
  if (m !== f.diferencia) return f.en === 'gramos' ? f.o[m] : f.porKilo[m];
  const gramos = enGramos(f, kilos)[m];
  const [g, base] = [leerNumero(gramos), kilosDe(f.en, kilos)];
  return base === null || g === null ? gramos : conComa(g / base, 2);
}
/** Al cambiar cuál sale por diferencia, el que deja de salir queda con el número que se veía. */
export function porDiferencia(f: LoQueSeEscribe, diferencia: PorDiferencia, kilos: Kilos): LoQueSeEscribe {
  const { en } = f;
  const gramos = { ...f, o: enGramos(f, kilos), en: 'gramos' as const, porKilo: VACIOS, pasado: null, diferencia };
  return escribirEn(gramos, en, kilos);
}
export const conLosGramosDe = (f: LoQueSeEscribe, gramos: Pick<ObjetivoEscrito, MacroEscrito>): LoQueSeEscribe => ({ ...f, o: { ...f.o, ...deCada((m) => gramos[m]) }, en: 'gramos', diferencia: 'ninguno', porKilo: VACIOS, pasado: null });

/** Para empezar. Si en el de hoy los gramos dan justo las calorías, los carbohidratos siguen saliendo por diferencia; si no, no se le cambia nada. */
export function paraEmpezar(o: ObjetivoEscrito): LoQueSeEscribe {
  const f: LoQueSeEscribe = { o, en: 'gramos', diferencia: 'carbohidratos', porKilo: VACIOS, pasado: null };
  return o.carbohidratos !== '' && enGramos(f, { peso: null, magra: null }).carbohidratos !== o.carbohidratos ? { ...f, diferencia: 'ninguno' } : f;
}

/**
 * El cálculo con los macros por kilo que se escribieron, para que quede guardado con ellos (de ahí sale lo del día de descanso). Escritos en
 * gramos, o fuera de lo que admite la cuenta, se guarda sin los macros.
 */
export function conSusMacros(v: ValoresDelCalculador, f: LoQueSeEscribe, hoy: string): ValoresDelCalculador {
  const sin = { ...v, conMacros: false };
  if (f.en === 'gramos' || f.diferencia !== 'carbohidratos') return sin;
  const con = { ...v, conMacros: true, base: f.en === 'peso' ? ('BODY_WEIGHT' as const) : ('LEAN_MASS' as const), proteinaPorKg: f.porKilo.proteinas, grasaPorKg: f.porKilo.grasas };
  return parametrosDelCalculador(con, hoy) ? con : sin;
}

/** «147 g de proteínas, 205 g de carbohidratos y 65 g de grasas». */
export const losMacrosEnTexto = (m: NonNullable<ResultadoDelCalculo['macros']>['day']): string => losGramosEnTexto({ proteinas: String(m.protein.grams), carbohidratos: String(m.carbohydrate.grams), grasas: String(m.fat.grams) })!;

// ─── Tus repartos ─────────────────────────────────────────────────────────────────────────────
type Reparto = RepartoHabitual['distribution'];
/** `null`: no hay nada escrito. */
export function losGramosEnTexto(o: Pick<ObjetivoEscrito, MacroEscrito>): string | null {
  if (MACROS_ESCRITOS.every((m) => o[m].trim() === '')) return null;
  const g = (m: MacroEscrito): string => `${numero(leerNumero(o[m].replace('.', ',')) ?? 0, 1)} g de ${m === 'proteinas' ? 'proteínas' : m}`;
  return `${g('proteinas')}, ${g('carbohidratos')} y ${g('grasas')}`;
}
/** Los tres macros escritos, como los guarda BE. `null`: falta alguno o no se entiende. */
export function elRepartoEscrito(o: Pick<ObjetivoEscrito, MacroEscrito>): Reparto | null {
  const [protein, carbohydrate, fat] = MACROS_ESCRITOS.map((m) => leerNumero(o[m]));
  if ([protein, carbohydrate, fat].some((g) => g === null || g === undefined || g < 0) || protein! + carbohydrate! + fat! === 0) return null;
  const g = (value: number) => ({ value, unit: 'g/day' as const });
  return { protein: g(protein!), carbohydrate: g(carbohydrate!), fat: g(fat!) };
}
export const esElMismoReparto = (a: Reparto, b: Reparto): boolean => a.protein.value === b.protein.value && a.carbohydrate.value === b.carbohydrate.value && a.fat.value === b.fat.value;
/** El que ya tiene ese nombre, sin mirar mayúsculas ni tildes: guardar otro igual lo reemplaza. */
export const elDeEseNombre = <R extends { readonly name: string }>(todos: readonly R[], nombre: string): R | null => (nombre.trim() === '' ? null : (todos.find((r) => nombreNormalizadoDePlantilla(r.name) === nombreNormalizadoDePlantilla(nombre)) ?? null));

/** Lo que hay que saber de las fechas antes de guardar. No frena: puede ser a propósito, para cargar algo de antes. */
export function sobreLasFechas({ desde, elDeHoyDesde, evaluacionDel, enPalabras }: { readonly desde: string; readonly elDeHoyDesde: string | null; readonly evaluacionDel: string | null; readonly enPalabras: (dia: string) => string }): readonly string[] {
  return [
    ...(elDeHoyDesde !== null && desde < elDeHoyDesde ? [`El de hoy rige desde el ${enPalabras(elDeHoyDesde)}. Este pasa a ser el de hoy igual, con una fecha anterior a la de ese.`] : []),
    ...(evaluacionDel !== null && desde < evaluacionDel ? [`Se apoya en una evaluación del ${enPalabras(evaluacionDel)}, que es posterior a esa fecha.`] : []),
  ];
}

// ─── Los que ya se guardaron ──────────────────────────────────────────────────────────────────
type LoQueIndica = Pick<VersionDeObjetivo, 'estimatedEnergyRequirement' | 'macronutrientDistribution'>;
/** «1.950 kcal» y «120 g de proteínas, 228 g de carbohidratos y 62 g de grasas». */
export function loQueIndica(o: LoQueIndica): { readonly kcal: string; readonly macros: string } {
  const n = enNumeros(o);
  const g = (m: MacroEscrito): string => `${numero(leerNumero(n[m]) ?? 0, 0)} g de ${m}`;
  return { kcal: `${numero(o.estimatedEnergyRequirement.value, 0)} kcal`, macros: `${g('proteinas').replace('proteinas', 'proteínas')}, ${g('carbohidratos')} y ${g('grasas')}` };
}
/** El que rige primero, aunque otro diga una fecha posterior; después, del más nuevo al más viejo. */
export const deNuevoAViejo = <O extends { readonly versionId: string; readonly effectiveFrom: string }>(todos: readonly O[], vigenteId: string | null): readonly O[] =>
  [...todos].sort((a, b) => Number(b.versionId === vigenteId) - Number(a.versionId === vigenteId) || b.effectiveFrom.localeCompare(a.effectiveFrom));
