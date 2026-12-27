/**
 * Cómo quedó un cambio de contraseña, sin React ni red (`test/nuevo-cuenta.test.mjs`). Después de mandarlo se entra con la nueva: si se
 * pudo, cambió, aunque la respuesta del cambio no haya llegado.
 * - Sin esa respuesta, **solo un «esa no es la contraseña» dice que no cambió.** Un límite de intentos o un servicio caído no dicen nada.
 */
export type ElCambio = 'llego' | 'no-se-sabe';
export type LaEntrada = 'entro' | 'no-es-la-clave' | 'no-se-pudo-probar';
export type ComoQuedo = 'cambio-y-entro' | 'cambio' | 'no-cambio' | 'no-se-sabe';

export function comoQuedoElCambio(cambio: ElCambio, entrada: LaEntrada): ComoQuedo {
  if (entrada === 'entro') return 'cambio-y-entro';
  if (cambio === 'llego') return 'cambio';
  return entrada === 'no-es-la-clave' ? 'no-cambio' : 'no-se-sabe';
}
