import { createHash } from 'node:crypto';

/**
 * B2 de la revisión de WP-SUSCRIPCIONES (DL-206) · un UUID versión 5 (RFC 9562 §5.5: SHA-1 del espacio y el nombre), para
 * que el id de un alta y el `X-Idempotency-Key` que va a Mercado Pago salgan siempre iguales de lo mismo: reintentar la
 * misma alta no crea otra suscripción allá.
 */

/** El espacio de nombres de las altas de BE (un UUID fijo, propio de DL-206). */
export const ESPACIO_DE_LAS_ALTAS = '4f1d7c2a-9b3e-4e8a-a6c5-0d2b8e7f1a93';

export function uuidV5(nombre: string, espacio: string = ESPACIO_DE_LAS_ALTAS): string {
  const bytesDelEspacio = Buffer.from(espacio.replace(/-/g, ''), 'hex');
  if (bytesDelEspacio.length !== 16) throw new Error('BE: el espacio de un UUID v5 es un UUID');
  const h = createHash('sha1').update(Buffer.concat([bytesDelEspacio, Buffer.from(nombre, 'utf8')])).digest();
  h[6] = (h[6]! & 0x0f) | 0x50;
  h[8] = (h[8]! & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
