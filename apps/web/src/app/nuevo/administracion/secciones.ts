/**
 * Adónde se puede ir en Administración. Igual que en el resto de la versión nueva, lo que todavía no se pasó abre lo de la versión
 * anterior y lo dice (`enLaAnterior`): al pasarlo, acá cambia su dirección y nada más.
 */
import type { NombreDeIcono } from '@be/domain';
import { esLaActual, type Seccion } from '../marco/secciones';
import type { Tipo } from './cola';

export const HOY = '/nuevo/administracion';
export const PROFESIONALES = `${HOY}/profesionales`;
export const PEDIDOS_DE_DATOS = `${HOY}/pedidos-de-datos`;
export const INCIDENCIAS = `${HOY}/incidencias`;
export const RECUPERAR_EL_ACCESO = `${HOY}/accesos`;
export const TU_ACCESO = `${HOY}/tu-acceso`;
export const ALIMENTOS = `${HOY}/alimentos`;
export const RECETAS = `${HOY}/recetas`;
export const PLANTILLAS = `${HOY}/plantillas`;
export const EJERCICIOS = `${HOY}/ejercicios`;

export interface SeccionDeAdministracion extends Seccion {
  /** De qué se cuentan las cosas que esperan. Hoy las junta a todas: no las cuenta otra vez. */
  readonly cuenta?: readonly Tipo[];
  readonly enLaAnterior?: true;
}

export interface Grupo {
  readonly titulo: string | null;
  readonly secciones: readonly SeccionDeAdministracion[];
}

export const GRUPOS: readonly Grupo[] = [
  {
    titulo: null,
    secciones: [
      { href: HOY, texto: 'Hoy', icono: 'inicio' },
      { href: PROFESIONALES, texto: 'Profesionales', icono: 'asesorados', cuenta: ['quiere-serlo', 'area'] },
    ],
  },
  {
    titulo: 'Ayuda',
    secciones: [
      { href: PEDIDOS_DE_DATOS, texto: 'Pedidos de datos', icono: 'solicitud', cuenta: ['datos'] },
      { href: INCIDENCIAS, texto: 'Incidencias', icono: 'pregunta', cuenta: ['incidencia'] },
      { href: RECUPERAR_EL_ACCESO, texto: 'Recuperar el acceso', icono: 'acceso' },
    ],
  },
  {
    titulo: 'Catálogo',
    secciones: [
      { href: ALIMENTOS, texto: 'Alimentos', icono: 'alimento', cuenta: ['alimentos'] },
      { href: RECETAS, texto: 'Recetas', icono: 'receta', cuenta: ['recetas'] },
      { href: PLANTILLAS, texto: 'Plantillas', icono: 'plantillas' },
      { href: EJERCICIOS, texto: 'Ejercicios', icono: 'entrenamiento' },
    ],
  },
];

/** Hoy es la raíz de todas: solo es la actual cuando se la mira a ella. */
export const seMira = (ruta: string, href: string): boolean => (href === HOY ? ruta === HOY : esLaActual(ruta, href));
