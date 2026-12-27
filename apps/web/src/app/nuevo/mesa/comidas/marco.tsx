'use client';

/**
 * El marco de la mesa: a pantalla entera, sin la barra de BE, porque acá se viene a una sola cosa. Arriba, de quién es el plan y que
 * todavía no lo ve; abajo, siempre a la vista, si está guardado y qué sigue. La cruz y «Seguir después» son lo mismo: salir y volver
 * a esto otro día.
 */
import type { ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import './mesa-comidas.css';

export function MarcoDeLaMesa({
  titulo,
  bajada = null,
  volver,
  pie = null,
  ocupado = false,
  children,
}: {
  titulo: ReactNode;
  bajada?: string | null;
  /** A dónde lleva la cruz. */
  volver: string;
  pie?: ReactNode;
  ocupado?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="be-mesacom" aria-busy={ocupado || undefined}>
      <header className="be-mesacom__cabeza">
        <h1>{titulo}</h1>
        {bajada ? <p>{bajada}</p> : null}
        <Enlace href={volver} className="be-redondo" aria-label="Cerrar y volver a su ficha">
          <Icono nombre="cerrar" />
        </Enlace>
      </header>
      <div className="be-mesacom__cuerpo">{children}</div>
      {pie ? <footer className="be-mesacom__pie">{pie}</footer> : null}
    </div>
  );
}
