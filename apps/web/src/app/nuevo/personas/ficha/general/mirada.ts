/**
 * Lo que se mira en General, como va en la dirección: las fechas, qué muestra cada banda y el día en que se dejó el cursor. Sin React
 * ni red (`test/nuevo-ficha-general.test.mjs`).
 * - **Las bandas son una lista,** de una a seis: cada una dice de qué área es y qué indicador muestra. Sin nada en la dirección, van las
 *   de siempre: una por cada área que se puede ver.
 * - **Lo que no se reconoce se ignora:** un enlace viejo, o escrito a mano, abre igual.
 */
import { esFechaCivil, sumarDias, sumarMeses } from '../../../../../lib/fecha-en-palabras';
import { esZonaMuscular, lunesDe } from '@be/domain';
import { AREAS, type Area } from '../../lectura';
import { hrefDeFicha } from '../rutas';

// ─── Las fechas ───────────────────────────────────────────────────────────────────────────────

export const SEMANAS = [4, 8, 12] as const;
export type Periodo = { readonly tipo: 'semanas'; readonly semanas: (typeof SEMANAS)[number] } | { readonly tipo: 'anio' } | { readonly tipo: 'fechas'; readonly desde: string; readonly hasta: string };
/** En qué punta se abre el calendario: la del año que tiene más de esos días. El 1 de enero, «las últimas 12 semanas» son casi todas del año pasado. */
export function puntaQueSeAbre({ desde, hasta }: Rango): string {
  const delAnio = (f: string): number => (Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8))) - Date.UTC(Number(f.slice(0, 4)), 0, 1)) / 86_400_000 + 1;
  return desde.slice(0, 4) !== hasta.slice(0, 4) && 366 - delAnio(desde) > delAnio(hasta) ? desde : hasta;
}

export interface Rango {
  readonly desde: string;
  readonly hasta: string;
}
export const EL_DE_SIEMPRE: Periodo = { tipo: 'semanas', semanas: 12 };
/** Lo más que se mira de una vez: cada trimestre se lee aparte, y queda registrado. */
export const ANIOS_COMO_MUCHO = 2;
export const elPrimerDia = (hoy: string): string => sumarDias(sumarMeses(hoy, -12 * ANIOS_COMO_MUCHO), 1);

/** Las semanas empiezan un lunes: «12 semanas» son las doce enteras de antes y la que va. */
export function rangoDe(p: Periodo, hoy: string): Rango {
  if (p.tipo === 'semanas') return { desde: sumarDias(lunesDe(hoy), -7 * p.semanas), hasta: hoy };
  if (p.tipo === 'anio') return { desde: sumarDias(sumarMeses(hoy, -12), 1), hasta: hoy };
  const hasta = p.hasta > hoy ? hoy : p.hasta;
  const desde = p.desde < elPrimerDia(hoy) ? elPrimerDia(hoy) : p.desde;
  return desde <= hasta ? { desde, hasta } : rangoDe(EL_DE_SIEMPRE, hoy);
}
/** Unas fechas que todavía no llegaron, o de hace más de lo que se mira, no son las que se ven: se ven las de siempre. */
export const elQueSeVe = (p: Periodo, hoy: string): Periodo => (p.tipo === 'fechas' && (p.desde > hoy || p.hasta < elPrimerDia(hoy)) ? EL_DE_SIEMPRE : p);

// ─── Las bandas ───────────────────────────────────────────────────────────────────────────────

export const MACROS = ['proteinas', 'carbohidratos', 'grasas'] as const;
export type Macro = (typeof MACROS)[number];
export type DeNutricion = 'kcal' | 'macros' | Macro;
/** De un ejercicio: qué se mira de sus series. */
export const DEL_EJERCICIO = ['carga', 'rm', 'reps', 'rir', 'series'] as const;
export type DelEjercicio = (typeof DEL_EJERCICIO)[number];
/** `ejercicio: null`, el que más hizo últimamente. */
export type Muestra =
  | { readonly area: 'nutricion'; readonly que: DeNutricion }
  | { readonly area: 'entrenamiento'; readonly que: DelEjercicio; readonly ejercicio: string | null }
  | { readonly area: 'entrenamiento'; readonly que: 'todos' }
  | { readonly area: 'entrenamiento'; readonly que: 'musculo'; readonly zona: string }
  | { readonly area: 'antropometria'; readonly que: 'kilos' | 'porcentaje' | 'pliegues' }
  | { readonly area: 'antropometria'; readonly que: 'medida'; readonly medida: string };
export type MuestraDe<A extends Area> = Extract<Muestra, { area: A }>;
export const BANDAS_COMO_MUCHO = 6;

