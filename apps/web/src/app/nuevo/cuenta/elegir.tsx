'use client';

/** Una entre pocas, cada una en su renglón: para lo que no entra en un segmento. Son botones de opción, se recorren con las flechas. */
import { useId } from 'react';
import { Icono } from '../../../components/icono';
import './cuenta.css';

export function Elegir<V extends string>({
  titulo,
  opciones,
  elegida,
  alElegir,
  error = null,
  quieto = false,
}: {
  titulo: string;
  opciones: readonly { readonly valor: V; readonly texto: string }[];
  elegida: V | null;
  alElegir: (v: V) => void;
  error?: string | null;
  quieto?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="be-cuenta2__elegir" aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{titulo}</legend>
      {opciones.map((o) => (
        <label key={o.valor}>
          <input type="radio" name={id} value={o.valor} checked={o.valor === elegida} disabled={quieto} onChange={() => alElegir(o.valor)} />
          <span aria-hidden="true" />
          {o.texto}
        </label>
      ))}
      {error ? (
        <p id={`${id}-error`} className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
