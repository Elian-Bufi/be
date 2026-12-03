/**
 * Pasada final A5: cuando el período es solo el día en curso, el resumen no tiene un día completo que tomar (toma días
 * completos) aunque la persona ya haya registrado algo hoy. «Sin datos en el período» se leería como que la web no vio
 * ese registro: en su lugar se dice que hoy sigue en curso y dónde está lo de hoy.
 */

/** El período es un solo día y es hoy. */
export function soloElDiaEnCurso(desde: string, hasta: string, hoy: string): boolean {
  return desde === hasta && hasta === hoy;
}

export const TEXTO_DE_HOY_EN_CURSO = 'Hoy sigue en curso: el resumen toma días completos. Lo de hoy está en';

/** Dónde se ven los registros de cada área (pestaña «Registros» o la que los lista), para el enlace del aviso. */
export const REGISTROS_DE_CADA_AREA: Readonly<Record<'NUTRICION' | 'ENTRENAMIENTO' | 'ANTROPOMETRIA', { readonly ruta: string; readonly vista: string }>> = {
  NUTRICION: { ruta: '/pro/advisees/nutrition', vista: 'registros' },
  ENTRENAMIENTO: { ruta: '/pro/advisees/training', vista: 'ejecuciones' },
  ANTROPOMETRIA: { ruta: '/pro/advisees/anthropometry', vista: 'evaluaciones' },
};
