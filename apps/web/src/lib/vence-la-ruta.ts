/**
 * Hasta cuándo se usa lo que se leyó con una ruta firmada (15 minutos desde que la API contesta).
 *
 * La API dice a qué hora vence con **su** reloj, y el navegador la compara con el suyo. Con la hora de la computadora
 * adelantada, la ruta parece vencida apenas llega: la foto no se veía nunca y el comparador de chequeos la volvía a pedir
 * sin parar (cada pedido queda en la auditoría). Por eso **lo recién leído vale al menos cinco minutos**, diga lo que diga
 * la hora: menos de lo que dura de verdad, así que nunca se usa una ruta vencida por este piso. La web no puede medirlo
 * contra el servidor, como la APK: la cabecera `Date` no llega a otro origen.
 */
export const LO_RECIEN_LEIDO_VALE_MS = 5 * 60_000;

/** Cuándo vence, en la hora del navegador, lo que se leyó recién (`ahoraMs`) y la API dice que vence en `expiresAt`. */
export function venceLaRuta(expiresAt: string, ahoraMs: number): number {
  const vence = Date.parse(expiresAt);
  const piso = ahoraMs + LO_RECIEN_LEIDO_VALE_MS;
  return Number.isFinite(vence) ? Math.max(vence, piso) : piso;
}
