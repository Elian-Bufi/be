'use client';

/**
 * Lo que acaba de quedar, dicho una vez arriba de lo que está abierto: «Quedó en los tuyos», «Se corrigió: es la versión 2». Lo que se
 * cambió puede estar más abajo: se corre hasta que se vea. Va siempre en la página, vacía si no hay nada, para que el lector de
 * pantalla la diga al llegar.
 */
import { useEffect, useRef } from 'react';

export function Novedad({ dice }: { dice: string | null }) {
  const renglon = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (dice) renglon.current?.scrollIntoView({ block: 'nearest' });
  }, [dice]);
  return (
    <p ref={renglon} className="be-abierto__novedad" role="status">
      {dice}
    </p>
  );
}
