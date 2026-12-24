'use client';

import { useEffect, useState } from 'react';

/** El mismo valor, un rato después de que dejó de cambiar: para no salir a buscar por cada letra que se escribe. */
export function usePausa<T>(valor: T, milisegundos: number): T {
  const [quieto, setQuieto] = useState(valor);
  useEffect(() => {
    const espera = setTimeout(() => setQuieto(valor), milisegundos);
    return () => clearTimeout(espera);
  }, [valor, milisegundos]);
  return quieto;
}