const LA_DE_SIEMPRE: Readonly<Record<Area, Muestra>> = {
  nutricion: { area: 'nutricion', que: 'kcal' },
  entrenamiento: { area: 'entrenamiento', que: 'carga', ejercicio: null },
  antropometria: { area: 'antropometria', que: 'kilos' },
};
export const lasDeSiempre = (areas: readonly Area[]): Muestra[] => AREAS.filter((a) => areas.includes(a)).map((a) => LA_DE_SIEMPRE[a]);

const DE_NUTRICION: readonly string[] = ['kcal', 'macros', ...MACROS];
const CODIGO = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export function claveDe(m: Muestra): string {
  const de = m.area.charAt(0);
  if (m.que === 'musculo') return `${de}.m.${m.zona}`;
  if (m.que === 'medida') return `${de}.m.${m.medida}`;
  return 'ejercicio' in m && m.ejercicio ? `${de}.${m.que}.${m.ejercicio}` : `${de}.${m.que}`;
}
export function muestraDe(clave: string): Muestra | null {
  const [de, que, cual = '', ...resto] = clave.split('.');
  if (!que || resto.length > 0 || (cual !== '' && !CODIGO.test(cual))) return null;
  if (de === 'n') return DE_NUTRICION.includes(que) && !cual ? { area: 'nutricion', que: que as DeNutricion } : null;
  if (de === 'e') {
    if (que === 'todos') return cual ? null : { area: 'entrenamiento', que };
    if (que === 'm') return esZonaMuscular(cual) ? { area: 'entrenamiento', que: 'musculo', zona: cual } : null;
    const delEjercicio = DEL_EJERCICIO.find((q) => q === que);
    return delEjercicio ? { area: 'entrenamiento', que: delEjercicio, ejercicio: cual || null } : null;
  }
  if (de !== 'a') return null;
  if (que === 'm') return cual ? { area: 'antropometria', que: 'medida', medida: cual } : null;
  return (que === 'kilos' || que === 'porcentaje' || que === 'pliegues') && !cual ? { area: 'antropometria', que } : null;
}

/** Las que se ven: las elegidas de las áreas que se pueden ver, o con las que se abre esa persona (`deEntrada`). */
export function bandasQueSeVen(elegidas: readonly Muestra[] | null, areas: readonly Area[], deEntrada: readonly Muestra[] = lasDeSiempre(areas)): readonly Muestra[] {
  const suyas = elegidas?.filter((m) => areas.includes(m.area)) ?? [];
  return suyas.length > 0 ? suyas : deEntrada;
}

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

export interface Mirada {
  readonly id: string;
  readonly periodo: Periodo;
  /** `null`: con las que se abre esa persona. */
  readonly bandas: readonly Muestra[] | null;
  /** El día en que se dejó el cursor. */
  readonly dia: string | null;
}

function periodoDe(sem: string | null, desde: string | null, hasta: string | null): Periodo {
  if (esFechaCivil(desde) && esFechaCivil(hasta) && desde <= hasta) return { tipo: 'fechas', desde, hasta };
  if (sem === 'anio') return { tipo: 'anio' };
  const semanas = SEMANAS.find((n) => String(n) === sem);
  return semanas ? { tipo: 'semanas', semanas } : EL_DE_SIEMPRE;
}

/** Las fechas, como van en la dirección de cualquier pestaña que las lleve. */
export const leerPeriodo = (p: { readonly get: (nombre: string) => string | null }): Periodo => periodoDe(p.get('sem'), p.get('desde'), p.get('hasta'));
export function enLaDireccionDelPeriodo(periodo: Periodo): Record<string, string> {
  if (periodo.tipo === 'anio') return { sem: 'anio' };
  if (periodo.tipo === 'fechas') return { desde: periodo.desde, hasta: periodo.hasta };
  return periodo.semanas === 12 ? {} : { sem: String(periodo.semanas) };
}

export function leerMirada(p: { readonly get: (nombre: string) => string | null }): Mirada {
  const bandas = (p.get('bandas') ?? '')
    .split(',')
    .slice(0, BANDAS_COMO_MUCHO)
    .flatMap((c) => muestraDe(c) ?? []);
  const dia = p.get('dia');
  return { id: p.get('id') ?? '', periodo: leerPeriodo(p), bandas: bandas.length > 0 ? bandas : null, dia: esFechaCivil(dia) ? dia : null };
}

export function hrefDeLaMirada({ id, periodo, bandas, dia }: Mirada): string {
  const mas = enLaDireccionDelPeriodo(periodo);
  if (bandas) mas.bandas = bandas.map(claveDe).join(',');
  if (dia) mas.dia = dia;
  return hrefDeFicha(id, 'general', null, mas);
}

