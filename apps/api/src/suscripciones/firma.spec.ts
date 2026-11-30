import { createHmac } from 'node:crypto';
import { encabezadoDeFirma, firmaValida, leerFirma, manifiestoDeLaFirma } from './firma';

/**
 * TEST-SUS-API-001 a 004 (DL-206) · la firma de las notificaciones de Mercado Pago, sin red: el manifiesto
 * «id:[data.id];request-id:[x-request-id];ts:[ts];», el HMAC-SHA256 en hexadecimal con la clave secreta y lo que no vale.
 */
const SECRETO = 'secreto-sintetico-de-las-notificaciones';

describe('La firma de Mercado Pago (API-SUS-06)', () => {
  it('TEST-SUS-API-001 · el manifiesto es el de la documentación; un dato que falta sale con su par; un id alfanumérico, en minúsculas', () => {
    expect(manifiestoDeLaFirma({ dataId: '123456', requestId: 'req-1', ts: '1704908010' })).toBe('id:123456;request-id:req-1;ts:1704908010;');
    expect(manifiestoDeLaFirma({ dataId: null, requestId: 'req-1', ts: '1704908010' })).toBe('request-id:req-1;ts:1704908010;');
    expect(manifiestoDeLaFirma({ dataId: '2C9380', requestId: null, ts: '1' })).toBe('id:2c9380;ts:1;');
  });

  it('TEST-SUS-API-002 · una firma calculada con la clave y el manifiesto vale; con otro dato, otra clave o sin v1, no', () => {
    const ts = '1704908010';
    const v1 = createHmac('sha256', SECRETO).update(`id:999;request-id:abc;ts:${ts};`).digest('hex');
    const encabezado = `ts=${ts},v1=${v1}`;
    expect(firmaValida({ encabezado, requestId: 'abc', dataId: '999', secreto: SECRETO })).toBe(true);
    // Con espacios y en otro orden, también.
    expect(firmaValida({ encabezado: ` v1=${v1} , ts=${ts}`, requestId: 'abc', dataId: '999', secreto: SECRETO })).toBe(true);
    expect(firmaValida({ encabezado, requestId: 'abc', dataId: '998', secreto: SECRETO })).toBe(false);
    expect(firmaValida({ encabezado, requestId: 'otro', dataId: '999', secreto: SECRETO })).toBe(false);
    expect(firmaValida({ encabezado, requestId: 'abc', dataId: '999', secreto: 'otra-clave-sintetica-de-prueba' })).toBe(false);
    expect(firmaValida({ encabezado: `ts=${ts}`, requestId: 'abc', dataId: '999', secreto: SECRETO })).toBe(false);
    expect(firmaValida({ encabezado: undefined, requestId: 'abc', dataId: '999', secreto: SECRETO })).toBe(false);
    expect(firmaValida({ encabezado: `ts=${ts},v1=zz`, requestId: 'abc', dataId: '999', secreto: SECRETO })).toBe(false);
  });

  it('TEST-SUS-API-003 · lo que mandaría Mercado Pago (encabezadoDeFirma) se verifica igual', () => {
    const encabezado = encabezadoDeFirma({ dataId: 'sim0123', requestId: 'r', ts: '42', secreto: SECRETO });
    expect(leerFirma(encabezado)?.ts).toBe('42');
    expect(firmaValida({ encabezado, requestId: 'r', dataId: 'sim0123', secreto: SECRETO })).toBe(true);
  });

  it('TEST-SUS-API-004 · un encabezado desmedido o roto no se interpreta', () => {
    expect(leerFirma('x'.repeat(600))).toBeNull();
    expect(leerFirma('ts=,v1=')).toBeNull();
    expect(leerFirma('basura')).toBeNull();
  });

  it('TEST-SUS-API-005 · B8: sin data.id la firma no vale, aunque esté bien calculada sobre el manifiesto sin el id', () => {
    const encabezado = encabezadoDeFirma({ dataId: null, requestId: 'r', ts: '42', secreto: SECRETO });
    expect(firmaValida({ encabezado, requestId: 'r', dataId: null, secreto: SECRETO })).toBe(false);
    expect(firmaValida({ encabezado, requestId: 'r', dataId: '', secreto: SECRETO })).toBe(false);
  });
});
