import { BlockList, isIP } from 'node:net';

/**
 * Qué intermediarios cree la API al leer la IP de quien pide (`req.ip`, Express `trust proxy`). Esa IP sostiene los
 * límites de intentos y la evidencia de cada acto (08 §12.2).
 *
 * - Los primeros `saltos` siempre: en Render, 1, el balanceador que entrega el pedido.
 * - Además, un intermediario cuya dirección esté en `subredes`: el reenvío de la app web (PLAN-APP-WEB). La app del
 *   navegador vive en su propio sitio estático, que reenvía /api/* a la API para que la cookie de reanudación sea del
 *   mismo sitio. Sin esto, la API vería a todas las personas de la app web con la IP del reenvío.
 *
 * Solo se cree a un intermediario por su dirección, que no se puede falsificar; nunca por lo que diga el pedido. Sin
 * subredes, queda como siempre: un número de saltos. Una persona que escribe X-Forwarded-For a mano no gana nada,
 * porque su propia conexión no viene de ninguna de esas subredes.
 */
export function confianzaEnProxies(saltos: number, subredes: readonly string[]): number | ((direccion: string, salto: number) => boolean) {
  if (subredes.length === 0) return saltos;
  const confiables = listaDeSubredes(subredes);
  return (direccion, salto) => salto < saltos || enLaLista(confiables, direccion);
}

/** `true` si el texto es una IP o una subred CIDR válida («a.b.c.d», «a.b.c.d/n», IPv6 igual). */
export function esSubredValida(texto: string): boolean {
  const [ip, prefijo, ...sobra] = texto.split('/');
  if (sobra.length > 0 || !ip) return false;
  const familia = isIP(ip);
  if (familia === 0) return false;
  if (prefijo === undefined) return true;
  if (!/^\d{1,3}$/.test(prefijo)) return false;
  return Number(prefijo) <= (familia === 4 ? 32 : 128);
}

function listaDeSubredes(subredes: readonly string[]): BlockList {
  const lista = new BlockList();
  for (const s of subredes) {
    const [ip, prefijo] = s.split('/') as [string, string | undefined];
    const familia = isIP(ip) === 6 ? 'ipv6' : 'ipv4';
    if (prefijo === undefined) lista.addAddress(ip, familia);
    else lista.addSubnet(ip, Number(prefijo), familia);
  }
  return lista;
}

function enLaLista(lista: BlockList, direccion: string): boolean {
  // Express entrega las IPv4 que llegan por un socket IPv6 como «::ffff:a.b.c.d».
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(direccion)?.[1];
  if (v4) return lista.check(v4, 'ipv4');
  const familia = isIP(direccion);
  if (familia === 0) return false;
  return lista.check(direccion, familia === 6 ? 'ipv6' : 'ipv4');
}
