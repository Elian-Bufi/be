/**
 * DL-228 · la opción de receta adaptada para la persona: cuándo está adaptada, y que la marca vaya solo en la lectura del
 * profesional (la referencia de la receta y lo que lee la APK no cambian: DL-121).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OpcionDeComidaDelProfesionalSchema, OpcionDeComidaEntradaSchema, RecetaDeOpcionDelProfesionalSchema, RecetaDeOpcionSchema } from './contratos-nutricion';
import { OpcionConMacrosSchema } from './contratos-registro-de-comidas';
import { opcionAdaptada } from './receta-adaptada';

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const item = (catalogItemId: string, value: number | null, extra: { unit?: 'g' | 'ml' | 'unit'; preparationState?: 'RAW' | 'COOKED' | null; note?: string | null } = {}) => ({
  catalogItemId,
  quantity: value === null ? null : { value, unit: extra.unit ?? 'g' },
  preparationState: extra.preparationState === undefined ? 'COOKED' : extra.preparationState,
  note: extra.note ?? null,
});
const PORCION = [item('arroz', 160), item('pollo', 120), item('aceite', 8, { unit: 'ml', preparationState: 'RAW' })];

test('DL-228 · la porción tal cual, o en otro orden, no está adaptada', () => {
  assert.equal(opcionAdaptada(PORCION, PORCION), false);
  assert.equal(opcionAdaptada([PORCION[2]!, PORCION[0]!, PORCION[1]!], PORCION), false, 'el orden no cuenta');
  // La medida casera es otra forma de escribir la misma cantidad; una nota vacía no es una nota.
  assert.equal(opcionAdaptada(PORCION.map((it) => ({ ...it, householdMeasure: { kind: 'CUP', count: 1, amountPerUnit: 160 } })), PORCION), false);
  assert.equal(opcionAdaptada(PORCION.map((it) => ({ ...it, note: '' })), PORCION), false);
});

test('DL-228 · otra cantidad, unidad, estado, nota o alimento; uno más o uno menos: adaptada', () => {
  assert.equal(opcionAdaptada([item('arroz', 120), PORCION[1]!, PORCION[2]!], PORCION), true, 'otra cantidad');
  assert.equal(opcionAdaptada([item('arroz', 160, { unit: 'ml' }), PORCION[1]!, PORCION[2]!], PORCION), true, 'otra unidad');
  assert.equal(opcionAdaptada([item('arroz', 160, { preparationState: 'RAW' }), PORCION[1]!, PORCION[2]!], PORCION), true, 'otro estado');
  assert.equal(opcionAdaptada([item('arroz', 160, { note: 'Integral' }), PORCION[1]!, PORCION[2]!], PORCION), true, 'una nota');
  assert.equal(opcionAdaptada([item('quinoa', 160), PORCION[1]!, PORCION[2]!], PORCION), true, 'otro alimento');
  assert.equal(opcionAdaptada([...PORCION, item('palta', 50)], PORCION), true, 'uno más');
  assert.equal(opcionAdaptada(PORCION.slice(0, 2), PORCION), true, 'uno menos');
  assert.equal(opcionAdaptada([item('arroz', null), PORCION[1]!, PORCION[2]!], PORCION), true, 'sin cantidad no es la porción');
});

test('DL-228 · la marca va en una extensión del profesional; la referencia de la receta y lo que lee la APK no cambian', () => {
  const referencia = { recipeId: ID(1), recipeVersionId: ID(2), versionNumber: 3, name: 'Pollo con arroz', servings: 2 };
  // Estricta como antes: la APK instalada la extiende y rechazaría un campo que no conoce (DL-121).
  assert.equal(RecetaDeOpcionSchema.safeParse(referencia).success, true);
  assert.equal(RecetaDeOpcionSchema.safeParse({ ...referencia, adapted: true }).success, false);
  assert.equal(OpcionConMacrosSchema.shape.recipe.safeParse({ ...referencia, description: null, steps: [], adapted: true }).success, false, 'lo que lee la app no la conoce');
  // La del profesional, con de dónde es y si se adaptó, las dos obligatorias.
  assert.equal(RecetaDeOpcionDelProfesionalSchema.safeParse({ ...referencia, origin: 'BE_RECIPE_BOOK', adapted: true }).success, true);
  assert.equal(RecetaDeOpcionDelProfesionalSchema.safeParse({ ...referencia, origin: 'OWN' }).success, false);
  assert.equal(RecetaDeOpcionDelProfesionalSchema.safeParse({ ...referencia, origin: 'OTRA', adapted: false }).success, false);
  const opcion = { optionId: ID(4), label: 'Pollo con arroz', order: 1, items: [], recipe: { ...referencia, origin: 'OWN', adapted: false } };
  assert.equal(OpcionDeComidaDelProfesionalSchema.safeParse(opcion).success, true);
  // La entrada de una opción de receta puede traer sus ítems (antes se rechazaban en la API).
  assert.equal(OpcionDeComidaEntradaSchema.safeParse({ label: 'Pollo con arroz', recipeVersionId: ID(2), items: [{ catalogItemId: ID(5), quantity: { value: 100, unit: 'g' }, preparationState: 'COOKED' }] }).success, true);
});
