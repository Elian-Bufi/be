/**
 * Lo que registró de comidas, día por día y semana por semana, para su banda y para la frase. Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`). Las reglas de cada día y de la media son las de la versión anterior
 * (`graficos/nutricion/`): el mismo número en las dos.
 * - **Un día sin registros no es un cero.** Un subtotal tampoco entra en la media: se dice que falta.
 * - **Hoy no cuenta** en ninguna media: sigue en curso.
 */
import { diaDeLaSemanaCivil, diasEntreFechas, fechasDelRango, numero, type PuntoAnalitico, type ResultadoDeProyeccionNutricional, type VigenciaDePlan } from '@be/domain';
import { saberDelDia } from '../../../../pro/advisees/graficos/nutricion/dias-de-nutricion';
import { mediasDeLasSemanas, MINIMO_DE_DIAS_PARA_LA_MEDIA } from '../../../../pro/advisees/graficos/nutricion/por-semana';
import { MACROS, type DeNutricion, type Macro, type Rango } from './mirada';

export type Medida = 'kcal' | Macro;
export const METRICA = { kcal: 'ENERGY', proteinas: 'PROTEIN', carbohidratos: 'CARBOHYDRATE', grasas: 'FAT' } as const satisfies Record<Medida, string>;
export const NOMBRE_DE_LA_MEDIDA: Readonly<Record<Medida, string>> = { kcal: 'Calorías', proteinas: 'Proteínas', carbohidratos: 'Carbohidratos', grasas: 'Grasas' };
/** Las medidas que dibuja una muestra. */
export const medidasDe = (que: DeNutricion): readonly Medida[] => (que === 'macros' ? MACROS : [que]);

interface Escalon {
  readonly desde: string;
  readonly hasta: string | null;
  readonly valor: number | null;
}
export interface LoComido {
  readonly puntos: readonly PuntoAnalitico[];
  readonly porDia: ReadonlyMap<string, PuntoAnalitico>;
  readonly objetivos: readonly Escalon[];
  readonly planes: readonly VigenciaDePlan[];
}

/** Los mismos planes, contados una vez aunque vengan en varios trimestres. */
export function planesDe(listas: readonly (readonly VigenciaDePlan[])[]): VigenciaDePlan[] {
  const porId = new Map<string, VigenciaDePlan>();
  for (const v of listas.flat()) {
    const hay = porId.get(v.planVersionId);
    porId.set(v.planVersionId, hay ? { ...v, from: hay.from < v.from ? hay.from : v.from } : v);
  }
  return [...porId.values()].sort((a, b) => a.activatedAt.localeCompare(b.activatedAt));
}

export function juntarLoComido(tramos: readonly (ResultadoDeProyeccionNutricional | null)[]): LoComido {
  const leidos = tramos.filter((t) => t !== null);
  const puntos = leidos.flatMap((t) => t.recorded.points).sort((a, b) => a.date.localeCompare(b.date));
  const objetivos = new Map<string, Escalon>();
  for (const o of leidos.flatMap((t) => t.prescribed.objectiveSteps)) {
    const hay = objetivos.get(o.objectiveVersionId);
    objetivos.set(o.objectiveVersionId, { desde: hay && hay.desde < o.from ? hay.desde : o.from, hasta: o.to, valor: o.amount?.value ?? null });
  }
  return { puntos, porDia: new Map(puntos.map((p) => [p.date, p])), objetivos: [...objetivos.values()].sort((a, b) => a.desde.localeCompare(b.desde)), planes: planesDe(leidos.map((t) => t.planVersions)) };
}

/** El objetivo que regía ese día. El del día en que cambió es el nuevo. */
export const objetivoDe = ({ objetivos }: LoComido, dia: string): number | null => objetivos.filter((o) => o.desde <= dia && (o.hasta === null || dia <= o.hasta)).at(-1)?.valor ?? null;
/** El objetivo en esas fechas, en tramos sin pisarse. Uno sin valor corta la línea. */
export function objetivosEn({ objetivos }: LoComido, { desde, hasta }: Rango): { readonly desde: string; readonly hasta: string; readonly valor: number }[] {
  return objetivos.flatMap((o, i) => {
    const sigue = objetivos[i + 1]?.desde;
    const fin = [o.hasta, sigue, hasta].filter((d) => d !== null && d !== undefined).sort()[0];
    const inicio = o.desde < desde ? desde : o.desde;
    return o.valor !== null && inicio <= hasta && inicio <= fin && (fin > inicio || !sigue) ? [{ desde: inicio, hasta: fin, valor: o.valor }] : [];
  });
}