// ─── Cambiar las bandas ───────────────────────────────────────────────────────────────────────

/** Cambia lo que muestra una banda, por su lugar. */
export const conOtraMuestra = (ahora: readonly Muestra[], lugar: number, otra: Muestra): Muestra[] => ahora.map((m, i) => (i === lugar ? otra : m));
/** Dónde queda una que se suma: después de las de su área y, si es la primera, en el orden de las áreas. */
export function dondeSeSuma(ahora: readonly Muestra[], nueva: Muestra): number {
  const orden = AREAS.indexOf(nueva.area);
  return ahora.findLastIndex((m) => AREAS.indexOf(m.area) <= orden) + 1;
}
export const conUnaMas = (ahora: readonly Muestra[], nueva: Muestra): Muestra[] => (ahora.length >= BANDAS_COMO_MUCHO ? [...ahora] : ahora.toSpliced(dondeSeSuma(ahora, nueva), 0, nueva));
/** Saca la de ese lugar. La última que queda no se saca: sin ninguna vuelven las de siempre. */
/** La que se quitó, de vuelta en su lugar. Lo que se cambió después queda. */
export const conLaQueEstaba = (ahora: readonly Muestra[], esa: Muestra, lugar: number): readonly Muestra[] => (ahora.length >= BANDAS_COMO_MUCHO || ahora.some((m) => claveDe(m) === claveDe(esa)) ? ahora : [...ahora.slice(0, lugar), esa, ...ahora.slice(lugar)]);
export const sinLaDe = (ahora: readonly Muestra[], lugar: number): Muestra[] => (ahora.length > 1 ? ahora.toSpliced(lugar, 1) : [...ahora]);
/** La sube (−1) o la baja (+1) un lugar. */
export function movida(ahora: readonly Muestra[], lugar: number, cuanto: -1 | 1): Muestra[] {
  const [esta, a] = [ahora[lugar], lugar + cuanto];
  return !esta || a < 0 || a >= ahora.length ? [...ahora] : ahora.toSpliced(lugar, 1).toSpliced(a, 0, esta);
}
/** Las que van en la dirección: si son con las que se abre, nada. */
export const paraLaDireccion = (bandas: readonly Muestra[], areas: readonly Area[], deEntrada: readonly Muestra[] = lasDeSiempre(areas)): readonly Muestra[] | null => (bandas.map(claveDe).join() === deEntrada.map(claveDe).join() ? null : bandas);

const TODO_LO_DE_SU_AREA: Readonly<Record<'musculo' | 'medida', Muestra>> = { musculo: { area: 'entrenamiento', que: 'todos' }, medida: { area: 'antropometria', que: 'kilos' } };
/** Las que miran uno de esos músculos o medidas vuelven a mirar todo lo de su área. Si otra ya lo muestra, esa alcanza. */
export function sinUnLugar(ahora: readonly Muestra[], { musculos, medidas }: { readonly musculos: readonly string[]; readonly medidas: readonly string[] }): Muestra[] {
  const suya = (m: Muestra): Muestra | null => ((m.que === 'musculo' && musculos.includes(m.zona)) || (m.que === 'medida' && medidas.includes(m.medida)) ? TODO_LO_DE_SU_AREA[m.que] : null);
  const quedan = new Set(ahora.filter((m) => suya(m) === null).map(claveDe));
  return ahora.flatMap((m) => {
    const otra = suya(m);
    if (otra === null) return [m];
    if (quedan.has(claveDe(otra))) return [];
    quedan.add(claveDe(otra));
    return [otra];
  });
}
/** Mirar otra cosa en la banda de su área. Con `de`, en la que mira eso. */
export type Llevar = (a: Muestra, de?: Muestra) => void;
/**
 * Lleva una banda a otra cosa: la que mira `de`; si no, una que ya mire algo así (otro músculo, otra medida) o la primera de su área. Si
 * alguna ya lo muestra, no hay nada que cambiar. Sin ninguna de esa área, se suma.
 */
export function enLaBandaDelArea(ahora: readonly Muestra[], otra: Muestra, de?: Muestra): Muestra[] {
  const donde = (cual: (m: Muestra) => boolean): number | null => {
    const i = ahora.findIndex(cual);
    return i < 0 ? null : i;
  };
  const esa = de ? donde((m) => claveDe(m) === claveDe(de)) : null;
  if (ahora.some((m) => claveDe(m) === claveDe(otra))) return esa === null ? [...ahora] : sinLaDe(ahora, esa);
  const lugar = esa ?? donde((m) => m.area === otra.area && m.que === otra.que) ?? donde((m) => m.area === otra.area);
  return lugar === null ? conUnaMas(ahora, otra) : conOtraMuestra(ahora, lugar, otra);
}
