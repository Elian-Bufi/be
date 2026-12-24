'use client';

/**
 * Al sacar algo de una lista desaparece el botón que se tocó, y el foco del teclado se perdería al comienzo de la página. Acá
 * sigue en lo que quedó en su lugar —o en lo último, si era el final— y, si no quedó nada, en el título de su sección.
 */
import { useEffect, useRef, useState } from 'react';

/** `seccion` va en la sección; cada elemento de la lista lleva `data-seguir` en el botón al que tiene que ir el foco, y el título, `tabIndex={-1}`. */
export function useSeguirEnLaLista() {
  const seccion = useRef<HTMLElement>(null);
  const [lugar, seguirEn] = useState<number | null>(null);
  useEffect(() => {
    if (lugar === null) return;
    const quedan = seccion.current?.querySelectorAll<HTMLElement>('[data-seguir]') ?? [];
    (quedan[Math.min(lugar, quedan.length - 1)] ?? seccion.current?.querySelector<HTMLElement>('h2'))?.focus();
    seguirEn(null);
  }, [lugar]);
  return { seccion, seguirEn };
}
