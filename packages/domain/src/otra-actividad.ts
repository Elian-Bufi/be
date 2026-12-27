/**
 * DL-265 · «Hice otra actividad»: lo que la persona hizo fuera del plan (caminar, correr, un partido), cuánto duró y, si
 * quiere, cuánto le costó. Acá están las opciones, los topes, los textos y las cuentas, sin base ni pantalla.
 *
 * - **No es una sesión del plan:** no suma a las sesiones, a las series ni a la carga. Se muestra aparte.
 * - **El esfuerzo es opcional** y usa la escala de siempre, de 0 a 10 (`ESCALA_DEL_ESFUERZO_DE_LA_SESION`). Sin contestar es
 *   «sin dato», nunca un cero.
 * - **BE no interpreta:** no estima calorías ni dice qué causó qué.
 */
import { diaCargable } from './registro-diario';
import { sumarDiasCiviles } from './vista-general-de-la-ficha';

export const CLASES_DE_ACTIVIDAD = ['WALK', 'RUN', 'BIKE', 'SWIM', 'YOGA', 'FOOTBALL', 'PADEL', 'OTHER'] as const;
export type ClaseDeActividad = (typeof CLASES_DE_ACTIVIDAD)[number];

export const TOPES_DE_LA_ACTIVIDAD = { nombre: 40, nota: 280, minutosMinimo: 1, minutosMaximo: 600 } as const;
export const MINUTOS_SUGERIDOS = 45;
export const PASO_DE_MINUTOS = 5;

/** Cuántas semanas ve la persona, contando la que corre: las mismas doce de «Sesiones por semana». */
export const SEMANAS_DE_OTRAS_ACTIVIDADES = 12;
/** El período más largo que pide el profesional. */
export const DIAS_MAXIMOS_DE_OTRAS_ACTIVIDADES = 366;

export const COPY_OTRA_ACTIVIDAD = {
  titulo: 'Hice otra actividad',
  bajada: 'Correr, nadar, un partido',
  clase: { WALK: 'Caminar', RUN: 'Correr', BIKE: 'Bici', SWIM: 'Nadar', YOGA: 'Yoga', FOOTBALL: 'Fútbol', PADEL: 'Pádel', OTHER: 'Otra' } satisfies Record<ClaseDeActividad, string>,
  fueraDelPlan: 'fuera del plan',
} as const;

export interface LoBasicoDeLaActividad {
  readonly kind: ClaseDeActividad;
  readonly name: string | null;
}

/** Cómo se nombra: «Correr» o, en «Otra», lo que la persona escribió. */
export const nombreDeLaActividad = (a: LoBasicoDeLaActividad): string => (a.kind === 'OTHER' && a.name ? a.name : COPY_OTRA_ACTIVIDAD.clase[a.kind]);

/** Cuánto duró, para leer: «45 min», «1 h», «1 h 15 min». */
export function duracionDeLaActividad(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return [h > 0 ? `${h} h` : null, m > 0 || h === 0 ? `${m} min` : null].filter((x) => x !== null).join(' ');
}

/**
 * Si ese día se puede anotar hoy: no en el futuro y hasta 30 días atrás, como el registro diario. Al corregir, el día que ya
 * tenía sigue valiendo aunque haya quedado más lejos.
 */
export const diaDeActividadValido = (fecha: string, hoy: string, elQueTenia: string | null = null): boolean => fecha === elQueTenia || diaCargable(fecha, hoy);

/** Desde qué día ve la persona lo suyo: el lunes de la primera de las doce semanas. */
export function desdeDeMisActividades(hoy: string): string {
  const diaDeLaSemana = (new Date(`${hoy}T12:00:00.000Z`).getUTCDay() + 6) % 7;
  return sumarDiasCiviles(hoy, -diaDeLaSemana - 7 * (SEMANAS_DE_OTRAS_ACTIVIDADES - 1));
}
