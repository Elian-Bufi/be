'use client';

/** El ancho que tiene un elemento, cuánto mide un rem y el alto de la ventana, en píxeles: para lo que se dibuja con cuentas. */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface Medida {
  readonly ancho: number;
  readonly rem: number;
  readonly ventana: number;
}

export function useMedida<E extends HTMLElement>(): readonly [RefObject<E | null>, Medida] {
  const ref = useRef<E>(null);
  const [medida, setMedida] = useState<Medida>({ ancho: 0, rem: 16, ventana: 0 });
  useLayoutEffect(() => {
    const n = ref.current;
    if (!n) return;
    const medir = () => {
      const nueva = { ancho: n.clientWidth, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, ventana: window.innerHeight };
      setMedida((antes) => (antes.ancho === nueva.ancho && antes.rem === nueva.rem && antes.ventana === nueva.ventana ? antes : nueva));
    };
    medir();
    const mirar = new ResizeObserver(medir);
    mirar.observe(n);
    window.addEventListener('resize', medir);
    return () => {
      mirar.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);
  return [ref, medida];
}
