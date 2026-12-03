/**
 * Crítica de Dirección del 2026-12-03 (0.36, A): **la ayuda de cada pantalla va en la cabecera**. Los desplegables «Cómo
 * ver tu evolución», «Cómo registrar una comida» y los demás «Cómo…» ocupaban un renglón arriba del contenido. Ahora la
 * pantalla registra su ayuda con `useAyudaDeLaPantalla` y la cabecera muestra un (?) al lado de la campana, con el mismo
 * estilo, que la abre en una hoja (`HojaDeAyuda`, en ui.tsx). Si la pantalla no tiene ayuda, no hay (?).
 *
 * Una pila: la última pantalla (o pieza) montada que registró una ayuda es la que se ve; al desmontarse, vuelve la de
 * abajo. El contenido se lee en el momento de abrir la hoja (`leer`), así lo que cambia con la pantalla (la notación del
 * esfuerzo, la comida) está al día sin volver a registrar.
 */
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import type { PasoDeAyuda } from './ayuda-por-pasos';

export interface AyudaDeLaPantalla {
  readonly titulo: string;
  readonly pasos: readonly PasoDeAyuda[];
  /** Lo que explicaba de más, plegado debajo de los pasos («Más detalle»). */
  readonly detalle?: ReactNode;
}

interface Registrada {
  readonly id: number;
  readonly leer: () => AyudaDeLaPantalla | null;
}

const pila: Registrada[] = [];
const oyentes = new Set<() => void>();
let version = 0;
let contador = 0;

function avisar(): void {
  version += 1;
  for (const oyente of oyentes) oyente();
}

/** Registra una ayuda y devuelve cómo quitarla. Puro: lo usa el hook y lo prueban sin React. */
export function registrarAyuda(leer: () => AyudaDeLaPantalla | null): () => void {
  const id = ++contador;
  pila.push({ id, leer });
  avisar();
  return () => {
    const i = pila.findIndex((x) => x.id === id);
    if (i >= 0) pila.splice(i, 1);
    avisar();
  };
}

/** La ayuda que se ve: la de la última registrada que tenga una. `null` si ninguna. */
export function ayudaVigente(): AyudaDeLaPantalla | null {
  for (let i = pila.length - 1; i >= 0; i--) {
    const a = pila[i]!.leer();
    if (a) return a;
  }
  return null;
}

export function suscribirseALaAyuda(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

/** La clave de una ayuda: si cambia el título o los pasos, se vuelve a registrar. */
const claveDe = (a: AyudaDeLaPantalla | null): string | null => (a ? `${a.titulo}\u0000${a.pasos.map((p) => `${p.titulo}\u0001${p.texto}`).join('\u0000')}` : null);

/** Una pantalla registra su ayuda mientras está montada. `null`: no tiene (o no en este momento). */
export function useAyudaDeLaPantalla(ayuda: AyudaDeLaPantalla | null): void {
  const actual = useRef(ayuda);
  actual.current = ayuda;
  const clave = claveDe(ayuda);
  useEffect(() => {
    if (clave === null) return;
    return registrarAyuda(() => actual.current);
  }, [clave]);
}

/** Para la cabecera: la ayuda de la pantalla donde está la persona. */
export function useAyudaVigente(): AyudaDeLaPantalla | null {
  useSyncExternalStore(suscribirseALaAyuda, () => version);
  return ayudaVigente();
}

/**
 * El (?) de la cabecera, para que la guía de la primera vez (`guia-de-la-primera-vez.tsx`) lo señale en su último paso.
 * La cabecera lo registra al dibujarlo y lo suelta al quitarlo.
 */
interface Medible {
  measureInWindow(alMedir: (x: number, y: number, ancho: number, alto: number) => void): void;
}
let botonDeAyuda: Medible | null = null;
export function registrarElBotonDeAyuda(boton: Medible | null): void {
  botonDeAyuda = boton;
}
/** Dónde está el (?) en la ventana; `null` si la pantalla no tiene ayuda. */
export function medirElBotonDeAyuda(): Promise<{ x: number; y: number; ancho: number; alto: number } | null> {
  const boton = botonDeAyuda;
  if (!boton) return Promise.resolve(null);
  return new Promise((resolver) => boton.measureInWindow((x, y, ancho, alto) => resolver(ancho > 0 ? { x, y, ancho, alto } : null)));
}

/**
 * Lo mismo, como pieza: reemplaza a `<AyudaPorPasos>` donde estaba, sin dibujar nada. Los hijos son «Más detalle».
 */
export function AyudaEnLaCabecera({ titulo, pasos, children }: { titulo: string; pasos: readonly PasoDeAyuda[]; children?: ReactNode }): null {
  useAyudaDeLaPantalla({ titulo, pasos, ...(children ? { detalle: children } : {}) });
  return null;
}
