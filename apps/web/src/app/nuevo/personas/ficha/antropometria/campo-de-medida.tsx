'use client';

/**
 * El número de una medida, con su unidad adentro del cuadro. Es como `Campo` (`piezas/campo.tsx`), para lo que se mide en kilos,
 * centímetros o milímetros. Al soltarlo, un punto decimal se escribe con coma, como todos los números de BE.
 */
import { conComaDecimal } from '@be/domain';
import { useId, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { Icono } from '../../../../../components/icono';
import { elegirTodo } from '../../../piezas/campo';
import { unidadALaVista } from './lectura';

const EN_PALABRAS: Readonly<Record<string, string>> = { kg: 'kilos', cm: 'centímetros', mm: 'milímetros' };
/** Ninguna medida del cuerpo necesita más. */
const TOPE = 8;

export function CampoDeMedida({
  etiqueta,
  etiquetaOculta = false,
  unidad,
  valor,
  alCambiar,
  alSalir,
  alEntrar,
  alTeclear,
  error = null,
  ayuda = null,
  id: pedido,
  describe,
  marcado = false,
  referencia,
  deshabilitado = false,
}: {
  etiqueta: ReactNode;
  /** Su nombre ya se lee al lado: queda solo para el lector de pantalla. */
  etiquetaOculta?: boolean;
  unidad: string;
  valor: string;
  alCambiar: (v: string) => void;
  alSalir?: () => void;
  alEntrar?: () => void;
  alTeclear?: (e: KeyboardEvent<HTMLInputElement>) => void;
  error?: string | null;
  ayuda?: ReactNode;
  id?: string;
  /** El `id` de algo que está al lado y también lo explica: cuánto dio la vez pasada. */
  describe?: string;
  /** Algo no está bien y se dice al lado, no debajo del campo. */
  marcado?: boolean;
  referencia?: Ref<HTMLInputElement>;
  deshabilitado?: boolean;
}) {
  const propio = useId();
  const id = pedido ?? propio;
  const cual = unidadALaVista(unidad);
  return (
    <div className="be-campo be-toma-campo">
      <label htmlFor={id} className={etiquetaOculta ? 'visualmente-oculto' : undefined}>
        {etiqueta}
        {cual ? <span className="visualmente-oculto">, en {EN_PALABRAS[cual] ?? cual}</span> : null}
      </label>
      <span className="be-con-unidad">
        <input
          id={id}
          ref={referencia}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={TOPE}
          value={valor}
          readOnly={deshabilitado}
          aria-invalid={error || marcado ? true : undefined}
          aria-describedby={[error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null, describe].filter(Boolean).join(' ') || undefined}
          onFocus={(e) => {
            elegirTodo(e);
            alEntrar?.();
          }}
          onChange={(e) => alCambiar(e.target.value)}
          onBlur={() => {
            if (conComaDecimal(valor) !== valor) alCambiar(conComaDecimal(valor));
            alSalir?.();
          }}
          onKeyDown={alTeclear}
        />
        <i aria-hidden="true">{cual}</i>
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
