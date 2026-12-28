'use client';

/** Un número que se ajusta con un toque de cada lado, o se escribe. */
import { useId } from 'react';
import { elegirTodo } from '../../../../piezas/campo';

/** `de`: de qué ejercicio es, para el lector, cuando hay varios en la pantalla. */
export function Cuanto({ etiqueta, de, unidad, valor, quieto, alEscribir, alMover, alSalir, alConfirmar }: { etiqueta: string; de?: string; unidad: string | null; valor: string; quieto: boolean; alEscribir: (v: string) => void; alMover: (para: 1 | -1) => void; alSalir?: () => void; alConfirmar?: () => void }) {
  const id = useId();
  const dicho = de ? `${etiqueta} · ${de}` : etiqueta;
  return (
    <div className="be-primera-cuanto">
      <label htmlFor={id}>{etiqueta}</label>
      <div>
        <button type="button" disabled={quieto} aria-label={`Menos: ${dicho}`} onClick={() => alMover(-1)}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          id={id}
          aria-label={de ? dicho : undefined}
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          value={valor}
          readOnly={quieto}
          onFocus={elegirTodo}
          onChange={(e) => alEscribir(e.target.value)}
          onBlur={alSalir}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (alConfirmar ?? alSalir)?.();
          }}
        />
        {unidad ? <span aria-hidden="true">{unidad}</span> : null}
        <button type="button" disabled={quieto} aria-label={`Más: ${dicho}`} onClick={() => alMover(1)}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}
