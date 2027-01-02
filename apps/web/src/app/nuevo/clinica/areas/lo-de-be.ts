/**
 * Lo que Nora anotó en BE y las mesas muestran: la presión en casa, lo que comió y lo que entrenó.
 * - **Ninguna mesa lee eso de otro lado.** Pasa por los permisos de ahora: si Nora lo apaga en «Con BE», acá llega vacío.
 * - Con el vacío, la mesa muestra lo que tiene en los papeles y no dice que había algo más.
 */
import { losQueCruzan, tandasDePresion, type DiaDeComidas, type PermisoDeCruce, type Tanda } from '@be/domain/dist/clinica';
import { useMemo } from 'react';
import { HOY } from '../caso';
import { PRESION_EN_CASA } from '../caso-seguimiento';
import { usePermisosDeNora } from '../permisos-de-nora';
import { LO_QUE_COMIO, LO_QUE_HIZO } from './caso-areas';
import { diaYMes } from './lectura-areas';

export interface LoDeBe {
  /** Las mismas tomas del seguimiento, partidas en las semanas en que se midió. */
  readonly enCasa: readonly Tanda[];
  readonly comio: readonly DiaDeComidas[];
  readonly hizo: typeof LO_QUE_HIZO;
}
export const loQueLlegaDeBe = (permisos: readonly PermisoDeCruce[]): LoDeBe => ({
  enCasa: tandasDePresion(losQueCruzan(permisos, 'presion', PRESION_EN_CASA, HOY)),
  comio: losQueCruzan(permisos, 'comidas', LO_QUE_COMIO, HOY),
  hizo: losQueCruzan(permisos, 'entrenamiento', LO_QUE_HIZO, HOY),
});
export function useLoDeBe(): LoDeBe {
  const permisos = usePermisosDeNora();
  return useMemo(() => loQueLlegaDeBe(permisos), [permisos]);
}

const CUATRO_SEMANAS = 28;
/** Lo que come en un día común: el promedio de las primeras cuatro semanas que anotó, antes de los días que comió poco. */
export function unDiaComun(comio: readonly DiaDeComidas[]): { readonly kcal: number; readonly de: string } | null {
  const van = comio.flatMap((d) => (d.kcal === null ? [] : [{ fecha: d.fecha, kcal: d.kcal }])).slice(0, CUATRO_SEMANAS);
  if (van.length < CUATRO_SEMANAS) return null;
  return { kcal: Math.round(van.reduce((s, d) => s + d.kcal, 0) / van.length), de: `Promedio de los ${van.length} días que anotó del ${diaYMes(van[0].fecha)} al ${diaYMes(van.at(-1)!.fecha)}` };
}
