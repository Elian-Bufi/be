import assert from 'node:assert/strict';
import test from 'node:test';
import { crearBe, direccionDe, ErrorDeBe, ESCRITURAS, LECTURAS } from '../src/be.mjs';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';

const api = 'https://api.example.invalid/api/v1';
const con = (opciones, mas = {}) => {
  const falsa = beDeMentira(opciones);
  return { ...falsa, be: crearBe({ api, correo: 'pro@example.invalid', clave: CLAVE, pedir: falsa.pedir, ...mas }) };
};
const vacia = (status) => new Response('{}', { status });

const enRenglones = (lista) => Object.values(lista).map((l) => `${l.metodo} ${l.ruta}`);
test('lo que se puede pedir son dos listas cerradas: el catálogo y las plantillas propias', async () => {
  assert.deepEqual(enRenglones(LECTURAS), [
    'POST /training/exercises/search',
    'POST /nutrition/catalog-items/search',
    'POST /nutrition/recipe-calculations',
    'GET /nutrition/recipe-book',
    'GET /training/be-templates',
    'GET /training/plan-templates',
    'GET /training/plan-templates/{id}',
    'GET /training/plan-template-drafts',
    'GET /training/plan-template-drafts/{id}',
    'GET /nutrition/plan-templates',
    'GET /nutrition/plan-templates/{id}',
    'GET /nutrition/plan-template-drafts',
    'GET /nutrition/plan-template-drafts/{id}',
  ]);
  // Ni guardar la plantilla definitiva (`publish`), ni archivar, ni nada de una persona.
  assert.deepEqual(enRenglones(ESCRITURAS), [
    'POST /training/plan-template-drafts',
    'PUT /training/plan-templates/{id}/draft',
    'PATCH /training/plan-template-drafts/{id}',
    'POST /training/plan-template-drafts/{id}/review',
    'POST /training/plan-template-drafts/{id}/discard',
    'POST /nutrition/plan-templates',
    'POST /nutrition/plan-templates/{id}/versions',
    'POST /nutrition/plan-template-drafts',
    'PUT /nutrition/plan-templates/{id}/draft',
    'PATCH /nutrition/plan-template-drafts/{id}',
    'POST /nutrition/plan-template-drafts/{id}/review',
    'POST /nutrition/plan-template-drafts/{id}/discard',
  ]);
  assert.ok(Object.isFrozen(LECTURAS) && Object.isFrozen(ESCRITURAS));
  const { be, pedidos } = con({}, { guardar: true });
  for (const nombre of ['/me/portfolio', 'toString', '__proto__', 'constructor']) {
    await assert.rejects(be.leer(nombre), ErrorDeBe);
    await assert.rejects(be.escribir(nombre), ErrorDeBe);
  }
  for (const id of [undefined, '', '../../me', 'x/versions', '00000000-0000-4000-8000-000000000001/../..']) await assert.rejects(be.leer('rutina', { id }), ErrorDeBe);
  assert.equal(pedidos.length, 0);
});

const LLAVE = `be_conexion_${'k'.repeat(43)}`;
const conLlave = (opciones, mas = {}) => {
  const falsa = beDeMentira(opciones);
  return { ...falsa, be: crearBe({ api, llave: LLAVE, correo: 'pro@example.invalid', clave: CLAVE, pedir: falsa.pedir, ...mas }) };
};

test('con una clave de conexión entra por su puerta, sin mandar el correo ni la contraseña, y vuelve a entrar cuando vence la hora', async () => {
  let veces = 0;
  const { be, pedidos } = conLlave({ responder: ({ ruta }) => (ruta === '/training/be-templates' && ++veces === 2 ? vacia(401) : null) });
  await be.leer('plantillasDeBe');
  await be.leer('plantillasDeBe');
  assert.deepEqual(pedidos.map((p) => p.ruta), ['/auth/connection-sessions', '/training/be-templates', '/training/be-templates', '/auth/connection-sessions', '/training/be-templates']);
  assert.deepEqual(pedidos[0].cuerpo, { key: LLAVE });
  assert.ok(!JSON.stringify(pedidos).includes(CLAVE) && !JSON.stringify(pedidos).includes('pro@'));
});

test('con una clave de conexión los casos quedan apagados, aunque se pidan', async () => {
  const { be, pedidos } = conLlave({}, { casos: true });
  assert.equal(be.conCasos, false);
  await assert.rejects(be.leer('seguimientos'), /no se puede leer/);
  assert.equal(pedidos.length, 0);
});

test('una clave que no lo es no se manda; una que no sirve, o que solo consulta, lo dice y nunca la muestra', async () => {
  for (const mala of ['mi contraseña', `be_conexion_${'k'.repeat(42)}`, ` ${LLAVE}`]) {
    assert.throws(() => crearBe({ api, llave: mala }), (e) => e instanceof ErrorDeBe && /no es una clave de conexión/.test(e.message) && !e.message.includes(mala));
  }
  const quitada = conLlave({ responder: ({ ruta }) => (ruta === '/auth/connection-sessions' ? vacia(401) : null) });
  for (let i = 0; i < 2; i++) await assert.rejects(quitada.be.leer('plantillasDeBe'), (e) => /ya no sirve/.test(e.message) && /Conectar un asistente/.test(e.message) && !e.message.includes(LLAVE));
  assert.equal(quitada.pedidos.length, 1, 'no insiste enseguida');
  const soloConsulta = conLlave({ responder: ({ ruta }) => (ruta === '/nutrition/plan-templates' ? vacia(403) : null) }, { guardar: true });
  await assert.rejects(soloConsulta.be.escribir('crearComidas', { cuerpo: {} }), (e) => e.codigo === 'SIN_PERMISO' && /También puede guardar plantillas/.test(e.message));
});

test('sin abrirle la puerta no guarda nada', async () => {
  for (const guardar of [undefined, false]) {
    const { be, pedidos } = con({}, { guardar });
    assert.equal(be.guarda, false);
    for (const nombre of Object.keys(ESCRITURAS)) await assert.rejects(be.escribir(nombre, { id: '00000000-0000-4000-8000-000000000001', cuerpo: {} }), ErrorDeBe);
    assert.equal(pedidos.length, 0);
  }
});

test('si la sesión vence justo al guardar, se repite con la misma clave: no se guarda dos veces', async () => {
  let veces = 0;
  const { be, pedidos } = con(
    { responder: ({ ruta }) => (ruta === '/nutrition/plan-templates' ? (++veces === 1 ? vacia(401) : new Response('{"data":{"templateId":"x"}}', { status: 201 })) : null) },
    { guardar: true },
  );
  await be.escribir('crearComidas', { cuerpo: {} });
  const claves = pedidos.filter((p) => p.ruta === '/nutrition/plan-templates').map((p) => p.clave);
  assert.equal(claves.length, 2);
  assert.ok(claves[0] && claves[0] === claves[1]);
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
  await assert.rejects(crearBe({ api }).leer('plantillasDeBe'), /Falta con qué entrar/);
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
