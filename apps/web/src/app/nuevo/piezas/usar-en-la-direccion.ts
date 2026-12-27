'use client';

/**
 * Una lista con lo que se mira en la dirección: los filtros y, si hay uno abierto en el cajón, cuál (`?equipo=barra&ejercicio=…`).
 * - **Cada cambio parte de lo último que se pidió,** aunque la pantalla todavía no lo muestre: dos seguidos no se pisan.
 * - **Abrir uno suma una parada en el historial:** «atrás» lo cierra, como en cualquier página. Pasar de uno a otro sin cerrar el cajón
 *   no suma ninguna. Cerrar uno que se abrió desde acá es volver: el historial queda como estaba.
 * - **Al abrir se puede cambiar algo más** (`cambio`): cuál de sus partes se mira adentro. Va todo en la misma parada.
 */
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../lib/direccion';
import { volverEnElHistorial } from './usar-atras';

/** Cómo lee y escribe su dirección una lista. Va afuera del componente: tiene que ser siempre el mismo. */
export interface EnLaDireccion<F> {
  /** El nombre del que está abierto: `ejercicio`. */
  readonly parametro: string;
  readonly leer: (p: { readonly get: (nombre: string) => string | null }) => F;
  readonly href: (filtros: F, abierto: string | null) => string;
}

export function useEnLaDireccion<F>(como: EnLaDireccion<F>, parametros: ReadonlyURLSearchParams) {
  const filtros = useMemo(() => como.leer(parametros), [como, parametros]);
  const abierto = parametros.get(como.parametro);
  const seAbrioDesdeAca = useRef(false);
  useEffect(() => {
    if (!abierto) seAbrioDesdeAca.current = false;
  }, [abierto]);
  const abrir = useCallback(
    (id: string, cambio: (f: F) => F = (f) => f) => {
      const ahora = loQueDiceLaDireccion();
      const habiaUno = ahora.has(como.parametro);
      if (!habiaUno) seAbrioDesdeAca.current = true;
      cambiarLaDireccion(como.href(cambio(como.leer(ahora)), id), { agregarAlHistorial: !habiaUno });
    },
    [como],
  );
  const filtrar = useCallback((cambio: (f: F) => F) => cambiarLaDireccion(como.href(cambio(como.leer(loQueDiceLaDireccion())), null)), [como]);
  const cerrar = useCallback(() => {
    if (!seAbrioDesdeAca.current) return filtrar((f) => f);
    // Una sola vez: con un doble clic en la cruz, el segundo se iría de la página.
    seAbrioDesdeAca.current = false;
    volverEnElHistorial();
  }, [filtrar]);
  return { filtros, abierto, abrir, filtrar, cerrar };
}
