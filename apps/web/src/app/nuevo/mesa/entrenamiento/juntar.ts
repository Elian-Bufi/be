/**
 * Ejercicios que se hacen juntos (DL-181): una superserie, un circuito o varios seguidos, sin React. Las operaciones son las del editor
 * anterior (`bloques-del-editor.ts`); acá se arman desde un ejercicio: con el de abajo.
 * - **En vueltas, cada uno tiene una serie de trabajo por vuelta:** al juntarlos o cambiar las vueltas, se igualan solas.
 * - **El cardio no entra en vueltas:** se planifica por su duración, y repartirla en series la perdería.
 * - **Uno solo no es un grupo:** si al sacar o quitar un ejercicio queda uno, sigue suelto con sus series. Los demás grupos no se tocan.
 */
import { bloqueDe, cardioDe, conLosBloquesEnOrden, nuevoIdDeBloque, posicionesDelBloque, VUELTAS_POR_OMISION, type TipoDeBloque } from '@be/domain';
import { cambiarBloque, cambiarTipo, cambiarVueltas, pasarAlBloque, quitarBloque } from '../../../pro/advisees/training/bloques-del-editor';
import type { PrescripcionE, SesionE } from './borrador';
import { esCalentamiento, TOPE_DE_SERIES } from './series';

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

const deTrabajo = (p: PrescripcionE): number => p.sets.filter((x) => !esCalentamiento(x)).length;
const conSeries = (s: SesionE, groupId: string): number => Math.min(TOPE_DE_SERIES, Math.max(...posicionesDelBloque(s, groupId).map((n) => deTrabajo(s.prescriptions[n]!)))) || VUELTAS_POR_OMISION;

/** Cada uno con una serie por vuelta. Las que se suman copian la última, sin su nota, que es de esa serie. */
function aVueltas(s: SesionE, groupId: string, vueltas: number): SesionE {
  const { sesion } = cambiarVueltas(s, groupId, vueltas);
  return {
    ...sesion,
    prescriptions: sesion.prescriptions.map((p, n) => {
      const habia = deTrabajo(s.prescriptions[n]!);
      if (deTrabajo(p) <= habia) return p;
      let cual = 0;
      return {
        ...p,
        sets: p.sets.map((x) => {
          if (esCalentamiento(x) || cual++ < habia) return x;
          const nueva = { ...x };
          delete nueva.note;
          return nueva;
        }),
      };
    }),
  };
}

/** Cuántas series de trabajo se quitaron al igualarlas: se dice. */
export const seriesQueSeFueron = (antes: SesionE, despues: SesionE): number =>
  antes.prescriptions.reduce((t, p) => {
    const ahora = p.prescriptionId ? despues.prescriptions.find((q) => q.prescriptionId === p.prescriptionId) : undefined;
    return ahora ? t + Math.max(0, deTrabajo(p) - deTrabajo(ahora)) : t;
  }, 0);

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
  const igualada = suyo === null ? conElTipo(marcada, groupId, 'ROUNDS') : vueltas ? aVueltas(marcada, groupId, vueltas) : marcada;
  return conLosBloquesEnOrden(igualada);
}

/** El grupo del que salió un ejercicio, si quedó con menos de dos, se deshace. Uno que ya venía con uno solo es de quien lo armó. */
export const sinEseGrupoDeUno = (s: SesionE, groupId: string | null): SesionE => (groupId !== null && grupoDe(s, groupId) && posicionesDelBloque(s, groupId).length < 2 ? quitarBloque(s, groupId) : s);

export const sacarDelGrupo = (s: SesionE, n: number): SesionE => sinEseGrupoDeUno(pasarAlBloque(s, n, null).sesion, bloqueDe(s.prescriptions[n] ?? {}));
export const separarlos = (s: SesionE, groupId: string): SesionE => quitarBloque(s, groupId);
export const conElGrupo = (s: SesionE, groupId: string, cambio: Partial<Pick<Grupo, 'label' | 'restAfterRoundSeconds'>>): SesionE => cambiarBloque(s, groupId, cambio);
/** Con `deAntes`, parte de las series que tenía cada uno: bajar las vueltas y volver a subirlas no pierde ninguna. */
export function conVueltas(s: SesionE, groupId: string, vueltas: number, deAntes: SesionE = s): SesionE {
  const entera: SesionE = {
    ...s,
    prescriptions: s.prescriptions.map((p) => {
      const suya = bloqueDe(p) === groupId && p.prescriptionId ? deAntes.prescriptions.find((q) => q.prescriptionId === p.prescriptionId) : undefined;
      return suya ? { ...p, sets: structuredClone(suya.sets) } : p;
    }),
  };
  return aVueltas(entera, groupId, vueltas);
}
/** En vueltas, tantas como las series del que más tiene: a ninguno se le quitan. */
export function conElTipo(s: SesionE, groupId: string, tipo: TipoDeBloque): SesionE {
  if (tipo === 'SEQUENTIAL' || grupoDe(s, groupId)?.kind === 'ROUNDS') return cambiarTipo(s, groupId, tipo).sesion;
  const rounds = conSeries(s, groupId);
  return aVueltas({ ...s, exerciseGroups: s.exerciseGroups?.map((g) => (g.groupId === groupId ? { groupId, label: g.label, kind: 'ROUNDS' as const, rounds } : g)) }, groupId, rounds);
}
export const tieneCardio = (s: SesionE, groupId: string): boolean => posicionesDelBloque(s, groupId).some((n) => cardioDe(s.prescriptions[n]!) !== null);
