/**
 * Lo que la pestaña recuerda en memoria de una sesión y tiene que olvidar cuando esa sesión termina (observación de la
 * revisión de código sobre PR 363 y PR 367): la bandeja «Para la revisión», con notas que pueden hablar de la salud de una
 * persona, y las fotos de perfil leídas. Si en la misma pestaña sale un profesional y entra otro, lo del anterior no
 * puede aparecerle al siguiente.
 *
 * Cada módulo que recuerda algo así se anota al cargarse (`alSalirDeLaSesion`), diciendo de qué sesión es: la común
 * (`sesion.tsx`) o la de Administración (`sesion-administrativa.tsx`). Cada una llama a `vaciarLoDeLaSesion` cuando se
 * cierra, vence, se pierde o la reemplaza otra cuenta. Un módulo que nunca se cargó no tiene nada que olvidar. Este
 * archivo no importa a nadie: así no arma ciclos entre las sesiones y lo que las usa.
 */
export type SesionDeLaPestana = 'comun' | 'administracion';

const limpiezas = new Map<() => void, readonly SesionDeLaPestana[]>();

/** Anota qué hacer cuando termina una sesión de la pestaña. Devuelve cómo desanotarlo (para las pruebas). */
export function alSalirDeLaSesion(limpiar: () => void, de: readonly SesionDeLaPestana[] = ['comun']): () => void {
  limpiezas.set(limpiar, de);
  return () => limpiezas.delete(limpiar);
}

/** Terminó la sesión `cual`, o cambió de cuenta: cada módulo anotado para ella olvida lo suyo. Una limpieza que falla no frena a las demás. */
export function vaciarLoDeLaSesion(cual: SesionDeLaPestana): void {
  for (const [limpiar, de] of [...limpiezas]) {
    if (!de.includes(cual)) continue;
    try {
      limpiar();
    } catch {
      // Lo que no se pudo vaciar se pisa con la próxima lectura; las demás limpiezas siguen.
    }
  }
}
