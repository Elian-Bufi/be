'use client';

/**
 * En qué pantalla se estaba antes de venir a Tu cuenta o a la Ayuda: al avisar un problema se puede mandar con el aviso. La anota la
 * barra cada vez que cambia la página (`marco/tu-cuenta.tsx`). Es solo la dirección, sin lo que lleva después del signo de pregunta:
 * no dice de quién era la ficha. Vive en la pestaña y se olvida al cerrar la sesión.
 */
import { useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';

/** Desde acá se avisa: no son donde pasó algo. */
const DESDE_DONDE_SE_AVISA = ['/nuevo/cuenta', '/nuevo/ayuda'];

let pantalla: string | null = null;
const oyentes = new Set<() => void>();
const poner = (nueva: string | null) => {
  if (nueva === pantalla) return;
  pantalla = nueva;
  for (const o of oyentes) o();
};
alSalirDeLaSesion(() => poner(null));

export function anotarLaPantalla(ruta: string | null): void {
  const limpia = ruta?.replace(/\/+$/, '');
  if (limpia && !DESDE_DONDE_SE_AVISA.includes(limpia)) poner(limpia);
}

const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};

/** `null`: se entró directo acá. */
export const useDondeEstabas = (): string | null =>
  useSyncExternalStore(
    suscribir,
    () => pantalla,
    () => null,
  );
