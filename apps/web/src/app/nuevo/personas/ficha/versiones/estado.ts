/**
 * Cómo están las versiones del plan de una persona, de comidas o de entrenamiento. Sin React ni red (`test/nuevo-ficha-plan.test.mjs`).
 * - **Una versión activada no se cambia:** para corregir algo se arma otra. En preparación hay una sola a la vez.
 * - El número es el orden en que se activaron, el mismo que ve la persona; el `version` de la API es otra cosa.
 */
import { historialDeVersiones, type VersionDelHistorial } from '@be/domain';
import { numeroDelBorrador } from '../../../../pro/advisees/descartar-el-borrador';

/** Lo que hace falta saber de cada una. */
export interface UnaVersion {
  readonly planId: string;
  readonly activatedAt: string | null;
  readonly isEffective: boolean;
  readonly state: string;
  readonly version: string;
}
export interface EnPreparacion {
  readonly planId: string;
  /** El número que va a tener al activarse. */
  readonly numero: number;
  /** La marca con que se descarta: si cambió en otra pestaña, la API lo rechaza. */
  readonly version: string;
}
export interface ComoEstan {
  /** Las activadas, de la más nueva a la más vieja. */
  readonly historial: readonly VersionDelHistorial[];
  readonly vigente: VersionDelHistorial | null;
  readonly enPreparacion: EnPreparacion | null;
}
export function comoEstan(versiones: readonly UnaVersion[]): ComoEstan {
  const historial = historialDeVersiones(versiones);
  const borrador = versiones.find((v) => v.state === 'DRAFT') ?? null;
  return {
    historial,
    vigente: historial.find((v) => v.vigente) ?? null,
    enPreparacion: borrador && { planId: borrador.planId, numero: numeroDelBorrador(historial), version: borrador.version },
  };
}
