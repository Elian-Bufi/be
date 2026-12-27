/** DL-262 · Las claves de conexión: hasta dónde llega una, y el contrato de API-CNX-01 a 04. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMA_DE_LA_CLAVE_DE_CONEXION, LO_QUE_PUEDE_UNA_CONEXION, puedeConUnaConexion } from './claves-de-conexion';
import { crearClienteBe } from './cliente-http';
import { ClaveDeConexionCreadaResponseSchema, ClavesDeConexionResponseSchema, CrearClaveDeConexionRequestSchema } from './contratos-conexiones';
import { COPY_CONEXIONES } from './copy-conexiones';
import { OPERACIONES } from './openapi';

const ID = '3f2c1a9e-5b77-4c1e-9a3b-0d8f6e2b7c11';

test('TEST-CNX-001 · la lista es esta y ninguna otra: sumar una operación es una decisión', () => {
  assert.deepEqual(
    LO_QUE_PUEDE_UNA_CONEXION.map((p) => `${p.guarda ? 'guarda' : 'lee'} ${p.metodo} ${p.ruta}`),
    [
      'lee POST /training/exercises/search',
      'lee POST /nutrition/catalog-items/search',
      'lee POST /nutrition/recipe-calculations',
      'lee GET /nutrition/recipe-book',
      'lee GET /training/be-templates',
      'lee GET /training/plan-templates',
      'lee GET /training/plan-templates/{id}',
      'lee GET /training/plan-template-drafts',
      'lee GET /training/plan-template-drafts/{id}',
      'lee GET /nutrition/plan-templates',
      'lee GET /nutrition/plan-templates/{id}',
      'lee GET /nutrition/plan-template-drafts',
      'lee GET /nutrition/plan-template-drafts/{id}',
      'guarda POST /training/plan-template-drafts',
      'guarda PUT /training/plan-templates/{id}/draft',
      'guarda PATCH /training/plan-template-drafts/{id}',
      'guarda POST /training/plan-template-drafts/{id}/review',
      'guarda POST /training/plan-template-drafts/{id}/discard',
      'guarda POST /nutrition/plan-templates',
      'guarda POST /nutrition/plan-templates/{id}/versions',
      'guarda POST /nutrition/plan-template-drafts',
      'guarda PUT /nutrition/plan-templates/{id}/draft',
      'guarda PATCH /nutrition/plan-template-drafts/{id}',
      'guarda POST /nutrition/plan-template-drafts/{id}/review',
      'guarda POST /nutrition/plan-template-drafts/{id}/discard',
    ],
  );
});

test('TEST-CNX-002 · cada una existe en BE, y lo que guarda pide una clave que lo permita', () => {
  const sinNombres = (ruta: string) => ruta.replace(/\{\w+\}/g, '{id}');
  const deBe = new Set(OPERACIONES.map((o) => `${o.metodo.toUpperCase()} ${sinNombres(o.ruta)}`));
  for (const p of LO_QUE_PUEDE_UNA_CONEXION) {
    assert.ok(deBe.has(`${p.metodo} ${p.ruta}`), `BE no tiene ${p.metodo} ${p.ruta}`);
    const ruta = p.ruta.replace('{id}', ID);
    assert.equal(puedeConUnaConexion(p.metodo, ruta, true), true, ruta);
    assert.equal(puedeConUnaConexion(p.metodo, ruta, false), !p.guarda, ruta);
  }
});

test('TEST-CNX-003 · de todas las operaciones de BE pasan solo esas: ninguna de una persona, de la cuenta ni de Administración', () => {
  const pasan = OPERACIONES.filter((o) => puedeConUnaConexion(o.metodo.toUpperCase(), o.ruta.replace(/\{\w+\}/g, ID), true));
  assert.equal(pasan.length, LO_QUE_PUEDE_UNA_CONEXION.length);
  for (const o of pasan) assert.doesNotMatch(o.ruta, /advisees|\/me\/|admin|auth|follow|publish|archive/, o.id);
});

test('TEST-CNX-004 · una ruta escrita de otra manera no pasa', () => {
  for (const ruta of [
    '/training/plan-templates/',
    '//training/plan-templates',
    '/Training/plan-templates',
    '/training/plan-templates/..%2f..%2fme',
    `/training/plan-templates/${ID}/../../../me/follow-ups`,
    `/training/plan-templates/${ID}/archive`,
    `/training/plan-templates/${ID}?x=1`,
    `/training/plan-templates/${ID}\n`,
    '/training/plan-templates/otra-cosa',
    `/advisees/${ID}/training/plans`,
    '/me/connection-keys',
    '',
  ]) {
    assert.equal(puedeConUnaConexion('GET', ruta, true), false, JSON.stringify(ruta));
  }
  for (const metodo of ['DELETE', 'HEAD', 'OPTIONS', 'get', '']) assert.equal(puedeConUnaConexion(metodo, '/training/plan-templates', true), false, metodo);
});

test('TEST-CNX-005 · la clave viaja solo al crearla; la lista no la trae', () => {
  const key = { keyId: ID, name: 'Claude en mi notebook', ending: 'aZ_9', canSave: false, state: 'ACTIVE', createdAt: '2026-12-26T18:00:00.000Z', expiresAt: '2027-03-26T18:00:00.000Z', lastUsedAt: null };
  const secret = `be_conexion_${'a'.repeat(43)}`;
  assert.match(secret, FORMA_DE_LA_CLAVE_DE_CONEXION);
  assert.equal(ClaveDeConexionCreadaResponseSchema.safeParse({ data: { key, secret } }).success, true);
  assert.equal(ClavesDeConexionResponseSchema.safeParse({ data: [key] }).success, true);
  assert.equal(ClavesDeConexionResponseSchema.safeParse({ data: [{ ...key, secret }] }).success, false);
  assert.equal(CrearClaveDeConexionRequestSchema.safeParse({ name: '   ', canSave: true }).success, false);
  assert.equal(CrearClaveDeConexionRequestSchema.safeParse({ name: 'a'.repeat(41), canSave: true }).success, false);
  assert.equal(CrearClaveDeConexionRequestSchema.safeParse({ name: 'Claude' }).success, false, 'si puede guardar se dice siempre: no hay un valor que se suponga');
});

test('TEST-CNX-006 · el cliente pide cada ruta, y escapa lo que va en la dirección', async () => {
  const pedidos: string[] = [];
  const api = crearClienteBe({
    baseUrl: 'https://be.invalid/api/v1',
    superficie: 'WEB',
    fetch: (async (url: string, init: { method?: string; body?: string }) => {
      pedidos.push(`${init.method ?? 'GET'} ${new URL(url).pathname} ${init.body ?? ''}`.trim());
      return new Response('{}', { status: 500 });
    }) as never,
  });
  await api.clavesDeConexion('t');
  await api.crearClaveDeConexion('t', { name: 'Claude', canSave: false });
  await api.quitarClaveDeConexion('t', 'a/b');
  assert.deepEqual(pedidos, ['GET /api/v1/me/connection-keys', 'POST /api/v1/me/connection-keys {"name":"Claude","canSave":false}', 'DELETE /api/v1/me/connection-keys/a%2Fb']);
});

test('TEST-CNX-007 · la pantalla dice hasta dónde llega y qué la deja sin efecto', () => {
  assert.match(COPY_CONEXIONES.queNo, /No llega a las personas/);
  assert.match(COPY_CONEXIONES.creadaTexto, /única vez/);
  assert.match(COPY_CONEXIONES.cuandoDejan, /90 días.*cerrás todas las sesiones/);
});
