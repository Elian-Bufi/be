/**
 * Hasta cuándo se usa lo que se leyó con una ruta firmada (15 minutos desde que la API contesta).
 *
 * La API dice a qué hora vence con **su** reloj, y el navegador la compara con el suyo. Con la hora de la computadora
 * adelantada, la ruta parece vencida apenas llega: la foto no se veía nunca y el comparador de chequeos la volvía a pedir
 * sin parar (cada pedido queda en la auditoría). Por eso **lo recién leído vale al menos cinco minutos**, diga lo que diga
 * la hora: menos de lo que dura de verdad, así que nunca se usa una ruta vencida por este piso. La web no puede medirlo
 * contra el servidor, como la APK: la cabecera `Date` no llega a otro origen.
 *
 * Con la hora atrasada pasaba al revés: la foto seguía en la memoria mucho después de vencer su ruta (tres horas de atraso,
 * tres horas más), sin volver a preguntar si la persona la sigue compartiendo. Por eso **nunca vale más que la ruta**.
 */
import { LIMITES_DE_MEDIO } from '@be/domain';

export const LO_RECIEN_LEIDO_VALE_MS = 5 * 60_000;
export const LO_QUE_DURA_LA_RUTA_MS = LIMITES_DE_MEDIO.vigenciaDeLecturaSegundos * 1000;

/** Cuándo vence, en la hora del navegador, lo que se leyó recién (`ahoraMs`) y la API dice que vence en `expiresAt`. */
export function venceLaRuta(expiresAt: string, ahoraMs: number): number {
  const vence = Date.parse(expiresAt);
  const piso = ahoraMs + LO_RECIEN_LEIDO_VALE_MS;
  const techo = ahoraMs + LO_QUE_DURA_LA_RUTA_MS;
  return Number.isFinite(vence) ? Math.min(Math.max(vence, piso), techo) : piso;
}
