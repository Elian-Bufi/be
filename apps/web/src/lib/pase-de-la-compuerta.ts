'use client';

/**
 * La sesión que ya pasó una compuerta («Antes de seguir», el segundo factor): esta pestaña no vuelve a preguntar por ella.
 * Vive en la memoria de la pestaña, como la sesión; otra sesión (otro token) pregunta de nuevo.
 *
 * **Avisa cuando cambia, y hace falta.** Al ir de una parte del sitio a otra (de «Tu cuenta» al espacio profesional), la
 * compuerta que se va y la que llega conviven un instante. Si la respuesta le llega a la que se va cuando la otra ya se
 * dibujó, la que llega encuentra la sesión anotada y no pregunta: sin este aviso nadie la volvía a dibujar, y quedaba en
 * «Cargando…» hasta recargar la página (2026-12-24).
 */
import { useSyncExternalStore } from 'react';

export interface Pase {
  /** El token de la sesión que ya pasó, o `null`. */
  readonly leer: () => string | null;
  readonly poner: (token: string | null) => void;
  readonly suscribir: (avisar: () => void) => () => void;
}

export function crearPase(): Pase {
  let laQuePaso: string | null = null;
  const oyentes = new Set<() => void>();
  return {
    leer: () => laQuePaso,
    poner(token) {
      if (token === laQuePaso) return;
      laQuePaso = token;
      for (const avisar of [...oyentes]) avisar();
    },
    suscribir(avisar) {
      oyentes.add(avisar);
      return () => {
        oyentes.delete(avisar);
      };
    },
  };
}

/** Lo que dice el pase, para dibujar: si cambia, se vuelve a dibujar. */
export function usePase(pase: Pase): string | null {
  return useSyncExternalStore(pase.suscribir, pase.leer, () => null);
}
