'use client';

/**
 * Un grupo de botones por el que se anda con las flechas (Inicio y Fin, a las puntas). El teclado entra una sola vez, donde se había
 * quedado: con Tab no hay que pasar por las treinta marcas de un año para llegar a lo que sigue.
 */
import { useCallback, useState, type KeyboardEvent } from 'react';

const A_DONDE: Readonly<Record<string, (en: number, cuantos: number) => number>> = {
  ArrowLeft: (en) => en - 1,
  ArrowUp: (en) => en - 1,
  ArrowRight: (en) => en + 1,
  ArrowDown: (en) => en + 1,
  Home: () => 0,
  End: (_en, cuantos) => cuantos - 1,
};

/** `ids` en el orden en que se ven. `elegido`, por donde se entra la primera vez; sin uno, por el último, que es el más nuevo. */
export function useIrYVenir(ids: readonly string[], elegido: string | null = null) {
  const [parada, setParada] = useState<string | null>(null);
  const entra = [parada, elegido].find((x) => x !== null && ids.includes(x)) ?? ids.at(-1) ?? null;
  const alTeclear = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      const mueve = A_DONDE[e.key];
      const actual = e.target instanceof HTMLElement ? ids.indexOf(e.target.dataset.marca ?? '') : -1;
      if (!mueve || actual < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const va = ids[Math.min(ids.length - 1, Math.max(0, mueve(actual, ids.length)))];
      e.currentTarget.querySelector<HTMLElement>(`[data-marca='${va}']`)?.focus();
    },
    [ids],
  );
  /** Lo que lleva cada botón. */
  const suyo = (id: string) => ({ 'data-marca': id, tabIndex: id === entra ? 0 : -1, onFocus: () => setParada(id) });
  return { alTeclear, suyo };
}
