/**
 * Lo que va y viene entre BE y la clínica.
 *
 * - **De BE a la clínica pasa solo lo que la persona eligió**, dato por dato, desde el día que dijo que sí. Lo de antes no pasa.
 * - Si lo retira, deja de pasar lo nuevo.
 * - **De la clínica a BE no viaja ningún dato**: solo las indicaciones firmadas (`queVe`), y eso no depende de este permiso.
 */
import { esFechaCivil } from './comun';
import type { ClaseDeDato } from './quien-ve';

export const LO_QUE_CRUZA = {
  presion: { nombre: 'La presión', clase: 'medida' },
  glucosa: { nombre: 'La glucosa', clase: 'medida' },
  peso: { nombre: 'El peso', clase: 'medida' },
  entrenamiento: { nombre: 'Los días que entrenó', clase: 'vida' },
  comidas: { nombre: 'A qué hora comió', clase: 'vida' },
  descanso: { nombre: 'Cuánto durmió', clase: 'vida' },
} as const satisfies Record<string, { readonly nombre: string; readonly clase: ClaseDeDato }>;
export type DatoQueCruza = keyof typeof LO_QUE_CRUZA;
export const LOS_QUE_CRUZAN = Object.keys(LO_QUE_CRUZA) as readonly DatoQueCruza[];

export interface PermisoDeCruce {
  readonly dato: DatoQueCruza;
  readonly desde: string;
  /** El último día que vale, si le puso uno. */
  readonly hasta: string | null;
  /** El día que lo retiró. Desde ese día, nada nuevo. */
  readonly retirado: string | null;
}
/** Si el dato de ese día puede pasar. Lo que no se entiende, no pasa. */
export function cruza(permisos: readonly PermisoDeCruce[], dato: string, fecha: string, hoy: string): boolean {
  if (!Object.hasOwn(LO_QUE_CRUZA, dato) || !esFechaCivil(fecha) || !esFechaCivil(hoy) || fecha > hoy) return false;
  return permisos.some((p) => p.dato === dato && esFechaCivil(p.desde) && fecha >= p.desde && (p.hasta === null || (esFechaCivil(p.hasta) && fecha <= p.hasta)) && (p.retirado === null || (esFechaCivil(p.retirado) && fecha < p.retirado)));
}
/** Los que pasaron, de una lista con fecha. */
export const losQueCruzan = <T extends { readonly fecha: string }>(permisos: readonly PermisoDeCruce[], dato: DatoQueCruza, lista: readonly T[], hoy: string): readonly T[] => lista.filter((x) => cruza(permisos, dato, x.fecha, hoy));
