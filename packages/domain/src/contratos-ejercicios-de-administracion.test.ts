/**
 * DL-207 · el catálogo de ejercicios de todos en Administración (familia CEJ), en el dominio: TEST-CEJ-D01 a D05. Cada
 * prueba dice la mutación que la tiene que hacer fallar. Las de la API, con la base, son TEST-CEJ-01 a 06
 * (test/integration/ejercicios-de-todos.int-spec.ts) y el bloque CEJ de test/integration/contrato.int-spec.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CambiarEjercicioDeTodosRequestSchema,
  claveDeNombreAlternativo,
  ConsultarEjerciciosDeTodosRequestSchema,
  CrearEjercicioDeTodosRequestSchema,
  diferenciaDeNombresAlternativos,
  DisponibilidadDeEjercicioDeTodosRequestSchema,
  nombreComparable,
  problemasDeNombresAlternativos,
} from './contratos-ejercicios-de-administracion';
import { OPERACIONES } from './openapi';

test('TEST-CEJ-D01: las siete operaciones de la familia CEJ, en /admin, con el segundo factor y su fuente (mutación: sacar una o cambiar su ruta)', () => {
  const cej = OPERACIONES.filter((o) => o.id.startsWith('API-CEJ-'));
  assert.deepEqual(
    cej.map((o) => [o.id, o.metodo, o.ruta, o.autenticacion, o.idempotencia]),
    [
      ['API-CEJ-01', 'post', '/admin/exercises/query', 'SESSION_MFA', false],
      ['API-CEJ-02', 'get', '/admin/exercises/{exerciseId}', 'SESSION_MFA', false],
      ['API-CEJ-03', 'post', '/admin/exercises', 'SESSION_MFA', true],
      ['API-CEJ-04', 'post', '/admin/exercises/{exerciseId}/changes', 'SESSION_MFA', true],
      ['API-CEJ-05', 'post', '/admin/exercises/{exerciseId}/availability', 'SESSION_MFA', true],
      ['API-CEJ-06', 'post', '/admin/exercises/{exerciseId}/image-upload-intents', 'SESSION_MFA', true],
      ['API-CEJ-07', 'post', '/admin/exercises/{exerciseId}/image', 'SESSION_MFA', true],
    ],
  );
  for (const o of cej) assert.ok(o.fuente.includes('DL-207'), `${o.id} no cita DL-207`);
  // Las que escriben contra una versión declaran el 409 de la versión vieja.
  for (const id of ['API-CEJ-04', 'API-CEJ-05', 'API-CEJ-07'])assert.ok(cej.find((o) => o.id === id)!.errores[409]?.includes('VERSION_CONFLICT'), id);
});

test('TEST-CEJ-D02: los pedidos son estrictos y el nombre es obligatorio, con su largo (mutación: aflojar el esquema)', () => {
  assert.equal(CrearEjercicioDeTodosRequestSchema.safeParse({ name: 'Remo' }).success, true);
  assert.equal(CrearEjercicioDeTodosRequestSchema.safeParse({ name: '   ' }).success, false);
  assert.equal(CrearEjercicioDeTodosRequestSchema.safeParse({ name: 'x'.repeat(121) }).success, false);
  assert.equal(CrearEjercicioDeTodosRequestSchema.safeParse({ name: 'Remo', otra: 1 }).success, false);
  assert.equal(CrearEjercicioDeTodosRequestSchema.safeParse({ name: 'Remo', alternativeNames: [{ name: 'Row', language: 'EN', region: 'ar' }] }).success, false);
  assert.equal(CrearEjercicioDeTodosRequestSchema.safeParse({ name: 'Remo', alternativeNames: [{ name: 'Remo', language: 'ES', region: 'AR' }] }).success, true);
  assert.equal(CambiarEjercicioDeTodosRequestSchema.safeParse({ name: 'Remo' }).success, false, 'sin la versión que se vio');
  assert.equal(CambiarEjercicioDeTodosRequestSchema.safeParse({ expectedVersion: 'v3' }).success, true);
  assert.equal(DisponibilidadDeEjercicioDeTodosRequestSchema.safeParse({ expectedVersion: 'v3', decision: 'DELETE' }).success, false, 'no hay borrar');
  // DL-212: «Todos» (los disponibles y los dados de baja); otro estado, no.
  assert.equal(ConsultarEjerciciosDeTodosRequestSchema.safeParse({ state: 'ALL' }).success, true);
  assert.equal(ConsultarEjerciciosDeTodosRequestSchema.safeParse({ state: 'OTRO' }).success, false);
});

test('TEST-CEJ-D03: un nombre se compara sin tildes, mayúsculas ni espacios de más (mutación: comparar el texto crudo)', () => {
  assert.equal(nombreComparable('  Prés  de BANCA '), 'pres de banca');
  assert.equal(nombreComparable('Ñandú'), 'nandu');
  assert.equal(claveDeNombreAlternativo({ name: 'Hammer Curl', language: 'EN' }), claveDeNombreAlternativo({ name: 'hammer  curl', language: 'EN', region: null }));
  assert.notEqual(claveDeNombreAlternativo({ name: 'Remo', language: 'ES', region: 'AR' }), claveDeNombreAlternativo({ name: 'Remo', language: 'ES', region: 'ES' }));
});

test('TEST-CEJ-D04: los problemas de los nombres alternativos llevan la ruta del pedido (mutación: no mirar el nombre principal)', () => {
  assert.deepEqual(
    problemasDeNombresAlternativos('Vuelos laterales', [
      { name: 'VUELOS LATERALES', language: 'ES' },
      { name: 'Lateral raise', language: 'EN' },
      { name: 'lateral Raise', language: 'EN' },
      { name: 'Lateral raise', language: 'EN', region: 'US' },
    ]),
    [
      { code: 'ALTERNATIVE_NAME_IS_THE_NAME', path: 'alternativeNames[0].name' },
      { code: 'ALTERNATIVE_NAME_DUPLICATED', path: 'alternativeNames[2].name' },
    ],
  );
});

test('TEST-CEJ-D05: reemplazar la lista retira lo que falta y suma lo nuevo, sin tocar lo que sigue (mutación: retirar todo y volver a sumar)', () => {
  const vigentes = [
    { id: 'a', name: 'Hammer curl', language: 'EN', region: null },
    { id: 'b', name: 'Curl martillo', language: 'ES', region: 'AR' },
  ];
  const { retirar, sumar } = diferenciaDeNombresAlternativos(vigentes, [
    { name: 'hammer CURL', language: 'EN' },
    { name: 'Curl neutro', language: 'ES' },
    { name: 'Curl neutro', language: 'ES', region: null },
  ]);
  assert.deepEqual(retirar.map((r) => r.id), ['b']);
  assert.deepEqual(sumar, [{ name: 'Curl neutro', language: 'ES' }]);
  assert.deepEqual(diferenciaDeNombresAlternativos(vigentes, []).retirar.map((r) => r.id), ['a', 'b']);
});
