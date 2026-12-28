/**
 * Lo que la persona hizo fuera del plan (`test/nuevo-entrenamiento-fuera-del-plan.test.mjs`): caminar, un partido, nadar.
 * - **Va aparte:** se ve en su fecha, entre las sesiones, y no suma a las sesiones, a las series ni a la carga.
 * - **Sin esfuerzo es «sin dato»,** nunca un cero.
 */
import { duracionDeLaActividad, nombreDeLaActividad, numero, sumarDias, textoDelEsfuerzoDeLaSesion, type Actividad } from '@be/domain';
import type { LosFiltros } from './direccion';
import { cuantasSesiones, SEMANAS_DEL_CUERPO } from './lectura';
import type { SesionEnLaLista } from './las-sesiones';

/** «6 de 10, difícil»; `null`, no lo dijo. */
export const cuantoLeCosto = ({ effort }: Pick<Actividad, 'effort'>): string | null => (effort === null ? null : `${numero(effort)} de 10, ${textoDelEsfuerzoDeLaSesion(effort).toLocaleLowerCase('es')}`);

export interface LoFueraDelPlan {
  readonly id: string;
  readonly nombre: string;
  /** «1 h 15 min» */
  readonly duro: string;
  readonly costo: string | null;
  readonly nota: string | null;
  readonly corregida: boolean;
}
export const enPalabras = (a: Actividad): LoFueraDelPlan => ({ id: a.activityId, nombre: nombreDeLaActividad(a), duro: duracionDeLaActividad(a.minutes).replaceAll(' ', '\u00a0'), costo: cuantoLeCosto(a), nota: a.note, corregida: a.corrected });

export type Renglon = { readonly tipo: 'sesion'; readonly fecha: string; readonly una: SesionEnLaLista } | { readonly tipo: 'actividad'; readonly fecha: string; readonly actividad: Actividad };

/** Si se filtra por algo que solo tiene una sesión (un ejercicio, una versión, una nota), lo de afuera del plan no va. */
export const entranLasActividades = (f: LosFiltros): boolean => f.con === null && f.version === null && f.que === null;

/** Las sesiones que pasan y lo de afuera del plan, de lo más nuevo a lo más viejo. El mismo día, primero la sesión. */
export function enUnaLista(sesiones: readonly SesionEnLaLista[], actividades: readonly Actividad[], f: LosFiltros): Renglon[] {
  const deAfuera = entranLasActividades(f) ? actividades.filter((a) => (!f.desde || a.date >= f.desde) && (!f.hasta || a.date <= f.hasta)) : [];
  return [...sesiones.map((una): Renglon => ({ tipo: 'sesion', fecha: una.sesion.fecha, una })), ...[...deAfuera].reverse().map((actividad): Renglon => ({ tipo: 'actividad', fecha: actividad.date, actividad }))].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Cuántas anotó en las mismas semanas de las que habla la frase. */
export const lasDeEstasSemanas = (actividades: readonly Actividad[], hoy: string): number => actividades.filter((a) => a.date > sumarDias(hoy, -7 * SEMANAS_DEL_CUERPO) && a.date <= hoy).length;
export const cuantasActividades = (n: number): string => (n === 1 ? '1 actividad' : `${numero(n)} actividades`);
/** «3 sesiones y 1 actividad»; de lo que no hay, no se habla. */
export function loQueQueda(renglones: readonly Renglon[]): string {
  const actividades = renglones.filter((r) => r.tipo === 'actividad').length;
  const sesiones = renglones.length - actividades;
  return [sesiones > 0 ? cuantasSesiones(sesiones) : null, actividades > 0 ? cuantasActividades(actividades) : null].filter(Boolean).join(' y ');
}
