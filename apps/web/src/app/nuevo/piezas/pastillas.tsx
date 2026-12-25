'use client';

/**
 * Pastillas para elegir una o varias cosas tocándolas; una elegida se suelta tocándola otra vez. Son las que acompañan al cuerpo
 * que se toca, con cuántos ejercicios tiene cada músculo, y también las de clasificar un ejercicio.
 *
 * Donde van en una sola fila que se corre (los músculos, en un teléfono), la última elegida queda a la vista: se la puede haber
 * tocado en el cuerpo.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { siNoEspera } from './si-no-espera';

export interface Pastilla<V extends string = string> {
  readonly valor: V;
  readonly texto: string;
  readonly icono?: ReactNode;
  /** Lo que va después, más suave: cuántos son, o qué papel tiene. */
  readonly dice?: string;
  /** Lo que completa a `dice` para quien no ve la pantalla: «ejercicios». */
  readonly deQue?: string;
  /** No lleva a ningún lado: se ve apagada y tocarla no hace nada. */
  readonly apagada?: boolean;
  /** Con borde punteado: algo que falta. */
  readonly falta?: boolean;
  /** Para que se corresponda con lo que se ve encendido en el cuerpo. */
  readonly encendida?: 'principal' | 'acompana' | 'no';
}

export function Pastillas<V extends string>({
  etiqueta,
  aLaVista = false,
  ayuda,
  opciones,
  elegidas,
  alTocar,
  alSenalar,
  senalada = null,
  className = '',
}: {
  etiqueta: ReactNode;
  /** Si el nombre del grupo se ve arriba; si no, es solo para el lector de pantalla. */
  aLaVista?: boolean;
  ayuda?: ReactNode;
  opciones: readonly Pastilla<V>[];
  elegidas: readonly string[];
  alTocar: (valor: V) => void;
  /** Al pasar por una o llegarle el foco: el cuerpo la aclara. */
  alSenalar?: (valor: V | null) => void;
  senalada?: string | null;
  className?: string;
}) {
  const id = useId();
  const todas = useRef<HTMLDivElement>(null);
  const ultima = elegidas.at(-1);
  useEffect(() => {
    const caja = todas.current;
    if (!caja || !ultima || caja.scrollWidth <= caja.clientWidth) return;
    const [una, de] = [caja.querySelector(`[data-valor='${ultima}']`)?.getBoundingClientRect(), caja.getBoundingClientRect()];
    if (una) caja.scrollLeft += una.left - de.left - (de.width - una.width) / 2;
  }, [ultima]);
  return (
    <div className={`be-pastillas ${className}`} role="group" aria-labelledby={id} aria-describedby={ayuda ? `${id}-ayuda` : undefined}>
      <span id={id} className={aLaVista ? 'be-pastillas__etiqueta' : 'visualmente-oculto'}>
        {etiqueta}
      </span>
      {ayuda ? (
        <span id={`${id}-ayuda`} className="be-nota">
          {ayuda}
        </span>
      ) : null}
      <div ref={todas} className="be-pastillas__todas">
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            className="be-pastilla"
            data-valor={o.valor}
            data-falta={o.falta ? '' : undefined}
            data-encendida={o.encendida}
            data-senalada={senalada === o.valor ? '' : undefined}
            aria-pressed={elegidas.includes(o.valor)}
            {...siNoEspera(o.apagada ?? false, () => alTocar(o.valor))}
            {...(alSenalar ? { onPointerEnter: () => alSenalar(o.valor), onPointerLeave: () => alSenalar(null), onFocus: () => alSenalar(o.valor), onBlur: () => alSenalar(null) } : {})}
          >
            {o.icono}
            {o.texto}
            {o.dice ? (
              <small>
                {' '}
                {o.dice}
                {o.deQue ? <span className="visualmente-oculto"> {o.deQue}</span> : null}
              </small>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
