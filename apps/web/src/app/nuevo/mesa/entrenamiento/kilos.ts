/**
 * Los kilos de todo lo que va en % del 1RM, de una vez y sin React. El 1RM es de cada persona y de cada ejercicio: con uno alcanza para
 * todas las sesiones donde aparece. Nada se pone solo: se calcula cuando se pide.
 */
import { cargaAtadaAlPorcentaje, implementoDelEjercicio, objetivosEfectivos, redondeoDelEjercicio, unoRMEnUnRenglon, type CargaDelUnoRM, type UnoRMVigente } from '@be/domain';
import { prescripcionesDe, type Citados, type Estado, type PrescripcionE } from './borrador';
import { elPorcentaje, llevanEsaCarga } from './porcentaje';
import { esCalentamiento, unidadDe } from './series';

/** Un ejercicio que va en %, con todas las veces que aparece. */
export interface EnPorcentaje {
  readonly exerciseId: string;
  readonly nombre: string;
  readonly veces: readonly PrescripcionE[];
}

export function losQueVanEnPorcentaje(e: Estado, citados: Citados, nombreDe: (version: string) => string): readonly EnPorcentaje[] {
  const por = new Map<string, { exerciseId: string; nombre: string; veces: PrescripcionE[] }>();
  for (const p of prescripcionesDe(e.bloques)) {
    const exerciseId = citados[p.exerciseVersionId]?.exerciseId;
    if (!exerciseId || elPorcentaje(p) === null) continue;
    const hay = por.get(exerciseId);
    if (hay) hay.veces.push(p);
    else por.set(exerciseId, { exerciseId, nombre: nombreDe(p.exerciseVersionId), veces: [p] });
  }
  return [...por.values()];
}

/** Va en % y alguna serie de trabajo no dice con cuántos kilos: la persona lo vería sin carga. */
export const sinKilos = (p: PrescripcionE): boolean => elPorcentaje(p) !== null && objetivosEfectivos(p).some((o, n) => !esCalentamiento(p.sets[n]!) && !o.suggestedLoad);

/** Los kilos que le tocan con ese 1RM; `null`, si ya tiene cargas en la otra unidad: no se mezclan. */
export function kilosDe(e: Estado, p: PrescripcionE, unoRM: CargaDelUnoRM, nombre: string): CargaDelUnoRM | null {
  const porcentaje = elPorcentaje(p);
  if (porcentaje === null || (unoRM.unit !== unidadDe(p) && p.sets.some((s) => s.suggestedLoad))) return null;
  return cargaAtadaAlPorcentaje(porcentaje, unoRM, implementoDelEjercicio(nombre, p.loadBasis ?? null), redondeoDelEjercicio(e.planificacion, p.prescriptionId));
}

/** La misma carga en todas las de trabajo; las aproximaciones quedan. Con de dónde sale el 1RM, a la vista de la persona. */
function conEsaCarga(p: PrescripcionE, carga: CargaDelUnoRM, vigente: UnoRMVigente): PrescripcionE {
  return {
    ...p,
    suggestedLoad: { ...carga },
    sets: p.sets.map((s) => {
      if (esCalentamiento(s) || s.suggestedLoad === undefined) return s;
      const sin = { ...s };
      delete sin.suggestedLoad;
      return sin;
    }),
    ...(p.intensity ? { intensity: { ...p.intensity, target: { ...p.intensity.target, reference: { description: unoRMEnUnRenglon(vigente) } } } } : {}),
  };
}

/** Todo el plan con los kilos de cada 1RM que se sabe. Lo que no cambia queda como estaba. */
export function conLosKilos(e: Estado, citados: Citados, nombreDe: (version: string) => string, de: ReadonlyMap<string, UnoRMVigente>): { readonly estado: Estado; readonly cambiaron: number } {
  let cambiaron = 0;
  const una = (p: PrescripcionE): PrescripcionE => {
    const vigente = de.get(citados[p.exerciseVersionId]?.exerciseId ?? '');
    const carga = vigente ? kilosDe(e, p, vigente.valor, nombreDe(p.exerciseVersionId)) : null;
    if (!vigente || !carga || llevanEsaCarga(p, carga)) return p;
    cambiaron += 1;
    return conEsaCarga(p, carga, vigente);
  };
  const enSesiones = <S extends { prescriptions: PrescripcionE[] }>(lista: S[]): S[] => lista.map((s) => ({ ...s, prescriptions: s.prescriptions.map(una) }));
  const bloques = e.bloques.map((b) => ({ ...b, ...(b.sessions ? { sessions: enSesiones(b.sessions) } : {}), ...(b.microcycles ? { microcycles: b.microcycles.map((m) => ({ ...m, sessions: enSesiones(m.sessions) })) } : {}) }));
  return cambiaron === 0 ? { estado: e, cambiaron } : { estado: { ...e, bloques }, cambiaron };
}
