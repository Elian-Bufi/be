/**
 * Las capturas reales de la portada, con personas de muestra (`public/presentacion`, WebP con su tamaño real):
 * - `Marco`: una pantalla del escritorio dentro de una ventana fina, con marcas de registro en dos esquinas. Con
 *   `angosta`, en el teléfono se ve un recorte pensado para ese ancho (`<picture>`).
 * - `Lupa`: un recorte de la app, montado como una pieza oscura sobre el blanco.
 * - `Telefono`: una pantalla de la app dentro de un teléfono Android dibujado en CSS.
 * Todas se piden recién cuando se acercan a la pantalla (`loading="lazy"`): ninguna está en la primera vista.
 */
import type { ReactNode } from 'react';

interface Imagen {
  readonly archivo: string;
  readonly ancho: number;
  readonly alto: number;
  readonly descripcion: string;
}

const ruta = (archivo: string) => `/presentacion/${archivo}`;

export function Marco({
  archivo,
  ancho,
  alto,
  angosta,
  anchoAngosta,
  altoAngosta,
  descripcion,
  ruta: lugar,
  detalle,
  tono,
  pie,
  clase,
}: Imagen & {
  readonly angosta?: string;
  readonly anchoAngosta?: number;
  readonly altoAngosta?: number;
  readonly ruta: string;
  readonly detalle?: string;
  readonly tono: 'blanco' | 'azul';
  readonly pie?: ReactNode;
  readonly clase?: string;
}) {
  const imagen = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ruta(archivo)} width={ancho} height={alto} alt={descripcion} loading="lazy" decoding="async" />
  );
  return (
    <figure className="pt-figura">
      <div className={`pt-marco pt-marco--${tono}${clase ? ` ${clase}` : ''}`}>
        <div className="pt-marco__barra">
          <span className="pt-puntos" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="pt-ruta">{lugar}</span>
          {detalle ? <span>{detalle}</span> : null}
        </div>
        {angosta ? (
          <picture>
            <source media="(max-width: 640px)" srcSet={ruta(angosta)} width={anchoAngosta} height={altoAngosta} />
            {imagen}
          </picture>
        ) : (
          imagen
        )}
      </div>
      {pie ? <figcaption>{pie}</figcaption> : null}
    </figure>
  );
}

export function Lupa({ archivo, ancho, alto, descripcion, barra = false, children }: Imagen & { readonly barra?: boolean; readonly children: ReactNode }) {
  return (
    <figure className="pt-lupa">
      <div className={`pt-lupa__marco${barra ? ' pt-lupa__marco--barra' : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ruta(archivo)} width={ancho} height={alto} alt={descripcion} loading="lazy" decoding="async" />
      </div>
      <figcaption>{children}</figcaption>
    </figure>
  );
}

/** La barra de estado del teléfono dibujado: la hora, la cámara y la señal con la batería. */
function BarraDeEstado() {
  return (
    <div className="pt-tel__estado" aria-hidden="true">
      <span>10:24</span>
      <i className="pt-tel__camara" />
      <svg width="40" height="11" viewBox="0 0 40 11">
        <path d="M2 10h2V7H2zM6 10h2V5H6zM10 10h2V3h-2zM14 10h2V1h-2z" fill="currentColor" />
        <rect x="23" y="1.5" width="14" height="8" rx="2" fill="none" stroke="currentColor" />
        <rect x="25" y="3.5" width="8" height="4" rx="1" fill="currentColor" />
      </svg>
    </div>
  );
}

export function Telefono({ archivo, ancho, alto, descripcion, llena = false }: Imagen & { readonly llena?: boolean }) {
  return (
    <div className="pt-flujo__escena">
      <div className="pt-tel">
        <div className="pt-tel__pantalla">
          <BarraDeEstado />
          {llena ? null : <div className="pt-tel__velo" aria-hidden="true" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={`pt-tel__captura${llena ? ' pt-tel__captura--llena' : ''}`}
            src={ruta(archivo)}
            width={ancho}
            height={alto}
            alt={descripcion}
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </div>
  );
}
