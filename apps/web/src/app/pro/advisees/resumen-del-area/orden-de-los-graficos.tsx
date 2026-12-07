'use client';

/**
 * «Subir» y «Bajar» un gráfico elegido para la revisión (pedido del 2026-12-04): el orden en que se eligen es el orden en
 * que la revisión los muestra, y el primero se ve abierto. Lo usan la bandeja del Resumen del área y el formulario de la
 * revisión.
 *
 * Con el teclado: son dos botones con su nombre entero para el lector de pantalla («Subir «Semana a semana»»). Al mover, el
 * foco sigue al gráfico (vuelve al mismo botón en su lugar nuevo; si ese botón queda apagado en un borde, al otro), y la
 * región de estado dice dónde quedó: «Semana a semana: lugar 2 de 5». En un borde, el botón que no puede mover está apagado.
 */
import { useState } from 'react';
import { Icono } from '../../../../components/icono';

/** Una clave de gráfico (con «|» y «:») como parte de un `id` de la página. */
export const idDeLaClave = (clave: string): string => clave.replace(/[^a-zA-Z0-9_-]/g, '-');

/** Lo que dice la región de estado al mover: dónde quedó el gráfico. */
export const lugarEnPalabras = (nombre: string, lugar: number, total: number): string => `${nombre}: lugar ${lugar} de ${total}`;

/** La región de estado que anuncia el lugar nuevo, y la función para anunciarlo. */
export function useAnuncioDelOrden(): { readonly anuncio: string; readonly anunciar: (texto: string) => void } {
  const [anuncio, setAnuncio] = useState('');
  return { anuncio, anunciar: setAnuncio };
}

export function BotonesDeOrden({
  idBase,
  nombre,
  indice,
  total,
  onMover,
  anunciar,
}: {
  /** Una base estable del gráfico (no de su lugar): el foco lo sigue al moverlo. */
  idBase: string;
  nombre: string;
  indice: number;
  total: number;
  onMover: (paso: -1 | 1) => void;
  anunciar: (texto: string) => void;
}) {
  if (total < 2) return null;
  const mover = (paso: -1 | 1) => {
    const nuevo = indice + paso;
    onMover(paso);
    anunciar(lugarEnPalabras(nombre, nuevo + 1, total));
    // El foco sigue al gráfico: el mismo botón en su lugar nuevo o, si quedó en un borde, el otro.
    const queda = paso === -1 ? (nuevo === 0 ? 'bajar' : 'subir') : nuevo === total - 1 ? 'subir' : 'bajar';
    window.setTimeout(() => document.getElementById(`${idBase}-${queda}`)?.focus(), 0);
  };
  return (
    <span className="orden-del-grafico" role="group" aria-label={`Orden de «${nombre}»`}>
      <button type="button" id={`${idBase}-subir`} className="orden-del-grafico__boton" disabled={indice === 0} onClick={() => mover(-1)} data-subir-el-grafico>
        <Icono nombre="arriba" tamano={15} />
        <span className="visualmente-oculto">Subir «{nombre}»</span>
      </button>
      <button type="button" id={`${idBase}-bajar`} className="orden-del-grafico__boton" disabled={indice === total - 1} onClick={() => mover(1)} data-bajar-el-grafico>
        <Icono nombre="abajo" tamano={15} />
        <span className="visualmente-oculto">Bajar «{nombre}»</span>
      </button>
    </span>
  );
}
