/**
 * DL-219 · la foto de perfil en el dominio: la finalidad nueva, los límites, la lectura de `identityIds` y el cliente.
 * Datos sintéticos.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearClienteAdministrativo } from './cliente-administrativo';
import { crearClienteBe } from './cliente-http';
import { FotoDePerfilSchema, leerIdentidadesDeLaLectura, MAXIMO_DE_FOTOS_POR_LECTURA, QuitarFotoDePerfilResponseSchema } from './contratos-foto-de-perfil';
import { FinalidadDeMedioSchema, IntencionDeSubidaRequestSchema, LIMITES_DE_MEDIO } from './contratos-medios';

const A = '0b6f1c1e-1111-4a2b-8c3d-000000000001';
const B = '0b6f1c1e-1111-4a2b-8c3d-000000000002';

test('PROFILE_PHOTO es una finalidad de medio, y la intención la acepta', () => {
  assert.ok(FinalidadDeMedioSchema.options.includes('PROFILE_PHOTO'));
  const r = IntencionDeSubidaRequestSchema.safeParse({ purpose: 'PROFILE_PHOTO', contentType: 'image/webp', byteSize: 50_000, provenance: 'PERSON_PROVIDED', authorship: null });
  assert.equal(r.success, true);
});

test('la foto se guarda cuadrada: 640 px el tamaño medio y 256 la miniatura; de a 100 por lectura', () => {
  assert.equal(LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil, 640);
  assert.equal(LIMITES_DE_MEDIO.ladoDeLaMiniaturaDePerfil, 256);
  assert.equal(MAXIMO_DE_FOTOS_POR_LECTURA, 100);
});

test('leerIdentidadesDeLaLectura: sin repetir y en minúscula; vacío, inválido o más de 100, null', () => {
  assert.deepEqual(leerIdentidadesDeLaLectura(`${A},${B.toUpperCase()},${A}`), [A, B]);
  assert.deepEqual(leerIdentidadesDeLaLectura(` ${A} `), [A]);
  assert.equal(leerIdentidadesDeLaLectura(''), null);
  assert.equal(leerIdentidadesDeLaLectura(undefined), null);
  assert.equal(leerIdentidadesDeLaLectura(['x']), null);
  assert.equal(leerIdentidadesDeLaLectura(`${A},no-es-un-id`), null);
  const muchas = Array.from({ length: 101 }, (_, i) => `0b6f1c1e-1111-4a2b-8c3d-${String(i).padStart(12, '0')}`);
  assert.equal(leerIdentidadesDeLaLectura(muchas.join(',')), null);
  assert.equal(leerIdentidadesDeLaLectura(muchas.slice(0, 100).join(','))?.length, 100);
});

test('la foto trae dos rutas firmadas de API-MED-04; quitar sin foto responde null', () => {
  const foto = { identityId: A, mediaId: B, thumbnail: '/media/content/abc.def', medium: '/media/content/ghi.jkl', expiresAt: '2026-12-03T12:00:00.000Z', updatedAt: '2026-12-03T11:00:00.000Z' };
  assert.equal(FotoDePerfilSchema.safeParse(foto).success, true);
  assert.equal(FotoDePerfilSchema.safeParse({ ...foto, thumbnail: 'https://otro.example/x.webp' }).success, false);
  assert.equal(QuitarFotoDePerfilResponseSchema.safeParse({ data: { removedMediaId: null } }).success, true);
});

test('los clientes piden las rutas del contrato', async () => {
  const pedidos: { url: string; metodo: string }[] = [];
  const fetchFalso = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, metodo: init.method ?? 'GET' });
    return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  const cliente = crearClienteBe({ baseUrl: 'https://api.example/api/v1', superficie: 'WEB', fetch: fetchFalso });
  const r = await cliente.fotosDePerfil('t', [A, B]);
  assert.equal(r.ok, true);
  const admin = crearClienteAdministrativo({ baseUrl: 'https://api.example/api/v1', fetch: fetchFalso });
  await admin.fotosDePerfil('t', [A]);
  assert.deepEqual(pedidos, [
    { url: `https://api.example/api/v1/profile-photos?identityIds=${A},${B}`, metodo: 'GET' },
    { url: `https://api.example/api/v1/admin/profile-photos?identityIds=${A}`, metodo: 'GET' },
  ]);
});