/** Cómo se dibuja un día: `entero` entra en la media; `parte` es un subtotal; `sin-cantidades`, registró y no dijo cuánto. */
export type EstadoDelDia = 'entero' | 'parte' | 'sin-cantidades';
export const estadoDelDia = (p: PuntoAnalitico): EstadoDelDia => (p.value === null ? 'sin-cantidades' : saberDelDia(p) === 'CON_ALGO_QUE_FALTA' ? 'parte' : 'entero');

export interface SemanaComida {
  readonly desde: string;
  readonly hasta: string;
  readonly valor: number | null;
  /** Con cuántos días se hizo la media, y de cuántos que ya pasaron. */
  readonly dias: number;
  readonly de: number;
}
export const semanasDe = (lo: LoComido, medida: Medida, { desde, hasta }: Rango, hoy: string): SemanaComida[] =>
  mediasDeLasSemanas(lo.puntos, METRICA[medida], desde, hasta, hoy).map((s) => ({ desde: s.desde, hasta: s.hasta, valor: s.valor, dias: s.incluidos, de: s.dias }));

export interface ResumenDeLoComido {
  /** La media por día de los que tienen las cantidades enteras, con cuatro o más. */
  readonly media: number | null;
  readonly enteros: number;
  /** Los días con alguna comida registrada, y los que pasaron con un plan vigente o con algo anotado. */
  readonly conRegistro: number;
  readonly dias: number;
}
export function resumenDe(lo: LoComido, { desde, hasta }: Rango, hoy: string): ResumenDeLoComido {
  const suyos = lo.puntos.filter((p) => p.date >= desde && p.date <= hasta && p.date < hoy);
  const enteros = suyos.filter((p) => estadoDelDia(p) === 'entero');
  const pasaron = Math.max(0, hasta < hoy ? diasEntreFechas(desde, hasta) + 1 : diasEntreFechas(desde, hoy));
  const conPlan = (dia: string): boolean => lo.planes.some((p) => p.from <= dia && (p.to === null || dia <= p.to));
  return {
    media: enteros.length >= MINIMO_DE_DIAS_PARA_LA_MEDIA ? enteros.reduce((t, p) => t + (p.value ?? 0), 0) / enteros.length : null,
    enteros: enteros.length,
    conRegistro: suyos.length,
    dias: pasaron === 0 || lo.planes.length === 0 ? pasaron : fechasDelRango(desde, hasta).filter((dia) => dia < hoy && (conPlan(dia) || lo.porDia.has(dia))).length,
  };
}

/** La media de cada día de la semana, de lunes a domingo, con los días que la sostienen. Como en la otra: sin subtotales y sin hoy. */
export function mediaDeCadaDia(lo: LoComido, { desde, hasta }: Rango, hoy: string): { readonly media: number | null; readonly dias: number }[] {
  const enteros = lo.puntos.filter((p) => p.date >= desde && p.date <= hasta && p.date < hoy && estadoDelDia(p) === 'entero');
  return Array.from({ length: 7 }, (_, i) => {
    const suyos = enteros.filter((p) => diaDeLaSemanaCivil(p.date) === i);
    return { media: suyos.length === 0 ? null : suyos.reduce((t, p) => t + (p.value ?? 0), 0) / suyos.length, dias: suyos.length };
  });
}

export const valorDe = (medida: Medida, v: number): string => (medida === 'kcal' ? numero(Math.round(v)) : numero(v, v < 100 ? 1 : 0));
export const unidadDe = (medida: Medida): string => (medida === 'kcal' ? 'kcal' : 'g');
