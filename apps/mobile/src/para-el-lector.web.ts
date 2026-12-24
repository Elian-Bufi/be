/**
 * App web: el estado de un control, en los atributos que entiende el navegador (ver `para-el-lector.ts`).
 *
 * «Elegido» no se dice igual en todos: en una pestaña es `aria-selected`, en un botón que queda apretado es
 * `aria-pressed`, y en un botón de opción alcanza con `aria-checked`.
 */
import type { AccessibilityState } from 'react-native';

export function estadoParaElLector(estado: AccessibilityState, papel?: 'button'): Readonly<Record<string, boolean | 'mixed'>> {
  const atributos: Record<string, boolean | 'mixed'> = {};
  if (estado.checked !== undefined) atributos['aria-checked'] = estado.checked;
  else if (estado.selected !== undefined) atributos[papel === 'button' ? 'aria-pressed' : 'aria-selected'] = estado.selected;
  if (estado.disabled !== undefined) atributos['aria-disabled'] = estado.disabled;
  if (estado.busy !== undefined) atributos['aria-busy'] = estado.busy;
  if (estado.expanded !== undefined) atributos['aria-expanded'] = estado.expanded;
  return atributos;
}
