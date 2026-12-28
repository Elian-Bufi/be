/**
 * Ejercicios que se hacen juntos (DL-181): una superserie, un circuito o varios seguidos, sin React. Las operaciones son las del editor
 * anterior (`bloques-del-editor.ts`); acá se arman desde un ejercicio: con el de abajo.
 * - **En vueltas, cada uno tiene una serie de trabajo por vuelta:** al juntarlos o cambiar las vueltas, se igualan solas.
 * - **El cardio no entra en vueltas:** se planifica por su duración, y repartirla en series la perdería.
 * - **Uno solo no es un grupo:** si queda uno, sigue suelto con sus series.
 */
import { bloqueDe, cardioDe, conLosBloquesEnOrden, nuevoIdDeBloque, posicionesDelBloque, type TipoDeBloque } from '@be/domain';
import { cambiarBloque, cambiarTipo, cambiarVueltas, pasarAlBloque, quitarBloque } from '../../../pro/advisees/training/bloques-del-editor';
import type { SesionE } from './borrador';

export type Grupo = NonNullable<SesionE['exerciseGroups']>[number];
export const grupoDe = (s: SesionE, groupId: string): Grupo | null => s.exerciseGroups?.find((g) => g.groupId === groupId) ?? null;

function nombreLibre(s: SesionE): string {
  const usados = new Set((s.exerciseGroups ?? []).map((g) => g.label.trim().toLowerCase()));
  let n = 1;
  while (usados.has(n === 1 ? 'superserie' : `superserie ${n}`)) n += 1;
  return n === 1 ? 'Superserie' : `Superserie ${n}`;
}

/** Por qué no se puede juntar con el de abajo; `null`: se puede. */
export function noSeJunta(s: SesionE, n: number): string | null {
  const [este, otro] = [s.prescriptions[n], s.prescriptions[n + 1]];
  if (!este || !otro) return 'No hay otro ejercicio debajo.';
  const [a, b] = [bloqueDe(este), bloqueDe(otro)];
  if (a !== null && a === b) return 'Ya van juntos.';
  if (a !== null && b !== null) return 'Cada uno ya va con otros.';
  const grupo = grupoDe(s, a ?? b ?? '');
  return grupo?.kind !== 'SEQUENTIAL' && (cardioDe(este) || cardioDe(otro)) ? 'El cardio va por duración, no en vueltas.' : null;
}

/** Con el de abajo: en el grupo de cualquiera de los dos o, si van sueltos, en una superserie nueva. */
export function juntarConElDeAbajo(s: SesionE, n: number): SesionE {
  if (noSeJunta(s, n) !== null) return s;
  const suyo = bloqueDe(s.prescriptions[n]!) ?? bloqueDe(s.prescriptions[n + 1]!);
  const groupId = suyo ?? nuevoIdDeBloque(s);
  const marcada: SesionE = {
    ...s,
    prescriptions: s.prescriptions.map((p, m) => (m === n || m === n + 1 ? { ...p, exerciseGroupId: groupId } : p)),
    exerciseGroups: suyo ? s.exerciseGroups : [...(s.exerciseGroups ?? []), { groupId, label: nombreLibre(s), kind: 'SEQUENTIAL' }],
  };
  const vueltas = suyo ? grupoDe(s, suyo)?.rounds : null;
  const igualada = suyo === null ? cambiarTipo(marcada, groupId, 'ROUNDS').sesion : vueltas ? cambiarVueltas(marcada, groupId, vueltas).sesion : marcada;
  return conLosBloquesEnOrden(igualada);
}

/** Los grupos con menos de dos ejercicios se deshacen. */
export const sinGruposDeUno = (s: SesionE): SesionE => (s.exerciseGroups ?? []).reduce((r, g) => (posicionesDelBloque(r, g.groupId).length < 2 ? quitarBloque(r, g.groupId) : r), s);

export const sacarDelGrupo = (s: SesionE, n: number): SesionE => sinGruposDeUno(pasarAlBloque(s, n, null).sesion);
export const separarlos = (s: SesionE, groupId: string): SesionE => quitarBloque(s, groupId);
export const conElGrupo = (s: SesionE, groupId: string, cambio: Partial<Pick<Grupo, 'label' | 'restAfterRoundSeconds'>>): SesionE => cambiarBloque(s, groupId, cambio);
export const conVueltas = (s: SesionE, groupId: string, vueltas: number): SesionE => cambiarVueltas(s, groupId, vueltas).sesion;
export const conElTipo = (s: SesionE, groupId: string, tipo: TipoDeBloque): SesionE => cambiarTipo(s, groupId, tipo).sesion;
export const tieneCardio = (s: SesionE, groupId: string): boolean => posicionesDelBloque(s, groupId).some((n) => cardioDe(s.prescriptions[n]!) !== null);
