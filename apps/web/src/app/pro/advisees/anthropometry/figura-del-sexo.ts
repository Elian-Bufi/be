/**
 * DL-208: la figura con que empieza «Última toma», si la persona dijo en la app su sexo para los cálculos. Una función
 * chica y aparte, para combinarla con la que recuerda la última figura elegida (`figura-elegida.ts`, de otra tanda).
 * - Femenino → Mujer; Masculino → Hombre.
 * - «Prefiero no decirlo», sin contestar o sin leerlo todavía: ninguna. El profesional la elige, como antes (RR-D1).
 * Nunca se deduce del método de cálculo ni de otra cosa: es lo que la persona declaró.
 */
import { sexoDeLasEcuaciones, type SexoDeLaLamina, type SexoParaLosCalculos } from '@be/domain';

export function figuraDelSexo(sexo: SexoParaLosCalculos | null | undefined): SexoDeLaLamina | null {
  if (sexo === 'FEMENINO') return 'MUJER';
  if (sexo === 'MASCULINO') return 'HOMBRE';
  return null;
}

/**
 * DL-245 · la figura que ya dice la toma abierta en «Tomas», para cuando la persona no contestó su sexo (con «Prefiero no
 * decirlo» la silueta no la usa): la de las
 * ecuaciones elegidas en sus resultados («Ecuaciones de», que queda en la dirección) o, si no, la de las ecuaciones con
 * que se guardaron sus cálculos vigentes. Lo mismo que muestra «Ecuaciones de»: la figura no contradice a los números.
 */
export function figuraDeLaTomaAbierta(ecuacionesElegidas: string | null, clavesDeLosCalculos: readonly string[]): SexoDeLaLamina | null {
  if (ecuacionesElegidas === 'mujer') return 'MUJER';
  if (ecuacionesElegidas === 'hombre') return 'HOMBRE';
  return sexoDeLasEcuaciones(clavesDeLosCalculos);
}
