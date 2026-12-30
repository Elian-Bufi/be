/**
 * Los kilos de un plan recién nacido de una plantilla tuya, sin React. La plantilla dice «80 %» y no de quién: al darla, los kilos salen
 * del 1RM de la persona. Con una de BE lo hace el servidor; con una tuya, la mesa, la primera vez que se abre el borrador.
 * - **Llena solo lo que está vacío.** Lo que la plantilla ya traía con kilos queda, y si no son los de su 1RM se dice.
 * - **Es un cambio más:** se ve, se dice y se deshace.
 */
import type { UnoRMVigente } from '@be/domain';
import { prescripcionesDe, type Citados, type Estado } from './borrador';
import { cargasDeHoy, conLosKilos, kilosDe, losQueVanEnPorcentaje, sinKilos } from './kilos';
import { llevanEsaCarga } from './porcentaje';

/** Los que nacieron de una plantilla tuya y todavía no se abrieron. En la memoria de la pestaña, y solo sus identificadores. */
const RECIEN = new Set<string>();
export const nacioDeUnaTuya = (planId: string): void => void RECIEN.add(planId);
export const esperaSusKilos = (planId: string): boolean => RECIEN.has(planId);
export const yaTieneSusKilos = (planId: string): void => void RECIEN.delete(planId);

const ejercicios = (n: number): string => (n === 1 ? '1 ejercicio' : `${n} ejercicios`);

export interface LosKilosAlNacer {
  readonly estado: Estado;
  /** Qué se hizo; `null`, si no se puso nada. */
  readonly que: string | null;
  /** Lo que quedó con los kilos de la plantilla, que no son los de su 1RM; `null`, si nada. */
  readonly quedaron: string | null;
}

export function losKilosAlNacer(e: Estado, citados: Citados, nombreDe: (version: string) => string, de: ReadonlyMap<string, UnoRMVigente>): LosKilosAlNacer {
  const faltan = (x: Estado): number => new Set(prescripcionesDe(x.bloques).filter(sinKilos).map((p) => citados[p.exerciseVersionId]?.exerciseId ?? p.exerciseVersionId)).size;
  const { estado } = conLosKilos(e, citados, nombreDe, de, () => false);
  const otros = losQueVanEnPorcentaje(e, citados, nombreDe).filter((x) => {
    const vigente = de.get(x.exerciseId);
    return x.veces.some((p) => {
      const kilos = vigente ? kilosDe(e, p, vigente.valor, x.nombre) : null;
      return kilos !== null && cargasDeHoy(p).length > 0 && !llevanEsaCarga(p, kilos);
    });
  }).length;
  const [antes, despues] = [faltan(e), faltan(estado)];
  const puestos = antes - despues;
  const quedaron = otros === 0 ? null : `${otros === 1 ? '1 ejercicio quedó' : `${otros} ejercicios quedaron`} con los kilos de la plantilla, que no son los de su 1RM.`;
  if (estado === e) return { estado, que: null, quedaron };
  const partes = [puestos > 0 ? `Kilos puestos desde su 1RM en ${ejercicios(puestos)}.` : 'Kilos al día con su 1RM.', ...(despues > 0 ? [despues === 1 ? 'A 1 le falta el 1RM.' : `A ${despues} les falta el 1RM.`] : []), ...(quedaron ? [quedaron] : [])];
  return { estado, que: partes.join(' '), quedaron };
}
