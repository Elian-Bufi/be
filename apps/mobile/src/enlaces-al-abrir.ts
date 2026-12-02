/**
 * Los enlaces que abren la app (DL-136 y el recordatorio del profesional del 2026-12-02): a qué pantalla llevan, qué pasa si
 * llegan sin sesión y cuántas veces se atiende el enlace con el que se abrió la app.
 * - **Sin sesión, queda pendiente.** En el arranque en frío con la sesión guardada, el enlace llega mientras la credencial
 *   todavía se verifica: el destino (`/abrir/nutricion`, `/abrir/entrenamiento`, `/abrir`) o la invitación se guardan y se
 *   abren cuando aparece la sesión, sin interrumpir la verificación. Si llega otro antes, vale el último.
 * - **El enlace inicial, una sola vez por proceso.** Si Android recrea la actividad (al cambiar el tamaño de letra, por
 *   ejemplo), la app se vuelve a montar y `Linking.getInitialURL()` devuelve otra vez el enlace que la abrió: no se navega
 *   de nuevo. La marca es del módulo, no de la pantalla, porque la pantalla se monta de nuevo y el proceso sigue.
 * Lógica pura, sin React Native: se prueba en Node.
 */
import type { SecretoDeInvitacionRequest } from '@be/domain';
import { destinoDelEnlaceParaAbrir, invitacionDelEnlace, type DestinoParaAbrir } from './enlace-de-invitacion';
import type { Ruta } from './navegacion';

/** Lo que pide un enlace: abrir una pantalla del recordatorio o una invitación. */
export type PedidoDelEnlace = { readonly tipo: 'destino'; readonly destino: DestinoParaAbrir } | { readonly tipo: 'invitacion'; readonly secreto: SecretoDeInvitacionRequest };

export function pedidoDelEnlace(url: string | null | undefined): PedidoDelEnlace | null {
  const destino = destinoDelEnlaceParaAbrir(url);
  if (destino) return { tipo: 'destino', destino };
  const secreto = invitacionDelEnlace(url);
  return secreto ? { tipo: 'invitacion', secreto } : null;
}

/** La pantalla de cada pedido: Nutrición (sus comidas de hoy), Entrenamiento, Inicio o la invitación. */
export function rutaDelPedido(pedido: PedidoDelEnlace): Ruta {
  if (pedido.tipo === 'invitacion') return { nombre: 'invitacion', secreto: pedido.secreto };
  return pedido.destino === 'nutricion' ? { nombre: 'hoy' } : pedido.destino === 'entrenamiento' ? { nombre: 'entrenamiento' } : { nombre: 'inicio' };
}

/** El pedido que espera la sesión. Lo tiene la pantalla (una ref): si la app se vuelve a montar, empieza vacío. */
export interface PedidoPendiente {
  /** Un enlace que llegó: con sesión, la ruta a la que ir ya; sin ella, `null` y queda pendiente. */
  recibir(url: string | null | undefined, conSesion: boolean): Ruta | null;
  /** Al aparecer la sesión: la ruta del pedido pendiente, una sola vez, o `null` si no había. */
  alIniciarSesion(): Ruta | null;
}

export function crearPedidoPendiente(): PedidoPendiente {
  let pendiente: PedidoDelEnlace | null = null;
  return {
    recibir(url, conSesion) {
      const pedido = pedidoDelEnlace(url);
      if (!pedido) return null;
      if (conSesion) return rutaDelPedido(pedido);
      pendiente = pedido;
      return null;
    },
    alIniciarSesion() {
      const pedido = pendiente;
      pendiente = null;
      return pedido ? rutaDelPedido(pedido) : null;
    },
  };
}

/** Si el enlace inicial de este proceso ya se atendió. Del módulo: sobrevive a que la app se vuelva a montar. */
let enlaceInicialAtendido = false;

/**
 * El enlace con el que se abrió la app, la primera vez que se pide en este proceso; después, `null`. Lo que llega con la
 * app abierta (el evento `url`) no pasa por acá: se atiende siempre.
 */
export function enlaceInicialSinAtender(url: string | null | undefined): string | null {
  if (enlaceInicialAtendido) return null;
  enlaceInicialAtendido = true;
  return url ?? null;
}

/** Solo para las pruebas: un proceso nuevo. */
export function olvidarElEnlaceInicial(): void {
  enlaceInicialAtendido = false;
}
