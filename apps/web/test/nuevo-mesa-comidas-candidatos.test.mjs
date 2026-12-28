/**
 * La mesa de comidas: los platos que se pueden traer a una comida (`app/nuevo/mesa/comidas/candidatos.ts`): de otra comida, de una
 * habitual, y los que se parecen a otro en calorías y macronutrientes.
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

const C = await import('../src/app/nuevo/mesa/comidas/candidatos.ts');
const E = await import('../src/app/nuevo/mesa/comidas/estructura.ts');

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const item = (n, value = 100) => ({ catalogItemId: id(n), quantity: { value, unit: 'g' }, preparationState: 'RAW', note: null });
const op = (label, n, value) => ({ optionId: id(n + 500), label, items: [{ ...item(n, value), itemId: id(n + 700) }] });
const comida = (label, options, n) => ({ mealId: id(n), label, prescriptionMode: 'DISH_OPTIONS', options });
const plan = () => [
  { label: 'Entreno', meals: [comida('Desayuno', [op('Avena', 1)], 901), comida('Almuerzo', [op('Tarta', 2), op('Guiso', 3)], 902), comida('Cena', [], 903)] },
  { label: 'Descanso', meals: [comida('Desayuno', [{ ...op('Avena', 1), optionId: id(999) }], 911), comida('Almuerzo', [op('Tarta', 2, 80)], 912)] },
];
const total = (kcal) => Object.fromEntries(Object.entries({ energyKcal: kcal, proteinG: 10, carbohydrateG: 20, fatG: 5 }).map(([k, v]) => [k, { exacto: String(v), faltan: [] }]));
const leido = (e) => e.map((d) => ({ nombre: d.label, comidas: d.meals.map((m) => ({ nombre: m.label, opciones: m.options.map((o) => ({ nombre: o.label, total: total(300), lleva: [], grupos: [], receta: null })) })) }));

test('de otra comida: cada plato una vez, con dónde está, y sin los de la comida que se arma', () => {
  const e = plan();
  const hay = C.deLasOtrasComidas(e, leido(e), { i: 0, j: 2 });
  assert.deepEqual(hay.map((c) => [c.nombre, c.de]), [['Avena', 'Desayuno, Entreno y 1 más'], ['Tarta', 'Almuerzo, Entreno'], ['Guiso', 'Almuerzo, Entreno'], ['Tarta', 'Almuerzo, Descanso']]);
  assert.deepEqual(C.deLasOtrasComidas(e, leido(e), { i: 0, j: 1 }).map((c) => c.nombre), ['Avena', 'Tarta']);
  // Es otro plato: no se lleva los identificadores del que copia.
  assert.equal(JSON.stringify(hay[0].opcion).includes('optionId'), false);
  assert.equal(JSON.stringify(hay[0].opcion).includes('itemId'), false);
});

test('traer un plato lo suma al final, y ahí ya figura como puesto', () => {
  const e = plan();
  const [avena] = C.deLasOtrasComidas(e, leido(e), { i: 0, j: 1 });
  assert.equal(C.yaEsta(e, { i: 0, j: 1 }, avena.opcion), false);
  const r = E.sumarPlatos(e, { i: 0, j: 1 }, [avena.opcion]);
  assert.deepEqual(r.lugar, { i: 0, j: 1, k: 2 });
  assert.equal(C.yaEsta(r.estructura, { i: 0, j: 1 }, avena.opcion), true);
  assert.equal(e[0].meals[1].options.length, 2, 'el plan de antes no se toca');
});

test('de una habitual entran los platos que tienen lugar, sin lo que ya no está en el catálogo', () => {
  const h = {
    name: 'Desayuno de siempre',
    structure: { label: 'Desayuno', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Tostadas', items: [item(1), item(2)] }, { label: 'Yogur', items: [item(3)] }, { label: 'Solo lo retirado', items: [item(2)] }] },
    items: { [id(1)]: { name: 'Pan', available: true }, [id(3)]: { name: 'Yogur', available: true } },
  };
  const todo = C.deUnaHabitual(h, 12);
  assert.equal(todo.platos.length, 2);
  assert.deepEqual(todo.platos[0].items.map((x) => x.catalogItemId), [id(1)]);
  assert.deepEqual(todo.platos.map((p) => p.label), ['Tostadas', 'Yogur'], 'cada plato con su nombre, que lo lee la persona');
  assert.equal(C.deUnaHabitual({ ...h, structure: { ...h.structure, options: [{ label: 'Opción 1', items: [item(1)] }] } }, 12).platos[0].label, 'Desayuno de siempre');
  assert.deepEqual([todo.retirados, todo.sinNada], [1, 1], 'el servidor no manda lo retirado: se cuenta lo que falta');
  const sinPan = C.deUnaHabitual({ ...h, items: { [id(3)]: h.items[id(3)] } }, 12);
  assert.equal(C.loQueYaNoEsta(sinPan), '2 alimentos ya no están en el catálogo, y 2 opciones quedan afuera');
  assert.equal(C.loQueYaNoEsta(C.deUnaHabitual({ ...h, structure: { ...h.structure, options: [{ label: 'Pan', items: [item(1)] }] } }, 12)), null);
  const conMedida = { ...item(1), quantity: null, householdMeasure: { kind: 'CUP', count: 2, amountPerUnit: 240 } };
  assert.equal('householdMeasure' in C.deUnaHabitual({ ...h, structure: { ...h.structure, options: [{ label: 'Pan', items: [conMedida] }] } }, 12).platos[0].items[0], false, 'sin cantidad, la medida no entra');
  assert.equal(todo.nombres[id(3)], 'Yogur');
  const justo = C.deUnaHabitual(h, 1);
  assert.deepEqual([justo.platos.length, justo.quedanAfuera], [1, 1]);
  const e = plan();
  assert.deepEqual(E.sumarPlatos(e, { i: 0, j: 2 }, todo.platos).lugar, { i: 0, j: 2, k: 0 });
  assert.equal(E.cuantasEntran(e[0].meals[1]), 10);
});

const plato = (nombre, energyKcal, proteinG, carbohydrateG, fatG, lleva = [{ name: 'Zanahoria', group: 'VEGETABLES' }]) => ({ clave: nombre, nombre, de: null, opcion: { label: nombre, items: [item(1)] }, trae: { energyKcal, proteinG, carbohydrateG, fatG }, lleva, grupos: [], recipeId: null, cita: {} });
const NADA = { alergias: [], afuera: [], noCome: [] };
const antes = { energyKcal: 500, proteinG: 30, carbohydrateG: 50, fatG: 20 };

test('los parecidos: el más cercano primero; ni otras calorías, ni otro reparto, ni sin el dato', () => {
  const { parecidos } = C.losParecidos(
    antes,
    [plato('Lejos en calorías', 700, 30, 95, 22), plato('Cerca', 520, 28, 52, 22), plato('Casi igual', 505, 30, 51, 20), plato('Todo grasa', 500, 5, 5, 51), plato('Sin dato', 500, null, 50, 20)],
    NADA,
  );
  assert.deepEqual(parecidos.map((p) => p.candidato.nombre), ['Casi igual', 'Cerca']);
  assert.equal(parecidos[1].cambia.energyKcal, 20);
});

test('en una comida chica, las calorías se pueden correr un poco más que un quinto', () => {
  const colacion = { energyKcal: 120, proteinG: 4, carbohydrateG: 20, fatG: 3 };
  assert.equal(C.losParecidos(colacion, [plato('Fruta', 160, 3, 30, 2)], NADA).parecidos.length, 1);
});

test('el mismo plato en dos lados se ofrece una sola vez', () => {
  assert.equal(C.losParecidos(antes, [plato('Tarta', 510, 30, 50, 21), { ...plato('tarta', 510, 30, 50, 21), clave: 'otra' }], NADA).parecidos.length, 1);
});

test('en qué cambia: se nombra lo que se nota, y si no hay nada, se dice', () => {
  const dicho = C.enQueCambia({ energyKcal: 35.2, proteinG: 1, carbohydrateG: -12, fatG: 6 }).replace(/\u00a0/g, ' ');
  assert.equal(dicho, '35 kcal más, 6 g más de grasas, 12 g menos de carbohidratos');
  assert.equal(C.enQueCambia({ energyKcal: 4, proteinG: 1, carbohydrateG: -1, fatG: 0 }), 'Da casi lo mismo');
});

test('una cena no se propone para el desayuno; lo que no dice de qué comida es, sí', () => {
  assert.equal(C.esDeOtroMomento(['LUNCH_OR_DINNER'], 'Desayuno'), true);
  assert.equal(C.esDeOtroMomento(['LUNCH_OR_DINNER', 'BREAKFAST_OR_SNACK_MEAL'], 'Merienda'), false);
  assert.equal(C.esDeOtroMomento([], 'Desayuno'), false);
  assert.equal(C.esDeOtroMomento(['LUNCH_OR_DINNER'], 'Antes de dormir'), false);
  const [cena, sinDecir] = [{ ...plato('Pizza', 500, 1, 1, 1), de: 'Cena, Entreno' }, { ...plato('Algo', 500, 1, 1, 1), de: 'Comida 4' }];
  assert.deepEqual(C.losDelMomento([cena, sinDecir], 'Desayuno').map((c) => c.nombre), ['Algo']);
  assert.equal(C.losDelMomento([cena], 'Almuerzo').length, 1);
});

test('cambiar un plato por otro deja el lugar y no hereda el identificador', () => {
  const e = plan();
  const r = E.cambiarPorOtra(e, { i: 0, j: 1, k: 0 }, { label: 'Budín', items: [item(5)] });
  assert.deepEqual(r.estructura[0].meals[1].options.map((o) => o.label), ['Budín', 'Guiso']);
  assert.equal(r.estructura[0].meals[1].options[0].optionId, undefined);
  assert.equal(typeof E.cambiarPorOtra(e, { i: 0, j: 1, k: 9 }, { label: 'x', items: [] }).noSePuede, 'string');
});

test('los parecidos: lo que no se pudo mirar no se propone, y una que no va no tapa a la que se llama igual', () => {
  const antes = { energyKcal: 500, proteinG: 30, carbohydrateG: 50, fatG: 20 };
  const con = (clave, nombre, lleva) => ({ ...plato(nombre, 505, 30, 50, 20), clave, lleva });
  const vegetariana = { evita: [], noCome: [], afuera: ['MEAT', 'FISH'] };
  const que = C.losParecidos(
    antes,
    [
      con('a', 'Ensalada', [{ name: 'Pechuga de pollo', group: 'MEAT' }]),
      con('b', 'Ensalada', [{ name: 'Garbanzos cocidos', group: 'LEGUMES' }]),
      con('c', 'Pastel de papa', [{ name: 'Relleno', group: null }]),
      con('d', 'Granola', []),
    ],
    vegetariana,
  );
  assert.deepEqual([que.parecidos.map((p) => p.candidato.clave), que.noVan, que.sinSaber], [['b'], 0, 2]);
});
