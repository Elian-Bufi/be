/**
 * DL-208: la figura con que empieza «Última toma», si la persona dijo en la app su sexo para los cálculos. Una función
 * chica y aparte, para combinarla con la que recuerda la última figura elegida (`figura-elegida.ts`, de otra tanda).
 * - Femenino → Mujer; Masculino → Hombre.
 * - «Prefiero no decirlo», sin contestar o sin leerlo todavía: ninguna. El profesional la elige, como antes (RR-D1).
 * Nunca se deduce del método de cálculo ni de otra cosa: es lo que la persona declaró.
 */
import type { SexoDeLaLamina, SexoParaLosCalculos } from '@be/domain';

export function figuraDelSexo(sexo: SexoParaLosCalculos | null | undefined): SexoDeLaLamina | null {
  if (sexo === 'FEMENINO') return 'MUJER';
  if (sexo === 'MASCULINO') return 'HOMBRE';
  return null;
}
