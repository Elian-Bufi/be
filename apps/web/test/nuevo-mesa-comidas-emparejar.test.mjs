/**
 * Emparejar las opciones de cada comida (`app/nuevo/mesa/comidas/emparejar.ts`): a qué parte va cada plato, con qué cantidades queda y qué
 * no se toca.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const P = await import('../src/app/nuevo/mesa/comidas/emparejar.ts');
const L = await import('../src/app/nuevo/mesa/comidas/lectura.ts');
const { esElMismoDia } = await import('../src/app/nuevo/mesa/comidas/plato.ts');

const A = '00000001-0000-4000-8000-000000000000';
const SIN_DATO = '00000002-0000-4000-8000-000000000000';
// 100 g dan 100 kcal: los gramos y las calorías son el mismo número.
const alimento = { composition: { referenceAmount: '100g', energyKcal: 100, proteinG: 10, carbohydrateG: 10, fatG: 2, fiberG: null }, foodGroup: null };
const delCatalogo = (id) => (id === A ? alimento : null);
const plato = (label, value, id = A) => ({ label, items: [{ catalogItemId: id, quantity: value === null ? null : { value, unit: 'g' }, preparationState: null, note: null }] });
const dia = (...comidas) => ({ label: 'Todos los días', meals: comidas.map((options, j) => ({ label: `Comida ${j + 1}`, prescriptionMode: 'DISH_OPTIONS', options })) });
const leer = (d) => L.leerElDia(d, 0, { nombres: { [A]: 'Algo', [SIN_DATO]: 'Otro' }, recetas: {} }, L.composicionesDe([A, SIN_DATO], delCatalogo), delCatalogo, null);
const susItems = (o) => o.items;
const partes = (d, hacia, objetivo = null, quietos = new Set()) => P.lasPartes(leer(d), hacia, objetivo, quietos).map((p) => p.parte);
const gramos = (d) => d.meals.map((m) => m.options.map((o) => o.items[0].quantity?.value ?? null));

test('al promedio de su comida, de a cuartos y sin pasar de la mitad ni de dos veces y media', () => {
  const d = dia([plato('a', 400), plato('b', 600)], [plato('c', 100), plato('d', 2000)]);
  assert.deepEqual(partes(d, 'promedio'), [1.25, 0.75, 2.5, 0.5]);
  assert.deepEqual(gramos(P.elDiaParejo(d, P.lasPartes(leer(d), 'promedio', null, new Set()), susItems)), [[500, 450], [250, 1000]]);
});

test('al objetivo, cada comida pone lo que hoy pesa en el día', () => {
  const d = dia([plato('a', 400), plato('b', 400)], [plato('c', 600)]);
  assert.deepEqual(partes(d, 'objetivo', 1500), [1.5, 1.5, 1.5]);
  // Con una comida sin contar, el objetivo no se reparte: las otras cargarían con todo.
  const aMedias = dia([plato('a', 400), plato('b', 600)], [plato('c', null)]);
  assert.equal(P.seReparteElObjetivo(leer(aMedias), 1500), false);
  assert.deepEqual(partes(aMedias, 'objetivo', 1500), [1.25, 0.75]);
  assert.equal(P.seReparteElObjetivo(leer(d), null), false);
});

test('hacia el objetivo, el día queda más parejo y más cerca que redondeando cada plato por su lado', () => {
  // Las calorías de una plantilla de verdad contra un objetivo de 2.699: plato por plato, crecían dos de diez y el día se abría de 67 a 268.
  const comidas = [[567, 555, 561], [813, 798, 801], [318, 304], [761, 770, 744]];
  const d = dia(...comidas.map((c, j) => c.map((kcal, k) => plato(`${j}-${k}`, kcal))));
  const lasDe = (partes) => comidas.map((c, j) => c.map((kcal, k) => kcal * partes.find((p) => p.j === j && p.k === k).parte));
  const extremos = (l) => [Math.min, Math.max].map((cual) => l.reduce((s, c) => s + cual(...c), 0));
  const [menos, mas] = extremos(lasDe(P.lasPartes(leer(d), 'objetivo', 2699, new Set())));
  assert.ok(mas - menos < 100, `se abre ${mas - menos}`);
  assert.ok(Math.max(Math.abs(2699 - menos), Math.abs(mas - 2699)) < 130, `${menos} a ${mas}`);
  // Con una sola opción por comida, un faltante menor a un octavo antes no cambiaba nada.
  const solas = dia([plato('a', 600)], [plato('b', 800)], [plato('c', 300)], [plato('d', 750)]);
  const [unico] = extremos([600, 800, 300, 750].map((kcal, j) => [kcal * partes(solas, 'objetivo', 2700)[j]]));
  assert.ok(Math.abs(unico - 2700) < 60, String(unico));
  // El que queda quieto no se mueve, y los demás lo compensan sin pasar del cuarto de al lado.
  const quieto = P.lasPartes(leer(d), 'objetivo', 2699, new Set(['3-0']));
  assert.equal(quieto.find((p) => p.j === 3 && p.k === 0).parte, 1);
  assert.ok(quieto.every((p) => p.parte === 1 || p.parte === 1.25), JSON.stringify(quieto.map((p) => p.parte)));
});

test('hacia el objetivo tampoco se pasa de la mitad ni de dos veces y media', () => {
  const d = dia([plato('a', 400)], [plato('b', 600)]);
  assert.deepEqual(partes(d, 'objetivo', 9000), [2.5, 2.5]);
  assert.deepEqual(partes(d, 'objetivo', 100), [0.5, 0.5]);
});

test('entre dos redondeos que dejan el día igual de cerca, el que menos mueve el peso de cada comida', () => {
  // 1.1 de lo de ahora: subir un cuarto cualquiera de las dos deja el día casi igual; a cada una le tocan 440 y 660.
  const d = dia([plato('a', 400)], [plato('b', 404)]);
  const meta = (kcal) => (kcal * 904) / 804;
  const quedan = partes(d, 'objetivo', 904);
  const lejos = (ps) => Math.abs(ps[0] * 400 - meta(400)) + Math.abs(ps[1] * 404 - meta(404));
  const otras = [[1, 1.25], [1.25, 1]].filter((ps) => Math.round(Math.abs(904 - ps[0] * 400 - ps[1] * 404) / 10) === Math.round(Math.abs(904 - quedan[0] * 400 - quedan[1] * 404) / 10));
  assert.ok(otras.length === 2 && otras.every((ps) => lejos(quedan) <= lejos(ps) + 1e-9), JSON.stringify(quedan));
});

test('el que se destilda y el que no se puede contar vuelven como estaban', () => {
  const d = dia([plato('a', 400), plato('b', 600), plato('c', 300, SIN_DATO)]);
  const queda = P.elDiaParejo(d, P.lasPartes(leer(d), 'promedio', null, new Set(['0-1'])), susItems);
  assert.deepEqual(gramos(queda), [[500, 600, 300]]);
  assert.equal(queda.meals[0].options[1], d.meals[0].options[1]);
  assert.equal(queda.meals[0].options[2], d.meals[0].options[2]);
});

test('hay algo para emparejar solo con dos platos contados en la misma comida', () => {
  assert.equal(P.seEmpareja(leer(dia([plato('a', 400)], [plato('b', 300)]))), false);
  assert.equal(P.seEmpareja(leer(dia([plato('a', 400), plato('b', null)]))), false);
  assert.equal(P.seEmpareja(leer(dia([plato('a', 400), plato('b', 300)]))), true);
});

test('las cantidades que quedan se pueden servir, y lo demás del alimento no cambia', () => {
  const item = (quantity, mas = {}) => ({ catalogItemId: A, quantity, preparationState: 'COOKED', note: 'sin sal', ...mas });
  assert.deepEqual(P.enEsaParte(item({ value: 130, unit: 'g' }), 0.75), item({ value: 100, unit: 'g' }));
  assert.deepEqual(P.enEsaParte(item({ value: 10, unit: 'g' }), 0.75).quantity, { value: 8, unit: 'g' });
  assert.deepEqual(P.enEsaParte(item({ value: 1, unit: 'unit' }), 0.75).quantity, { value: 1, unit: 'unit' });
  assert.deepEqual(P.enEsaParte(item({ value: 3, unit: 'unit' }), 0.5).quantity, { value: 1.5, unit: 'unit' });
  const tazas = P.enEsaParte(item({ value: 480, unit: 'g' }, { householdMeasure: { kind: 'CUP', count: 2, amountPerUnit: 240 } }), 0.75);
  assert.deepEqual([tazas.quantity.value, tazas.householdMeasure.count], [360, 1.5]);
  const huevos = (count, parte) => P.enEsaParte(item({ value: 50 * count, unit: 'g' }, { householdMeasure: { kind: 'UNIT', count, amountPerUnit: 50 } }), parte);
  assert.deepEqual([huevos(1, 1.25), huevos(1, 0.75), huevos(3, 0.75), huevos(2, 1.25)].map((x) => [x.householdMeasure.count, x.quantity.value]), [[1.5, 75], [1, 50], [2.5, 125], [2.5, 125]]);
  // Achicar nunca agranda: un cuarto de unidad no se sirve por la mitad.
  assert.deepEqual(P.enEsaParte(item({ value: 0.25, unit: 'unit' }), 0.5).quantity, { value: 0.25, unit: 'unit' });
  const sin = item(null);
  assert.equal(P.enEsaParte(sin, 2), sin);
});

test('se dice en cuartos', () => {
  assert.deepEqual([0.5, 0.75, 1.25, 1.5, 2, 2.25].map(P.queParte), ['a la mitad', 'a ¾ de lo de ahora', 'a 1¼ de lo de ahora', 'a 1½ de lo de ahora', 'al doble', 'a 2¼ de lo de ahora']);
});

test('cuánto cambió se dice por lo que quedó, no por lo que se buscaba', () => {
  assert.deepEqual([['400', '200'], ['100', '150'], ['400', '405'], ['400', '400'], [null, '3']].map(([a, b]) => P.cuantoCambio(a, b)), ['a la mitad', 'a 1½ de lo de ahora', 'cambia apenas', null, null]);
});

test('lo de antes y lo de ahora van en la misma escala, con objetivo o sin él', () => {
  const [antes, ahora] = [dia([plato('a', 400), plato('b', 600)]), dia([plato('a', 500), plato('b', 450)])].map((d) => ['energyKcal'].map((n) => L.loQueDa(leer(d), 0, {}, n)));
  for (const objetivo of [null, { energyKcal: 500, proteinG: null, carbohydrateG: null, fatG: null }]) {
    const [r] = P.enLaMismaRegla(ahora, antes, objetivo);
    assert.ok(Math.abs(r.ahora.hasta / r.antes.hasta - 500 / 600) < 1e-9);
    assert.ok(r.antes.hasta <= 1 && r.ahora.desde > r.antes.desde);
  }
});

test('el día cambió si cambió un plato, el orden o el nombre de una comida; que le pongan identificadores, no', () => {
  const d = dia([plato('a', 400), plato('b', 600)]);
  const guardado = { ...d, dayTypeId: 'x', meals: d.meals.map((m) => ({ ...m, mealId: 'y', options: m.options.map((o) => ({ ...o, optionId: 'z' })) })) };
  assert.equal(esElMismoDia(guardado, d), true);
  assert.equal(esElMismoDia(dia([plato('b', 600), plato('a', 400)]), d), false);
  assert.equal(esElMismoDia(dia([plato('a', 400), plato('b', 605)]), d), false);
  assert.equal(esElMismoDia(undefined, d), false);
});
