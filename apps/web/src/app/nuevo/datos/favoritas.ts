'use client';

/**
 * Las plantillas y las recetas que el profesional marcó con la estrella. Por ahora viven en este navegador y la pantalla lo
 * dice: para que lo sigan a otra computadora hace falta un lugar en la cuenta (una tabla nueva, por profesional), que espera el
 * sí de Dirección. Se guardan solo identificadores, por cuenta: dos profesionales que usan la misma computadora no se pisan.
 * Cada clave dice de qué es: `t` y `c`, una plantilla propia; `be`, una de BE; `r`, una receta.
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react';

const claveDe = (identidadId: string): string => `be-favoritas|${identidadId}`;
/** Más que esto no es una lista de favoritas, y el navegador tiene poco lugar. */
const COMO_MAXIMO = 200;

const oyentes = new Set<() => void>();
function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  // Otra pestaña que marca una también cuenta.
  window.addEventListener('storage', oyente);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener('storage', oyente);
  };
}

function leer(identidadId: string | null): string {
  if (!identidadId) return '';
  try {
    return window.localStorage.getItem(claveDe(identidadId)) ?? '';
  } catch {
    return '';
  }
}

/** Lo guardado, con la forma que se espera; cualquier otra cosa es una lista vacía. */
export function favoritasGuardadas(texto: string): string[] {
  try {
    const v: unknown = JSON.parse(texto || '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^(t|be|c|r):[A-Za-z0-9-]{1,80}$/.test(x)).slice(0, COMO_MAXIMO) : [];
  } catch {
    return [];
  }
}

export function useFavoritas(identidadId: string | null): { readonly favoritas: ReadonlySet<string>; readonly alternar: (clave: string) => void } {
  const texto = useSyncExternalStore(
    suscribir,
    () => leer(identidadId),
    () => '',
  );
  const favoritas = useMemo(() => new Set(favoritasGuardadas(texto)), [texto]);
  const alternar = useCallback(
    (clave: string) => {
      if (!identidadId) return;
      const antes = favoritasGuardadas(leer(identidadId));
      const ahora = antes.includes(clave) ? antes.filter((x) => x !== clave) : [clave, ...antes].slice(0, COMO_MAXIMO);
      try {
        window.localStorage.setItem(claveDe(identidadId), JSON.stringify(ahora));
      } catch {
        // Sin almacenamiento no hay dónde recordarla: la estrella no cambia.
      }
      for (const o of [...oyentes]) o();
    },
    [identidadId],
  );
  return { favoritas, alternar };
}
