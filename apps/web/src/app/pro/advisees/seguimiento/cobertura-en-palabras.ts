/**
 * RR-03 (WP-RESUMEN-Y-REVISIONES): la cobertura de los registros de comida en palabras. Es la misma en «La información
 * disponible» de la ficha y en el Resumen de Nutrición.
 * - Sale de `coverage` de API-PRJ-01 (`coberturaNutricional`, packages/domain): no se cuenta nada en el navegador.
 * - Una cobertura no lleva porcentaje (GUIA-UX-UI): días de días, registros con y sin cantidades.
 */
import { numero, type ResultadoDeProyeccionNutricional } from '@be/domain';

type Cobertura = ResultadoDeProyeccionNutricional['coverage'];

export const contar = (n: number, uno: string, varios: string): string => `${numero(n)} ${n === 1 ? uno : varios}`;

/** «12 registros en 5 días de 7: 10 con cantidades y 2 sin cantidades (1 comida diferente)». */
export function textoDeLaCobertura(c: Cobertura): string {
  const diferentes = c.differentMealsWithoutQuantities ? ` (${contar(c.differentMealsWithoutQuantities, 'comida diferente', 'comidas diferentes')})` : '';
  return `${contar(c.records, 'registro', 'registros')} en ${contar(c.daysWithRecords, 'día', 'días')} de ${numero(c.daysInPeriod)}: ${numero(c.recordsWithQuantities)} con cantidades y ${numero(c.recordsWithoutQuantities)} sin cantidades${diferentes}`;
}
