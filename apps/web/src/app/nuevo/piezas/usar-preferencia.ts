'use client';

/**
 * Una preferencia de cómo ver algo, guardada en este navegador: elegir entre pocas formas, sin datos de nadie. La siguen las demás
 * pestañas. Si no hay dónde guardarla, vale mientras dure la visita.
 */
import { useCallback, useSyncExternalStore } from 'react';

const oyentes = new Set<() => void>();
const deEstaVisita = new Map<string, string>();
function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  window.addEventListener('storage', oyente);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener('storage', oyente);
  };
}
function guardada(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave) ?? deEstaVisita.get(clave) ?? null;
  } catch {
    return deEstaVisita.get(clave) ?? null;
  }
}

/** Lo que no se reconoce es como si no se hubiera elegido: vale la primera de `opciones`. */
export function usePreferencia<V extends string>(clave: string, opciones: readonly [V, ...V[]]): readonly [V, (valor: V) => void] {
  const texto = useSyncExternalStore(
    suscribir,
    () => guardada(clave),
    () => null,
  );
  const elegir = useCallback(
    (valor: V) => {
      deEstaVisita.set(clave, valor);
      try {
        window.localStorage.setItem(clave, valor);
      } catch {
        // Sin almacenamiento, vale por la visita.
      }
      for (const o of [...oyentes]) o();
    },
    [clave],
  );
  return [opciones.find((o) => o === texto) ?? opciones[0], elegir];
}
