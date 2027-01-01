'use client';

/**
 * En un teléfono, las secciones van detrás de un botón. Se vuelven a guardar al llegar a otra página, al tocar afuera y con Escape, que
 * deja el foco en el botón. La usan las dos barras: la del espacio profesional y la de Administración.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';

export function useSeccionesAbiertas(ruta: string): { barra: RefObject<HTMLElement | null>; boton: RefObject<HTMLButtonElement | null>; abiertas: boolean; alternar: () => void } {
  const barra = useRef<HTMLElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [abiertas, setAbiertas] = useState(false);
  useEffect(() => setAbiertas(false), [ruta]);
  useEffect(() => {
    if (!abiertas) return;
    const alTocar = (e: PointerEvent) => {
      if (e.target instanceof Node && !barra.current?.contains(e.target)) setAbiertas(false);
    };
    const alTeclear = (e: KeyboardEvent) => {
      // Con una ventana abierta encima (Buscar), el Escape es de ella.
      if (e.key !== 'Escape' || e.defaultPrevented || !barra.current?.contains(document.activeElement)) return;
      setAbiertas(false);
      boton.current?.focus();
    };
    document.addEventListener('pointerdown', alTocar);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('pointerdown', alTocar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [abiertas]);
  return { barra, boton, abiertas, alternar: () => setAbiertas((a) => !a) };
}
