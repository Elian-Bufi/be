/** DL-252 · API-CAR-02, cómo viene cada persona de un vistazo: el contrato y el cliente. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearClienteBe } from './cliente-http';
import { SeguimientosResponseSchema, type SeguimientosResponse } from './contratos-seguimientos';
import { OPERACIONES } from './openapi';

const RESPUESTA: SeguimientosResponse = {
  data: {
    today: '2026-12-25',
    timeZone: 'America/Argentina/Buenos_Aires',
    partialView: false,
    items: [
      { advisee: { identityId: 'a1', displayName: 'Persona de prueba' }, relationshipId: 'v1', domain: 'nutrition', lastActivityAt: '2026-12-24T15:00:00.000Z', nextReviewDate: '2027-02-01', activeVersionSince: '2026-11-30T12:00:00.000Z' },
      { advisee: { identityId: 'a1', displayName: 'Persona de prueba' }, relationshipId: 'v2', domain: 'anthropometry', lastActivityAt: null, nextReviewDate: null, activeVersionSince: null },
    ],
  },
  page: { limit: 50, nextCursor: null, hasMore: false },
};

test('TEST-CAR-024 · el contrato: tres hechos con su fecha y nada más; el cliente pide la página y la operación queda declarada', async () => {
  assert.deepEqual(SeguimientosResponseSchema.parse(RESPUESTA), RESPUESTA);
  const con = (extra: Record<string, unknown>) => SeguimientosResponseSchema.safeParse({ ...RESPUESTA, data: { ...RESPUESTA.data, items: [{ ...RESPUESTA.data.items[0], ...extra }] } }).success;
  assert.equal(con({ activityCount: 3 }), false, 'un conteo no es parte del contrato');
  assert.equal(con({ nextReviewDate: '2027-02-01T00:00:00.000Z' }), false, 'la revisión es una fecha civil, no un instante');
  assert.equal(con({ activeVersionSince: '2026-11-30' }), false, 'la activación es un instante, como en API-DSH-03');

  const op = OPERACIONES.find((o) => o.id === 'API-CAR-02');
  assert.equal(`${op?.metodo} ${op?.ruta}`, 'get /me/follow-ups');
  assert.match(op?.fuente ?? '', /DL-252/);

  const pedidos: string[] = [];
  const api = crearClienteBe({
    baseUrl: 'https://be.invalid/api/v1',
    superficie: 'WEB',
    fetch: (async (url: string) => {
      pedidos.push(url);
      return new Response(JSON.stringify(RESPUESTA), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as never,
  });
  const r = await api.consultarSeguimientos('t', { limit: '50', cursor: 'abc' });
  assert.equal(r.ok, true);
  await api.consultarSeguimientos('t');
  assert.deepEqual(pedidos, ['https://be.invalid/api/v1/me/follow-ups?limit=50&cursor=abc', 'https://be.invalid/api/v1/me/follow-ups']);
});
