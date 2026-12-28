'use client';

/**
 * Una sola cosa elegida entre pocas, todas a la vista. Dos formas, que se ven igual y no son lo mismo:
 * - `Segmento`: elige qué se mira en esta página. Son botones de opción de verdad (se recorren con las flechas).
 * - `SegmentoDePaginas`: lleva a otra página. Son enlaces, y el de la página actual lo dice (`aria-current`).
 */
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';

/**
 * Si no entran todas, el segmento se corre de costado: el borde por donde siguen se desvanece y la elegida queda a la vista.
 * Sin eso, en el teléfono, una quinta sesión no se sabe que está.
 */
export function useLoQueSigue<E extends HTMLElement>(elegida: string, opciones: string) {
  const ref = useRef<E>(null);
  const [sigue, setSigue] = useState<'antes' | 'despues' | 'ambos'>();
  useLayoutEffect(() => {
    const caja = ref.current;
    if (!caja) return;
    const mirar = () => {
      const antes = caja.scrollLeft > 1;
      const despues = caja.scrollWidth - caja.clientWidth - caja.scrollLeft > 1;
      setSigue(antes && despues ? 'ambos' : antes ? 'antes' : despues ? 'despues' : undefined);
    };
    mirar();
    const observador = new ResizeObserver(mirar);
    observador.observe(caja);
    caja.addEventListener('scroll', mirar, { passive: true });
    return () => {
      observador.disconnect();
      caja.removeEventListener('scroll', mirar);
    };
  }, [opciones]);
  useLayoutEffect(() => {
    const caja = ref.current;
    const una = caja?.querySelector('[aria-current], :has(:checked)');
    if (!caja || !una || caja.scrollWidth <= caja.clientWidth) return;
    const [de, a] = [una.getBoundingClientRect(), caja.getBoundingClientRect()];
    caja.scrollLeft += de.left - a.left - (a.width - de.width) / 2;
  }, [elegida, opciones]);
  return { ref, 'data-sigue': sigue };
}

export interface OpcionDelSegmento<V extends string> {
  /** El nombre entero, si a la vista va abreviado. */
  readonly dicho?: string;
  readonly valor: V;
  readonly texto: string;
  /** Cuántas hay de esa: se lee al lado, más tenue. */
  readonly cuantas?: number | null;
  /** Hay más de las que se leyeron: «100+». */
  readonly alMenos?: boolean;
  /** Un dato corto al lado, más tenue: los días de una sesión. */
  readonly detalle?: string | null;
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
  /** `null`: todavía no se eligió ninguna, y tocar cualquiera la elige. */
  valor: V | null;
  opciones: readonly OpcionDelSegmento<V>[];
  alElegir: (v: V) => void;
  className?: string;
}) {
  const id = useId();
  const sigue = useLoQueSigue<HTMLFieldSetElement>(valor ?? '', opciones.map((o) => `${o.texto} ${o.cuantas ?? ''} ${o.detalle ?? ''}`).join('|'));
  return (
    <fieldset {...sigue} className={`be-segmento ${className}`}>
      <legend className="visualmente-oculto">{etiqueta}</legend>
      {opciones.map((o) => (
        <label key={o.valor} className="be-segmento__opcion">
          <input type="radio" name={id} value={o.valor} checked={o.valor === valor} aria-label={o.dicho} onChange={() => alElegir(o.valor)} />
          {o.icono}
          {o.texto}
          {typeof o.cuantas === 'number' ? (
            <small>
              {o.cuantas}
              {o.alMenos ? (
                <>
                  <span aria-hidden="true">+</span>
                  <span className="visualmente-oculto"> o más</span>
                </>
              ) : null}
            </small>
          ) : null}
          {o.detalle ? <small>{o.detalle}</small> : null}
        </label>
      ))}
    </fieldset>
  );
}

export function SegmentoDePaginas({ etiqueta, paginas, actual }: { etiqueta: string; paginas: readonly { readonly href: string; readonly texto: string }[]; actual: string }) {
  const sigue = useLoQueSigue<HTMLElement>(actual, paginas.map((p) => p.texto).join('|'));
  return (
    <nav {...sigue} className="be-segmento" aria-label={etiqueta}>
      {paginas.map((p) => (
        <Enlace key={p.href} href={p.href} className="be-segmento__opcion" aria-current={p.href === actual ? 'page' : undefined}>
          {p.texto}
        </Enlace>
      ))}
    </nav>
  );
}
