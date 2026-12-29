/**
 * Una columna de un dibujo, terminada en punta: el cuerpo suave que se apaga hacia la base y la raya donde termina (`nuevo.css`,
 * `.be-en-punta`). El color sale de `--punta`, que pone quien la usa con su clase.
 */
import { useId } from 'react';

interface Medidas {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
  readonly className?: string;
  readonly radio?: number;
  /** El dibujo se estira al lugar que hay: la raya queda pareja igual. */
  readonly estirada?: boolean;
}

export function ColumnaEnPunta({ x, y, ancho, alto, className = '', radio = 2, estirada = false, ...datos }: Medidas & { readonly [dato: `data-${string}`]: string | undefined }) {
  const id = `punta-${useId().replace(/[^\w-]/g, '')}`;
  if (!(alto > 0 && ancho > 0)) return null;
  const grosor = !estirada && ancho >= 12 ? 2.4 : 1.8;
  // Los extremos son redondos: la raya entra lo que ellos sobresalen. En una estirada, va de lado a lado.
  const aire = estirada ? 0 : Math.min(grosor / 2, ancho / 4);
  const enY = estirada ? y : y + Math.min(grosor, alto) / 2;
  return (
    <g className={`be-columna-en-punta ${className}`} {...datos}>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" />
        <stop offset="1" />
      </linearGradient>
      <rect x={x} y={y} width={ancho} height={alto} rx={estirada ? undefined : Math.min(radio, ancho / 2)} style={{ fill: `url(#${id})` }} />
      <line x1={x + aire} x2={x + ancho - aire} y1={enY} y2={enY} strokeWidth={grosor} strokeLinecap={estirada ? 'butt' : 'round'} vectorEffect={estirada ? 'non-scaling-stroke' : undefined} />
    </g>
  );
}
