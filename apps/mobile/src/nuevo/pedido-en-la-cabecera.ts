/**
 * Lo que otra persona espera de vos, dicho en la cabecera: un formulario para confirmar, un vínculo o un permiso para
 * responder. Es un botón con borde ámbar, al lado de la campana, que lleva a eso. Una comida o una sesión sin anotar no va
 * acá: ya se ve punteada en el aro (Dirección, 2026-12-23: «este pendiente lo avalo solo si es de formulario o vínculos»).
 *
 * La pantalla lo registra mientras está a la vista y la cabecera lo dibuja: como la ayuda (`../ayuda-en-la-cabecera.ts`),
 * así la cabecera no conoce a ninguna pantalla.
 */
import { useEffect, useSyncExternalStore } from 'react';

export interface PedidoEnLaCabecera {
  readonly texto: string;
  /** Para el lector de pantalla, si el texto solo no alcanza. */
  readonly etiqueta?: string;
  readonly alTocar: () => void;
}

let vigente: PedidoEnLaCabecera | null = null;
const oyentes = new Set<() => void>();

function poner(pedido: PedidoEnLaCabecera | null): void {
  if (vigente === pedido) return;
  vigente = pedido;
  for (const o of [...oyentes]) o();
}

const suscribir = (oyente: () => void): (() => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};

/** Para la pantalla: lo que pide, o `null` si no hay nada. Al irse la pantalla, se va con ella. */
export function usePedidoEnLaCabecera(pedido: PedidoEnLaCabecera | null): void {
  const texto = pedido?.texto ?? null;
  const etiqueta = pedido?.etiqueta ?? null;
  useEffect(() => {
    if (!pedido) return;
    poner(pedido);
    return () => {
      if (vigente === pedido) poner(null);
    };
    // Con el mismo texto, el pedido es el mismo: la función de la pantalla cambia en cada dibujo y no hace falta seguirla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, etiqueta]);
}

/** Para la cabecera. */
export const usePedidoVigente = (): PedidoEnLaCabecera | null => useSyncExternalStore(suscribir, () => vigente);
