/**
 * El estado de un control, dicho al lector de pantalla: si está elegido, prendido, abierto, deshabilitado u ocupado.
 *
 * En el teléfono es el `accessibilityState` de siempre. En la web, react-native-web no lo conoce y lo descarta sin avisar:
 * una pestaña elegida y una sin elegir se leían igual. Por eso `para-el-lector.web.ts` lo pasa a los atributos del
 * navegador (`aria-checked`, `aria-selected`…). Toda la app lo declara con esta función.
 */
import type { AccessibilityState } from 'react-native';

/** `papel`: solo hace falta si el control es un botón que se elige; el navegador lo dice distinto que en una pestaña. */
export function estadoParaElLector(estado: AccessibilityState, _papel?: 'button'): { readonly accessibilityState: AccessibilityState } {
  return { accessibilityState: estado };
}
