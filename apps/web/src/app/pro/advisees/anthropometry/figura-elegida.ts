/**
 * La figura (Hombre o Mujer) con que el profesional mira las siluetas de las tomas: la última que eligió en este
 * navegador (pedido de Elián, 2/12: la figura venía sin elegir y no se veía el cuerpo).
 *
 * - **Es solo para mirar.** No viaja a la API, no queda en la toma y no entra en ningún cálculo: el sexo de una ecuación
 *   sigue sin ser un dato de la toma (DL-111, decisión 5). BE no conoce el sexo de la persona, así que no se deduce.
 * - Sin una elegida antes, se mira con `FIGURA_POR_OMISION` (la de la lámina, AR-D07) y los dos botones quedan a la vista.
 * - El almacenamiento del navegador puede faltar o fallar (ventana privada, datos bloqueados): todo va con try/catch.
 */
import type { SexoDeLaLamina } from '@be/domain';

export const FIGURA_POR_OMISION: SexoDeLaLamina = 'HOMBRE';
const CLAVE = 'be.silueta.figura';

/** La última figura elegida en este navegador, o `null` si no hay ninguna (o el almacenamiento no responde). */
export function figuraElegidaAntes(): SexoDeLaLamina | null {
  try {
    const v = window.localStorage.getItem(CLAVE);
    return v === 'HOMBRE' || v === 'MUJER' ? v : null;
  } catch {
    return null;
  }
}

/** Recuerda la figura elegida; si no se puede, la elección sigue valiendo en esta pantalla. */
export function recordarLaFigura(sexo: SexoDeLaLamina): void {
  try {
    window.localStorage.setItem(CLAVE, sexo);
  } catch {
    /* sin almacenamiento: se elige de nuevo la próxima vez */
  }
}
