'use client';

/**
 * El lugar donde se dibuja un gráfico del seguimiento. Se recorre con el mouse, con el dedo o con las flechas, y siempre hay un punto
 * elegido: el que se lee al lado. Para el lector de pantalla es un control deslizante que dice cada valor.
 */
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { useMedida } from '../piezas/usar-medida';

export interface Caja {
  readonly w: number;
  readonly h: number;
  readonly rem: number;
}
export function Grafico({ etiqueta, cuantos, cual, dice, alMover, xDe, clase = '', children }: { etiqueta: string; cuantos: number; cual: number; /** Lo que se lee del punto elegido. */ dice: string; alMover: (i: number) => void; /** Dónde cae cada punto, en píxeles. */ xDe: (i: number, caja: Caja) => number; clase?: string; children: (caja: Caja) => ReactNode }) {
  const [ref, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const caja = { w, h, rem };
  const alPunto = (e: PointerEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let mejor = 0;
    for (let i = 1; i < cuantos; i++) if (Math.abs(xDe(i, caja) - x) < Math.abs(xDe(mejor, caja) - x)) mejor = i;
    if (mejor !== cual) alMover(mejor);
  };
  const conTeclas = (e: KeyboardEvent<HTMLDivElement>) => {
    const salto = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 8, PageDown: -8, Home: -cuantos, End: cuantos } as Readonly<Record<string, number>>)[e.key];
    if (salto === undefined) return;
    e.preventDefault();
    alMover(Math.min(cuantos - 1, Math.max(0, cual + salto)));
  };
  return (
    <div
      ref={ref}
      className={`be-seguir__grafico ${clase}`}
      role="slider"
      tabIndex={0}
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, cuantos - 1)}
      aria-valuenow={cual}
      aria-valuetext={dice}
      onPointerDown={alPunto}
      onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons ? alPunto(e) : undefined)}
      onKeyDown={conTeclas}
    >
      {w > 0 && h > 0 ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {children(caja)}
        </svg>
      ) : null}
    </div>
  );
}

/** El punto que avanza, con su brillo. */
export const Punto = ({ x, y, hueco = false }: { x: number; y: number; hueco?: boolean }) => (
  <g className="be-seguir__punto" data-hueco={hueco ? '' : undefined} style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}>
    <circle r="11" />
    <circle r="5" />
  </g>
);
