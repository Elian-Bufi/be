'use client';

/**
 * Los tres teléfonos de «Un ejemplo, paso a paso»: en la compu van uno al lado del otro; en la tablet y en el teléfono son
 * un carrusel que se pasa con el dedo (scroll-snap). Para que se sepa cuántos hay y cuál se ve, debajo van tres puntos
 * (solo donde hay carrusel): el del paso visible queda marcado (`aria-current`) y tocar uno lleva a su paso.
 * El carrusel también se recorre con el teclado (la lista toma el foco y se desplaza con las flechas).
 */
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';

export function CarruselDeTelefonos({ etiqueta, pasos, children }: { etiqueta: string; pasos: readonly string[]; children: ReactNode }) {
  const lista = useRef<HTMLOListElement>(null);
  const [visible, setVisible] = useState(0);

  useEffect(() => {
    const ol = lista.current;
    if (!ol) return;
    const alDesplazar = () => {
      const items = [...ol.children] as HTMLElement[];
      const izquierda = ol.getBoundingClientRect().left;
      let mejor = 0;
      items.forEach((li, i) => {
        if (Math.abs(li.getBoundingClientRect().left - izquierda) < Math.abs(items[mejor]!.getBoundingClientRect().left - izquierda)) mejor = i;
      });
      setVisible(mejor);
    };
    ol.addEventListener('scroll', alDesplazar, { passive: true });
    return () => ol.removeEventListener('scroll', alDesplazar);
  }, []);

  const ir = (i: number) => {
    const ol = lista.current;
    const li = ol?.children[i] as HTMLElement | undefined;
    if (!ol || !li) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // La lista está posicionada: el `offsetLeft` de cada paso se cuenta desde ella.
    ol.scrollTo({ left: li.offsetLeft - (parseFloat(getComputedStyle(ol).scrollPaddingLeft) || 0), behavior: quieto ? 'auto' : 'smooth' });
  };

  return (
    <>
      <ol ref={lista} className="pt-flujo" tabIndex={0} aria-label={etiqueta}>
        {Children.toArray(children)}
      </ol>
      <div className="pt-flujo__puntos">
        {pasos.map((p, i) => (
          <button key={p} type="button" aria-label={`Ver el paso ${i + 1}: ${p}`} aria-current={i === visible ? 'step' : undefined} onClick={() => ir(i)} />
        ))}
      </div>
    </>
  );
}
