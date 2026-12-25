'use client';

/**
 * De una lista, el que se está mirando: por el que se pasa con el mouse o al que llegó el teclado. Al salir de uno espera un
 * momento: si se entra en otro, lo que se enciende al lado (el cuerpo, el mapa) cambia una sola vez y no parpadea.
 *
 * `hay`: los que siguen en la lista, si puede cambiar mientras se la mira. Del que deja de estar —se escribió en el buscador, se
 * lo sacó de los favoritos— el navegador no avisa que se salió: se lo suelta igual.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const PARA_VOLVER = 120;

export function useMirado(hay: ReadonlySet<string> | null = null): { readonly mirado: string | null; readonly mirar: (id: string | null) => void } {
  const [mirado, setMirado] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mirar = useCallback((id: string | null) => {
    clearTimeout(espera.current);
    if (id) setMirado(id);
    else espera.current = setTimeout(() => setMirado(null), PARA_VOLVER);
  }, []);
  useEffect(() => () => clearTimeout(espera.current), []);
  const seFue = mirado !== null && hay !== null && !hay.has(mirado);
  useEffect(() => {
    if (seFue) mirar(null);
  }, [seFue, mirar]);
  return { mirado: seFue ? null : mirado, mirar };
}
