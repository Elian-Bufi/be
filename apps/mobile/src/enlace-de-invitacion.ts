/**
 * WP-INVITACION (DEUDA_LEGAJO DL-136): el secreto de una invitación que abrió la APK desde un enlace. Llega de dos formas:
 * - `be://invitacion?t=<token>`: el enlace `intent:` de la página /invitacion del website, en Android;
 * - `https://<website>/invitacion#t=<token>`: el enlace de la invitación, cuando Android lo abre directo en la app (App
 *   Links, con el `assetlinks.json` del website).
 * Cualquier otro enlace no es una invitación. Lógica pura, sin React Native: se prueba en Node.
 */
import { esTokenDeInvitacion, tokenDelFragmento, type SecretoDeInvitacionRequest } from '@be/domain';

export function invitacionDelEnlace(url: string | null | undefined): SecretoDeInvitacionRequest | null {
  if (!url) return null;
  const propio = /^be:\/\/invitacion\/?\?([^#]*)/i.exec(url);
  if (propio) {
    const token = new URLSearchParams(propio[1]).get('t')?.trim();
    return token && esTokenDeInvitacion(token) ? { token } : null;
  }
  const web = /^https:\/\/[^/?#]+\/invitacion\/?(?:\?[^#]*)?(#.*)?$/i.exec(url);
  if (web) {
    const token = tokenDelFragmento(web[1] ?? '');
    return token ? { token } : null;
  }
  return null;
}

/** A dónde abre el enlace del recordatorio: Inicio, o la pantalla principal de un área. */
export type DestinoParaAbrir = 'inicio' | 'nutricion' | 'entrenamiento';

/**
 * El enlace del recordatorio que un profesional le manda a la persona por WhatsApp: `https://<website>/abrir` (o `be://abrir`)
 * abre la app en Inicio; `/abrir/nutricion` en Nutrición (sus comidas de hoy) y `/abrir/entrenamiento` en Entrenamiento (su
 * sesión o plan de hoy). Una subruta desconocida abre Inicio. Cualquier otro enlace devuelve `null`. Sin sesión, antes va el
 * inicio de sesión, como siempre.
 */
export function destinoDelEnlaceParaAbrir(url: string | null | undefined): DestinoParaAbrir | null {
  if (!url) return null;
  const coincide = /^be:\/\/abrir(\/[^?#]*)?(?:[?#].*)?$/i.exec(url) ?? /^https:\/\/[^/?#]+\/abrir(\/[^?#]*)?(?:[?#].*)?$/i.exec(url);
  if (!coincide) return null;
  const area = (coincide[1] ?? '').replace(/^\/+|\/+$/g, '').toLowerCase();
  return area === 'nutricion' ? 'nutricion' : area === 'entrenamiento' ? 'entrenamiento' : 'inicio';
}

/** ¿Es un enlace del recordatorio (de cualquier destino)? */
export function esEnlaceParaAbrir(url: string | null | undefined): boolean {
  return destinoDelEnlaceParaAbrir(url) !== null;
}