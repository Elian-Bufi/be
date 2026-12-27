'use client';

/**
 * Donde se escribe una contraseña. No se ve, salvo que se pida verla: así se puede revisar antes de mandarla. El navegador sabe cuál es
 * cada una (`autoComplete`), y su administrador de contraseñas puede completarla o guardar la nueva.
 */
import { useId, useState, type ReactNode, type Ref } from 'react';
import { Icono } from '../../../components/icono';

export function CampoDeClave({
  etiqueta,
  ayuda = null,
  error = null,
  valor,
  alCambiar,
  nueva = false,
  deshabilitado = false,
  referencia,
}: {
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string | null;
  valor: string;
  alCambiar: (v: string) => void;
  /** La que se está inventando, y no la que ya se tiene. */
  nueva?: boolean;
  deshabilitado?: boolean;
  referencia?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const [seVe, setSeVe] = useState(false);
  const describen = [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null].filter(Boolean).join(' ');
  return (
    <div className="be-campo">
      <label htmlFor={id}>{etiqueta}</label>
      <span className="be-cuenta2__clave">
        <input
          ref={referencia}
          id={id}
          type={seVe ? 'text' : 'password'}
          autoComplete={nueva ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          value={valor}
          readOnly={deshabilitado}
          aria-invalid={error ? true : undefined}
          aria-describedby={describen || undefined}
          onChange={(e) => alCambiar(e.target.value)}
        />
        <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-pressed={seVe} onClick={() => setSeVe((v) => !v)}>
          <Icono nombre={seVe ? 'oculto' : 'ver'} tamano={18} />
          {seVe ? 'Ocultar' : 'Ver'}
          <span className="visualmente-oculto"> lo que escribiste en «{etiqueta}»</span>
        </button>
      </span>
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
    </div>
  );
}
