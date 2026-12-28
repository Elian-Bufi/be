/**
 * Un ejercicio en % del 1RM, sin React: cómo pasa de un modo al otro y si sus kilos son los que pide el porcentaje. El 1RM es siempre
 * de referencia: lo estima BE desde una serie o lo escribe el profesional (DL-198). Los kilos no cambian solos.
 */
import { leerNumero, objetivosEfectivos, type CargaDelUnoRM } from '@be/domain';
import type { PrescripcionE } from './borrador';
import { esCalentamiento, vaEnPorcentaje } from './series';

export const PORCENTAJE = { de: 30, a: 100, porOmision: 70 } as const;

/** En %, cada serie deja de decir su esfuerzo: es uno o el otro. Los kilos y las repeticiones quedan. */
export function enPorcentaje(p: PrescripcionE, si: boolean): PrescripcionE {
  if (si === vaEnPorcentaje(p)) return p;
  if (!si) return { ...p, intensity: null };
  return {
    ...p,
    intensity: { criterion: 'PERCENT_RM', target: { value: PORCENTAJE.porOmision } },
    sets: p.sets.map((s) => {
      const sin = { ...s };
      delete sin.rir;
      return sin;
    }),
  };
}

/** De vuelta al esfuerzo. Si en % no se escribió nada, vuelve como estaba, con el RIR de cada serie: tocar para mirar no borra. */
export function deVueltaAlEsfuerzo(p: PrescripcionE, antes: PrescripcionE | null): PrescripcionE {
  return antes && JSON.stringify(p) === JSON.stringify(enPorcentaje(antes, true)) ? antes : enPorcentaje(p, false);
}

/** Lo escrito que no vale queda como NaN, que no deja guardar y se marca, como en las series. */
export function conElPorcentaje(p: PrescripcionE, texto: string): PrescripcionE {
  const n = leerNumero(texto);
  const value = n !== null && n >= PORCENTAJE.de && n <= PORCENTAJE.a ? n : Number.NaN;
  // De dónde salía el 1RM se dice al poner los kilos: con otro porcentaje, esos kilos ya no son los suyos.
  return { ...p, intensity: { criterion: 'PERCENT_RM', target: { value } } };
}

export const elPorcentaje = (p: PrescripcionE): number | null => (vaEnPorcentaje(p) && Number.isFinite(p.intensity!.target.value) ? p.intensity!.target.value : null);

/** Si todas las de trabajo llevan esos kilos. */
export function llevanEsaCarga(p: PrescripcionE, carga: CargaDelUnoRM): boolean {
  const deTrabajo = objetivosEfectivos(p).filter((_, n) => !esCalentamiento(p.sets[n]!));
  return deTrabajo.length > 0 && deTrabajo.every((o) => o.suggestedLoad?.value === carga.value && o.suggestedLoad.unit === carga.unit);
}
