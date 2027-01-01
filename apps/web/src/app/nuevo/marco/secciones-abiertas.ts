'use client';

/**
 * En un teléfono, las secciones van detrás de un botón y se abren encima de la página, sin correrla: lo que se toca debajo es lo que se ve.
 * Se guardan al elegir una (también la de la página en la que ya se está), al tocar afuera, al salir con el teclado y con Escape, que deja
 * el foco en el botón. La usan las dos barras: la del espacio profesional y la de Administración.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';

type Documento = Pick<Document, 'addEventListener' | 'removeEventListener' | 'querySelector'>;

/** Con una ventana abierta encima (Buscar), el Escape es de ella. */
const esDeUnaVentana = (documento: Documento) => documento.querySelector('dialog[open]') !== null;

/** Atiende lo que cierra el menú mientras está abierto; lo que devuelve deja de atender. */
export function atenderElCierre(documento: Documento, { barra, boton, cerrar }: { barra: () => Pick<Node, 'contains'> | null; boton: () => Pick<HTMLElement, 'focus'> | null; cerrar: () => void }): () => void {
  const adentro = (e: Event) => barra()?.contains(e.target as Node | null) ?? false;
  const alSalir = (e: Event) => {
    if (!adentro(e)) cerrar();
  };
  const alElegir = (e: Event) => {
    if (!adentro(e) || !(e.target as Element).closest('a[href]')) return;
    cerrar();
    boton()?.focus();
  };
  const alTeclear = (e: KeyboardEvent) => {
    // El Escape que ya cerró otra cosa («Tu cuenta») no cierra además el menú.
    if (e.key !== 'Escape' || e.defaultPrevented || esDeUnaVentana(documento)) return;
    cerrar();
    boton()?.focus();
  };
  documento.addEventListener('pointerdown', alSalir);
  documento.addEventListener('focusin', alSalir);
  documento.addEventListener('click', alElegir);
  documento.addEventListener('keydown', alTeclear);
  return () => {
    documento.removeEventListener('pointerdown', alSalir);
    documento.removeEventListener('focusin', alSalir);
    documento.removeEventListener('click', alElegir);
    documento.removeEventListener('keydown', alTeclear);
  };
}

/** El Escape de un panel que vive adentro del menú: se atiende antes que el del menú, y queda dicho que ya se usó. */
export function atenderElEscape(documento: Documento, cerrar: () => void): () => void {
  const alTeclear = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || esDeUnaVentana(documento)) return;
    e.preventDefault();
    cerrar();
  };
  documento.addEventListener('keydown', alTeclear, true);
  return () => documento.removeEventListener('keydown', alTeclear, true);
}

export function useSeccionesAbiertas(ruta: string): { barra: RefObject<HTMLElement | null>; boton: RefObject<HTMLButtonElement | null>; abiertas: boolean; alternar: () => void } {
  const barra = useRef<HTMLElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [abiertas, setAbiertas] = useState(false);
  useEffect(() => setAbiertas(false), [ruta]);
  useEffect(() => (abiertas ? atenderElCierre(document, { barra: () => barra.current, boton: () => boton.current, cerrar: () => setAbiertas(false) }) : undefined), [abiertas]);
  return { barra, boton, abiertas, alternar: () => setAbiertas((a) => !a) };
}
