'use client';

/**
 * Crítica de Elián del 2026-12-10 («la cintura se muestra 82.5»): en todo el website, un campo decimal muestra coma. Se
 * puede escribir con coma o con punto (cada campo lo lee con `leerNumero`); al salir del campo, lo escrito con punto
 * pasa a coma («82.5» → «82,5»), con el mismo número. Un solo lugar para todos los campos con `inputmode="decimal"`:
 * se cambia el valor como lo haría el teclado (el evento `input`), así el estado de React queda igual que la pantalla.
 * No toca lo ambiguo («1.850»), lo que no es un número, ni un campo de solo lectura.
 */
import { conComaDecimal } from '@be/domain';
import { useEffect } from 'react';

export function alSalirDeUnCampoDecimal(campo: EventTarget | null): void {
  if (!(campo instanceof HTMLInputElement) || campo.readOnly || campo.disabled) return;
  if (campo.inputMode !== 'decimal' || (campo.type !== 'text' && campo.type !== '')) return;
  const conComa = conComaDecimal(campo.value);
  if (conComa === campo.value) return;
  const poner = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (!poner) return;
  poner.call(campo, conComa);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}

export function ComaDecimalAlSalir() {
  useEffect(() => {
    const alSalir = (e: FocusEvent) => alSalirDeUnCampoDecimal(e.target);
    document.addEventListener('focusout', alSalir, true);
    return () => document.removeEventListener('focusout', alSalir, true);
  }, []);
  return null;
}
