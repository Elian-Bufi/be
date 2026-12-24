/**
 * Las secciones de la barra lateral de la versión nueva. Una que todavía no se pasó abre la de la versión anterior y lo dice
 * (`enLaAnterior`): nada queda sin camino mientras se pasa pantalla por pantalla, y nadie cree que la nueva terminó ahí.
 */
import type { NombreDeIcono } from '@be/domain';

export interface Seccion {
  readonly href: string;
  readonly texto: string;
  readonly icono: NombreDeIcono;
  /** Se abre en la versión anterior. */
  readonly enLaAnterior?: boolean;
}

export const TU_TRABAJO: readonly Seccion[] = [
  { href: '/pro', texto: 'Tu semana', icono: 'calendario', enLaAnterior: true },
  { href: '/pro#tus-asesorados', texto: 'Personas', icono: 'asesorados', enLaAnterior: true },
];

export const BIBLIOTECA: readonly Seccion[] = [
  { href: '/nuevo/plantillas', texto: 'Plantillas', icono: 'plantillas' },
  { href: '/pro/recipes', texto: 'Recetas', icono: 'receta', enLaAnterior: true },
  { href: '/pro/exercises', texto: 'Ejercicios', icono: 'entrenamiento', enLaAnterior: true },
  { href: '/pro/foods', texto: 'Alimentos', icono: 'alimento', enLaAnterior: true },
];

/** Lo que se lee al lado de una sección que todavía se abre en la versión anterior. */
export const SE_ABRE_EN_LA_ANTERIOR = 'Se abre en la versión anterior';

/** Si la página que se mira es esa sección o algo de adentro. */
export const esLaActual = (ruta: string, href: string): boolean => ruta === href || ruta.startsWith(`${href}/`);
