'use client';

/** Elegir una entre pocas que necesitan una línea de explicación. Son botones de opción de verdad: se recorren con las flechas. */
import { useId, type ReactNode } from 'react';

export interface Tarjeta<V extends string> {
  readonly valor: V;
  readonly titulo: string;
  readonly detalle: ReactNode;
  readonly icono?: ReactNode;
}

export function Tarjetas<V extends string>({ titulo, valor, opciones, alElegir }: { titulo: string; valor: V | null; opciones: readonly Tarjeta<V>[]; alElegir: (v: V) => void }) {
  const id = useId();
  return (
    <fieldset className="be-pedir__tarjetas">
      <legend>{titulo}</legend>
      {opciones.map((o) => (
        <label key={o.valor}>
          <input type="radio" name={id} value={o.valor} checked={o.valor === valor} onChange={() => alElegir(o.valor)} />
          <i aria-hidden="true" />
          <span>
            <strong>
              {o.icono}
              {o.titulo}
            </strong>
            <small>{o.detalle}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
