'use client';

/**
 * Mirar una parte de un dibujo: con el mouse alcanza con pasar por ella; tocarla (o Enter) la deja elegida hasta que se toca
 * otra o la misma. `tocar(clave)` va en el botón de cada parte.
 */
import { useCallback, useState, type PointerEvent } from 'react';

export function useMirar() {
  const [pasando, setPasando] = useState<string | null>(null);
  const [fijo, setFijo] = useState<string | null>(null);
  const mirado = pasando ?? fijo;
  const tocar = useCallback(
    (clave: string) => ({
      type: 'button' as const,
      'aria-pressed': fijo === clave,
      'data-mirado': mirado === clave ? '' : undefined,
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') setPasando(clave);
      },
      onPointerLeave: () => setPasando(null),
      onClick: () => {
        setPasando(null);
        setFijo((antes) => (antes === clave ? null : clave));
      },
    }),
    [fijo, mirado],
  );
  return { mirado, tocar };
}
