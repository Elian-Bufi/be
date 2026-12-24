/**
 * Los dibujos que la familia de íconos de BE no tiene (`@be/domain`, `iconos.ts`) y que la versión nueva usa: la estrella
 * de una favorita, la barra que se achica, las dos cosas una al lado de la otra y la flecha de quién tiene más. Mismo lienzo
 * de 24 y mismo trazo, salvo la flecha, que va llena: es una marca al lado de un número. Siempre van con un nombre escrito
 * al lado o en el botón: para el lector de pantalla no existen.
 */
import { GROSOR_DE_ICONO } from '@be/domain';
import type { ReactNode } from 'react';

function Dibujo({ tamano, children }: { tamano: number; children: ReactNode }) {
  return (
    <svg className="icono" width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={GROSOR_DE_ICONO} strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Estrella({ tamano = 20 }: { tamano?: number }) {
  return (
    <Dibujo tamano={tamano}>
      <path d="M12 3.6l2.55 5.2 5.7.82-4.13 4.03.98 5.7L12 16.66l-5.1 2.69.98-5.7L3.75 9.62l5.7-.82z" />
    </Dibujo>
  );
}

export function BarraLateral({ tamano = 20 }: { tamano?: number }) {
  return (
    <Dibujo tamano={tamano}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M9.5 4.5v15" />
    </Dibujo>
  );
}

export function FlechaLlena({ tamano = 11 }: { tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 12 12" fill="currentColor" focusable="false" aria-hidden="true">
      <path d="M6 1l4.8 6.6H7.7V11H4.3V7.6H1.2z" />
    </svg>
  );
}

export function LadoALado({ tamano = 20 }: { tamano?: number }) {
  return (
    <Dibujo tamano={tamano}>
      <rect x="3.5" y="5" width="7" height="14" rx="2" />
      <rect x="13.5" y="5" width="7" height="14" rx="2" />
    </Dibujo>
  );
}
