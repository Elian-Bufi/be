/** La persona de muestra de la portada: nombres y datos inventados (`muestra.json`), los mismos en toda la página. */
import type { Alcance } from '@be/domain';
import type { Comida, Nutriente, Seguimiento, Tramo } from './cuentas';
import datos from './muestra.json';

export interface MusculoDeMuestra {
  readonly zona: string;
  readonly planificadas: number;
  readonly registradas: number;
  readonly visible: boolean;
  readonly ejercicios: readonly { readonly nombre: string; readonly registradas: number; readonly planificadas: number; readonly acompana: boolean; readonly foto: string }[];
}
export interface PersonaDeLaSemana {
  readonly nombre: string;
  readonly ultimo: number;
  readonly revisiones: readonly { readonly area: Alcance; readonly en: number }[];
}

export const CAROLINA = datos as unknown as Seguimiento;
export const MUSCULOS = datos.musculos as readonly MusculoDeMuestra[];
export const COMIDAS = datos.comidas as readonly Comida[];
export const OBJETIVO = datos.objetivo as Readonly<Record<Nutriente, number>>;
export const GENTE = datos.gente as readonly PersonaDeLaSemana[];
export const PROFESIONAL = 'Lic. Ana Ferrer';
export const TODO_EL_ANIO: Tramo = [CAROLINA.desde, CAROLINA.hoy];

/** Los tres momentos que se ofrecen marcados, en semanas enteras. */
export const MOMENTOS = [
  { tramo: [-56, -22], movimiento: 'todo' },
  { tramo: [49, 83], movimiento: 'sentadilla' },
  { tramo: [-182, -141], movimiento: 'todo' },
] as const satisfies readonly { readonly tramo: Tramo; readonly movimiento: 'todo' | 'sentadilla' }[];
