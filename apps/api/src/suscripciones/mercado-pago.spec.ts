import { cancelarConfirmado } from './estado-del-proveedor';
import { cuerpoDeLaSuscripcion, leerCobro, leerSuscripcion, MercadoPago } from './mercado-pago';
import { ProveedorDePagosNoDisponible, ProveedorDePagosRechazo } from './proveedor-de-pagos';
import { mesesDespues } from './proveedor-simulado';
import { uuidV5 } from './uuid-v5';

/**
 * TEST-SUS-API-010 a 019 (DL-206) · Mercado Pago sin red: la forma de `POST /preapproval` (suscripción sin plan asociado,
 * con pago pendiente), cómo se leen sus respuestas, qué pasa cuando no responde o responde que no, la cuenta de prueba, la
 * clave del alta y la baja confirmada. El Access Token va solo en el encabezado y nunca en un error. Los datos son
 * sintéticos.
 */
const TOKEN = 'TEST-token-sintetico-de-la-prueba-000000';

function conRespuestas(respuestas: { status: number; cuerpo?: unknown }[]) {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const mp = new MercadoPago({ accessToken: TOKEN, apiUrl: 'http://127.0.0.1:9', presupuestoMs: 1000 });
  mp.hacerFetch = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, init });
    const r = respuestas.shift() ?? { status: 500 };
    return new Response(r.cuerpo === undefined ? null : JSON.stringify(r.cuerpo), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { mp, pedidos };
}

