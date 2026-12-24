'use client';

/**
 * Una sola cosa elegida entre pocas, todas a la vista. Dos formas, que se ven igual y no son lo mismo:
 * - `Segmento`: elige qué se mira en esta página. Son botones de opción de verdad (se recorren con las flechas).
 * - `SegmentoDePaginas`: lleva a otra página. Son enlaces, y el de la página actual lo dice (`aria-current`).
 */
import type { ReactNode } from 'react';
import { useId } from 'react';
import { Enlace } from '../../../components/enlace';

export interface OpcionDelSegmento<V extends string> {
  readonly valor: V;
  readonly texto: string;
  /** Cuántas hay de esa: se lee al lado, más tenue. */
  readonly cuantas?: number | null;
  readonly icono?: ReactNode;
}

export function Segmento<V extends string>({
  etiqueta,
  valor,
  opciones,
  alElegir,
  className = '',
}: {
  /** Qué se elige: lo lee el lector de pantalla. */
  etiqueta: string;
  valor: V;
  opciones: readonly OpcionDelSegmento<V>[];
  alElegir: (v: V) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <fieldset className={`be-segmento ${className}`}>
      <legend className="visualmente-oculto">{etiqueta}</legend>
      {opciones.map((o) => (
        <label key={o.valor} className="be-segmento__opcion">
          <input type="radio" name={id} value={o.valor} checked={o.valor === valor} onChange={() => alElegir(o.valor)} />
          {o.icono}
          {o.texto}
          {typeof o.cuantas === 'number' ? <small>{o.cuantas}</small> : null}
        </label>
      ))}
    </fieldset>
  );
}

export function SegmentoDePaginas({ etiqueta, paginas, actual }: { etiqueta: string; paginas: readonly { readonly href: string; readonly texto: string }[]; actual: string }) {
  return (
    <nav className="be-segmento" aria-label={etiqueta}>
      {paginas.map((p) => (
        <Enlace key={p.href} href={p.href} className="be-segmento__opcion" aria-current={p.href === actual ? 'page' : undefined}>
          {p.texto}
        </Enlace>
      ))}
    </nav>
  );
}
