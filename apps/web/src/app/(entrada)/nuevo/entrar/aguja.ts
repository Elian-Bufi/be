/**
 * La aguja del año: llega después que el puntero, sin saltos. No va de día en día: persigue el lugar exacto del puntero como si
 * tuviera peso, arranca y frena suave, y siempre va por el camino más corto.
 */
export interface Aguja {
  /** En grados, con hoy arriba (0) y en el sentido del reloj. */
  readonly va: number;
  /** En grados por segundo. */
  readonly lleva: number;
}

/** Con qué ganas persigue: más alto, más pegada al puntero. A hoy vuelve más tranquila. */
export const SIGUE = 7.5;
export const VUELVE = 4;
/** Lo más lejos que mira, en grados: si le queda media vuelta, viaja pareja en lugar de salir disparada. */
const MIRA = 90;

/** De −180 a 180: lo que falta por el camino más corto. */
export const falta = (desde: number, hasta: number): number => ((((hasta - desde) % 360) + 540) % 360) - 180;

export const llego = ({ va, lleva }: Aguja, destino: number): boolean => Math.abs(falta(va, destino)) < 0.02 && Math.abs(lleva) < 0.2;

/** Un resorte justo, que no se pasa ni rebota. Da lo mismo con cualquier cantidad de cuadros por segundo. */
export function avanzar({ va, lleva }: Aguja, destino: number, segundos: number, ganas = SIGUE): Aguja {
  const lejos = -Math.max(-MIRA, Math.min(MIRA, falta(va, destino)));
  const cede = Math.exp(-ganas * segundos);
  const empuje = (lleva + ganas * lejos) * segundos;
  return { va: va + (lejos + empuje) * cede - lejos, lleva: (lleva - ganas * empuje) * cede };
}
