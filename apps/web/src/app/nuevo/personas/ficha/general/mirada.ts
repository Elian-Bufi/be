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

/** Las que se ven: las elegidas de las áreas que se pueden ver, o las de siempre. */
export function bandasQueSeVen(elegidas: readonly Muestra[] | null, areas: readonly Area[]): Muestra[] {
  const suyas = elegidas?.filter((m) => areas.includes(m.area)) ?? [];
  return suyas.length > 0 ? suyas : lasDeSiempre(areas);
}

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

export interface Mirada {
  readonly id: string;
  readonly periodo: Periodo;
  /** `null`: las de siempre. */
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

export function leerMirada(p: { readonly get: (nombre: string) => string | null }): Mirada {
  const bandas = (p.get('bandas') ?? '')
    .split(',')
    .slice(0, BANDAS_COMO_MUCHO)
    .flatMap((c) => muestraDe(c) ?? []);
  const dia = p.get('dia');
  return { id: p.get('id') ?? '', periodo: periodoDe(p.get('sem'), p.get('desde'), p.get('hasta')), bandas: bandas.length > 0 ? bandas : null, dia: esFechaCivil(dia) ? dia : null };
}

export function hrefDeLaMirada({ id, periodo, bandas, dia }: Mirada): string {
  const mas: Record<string, string> = {};
  if (periodo.tipo === 'anio') mas.sem = 'anio';
  if (periodo.tipo === 'semanas' && periodo.semanas !== 12) mas.sem = String(periodo.semanas);
  if (periodo.tipo === 'fechas') Object.assign(mas, { desde: periodo.desde, hasta: periodo.hasta });
  if (bandas) mas.bandas = bandas.map(claveDe).join(',');
  if (dia) mas.dia = dia;
  return hrefDeFicha(id, 'general', null, mas);
}

/** Cambia lo que muestra una banda, por su lugar. */
export const conOtraMuestra = (ahora: readonly Muestra[], lugar: number, otra: Muestra): Muestra[] => ahora.map((m, i) => (i === lugar ? otra : m));
/** Las que miran un músculo o una medida vuelven a mirar todo lo de su área. */
export const sinUnLugar = (ahora: readonly Muestra[]): Muestra[] => ahora.map((m) => (m.que === 'musculo' ? { area: 'entrenamiento', que: 'todos' } : m.que === 'medida' ? { area: 'antropometria', que: 'kilos' } : m));
/** Lleva una banda de esa área a otra cosa: la primera que haya. Si no hay ninguna, quedan como estaban. */
export function enLaBandaDelArea(ahora: readonly Muestra[], otra: Muestra): Muestra[] {
  const lugar = ahora.findIndex((m) => m.area === otra.area);
  return lugar < 0 ? [...ahora] : conOtraMuestra(ahora, lugar, otra);
}
