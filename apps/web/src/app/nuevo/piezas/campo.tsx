'use client';

/**
 * Lo que se escribe o se marca en la versión nueva.
 * - **`Campo`:** el nombre del dato arriba, siempre a la vista; la ayuda y el error, debajo. Cerca del tope dice cuánto queda:
 *   un texto pegado que no entra entero no se corta en silencio.
 * - **`Casilla`:** algo que se prende o se apaga. Es una casilla de verdad, dibujada con los colores de BE.
 */
import { useId, type ReactNode, type Ref } from 'react';
import { Icono } from '../../../components/icono';

/** Desde qué parte del tope se empieza a decir cuánto queda. */
const CERCA_DEL_TOPE = 0.8;

export function Campo({
  etiqueta,
  opcional = false,
  ayuda = null,
  error = null,
  valor,
  alCambiar,
  maximo,
  renglones = 1,
  referencia,
  deshabilitado = false,
}: {
  etiqueta: string;
  opcional?: boolean;
  ayuda?: ReactNode;
  error?: string | null;
  valor: string;
  alCambiar: (v: string) => void;
  maximo: number;
  /** Con más de uno, un cuadro que crece con lo escrito. */
  renglones?: number;
  referencia?: Ref<HTMLInputElement>;
  /** Mientras se guarda: se lee y no se cambia. No se apaga, porque quien guardó con Enter perdería el foco. */
  deshabilitado?: boolean;
}) {
  const id = useId();
  const quedan = maximo - valor.length;
  const seDice = valor.length >= maximo * CERCA_DEL_TOPE;
  const describen = [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null, seDice ? `${id}-quedan` : null].filter(Boolean).join(' ');
  const comunes = {
    id,
    value: valor,
    maxLength: maximo,
    readOnly: deshabilitado,
    autoComplete: 'off',
    'aria-describedby': describen || undefined,
    'aria-invalid': error ? true : undefined,
  } as const;
  return (
    <div className="be-campo">
      <label htmlFor={id}>
        {etiqueta}
        {opcional ? <small> (opcional)</small> : null}
      </label>
      {renglones > 1 ? <textarea {...comunes} rows={renglones} onChange={(e) => alCambiar(e.target.value)} /> : <input {...comunes} ref={referencia} type="text" onChange={(e) => alCambiar(e.target.value)} />}
      {error ? (
        <p id={`${id}-error`} className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {error}
        </p>
      ) : null}
      {ayuda ? (
        <p id={`${id}-ayuda`} className="be-nota">
          {ayuda}
        </p>
      ) : null}
      {seDice ? (
        <p id={`${id}-quedan`} className="be-nota">
          {quedan === 0 ? `Llegaste al tope de ${maximo} letras.` : quedan === 1 ? 'Queda 1 letra.' : `Quedan ${quedan} letras.`}
        </p>
      ) : null}
    </div>
  );
}

export function Casilla({ marcada, alCambiar, detalle = null, deshabilitada = false, children }: { marcada: boolean; alCambiar: (v: boolean) => void; detalle?: ReactNode; deshabilitada?: boolean; children: ReactNode }) {
  return (
    <label className="be-casilla">
      <input type="checkbox" checked={marcada} disabled={deshabilitada} onChange={(e) => alCambiar(e.target.checked)} />
      <span className="be-casilla__marca" aria-hidden="true">
        <Icono nombre="tilde" tamano={15} />
      </span>
      <span>
        {children}
        {detalle ? <small>{detalle}</small> : null}
      </span>
    </label>
  );
}
