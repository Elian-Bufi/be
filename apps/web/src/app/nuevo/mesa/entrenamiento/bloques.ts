/**
 * Un bloque: unos pocos ejercicios que se usan siempre juntos (una entrada en calor, el cierre) y entran en cualquier sesión, con sus
 * series, sus kilos y su esfuerzo. Se guarda como una sesión habitual (DL-109) que lleva solo esos. Sin React.
 */
import { conLosBloquesEnOrden, nuevoIdDeBloque } from '@be/domain';
import type { Estado, SesionE } from './borrador';
import { conSuSesion } from './cambios';
import type { Lugar } from './historia';
import { sinEseGrupoDeUno } from './juntar';

/** La sesión con esos ejercicios nada más. Lo que se le dice al empezar es de la sesión entera: con una parte, no va. */
export function soloEstos(s: SesionE, cuales: ReadonlySet<number>): SesionE {
  if (s.prescriptions.every((_, n) => cuales.has(n))) return s;
  const parte: SesionE = { ...s, instructions: null, prescriptions: s.prescriptions.filter((_, n) => cuales.has(n)) };
  // De una superserie, uno solo ya no es una superserie.
  return (s.exerciseGroups ?? []).reduce((x, g) => sinEseGrupoDeUno(x, g.groupId), parte);
}

export type Donde = 'AL_PRINCIPIO' | 'AL_FINAL';

/** Suma los ejercicios de `bloque` a la sesión que se mira. Son una copia: sumarlo dos veces no mezcla sus superseries. */
export function sumarElBloque(e: Estado, l: Lugar, bloque: SesionE, donde: Donde, nuevoId: () => string): Estado {
  return conSuSesion(e, l, (s) => {
    const suyos = structuredClone(bloque);
    let grupos = s.exerciseGroups ?? [];
    const otroId = new Map<string, string>();
    for (const g of suyos.exerciseGroups ?? []) {
      const groupId = nuevoIdDeBloque({ ...s, exerciseGroups: grupos });
      otroId.set(g.groupId, groupId);
      grupos = [...grupos, { ...g, groupId }];
    }
    const nuevos = suyos.prescriptions.map((p) => ({ ...p, prescriptionId: nuevoId(), ...(p.exerciseGroupId ? { exerciseGroupId: otroId.get(p.exerciseGroupId) ?? null } : {}) }));
    return conLosBloquesEnOrden({
      ...s,
      prescriptions: donde === 'AL_PRINCIPIO' ? [...nuevos, ...s.prescriptions] : [...s.prescriptions, ...nuevos],
      ...(grupos.length > 0 ? { exerciseGroups: grupos } : {}),
    });
  });
}

/** «Movilidad de cadera, Puente de glúteos y 2 más». */
export function enUnaLista(nombres: readonly string[], entran = 3): string {
  if (nombres.length <= 1) return nombres[0] ?? '';
  if (nombres.length <= entran + 1) return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]!}`;
  return `${nombres.slice(0, entran).join(', ')} y ${nombres.length - entran} más`;
}
