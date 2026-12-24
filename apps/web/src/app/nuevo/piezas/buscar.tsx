'use client';

/** El campo donde se busca, con su lupa y una cruz para borrar lo escrito sin perder el lugar. */
import { useId, useRef, type RefObject } from 'react';
import { Icono } from '../../../components/icono';

export function Buscar({
  etiqueta,
  ayuda,
  texto,
  alEscribir,
  referencia,
  className = '',
}: {
  /** Su nombre, para quien no lo ve: en pantalla lo dicen la lupa y la ayuda. */
  etiqueta: string;
  ayuda: string;
  texto: string;
  alEscribir: (texto: string) => void;
  referencia?: RefObject<HTMLInputElement | null>;
  className?: string;
}) {
  const id = useId();
  const suyo = useRef<HTMLInputElement>(null);
  const campo = referencia ?? suyo;
  return (
    <>
      <label htmlFor={id} className="visualmente-oculto">
        {etiqueta}
      </label>
      <div className={`be-buscar ${className}`}>
        <Icono nombre="buscar" tamano={18} />
        <input ref={campo} id={id} type="text" inputMode="search" autoComplete="off" spellCheck={false} placeholder={ayuda} value={texto} onChange={(e) => alEscribir(e.target.value)} />
        {texto ? (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={() => {
              alEscribir('');
              campo.current?.focus();
            }}
          >
            <Icono nombre="cerrar" tamano={18} />
          </button>
        ) : null}
      </div>
    </>
  );
}
