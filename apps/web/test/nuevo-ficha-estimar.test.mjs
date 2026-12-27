// Estimar una comida contada con palabras: qué suma, qué queda afuera y qué se manda.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { CorregirIngestaRequestSchema } from '@be/domain';

const HOOKS = `
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && context.parentURL && !/\\.(ts|tsx|mjs|js|json|css)$/.test(specifier)) {
    const candidata = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(candidata))) return next(candidata.href, context);
  }
  return next(specifier, context);
}`;
register(`data:text/javascript,${encodeURIComponent(HOOKS)}`);
const E = await import('../src/app/nuevo/personas/ficha/nutricion/estimar/estimar.ts');

const arroz = { catalogItemId: '11111111-1111-4111-8111-111111111111', name: 'Arroz cocido', composition: { referenceAmount: '100g', energyKcal: 130, proteinG: 2.7, carbohydrateG: 28, fatG: 0.3 } };
const leche = { catalogItemId: '22222222-2222-4222-8222-222222222222', name: 'Leche', composition: { referenceAmount: '100ml', energyKcal: 60, proteinG: 3, carbohydrateG: 5, fatG: 3 } };
const con = (van, clave, cuanto) => van.map((x) => (x.clave === clave ? { ...x, cuanto } : x));

test('sin cantidad o fuera del catálogo no suma cero: queda afuera y se cuenta', () => {
  let van = E.sumarUno([], arroz, '');
  assert.deepEqual([E.loQueSuma(van).total, E.loQueSuma(van).afuera], [null, 1]);
  van = E.sumarUno(con(van, 1, '200'), null, ' salsa de la abuela ');
  assert.deepEqual(van.map((x) => [x.clave, x.que]), [[1, 'Arroz cocido'], [2, 'salsa de la abuela']]);
  const { total, afuera } = E.loQueSuma(van);
  assert.equal(Number(total.energyKcal.exacto), 260);
  assert.equal(afuera, 1);
});

test('lo que se mide cada 100 ml va en mililitros, y no borra lo que suma el plato', () => {
  const van = con(con(E.sumarUno(E.sumarUno([], arroz, ''), leche, ''), 1, '200'), 2, '200');
  assert.deepEqual(van.map(E.enQueSeMide), ['g', 'ml']);
  assert.equal(E.enQueSeMide({ alimento: null }), 'g');
  const { total, afuera } = E.loQueSuma(van);
  assert.deepEqual([Number(total.energyKcal.exacto), afuera], [380, 0]);
  const cuerpo = E.laEstimacion(van);
  assert.equal(CorregirIngestaRequestSchema.safeParse(cuerpo).success, true);
  assert.deepEqual(cuerpo.structuredEstimate.items.map((x) => x.quantity), [{ value: 200, unit: 'g' }, { value: 200, unit: 'ml' }]);
  assert.match(E.laCuentaEscrita(cuerpo.estimationStatement), /^380 kcal/);
});

test('una cantidad que no se entiende frena; vacía, no', () => {
  assert.equal(E.laCantidad(''), null);
  assert.equal(E.laCantidad('82,5'), 82.5);
  for (const mal of ['0', '-3', 'un plato', '90000']) assert.equal(E.laCantidad(mal), 'ilegible', mal);
  const van = con(E.sumarUno(E.sumarUno([], arroz, ''), arroz, ''), 2, 'mucho');
  assert.equal(E.elPrimeroMal(van).clave, 2);
});

test('cada cantidad que no sirve dice por qué', () => {
  assert.equal(E.queTieneLaCantidad('', 'g'), null);
  assert.equal(E.queTieneLaCantidad('5000', 'g'), null);
  assert.equal(E.queTieneLaCantidad('6000', 'g').replaceAll('\u00a0', ' '), 'Hasta 5.000 g por alimento.');
  assert.equal(E.queTieneLaCantidad('6000', 'ml').replaceAll('\u00a0', ' '), 'Hasta 5.000 ml por alimento.');
  assert.equal(E.queTieneLaCantidad('0', 'g'), 'Tiene que ser más de cero.');
  assert.match(E.queTieneLaCantidad('1.500', 'g'), /sin punto de miles/);
  assert.notEqual(E.queTieneLaCantidad('un plato', 'g'), E.queTieneLaCantidad('0', 'g'));
});

test('lo que se manda es lo que acepta BE, con la cuenta escrita', () => {
  const van = E.sumarUno(con(E.sumarUno([], arroz, ''), 1, '200'), null, 'salsa');
  const cuerpo = E.laEstimacion(van);
  assert.equal(CorregirIngestaRequestSchema.safeParse(cuerpo).success, true);
  assert.deepEqual(cuerpo.structuredEstimate.items[1], { catalogItemId: null, description: 'salsa', quantity: null });
  assert.match(E.laCuentaEscrita(cuerpo.estimationStatement), /^Al menos 260 kcal/);
  assert.equal(E.laCuentaEscrita(E.laEstimacion(E.sumarUno([], null, 'salsa')).estimationStatement), null);
  assert.equal(E.laCuentaEscrita('La hice a ojo.'), null);
});
