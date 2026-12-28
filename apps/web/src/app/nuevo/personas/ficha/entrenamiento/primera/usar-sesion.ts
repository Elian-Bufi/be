'use client';

/**
 * La primera sesión de cada persona, en la memoria de la pestaña: cerrar la ventana no la pierde, y se sigue después. No se guarda en el
 * navegador (DL-148, D-5); por eso, con algo anotado sin registrar, el navegador avisa antes de cerrar o recargar la pestaña.
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../../../../lib/al-salir-de-la-sesion';
import { hayAlgoAnotado, type Sesion } from './sesion';

const sesiones = new Map<string, Sesion>();
const quienesMiran = new Set<() => void>();
const frenar = (e: BeforeUnloadEvent): void => e.preventDefault();
let frenando = false;

function cambio(): void {
  const hay = [...sesiones.values()].some(hayAlgoAnotado);
  if (hay !== frenando) {
    if (hay) window.addEventListener('beforeunload', frenar);
    else window.removeEventListener('beforeunload', frenar);
    frenando = hay;
  }
  for (const avisar of quienesMiran) avisar();
}
alSalirDeLaSesion(() => {
  sesiones.clear();
  cambio();
});

const mirar = (avisar: () => void) => {
  quienesMiran.add(avisar);
  return () => void quienesMiran.delete(avisar);
};

/** La de esa persona, si hay una empezada, y cómo dejarla. Con `null` se olvida. */
export function useLaSesion(id: string): readonly [Sesion | null, (s: Sesion | null) => void] {
  const sesion = useSyncExternalStore(
    mirar,
    () => sesiones.get(id) ?? null,
    () => null,
  );
  const dejar = useCallback(
    (s: Sesion | null) => {
      if (s) sesiones.set(id, s);
      else sesiones.delete(id);
      cambio();
    },
    [id],
  );
  return [sesion, dejar];
}

const lasEmpezadas = (): string => [...sesiones].flatMap(([id, s]) => (hayAlgoAnotado(s) ? [id] : [])).join(' ');
/** De quiénes quedó una empezada, sin registrar. */
export function useLasEmpezadas(): ReadonlySet<string> {
  const cuales = useSyncExternalStore(mirar, lasEmpezadas, () => '');
  return useMemo(() => new Set(cuales.split(' ')), [cuales]);
}
