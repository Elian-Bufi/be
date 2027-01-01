/** La presión en casa a lo largo del tiempo: cada semana que se midió, con su propia cuenta. Un promedio de meses salteados no es un monitoreo. */
import { diasEntre, esFechaCivil, type Cuenta } from './comun';
import { presionEnCasa, type Presion, type PresionEnCasa, type TomaEnCasa } from './presion-y-corazon';

export interface Tanda {
  readonly desde: string;
  readonly hasta: string;
  readonly tomas: readonly TomaEnCasa[];
  readonly cuenta: Cuenta<PresionEnCasa>;
}
/** Con más de tres días sin medir, empieza otra tanda. */
const DIAS_SIN_MEDIR = 3;
export function tandasDePresion(tomas: readonly TomaEnCasa[]): readonly Tanda[] {
  const van: TomaEnCasa[][] = [];
  for (const t of [...tomas].filter((x) => esFechaCivil(x.fecha)).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.momento.localeCompare(b.momento))) {
    const ultima = van.at(-1)?.at(-1);
    if (ultima && diasEntre(ultima.fecha, t.fecha)! <= DIAS_SIN_MEDIR) van.at(-1)!.push(t);
    else van.push([t]);
  }
  return van.map((l) => ({ desde: l[0]!.fecha, hasta: l.at(-1)!.fecha, tomas: l, cuenta: presionEnCasa(l) }));
}

/** «Mayores a 180 y/o 120»: el número que no espera al turno. 180/120 justo no llega. */
export const esMuyAlta = (p: Presion): boolean => p.alta > 180 || p.baja > 120;
/** Lo que cambia la conducta no es el número solo: son los síntomas. Los nombra la guía nacional de 2026. */
export const SI_ES_MUY_ALTA = 'Más de 180 o más de 120: descansar media hora en un lugar tranquilo, volver a medir y avisar ese mismo día a quien la atiende. Con dolor de pecho o de espalda, falta de aire, dolor de cabeza fuerte, convulsiones, confusión, o si cambia la vista o el habla, es una emergencia: se llama al 107.';
