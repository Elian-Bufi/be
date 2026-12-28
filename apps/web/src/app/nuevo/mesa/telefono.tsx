'use client';

/**
 * El teléfono de la persona, dibujado: en las dos mesas, lo que se está armando como lo va a leer. Es una vista, no se toca nada de ella;
 * lo que no entra se corre adentro.
 */
import type { ReactNode } from 'react';
import './telefono.css';

export function SuTelefono({ dice, arriba, titulo, bajada = null, children }: { /** Qué se ve, para el lector de pantalla. */ dice: string; arriba: string; titulo: string; bajada?: ReactNode; children: ReactNode }) {
  return (
    <section className="be-telefono" aria-label={dice} tabIndex={0}>
      <p className="be-telefono__arriba">{arriba}</p>
      <h3>{titulo}</h3>
      {bajada ? <p className="be-telefono__bajada">{bajada}</p> : null}
      {children}
    </section>
  );
}

/** Al costado, qué se elige mirar; al lado, el teléfono. */
export function ConSuTelefono({ children, telefono }: { children: ReactNode; telefono: ReactNode }) {
  return (
    <div className="be-recibe">
      <div className="be-recibe__que">{children}</div>
      {telefono}
    </div>
  );
}
