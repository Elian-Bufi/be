import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * WP-SUSCRIPCIONES (DL-206) · la firma de las notificaciones de Mercado Pago (Webhooks, «validar el origen»):
 * - `x-signature` trae `ts=<instante>,v1=<firma>`; `x-request-id`, el identificador del pedido; la consulta, `data.id`.
 * - El manifiesto es `id:[data.id];request-id:[x-request-id];ts:[ts];`. Un dato que no vino se quita del manifiesto, con su
 *   par (lo dice la documentación); pero BE exige `data.id` (B8): sin él, la firma no vale. Un `data.id` alfanumérico va
 *   en minúsculas (supuesto del paquete: lo pedía la versión anterior de la página y no cambia un id numérico).
 * - La firma es el HMAC-SHA256 del manifiesto con la clave secreta, en hexadecimal, y se compara en tiempo constante.
 * Sin `ts` o sin `v1`, no hay firma que verificar: no vale. No se exige una ventana de tiempo: la documentación no la fija
 * y una notificación repetida no cambia nada (SUS-D08).
 */

export interface FirmaLeida {
  readonly ts: string;
  readonly v1: string;
}

/** `ts=1704908010,v1=618c…` → sus partes; con espacios o en otro orden también. Sin alguna, `null`. */
export function leerFirma(encabezado: string | undefined | null): FirmaLeida | null {
  if (typeof encabezado !== 'string' || encabezado.length > 500) return null;
  const partes = new Map<string, string>();
  for (const parte of encabezado.split(',')) {
    const [clave, ...resto] = parte.split('=');
    if (!clave || resto.length === 0) continue;
    partes.set(clave.trim().toLowerCase(), resto.join('=').trim());
  }
  const ts = partes.get('ts');
  const v1 = partes.get('v1');
  return ts && v1 ? { ts, v1 } : null;
}

/** El manifiesto que firma Mercado Pago, sin los pares que no vinieron. */
export function manifiestoDeLaFirma(p: { readonly dataId: string | null; readonly requestId: string | null; readonly ts: string }): string {
  const id = p.dataId && /[a-z]/i.test(p.dataId) ? p.dataId.toLowerCase() : p.dataId;
  return `${id ? `id:${id};` : ''}${p.requestId ? `request-id:${p.requestId};` : ''}ts:${p.ts};`;
}

export function firmar(manifiesto: string, secreto: string): string {
  return createHmac('sha256', secreto).update(manifiesto).digest('hex');
}

/**
 * Si la notificación viene de quien tiene la clave secreta. Sin `data.id` no vale (B8 de la revisión): es el recurso que
 * BE va a consultar, y una firma sin él no dice de qué recurso es.
 */
export function firmaValida(p: { readonly encabezado: string | undefined | null; readonly requestId: string | null; readonly dataId: string | null; readonly secreto: string }): boolean {
  if (!p.dataId) return false;
  const firma = leerFirma(p.encabezado);
  if (!firma || !/^[0-9a-f]{64}$/i.test(firma.v1)) return false;
  const esperada = Buffer.from(firmar(manifiestoDeLaFirma({ dataId: p.dataId, requestId: p.requestId, ts: firma.ts }), p.secreto), 'hex');
  const recibida = Buffer.from(firma.v1.toLowerCase(), 'hex');
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

/** Lo que mandaría Mercado Pago: el encabezado `x-signature` para esos datos (lo usan las pruebas). */
export function encabezadoDeFirma(p: { readonly dataId: string | null; readonly requestId: string | null; readonly ts: string; readonly secreto: string }): string {
  return `ts=${p.ts},v1=${firmar(manifiestoDeLaFirma(p), p.secreto)}`;
}
