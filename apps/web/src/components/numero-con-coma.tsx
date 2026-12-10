'use client';

/**
 * Un número que se escribe con coma (crítica del 2026-12-10): reemplaza al `type="number"` donde el valor tiene
 * decimales (un paso de 2,5 kg, un RPE de 8,5, 1,8 g/kg). El campo numérico del navegador muestra «2.5» y, según el
 * idioma, no acepta la coma. Muestra el número con coma, acepta coma o punto (`leerNumero`) y avisa el número solo si
 * se entiende; mientras se escribe, conserva lo escrito.
 */
import { leerNumero } from '@be/domain';
import { useState, type InputHTMLAttributes } from 'react';
import { numeroEnCampo } from '../lib/formato';

type Propias = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode' | 'min' | 'max' | 'step'>;

export function NumeroConComa({ valor, alCambiar, onBlur, ...resto }: Propias & { valor: number | null; alCambiar: (n: number) => void }) {
  const [escrito, setEscrito] = useState<string | null>(null);
  return (
    <input
      {...resto}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={escrito ?? numeroEnCampo(valor)}
      onChange={(e) => {
        setEscrito(e.target.value);
        const n = leerNumero(e.target.value);
        if (n !== null) alCambiar(n);
      }}
      onBlur={(e) => {
        setEscrito(null);
        onBlur?.(e);
      }}
    />
  );
}
