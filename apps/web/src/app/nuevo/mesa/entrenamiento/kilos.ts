/**
 * Los kilos de todo lo que va en % del 1RM, de una vez y sin React. El 1RM es de cada persona y de cada ejercicio: con uno alcanza para
 * todas las sesiones donde aparece. Nada se pone solo: se calcula cuando se pide.
 */
import { cargaAtadaAlPorcentaje, implementoDelEjercicio, objetivosEfectivos, redondeoDelEjercicio, unoRMEnUnRenglon, type CargaDelUnoRM, type UnoRMVigente } from '@be/domain';
import { conLasQueEsperabanKilos } from './aproximaciones';
import { prescripcionesDe, type Citados, type Estado, type PrescripcionE } from './borrador';
import { elPorcentaje, llevanEsaCarga } from './porcentaje';
import { esCalentamiento, tieneCargas, unidadDe } from './series';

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
  if (porcentaje === null || (unoRM.unit !== unidadDe(p) && tieneCargas(p))) return null;
  return cargaAtadaAlPorcentaje(porcentaje, unoRM, implementoDelEjercicio(nombre, p.loadBasis ?? null), redondeoDelEjercicio(e.planificacion, p.prescriptionId));
}

/** Las cargas de trabajo que ya lleva, sin repetir y en su orden. */
export function cargasDeHoy(p: PrescripcionE): readonly CargaDelUnoRM[] {
  const hay = new Map<string, CargaDelUnoRM>();
  objetivosEfectivos(p).forEach((o, n) => {
    if (!esCalentamiento(p.sets[n]!) && o.suggestedLoad) hay.set(`${o.suggestedLoad.value}|${o.suggestedLoad.unit}`, o.suggestedLoad);
  });
  return [...hay.values()];
}

/** De dónde sale el 1RM, a la vista de la persona. */
const conSuReferencia = (p: PrescripcionE, vigente: UnoRMVigente): PrescripcionE => {
  const description = unoRMEnUnRenglon(vigente);
  return !p.intensity || p.intensity.target.reference?.description === description ? p : { ...p, intensity: { ...p.intensity, target: { ...p.intensity.target, reference: { description } } } };
};

/** La misma carga en todas las de trabajo. Las aproximaciones quedan con lo que llevaban, dicho en cada una: sin nada propio tomarían la nueva. */
export function conEsaCarga(p: PrescripcionE, carga: CargaDelUnoRM, vigente: UnoRMVigente): PrescripcionE {
  const llevaban = objetivosEfectivos(p);
  return conSuReferencia(
    {
      ...p,
      suggestedLoad: { ...carga },
      sets: p.sets.map((s, n) => {
        if (esCalentamiento(s)) return s.suggestedLoad === undefined ? { ...s, suggestedLoad: llevaban[n]!.suggestedLoad ?? null } : s;
        const sin = { ...s };
        delete sin.suggestedLoad;
        return sin;
      }),
    },
    vigente,
  );
}

/** Solo en las series de trabajo que no dicen cuánto; las escritas a mano quedan. */
function enLasQueFaltan(p: PrescripcionE, carga: CargaDelUnoRM, vigente: UnoRMVigente): PrescripcionE {
  if (cargasDeHoy(p).length === 0) return conEsaCarga(p, carga, vigente);
  const llevan = objetivosEfectivos(p);
  return { ...p, sets: p.sets.map((s, n) => (esCalentamiento(s) || llevan[n]!.suggestedLoad ? s : { ...s, suggestedLoad: { ...carga } })) };
}

/**
 * Todo el plan con los kilos de cada 1RM que se sabe. Llena lo que está sin kilos; lo que ya los tiene cambia solo si `pisa` lo dice
 * para ese ejercicio. Si los kilos ya eran esos, igual queda al día de qué 1RM salen, y no cuenta como cambio.
 */
export function conLosKilos(
  e: Estado,
  citados: Citados,
  nombreDe: (version: string) => string,
  de: ReadonlyMap<string, UnoRMVigente>,
  pisa: (exerciseId: string) => boolean,
): { readonly estado: Estado; readonly cambiaron: number } {
  let cambiaron = 0;
  let alDia = 0;
  const una = (p: PrescripcionE): PrescripcionE => {
    const exerciseId = citados[p.exerciseVersionId]?.exerciseId ?? '';
    const vigente = de.get(exerciseId);
    const carga = vigente ? kilosDe(e, p, vigente.valor, nombreDe(p.exerciseVersionId)) : null;
    if (!vigente || !carga) return p;
    if (llevanEsaCarga(p, carga)) {
      const q = conSuReferencia(p, vigente);
      if (q !== p) alDia += 1;
      return q;
    }
    if (!pisa(exerciseId) && !sinKilos(p)) return p;
    cambiaron += 1;
    return conLasQueEsperabanKilos(e.planificacion, pisa(exerciseId) ? conEsaCarga(p, carga, vigente) : enLasQueFaltan(p, carga, vigente));
  };
  const enSesiones = <S extends { prescriptions: PrescripcionE[] }>(lista: S[]): S[] => lista.map((s) => ({ ...s, prescriptions: s.prescriptions.map(una) }));
  const bloques = e.bloques.map((b) => ({ ...b, ...(b.sessions ? { sessions: enSesiones(b.sessions) } : {}), ...(b.microcycles ? { microcycles: b.microcycles.map((m) => ({ ...m, sessions: enSesiones(m.sessions) })) } : {}) }));
  return cambiaron + alDia === 0 ? { estado: e, cambiaron } : { estado: { ...e, bloques }, cambiaron };
}
