import { motivoCortoSinIndicadoDelDia, type IndicadoDelDiaApi } from '@be/domain';

/**
 * El motivo del ÚLTIMO día sin indicado, corto («comidas con varias opciones»), para la línea a la vista. Es el que mira el
 * profesional: antes ganaba el más frecuente, y seis días sin plan le ganaban al único día con plan (pasada final A6).
 */
export function motivoDelUltimoDia(dias: readonly IndicadoDelDiaApi[]): string {
  const sinIndicar = dias.filter((d): d is Extract<IndicadoDelDiaApi, { state: 'UNDETERMINED' }> => d.state === 'UNDETERMINED').sort((a, b) => a.date.localeCompare(b.date));
  const ultimo = sinIndicar[sinIndicar.length - 1];
  return ultimo ? motivoCortoSinIndicadoDelDia(ultimo).replace(/^sin indicado: /, '') : 'el plan no indica cantidades por día';
}
