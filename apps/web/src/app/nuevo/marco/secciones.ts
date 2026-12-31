/** Las secciones de la barra lateral de la versión nueva. */
import type { NombreDeIcono } from '@be/domain';

export interface Seccion {
  readonly href: string;
  readonly texto: string;
  readonly icono: NombreDeIcono;
}

export const TU_TRABAJO: readonly Seccion[] = [
  { href: '/nuevo/semana', texto: 'Tu semana', icono: 'calendario' },
  { href: '/nuevo/personas', texto: 'Personas', icono: 'asesorados' },
];

export const BIBLIOTECA: readonly Seccion[] = [
  { href: '/nuevo/plantillas', texto: 'Plantillas', icono: 'plantillas' },
  { href: '/nuevo/recetas', texto: 'Recetas', icono: 'receta' },
  { href: '/nuevo/ejercicios', texto: 'Ejercicios', icono: 'entrenamiento' },
  { href: '/nuevo/alimentos', texto: 'Alimentos', icono: 'alimento' },
  { href: '/nuevo/maquinas', texto: 'Máquinas', icono: 'carga' },
  { href: '/nuevo/aprender', texto: 'Aprender', icono: 'ayuda' },
];

export const RUTA_DE_NOVEDADES = '/nuevo/novedades';

/** Lo que se lee al lado de lo que todavía se abre en la versión anterior. */
export const SE_ABRE_EN_LA_ANTERIOR = 'Se abre en la versión anterior';

/** Si la página que se mira es esa sección o algo de adentro. */
export const esLaActual = (ruta: string, href: string): boolean => ruta === href || ruta.startsWith(`${href}/`);
