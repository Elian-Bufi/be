'use client';

/**
 * Lo que puede ser más ancho que la pantalla y se corre de costado: una planilla, una pista. Si de verdad sobra, también se
 * corre con el teclado —entra en el recorrido del Tab y dice qué es—; si entra entero, no agrega un paso de más.
 * Con `pista`, mientras sobre se dice arriba que hay más: en el teléfono la barra no se ve, y una columna cortada al medio se lee como otro
 * número. Va arriba porque una tabla larga deja lo de abajo a más de una pantalla de donde se empieza a leer.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function Corre({ nombre, pista, children }: { /** Qué es, para el lector de pantalla. */ nombre: string; /** Qué decir arriba cuando no entra entero. */ pista?: string; children: ReactNode }) {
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
    <>
      {sobra && pista ? <p className="be-nota be-corre__pista">{pista}</p> : null}
      <div ref={ref} className="be-corre" {...(sobra ? { tabIndex: 0, role: 'region', 'aria-label': nombre } : {})}>
        {children}
      </div>
    </>
  );
}
