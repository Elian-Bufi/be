/**
 * Crítica de Dirección del 2026-12-03 · la duración estimada de una sesión en su tarjeta de Hoy: «≈ 52 min». Es la cuenta
 * E01 del website (`duracionEstimadaDeLaSesion`: los descansos indicados, también los de cada vuelta de un bloque, unos 5
 * segundos por repetición y la duración del cardio). Si la sesión no trae nada para estimarla, no se dice nada: no se
 * inventa un número.
 *
 * Es puro: lo prueba `duracion-de-la-sesion.test.ts`.
 */
import { duracionEstimadaDeLaSesion, numero, type PrescripcionParaEstimar, type SesionConBloques } from '@be/domain';

/** «≈ 52 min», o `null` si no hay con qué estimarla. */
export function textoDeLaDuracionEstimada(sesion: SesionConBloques<PrescripcionParaEstimar>): string | null {
  const d = duracionEstimadaDeLaSesion(sesion);
  return d && d.totalMinutos > 0 ? `≈ ${numero(d.totalMinutos)} min` : null;
}
