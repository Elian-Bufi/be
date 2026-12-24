'use client';

/**
 * Lo que puede ser más ancho que la pantalla y se corre de costado: una planilla, una pista. Si de verdad sobra, también se
 * corre con el teclado —entra en el recorrido del Tab y dice qué es—; si entra entero, no agrega un paso de más.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function Corre({ nombre, children }: { /** Qué es, para el lector de pantalla. */ nombre: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [sobra, setSobra] = useState(false);
  useLayoutEffect(() => {
    const caja = ref.current;
    if (!caja) return;
    const mirar = () => setSobra(caja.scrollWidth > caja.clientWidth + 1);
    mirar();
    const observador = new ResizeObserver(mirar);
    observador.observe(caja);
    // Lo de adentro puede cambiar de ancho sin que cambie la caja: al llegar una foto, o al pasar a otra sesión.
    for (const hijo of caja.children) observador.observe(hijo);
    return () => observador.disconnect();
  }, []);
  return (
    <div ref={ref} className="be-corre" {...(sobra ? { tabIndex: 0, role: 'region', 'aria-label': nombre } : {})}>
      {children}
    </div>
  );
}
