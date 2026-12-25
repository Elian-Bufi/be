/** DL-251 · Las favoritas del profesional: el contrato de API-FAV-01 a 06. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CodigoDeError } from './contratos';
import { FavoritasDeEntrenamientoResponseSchema, FavoritasDeNutricionResponseSchema, MarcaDeFavoritaResponseSchema, MarcaDePlantillaDeBeFavoritaResponseSchema, MAXIMO_DE_FAVORITAS } from './contratos-favoritas';
import { MarcarHabitualRequestSchema } from './contratos-habituales';
import { crearClienteBe } from './cliente-http';
import { OPERACIONES } from './openapi';

test('TEST-FAV-010 · viajan solo identificadores: ningún nombre, ningún contenido y nada de una persona', () => {
  const nut = { data: { recipeIds: ['r1'], mealTemplateIds: ['t1'] } };
  assert.deepEqual(FavoritasDeNutricionResponseSchema.parse(nut), nut);
  assert.equal(FavoritasDeNutricionResponseSchema.safeParse({ data: { ...nut.data, names: [] } }).success, false);
  assert.equal(FavoritasDeNutricionResponseSchema.safeParse({ data: { recipeIds: [{ recipeId: 'r1', name: 'Tarta' }], mealTemplateIds: [] } }).success, false);
  const ent = { data: { templateIds: ['t1'], baseTemplateKeys: ['BE-TORSO-PIERNA'] } };
  assert.deepEqual(FavoritasDeEntrenamientoResponseSchema.parse(ent), ent);
  assert.equal(FavoritasDeEntrenamientoResponseSchema.safeParse({ data: { templateIds: [], baseTemplateKeys: ['torso'] } }).success, false, 'una clave que no es de BE');
  assert.equal(MarcaDeFavoritaResponseSchema.safeParse({ data: { id: 'r1', state: 'MARKED' } }).success, true);
  assert.equal(MarcaDePlantillaDeBeFavoritaResponseSchema.safeParse({ data: { key: 'BE-TORSO-PIERNA', state: 'REMOVED' } }).success, true);
});

test('TEST-FAV-011 · las seis operaciones: el cuerpo de «Mis habituales», sin Idempotency-Key, con su 404 neutral y su tope (mutación: declararlas con clave, o sin el tope)', () => {
  const fav = OPERACIONES.filter((o) => o.id.startsWith('API-FAV-'));
  assert.deepEqual(
    fav.map((o) => `${o.id} ${o.metodo} ${o.ruta}`),
    [
      'API-FAV-01 get /nutrition/favorites',
      'API-FAV-02 patch /nutrition/favorites/recipes/{recipeId}',
      'API-FAV-03 patch /nutrition/favorites/meal-templates/{templateId}',
      'API-FAV-04 get /training/favorites',
      'API-FAV-05 patch /training/favorites/templates/{templateId}',
      'API-FAV-06 patch /training/favorites/base-templates/{key}',
    ],
  );
  for (const o of fav) {
    assert.equal(o.idempotencia, false, o.id);
    assert.match(o.fuente, /DL-251/, o.id);
    if (o.metodo !== 'patch') continue;
    assert.equal(o.request, MarcarHabitualRequestSchema, o.id);
    assert.deepEqual(o.errores[404], ['RESOURCE_NOT_FOUND'], o.id);
    assert.deepEqual(o.errores[422], ['TOO_MANY_FAVORITES'], o.id);
    assert.match(o.resumen, new RegExp(`Hasta ${MAXIMO_DE_FAVORITAS} de esta clase`), o.id);
  }
  assert.equal(CodigoDeError.TOO_MANY_FAVORITES, 'TOO_MANY_FAVORITES');
});

test('TEST-FAV-012 · el cliente pide cada ruta con su cuerpo, y escapa lo que va en la dirección', async () => {
  const pedidos: string[] = [];
  const api = crearClienteBe({
    baseUrl: 'https://be.invalid/api/v1',
    superficie: 'WEB',
    fetch: (async (url: string, init: { method?: string; body?: string }) => {
      pedidos.push(`${init.method ?? 'GET'} ${new URL(url).pathname} ${init.body ?? ''}`.trim());
      return new Response('{}', { status: 500 });
    }) as never,
  });
  await api.listarFavoritasDeNutricion('t');
  await api.marcarRecetaFavorita('t', 'a/b', { state: 'MARKED' });
  await api.marcarPlantillaNutricionalFavorita('t', 'p1', { state: 'REMOVED' });
  await api.listarFavoritasDeEntrenamiento('t');
  await api.marcarPlantillaDeEntrenamientoFavorita('t', 'p2', { state: 'MARKED' });
  await api.marcarPlantillaDeBeFavorita('t', 'BE-TORSO-PIERNA', { state: 'MARKED' });
  assert.deepEqual(pedidos, [
    'GET /api/v1/nutrition/favorites',
    'PATCH /api/v1/nutrition/favorites/recipes/a%2Fb {"state":"MARKED"}',
    'PATCH /api/v1/nutrition/favorites/meal-templates/p1 {"state":"REMOVED"}',
    'GET /api/v1/training/favorites',
    'PATCH /api/v1/training/favorites/templates/p2 {"state":"MARKED"}',
    'PATCH /api/v1/training/favorites/base-templates/BE-TORSO-PIERNA {"state":"MARKED"}',
  ]);
});