describe('Mercado Pago (API-SUS-03 a 06)', () => {
  it('TEST-SUS-API-010 · el alta: pending, auto_recurring en meses y ARS, external_reference de BE, back_url y payer_email', () => {
    expect(cuerpoDeLaSuscripcion({ referencia: 'ref-1', claveDeIdempotencia: 'clave-1', motivo: 'BE · Entrenamiento · 10 personas · Cada 3 meses', monto: 90_000, mesesPorCobro: 3, correoDelPagador: 'comprador@example.invalid', urlDeRetorno: 'https://web.example.invalid/pro/subscription?volver=1' })).toEqual({
      reason: 'BE · Entrenamiento · 10 personas · Cada 3 meses',
      external_reference: 'ref-1',
      payer_email: 'comprador@example.invalid',
      auto_recurring: { frequency: 3, frequency_type: 'months', transaction_amount: 90_000, currency_id: 'ARS' },
      back_url: 'https://web.example.invalid/pro/subscription?volver=1',
      status: 'pending',
    });
    // Sin correo ni retorno, esos campos no van.
    expect(cuerpoDeLaSuscripcion({ referencia: 'r', claveDeIdempotencia: 'c', motivo: 'm', monto: 1, mesesPorCobro: 1, correoDelPagador: null, urlDeRetorno: null })).not.toHaveProperty('payer_email');
  });

  it('TEST-SUS-API-011 · un preapproval y un authorized_payment se leen sin inventar: sin id, nada; un enlace que no es https, tampoco', () => {
    expect(leerSuscripcion({ id: '2c9380', status: 'authorized', external_reference: 'ref-1', init_point: 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=2c9380', next_payment_date: '2026-12-30T10:00:00.000-03:00' })).toEqual({
      id: '2c9380',
      estado: 'ACTIVE',
      referencia: 'ref-1',
      enlaceDePago: 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=2c9380',
      proximoCobro: new Date('2026-12-30T13:00:00.000Z'),
    });
    expect(leerSuscripcion({ status: 'pending' })).toBeNull();
    expect(leerSuscripcion({ id: 'x', status: 'pending', init_point: 'javascript:alert(1)' })?.enlaceDePago).toBeNull();
    expect(leerCobro({ id: 6114264375, preapproval_id: '2c9380', transaction_amount: '24.50', status: 'processed', payment: { status: 'approved' }, debit_date: '2026-11-30T10:00:00.000-03:00' })).toEqual({
      id: '6114264375',
      suscripcionDelProveedor: '2c9380',
      monto: 25,
      estado: 'APPROVED',
      momento: new Date('2026-11-30T13:00:00.000Z'),
    });
  });

  it('TEST-SUS-API-012 · crear: el Access Token va en Authorization, con X-Idempotency-Key; la respuesta trae el init_point', async () => {
    const { mp, pedidos } = conRespuestas([{ status: 201, cuerpo: { id: 'pre-1', status: 'pending', init_point: 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=pre-1', external_reference: 'ref-1' } }]);
    const s = await mp.crearSuscripcion({ referencia: 'ref-1', claveDeIdempotencia: '0b5f3c1e-6a0d-5f43-9b1e-6a3f2d1c0e9b', motivo: 'm', monto: 40_000, mesesPorCobro: 1, correoDelPagador: 'c@example.invalid', urlDeRetorno: null });
    expect(s).toMatchObject({ id: 'pre-1', estado: 'PENDING', referencia: 'ref-1' });
    expect(pedidos[0]!.url).toBe('http://127.0.0.1:9/preapproval');
    const encabezados = pedidos[0]!.init.headers as Record<string, string>;
    expect(encabezados.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(encabezados['X-Idempotency-Key']).toBe('0b5f3c1e-6a0d-5f43-9b1e-6a3f2d1c0e9b');
    expect(pedidos[0]!.init.redirect).toBe('manual');
  });

  it('TEST-SUS-API-013 · consultar: un 404 es «no la tiene»; un 500, un 429 o una respuesta ilegible, no disponible, sin el token en el error', async () => {
    const { mp } = conRespuestas([{ status: 404, cuerpo: { message: 'not found' } }, { status: 500 }, { status: 429 }, { status: 200, cuerpo: { sin: 'id' } }]);
    expect(await mp.consultarSuscripcion('x')).toBeNull();
    for (let i = 0; i < 3; i++) {
      const e = await mp.consultarSuscripcion('x').catch((x: unknown) => x);
      expect(e).toBeInstanceOf(ProveedorDePagosNoDisponible);
      expect(String((e as Error).message)).not.toContain(TOKEN);
    }
  });

  it('TEST-SUS-API-014 · cancelar manda status cancelled por PUT; los cobros salen de authorized_payments/search, solo los de esa suscripción', async () => {
    const { mp, pedidos } = conRespuestas([
      { status: 200, cuerpo: { id: 'pre-1', status: 'cancelled' } },
      { status: 200, cuerpo: { paging: { total: 2 }, results: [{ id: 1, preapproval_id: 'pre-1', transaction_amount: 40000, payment: { status: 'approved' } }, { id: 2, preapproval_id: 'otra', transaction_amount: 1 }] } },
    ]);
    expect((await mp.cancelarSuscripcion('pre-1'))?.estado).toBe('CANCELLED');
    expect(pedidos[0]!.init.method).toBe('PUT');
    expect(JSON.parse(String(pedidos[0]!.init.body))).toEqual({ status: 'cancelled' });
    const cobros = await mp.cobrosDeLaSuscripcion('pre-1');
    expect(cobros.map((c) => c.id)).toEqual(['1']);
    expect(pedidos[1]!.url).toBe('http://127.0.0.1:9/authorized_payments/search?preapproval_id=pre-1&limit=50');
  });

  it('TEST-SUS-API-015 · el simulado cobra el mismo día del mes siguiente (o el último, si no existe)', () => {
    expect(mesesDespues(new Date('2026-01-31T12:00:00Z'), 1).toISOString()).toBe('2026-02-28T12:00:00.000Z');
    expect(mesesDespues(new Date('2026-11-30T12:00:00Z'), 3).toISOString()).toBe('2027-02-28T12:00:00.000Z');
    expect(mesesDespues(new Date('2026-11-15T12:00:00Z'), 12).toISOString()).toBe('2027-11-15T12:00:00.000Z');
  });

  it('TEST-SUS-API-016 · B5: un 4xx (que no es 404) es un rechazo, no una caída; un 404 sigue siendo «no la tiene»', async () => {
    const { mp } = conRespuestas([{ status: 401, cuerpo: { message: 'invalid access token' } }, { status: 400, cuerpo: { message: 'payer' } }, { status: 403 }, { status: 404 }]);
    const alta = await mp.crearSuscripcion({ referencia: 'r', claveDeIdempotencia: 'c', motivo: 'm', monto: 1, mesesPorCobro: 1, correoDelPagador: null, urlDeRetorno: null }).catch((x: unknown) => x);
    expect(alta).toBeInstanceOf(ProveedorDePagosRechazo);
    expect((alta as ProveedorDePagosRechazo).status).toBe(401);
    expect(String((alta as Error).message)).not.toContain(TOKEN);
    await expect(mp.consultarSuscripcion('x')).rejects.toBeInstanceOf(ProveedorDePagosRechazo);
    await expect(mp.cancelarSuscripcion('x')).rejects.toBeInstanceOf(ProveedorDePagosRechazo);
    expect(await mp.cancelarSuscripcion('x')).toBeNull();
  });

  it('TEST-SUS-API-017 · SUS-D23: la cuenta es de prueba solo si GET /users/me trae la etiqueta test_user; cualquier otra cosa, no', async () => {
    const { mp, pedidos } = conRespuestas([{ status: 200, cuerpo: { id: 1, tags: ['normal', 'test_user'] } }, { status: 200, cuerpo: { id: 2, tags: ['normal'] } }, { status: 401 }, { status: 200, cuerpo: 'x' }]);
    expect(await mp.esCuentaDePrueba()).toBe(true);
    expect(pedidos[0]!.url).toBe('http://127.0.0.1:9/users/me');
    expect((pedidos[0]!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(await mp.esCuentaDePrueba()).toBe(false);
    expect(await mp.esCuentaDePrueba()).toBe(false);
    expect(await mp.esCuentaDePrueba()).toBe(false);
  });

  it('TEST-SUS-API-018 · B2: la clave del alta es un UUID v5 (el vector del RFC) y siempre la misma para lo mismo', () => {
    // RFC 9562, apéndice A.4: «www.example.com» en el espacio DNS.
    expect(uuidV5('www.example.com', '6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2');
    expect(uuidV5('API-SUS-03|pro|clave|huella')).toBe(uuidV5('API-SUS-03|pro|clave|huella'));
    expect(uuidV5('API-SUS-03|pro|clave|huella')).not.toBe(uuidV5('API-SUS-03|pro|clave|otra'));
    expect(uuidV5('x')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('TEST-SUS-API-019 · M4: la baja vale si el proveedor la confirma; si no, vuelve a consultar; un 4xx se consulta antes de fallar', async () => {
    // Responde cancelada: vale.
    let r = conRespuestas([{ status: 200, cuerpo: { id: 'p', status: 'cancelled' } }]);
    expect((await cancelarConfirmado(r.mp, 'p'))?.estado).toBe('CANCELLED');
    // Responde otra cosa y la consulta dice cancelada: vale.
    r = conRespuestas([{ status: 200, cuerpo: { id: 'p', status: 'authorized' } }, { status: 200, cuerpo: { id: 'p', status: 'cancelled' } }]);
    expect((await cancelarConfirmado(r.mp, 'p'))?.estado).toBe('CANCELLED');
    // Responde otra cosa y la consulta tampoco: no se da por hecha.
    r = conRespuestas([{ status: 200, cuerpo: { id: 'p', status: 'authorized' } }, { status: 200, cuerpo: { id: 'p', status: 'authorized' } }]);
    await expect(cancelarConfirmado(r.mp, 'p')).rejects.toBeInstanceOf(ProveedorDePagosNoDisponible);
    // Un 4xx con la suscripción ya cancelada allá: vale; con la suscripción activa: el rechazo sigue.
    r = conRespuestas([{ status: 400 }, { status: 200, cuerpo: { id: 'p', status: 'cancelled' } }]);
    expect((await cancelarConfirmado(r.mp, 'p'))?.estado).toBe('CANCELLED');
    r = conRespuestas([{ status: 400 }, { status: 200, cuerpo: { id: 'p', status: 'authorized' } }]);
    await expect(cancelarConfirmado(r.mp, 'p')).rejects.toBeInstanceOf(ProveedorDePagosRechazo);
    expect(r.pedidos.map((p) => p.init.method)).toEqual(['PUT', 'GET']);
  });
});
