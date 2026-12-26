import assert from 'node:assert/strict';
import test from 'node:test';
import { crearBe, direccionDe, ErrorDeBe, LECTURAS } from '../src/be.mjs';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';

const api = 'https://api.example.invalid/api/v1';
const con = (opciones, mas = {}) => {
  const falsa = beDeMentira(opciones);
  return { ...falsa, be: crearBe({ api, correo: 'pro@example.invalid', clave: CLAVE, pedir: falsa.pedir, ...mas }) };
};
const vacia = (status) => new Response('{}', { status });

test('la lista de lo que se puede pedir es cerrada, y es solo catálogo', async () => {
  assert.deepEqual(
    Object.values(LECTURAS).map((l) => `${l.metodo} ${l.ruta}`),
    ['POST /training/exercises/search', 'POST /nutrition/catalog-items/search', 'POST /nutrition/recipe-calculations', 'GET /nutrition/recipe-book', 'GET /training/be-templates'],
  );
  assert.ok(Object.isFrozen(LECTURAS));
  const { be, pedidos } = con();
  for (const nombre of ['/me/portfolio', 'toString', '__proto__', 'constructor']) await assert.rejects(be.leer(nombre), ErrorDeBe);
  assert.equal(pedidos.length, 0);
});

test('la dirección: https, o esta máquina', () => {
  assert.equal(direccionDe('https://be.example.invalid/api/v1/'), 'https://be.example.invalid/api/v1');
  assert.equal(direccionDe('http://localhost:3071/api/v1'), 'http://localhost:3071/api/v1');
  for (const mala of ['http://be.example.invalid/api/v1', 'http://localhost.example.invalid', 'ftp://x', 'x', 'https://a:b@be.example.invalid']) {
    assert.throws(() => direccionDe(mala), ErrorDeBe, mala);
  }
});

test('entra una sola vez aunque se pidan varias cosas juntas', async () => {
  const { be, pedidos } = con();
  await Promise.all([be.leer('plantillasDeBe'), be.leer('plantillasDeBe'), be.leer('plantillasDeBe')]);
  assert.equal(pedidos.filter((p) => p.ruta === '/auth/sessions').length, 1);
});

test('si la sesión venció, entra de nuevo una vez y sigue', async () => {
  const { be, pedidos } = con({ responder: (p) => (p.token === 'Bearer t1' ? vacia(401) : null) });
  await be.leer('plantillasDeBe');
  assert.equal(pedidos.filter((p) => p.ruta === '/auth/sessions').length, 2);
  const siempre = con({ responder: (p) => (p.token ? vacia(401) : null) });
  await assert.rejects(siempre.be.leer('plantillasDeBe'), /cerró la sesión/);
  assert.equal(siempre.pedidos.length, 4);
});

test('un ingreso rechazado no se repite enseguida', async () => {
  let t = 0;
  const { be, pedidos } = con({ responder: (p) => (p.ruta === '/auth/sessions' ? vacia(401) : null) }, { ahora: () => t });
  await assert.rejects(be.leer('plantillasDeBe'), /no aceptó la cuenta/);
  await assert.rejects(be.leer('plantillasDeBe'), /no aceptó la cuenta/);
  assert.equal(pedidos.length, 1);
  t = 61_000;
  await assert.rejects(be.leer('plantillasDeBe'), /no aceptó la cuenta/);
  assert.equal(pedidos.length, 2);
});

test('los errores se dicen en castellano y sin la clave, el correo ni el detalle de la red', async () => {
  for (const status of [400, 403, 404, 429, 500]) {
    const { be } = con({ responder: (p) => (p.ruta === '/auth/sessions' ? null : new Response(JSON.stringify({ detalle: CLAVE }), { status })) });
    await assert.rejects(be.leer('plantillasDeBe'), (e) => e instanceof ErrorDeBe && !e.message.includes(CLAVE) && !e.message.includes('pro@'));
  }
  const caida = crearBe({ api, correo: 'pro@example.invalid', clave: CLAVE, pedir: async () => { throw new Error(`ECONNREFUSED ${CLAVE}`); } });
  await assert.rejects(caida.leer('plantillasDeBe'), (e) => e instanceof ErrorDeBe && !e.message.includes(CLAVE));
  await assert.rejects(crearBe({ api }).leer('plantillasDeBe'), /Falta la cuenta/);
});

test('al salir cierra la sesión que abrió, y si no abrió ninguna no pide nada', async () => {
  const { be, pedidos } = con();
  await be.salir();
  assert.equal(pedidos.length, 0);
  await be.leer('plantillasDeBe');
  await be.salir();
  await be.salir();
  assert.deepEqual(pedidos.filter((p) => p.method === 'DELETE').map((p) => [p.ruta, p.token]), [['/auth/sessions/current', 'Bearer t1']]);
});
