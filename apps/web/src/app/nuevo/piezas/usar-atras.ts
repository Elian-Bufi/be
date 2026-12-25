'use client';

/** «Atrás» del navegador, una sola guardia para toda la pestaña (`atras.ts`). */
import { useEffect, useRef } from 'react';
import { cuidarAtras } from '../../../lib/ir-atras';
import { guardiaDeAtras } from './atras';

type Guardia = ReturnType<typeof guardiaDeAtras>;
let laDeEstaPestana: Guardia | null = null;

function laGuardia(): Guardia {
  if (laDeEstaPestana) return laDeEstaPestana;
  const conLugar = window as unknown as { readonly navigation?: { readonly currentEntry?: { readonly index: number } | null } };
  const guardia = guardiaDeAtras({ lugar: () => conLugar.navigation?.currentEntry?.index ?? null, moverse: (n) => window.history.go(n) });
  cuidarAtras(guardia.alMoverse);
  laDeEstaPestana = guardia;
  return guardia;
}

/** Mientras la ventana está abierta, «atrás» llama a `alVolver`. `null`: ya vive en la dirección, «atrás» la cierra solo. */
export function useAtras(alVolver: (() => void) | null): void {
  const ultimo = useRef(alVolver);
  useEffect(() => {
    ultimo.current = alVolver;
  });
  const hayQueCuidarla = alVolver !== null;
  useEffect(() => {
    if (!hayQueCuidarla) return undefined;
    return laGuardia().abrir(() => ultimo.current?.());
  }, [hayQueCuidarla]);
}

/**
 * Volver en el historial desde la página, sin que cuente como «atrás» de quien la usa. Lo que se ve es la misma página y se queda donde
 * está, aunque el navegador la corra hasta donde estaba en aquella parada.
 */
export function volverEnElHistorial(): void {
  const lugar: ScrollToOptions = { left: window.scrollX, top: window.scrollY, behavior: 'instant' };
  const dejarla = () => window.scrollTo(lugar);
  window.addEventListener(
    'popstate',
    () => {
      dejarla();
      requestAnimationFrame(dejarla);
    },
    { once: true },
  );
  laGuardia().volver();
}
