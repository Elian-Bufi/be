'use client';

/**
 * Un campo para entrar: el correo, la contraseña o un código. Es el `Campo` de la versión nueva con lo que ese no tiene y acá hace
 * falta: el tipo de dato, para que el teléfono abra su teclado y el administrador de contraseñas lo reconozca.
 */
import { useId, type Ref } from 'react';
import { Icono } from '../../../../components/icono';

const COMO = {
  correo: { type: 'email', inputMode: 'email', autoComplete: 'username' },
  /** El de otra cuenta: que el navegador no ponga el propio. */
  'correo-de-otra-persona': { type: 'email', inputMode: 'email', autoComplete: 'off' },
  contrasena: { type: 'password', autoComplete: 'current-password' },
  autenticador: { type: 'text', inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 8 },
  /** Uno que se copia a mano, de letras y números. */
  codigo: { type: 'text', autoComplete: 'off', autoCapitalize: 'characters', maxLength: 32 },
} as const;

export function CampoDeAcceso({
  que,
  etiqueta,
  ayuda = null,
  error = null,
  valor,
  alCambiar,
  enviando = false,
  referencia,
}: {
  que: keyof typeof COMO;
  etiqueta: string;
  ayuda?: string | null;
  error?: string | null;
  valor: string;
  alCambiar: (v: string) => void;
  /** Mientras se manda: se lee y no se cambia. */
  enviando?: boolean;
  referencia?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const esCodigo = que === 'autenticador' || que === 'codigo';
  return (
    <div className="be-campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        {...COMO[que]}
        ref={referencia}
        id={id}
        className={esCodigo ? 'be-admin-codigo' : undefined}
        spellCheck={false}
        value={valor}
        readOnly={enviando}
        aria-invalid={error ? true : undefined}
        aria-describedby={[error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null].filter(Boolean).join(' ') || undefined}
        onChange={(e) => alCambiar(e.target.value)}
      />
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
