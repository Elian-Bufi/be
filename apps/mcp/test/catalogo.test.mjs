import assert from 'node:assert/strict';
import test from 'node:test';
import { crearBe } from '../src/be.mjs';
import { crearCatalogo, cuentaDe, esDeAlgunGrupo } from '../src/catalogo.mjs';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';

const con = (opciones, mas) => {
  const falsa = beDeMentira(opciones);
  const be = crearBe({ api: 'https://api.example.invalid/api/v1', correo: 'pro@example.invalid', clave: CLAVE, pedir: falsa.pedir });
  return { ...falsa, catalogo: crearCatalogo(be, mas) };
};
const ids = (l) => l.map((x) => x.id);

test('lee todas las páginas, saca lo de demostración y no vuelve a leer mientras está vigente', async () => {
  let t = 0;
  const { catalogo, pedidos } = con({}, { ahora: () => t });
  assert.deepEqual(ids((await catalogo.buscarEjercicios({})).lista), ['remo', 'jalon', 'curl', 'flexiones', 'misterio']);
  const cuantos = pedidos.length;
  await catalogo.buscarEjercicios({ grupo: 'BACK' });
  assert.equal(pedidos.length, cuantos);
  t = 16 * 60_000;
  await catalogo.buscarEjercicios({});
  assert.ok(pedidos.length > cuantos);
});

test('con lo que hay: solo los que se pueden hacer enteros con eso, y se cuentan los que no se sabe', async () => {
  const { catalogo } = con();
  const soloMancuernas = await catalogo.buscarEjercicios({ equipoDisponible: ['DUMBBELL'] });
  assert.deepEqual(ids(soloMancuernas.lista), ['curl', 'flexiones']);
  assert.equal(soloMancuernas.sinEquipo, 1);
  assert.deepEqual(ids((await catalogo.buscarEjercicios({ equipoDisponible: ['DUMBBELL', 'BENCH'], grupo: 'BACK' })).lista), ['remo']);
  assert.deepEqual(ids((await catalogo.buscarEjercicios({ equipoAEvitar: ['MACHINE'], grupo: 'BACK' })).lista), ['remo']);
});

test('por músculo: primero los principales, y se cuentan los que no los tienen cargados', async () => {
  const { catalogo } = con();
  const r = await catalogo.buscarEjercicios({ musculo: 'biceps' });
  assert.deepEqual(ids(r.lista), ['curl', 'remo']);
  assert.equal(r.sinMusculos, 2);
});

test('el texto lo busca BE', async () => {
  const { catalogo, pedidos } = con();
  assert.deepEqual(ids((await catalogo.buscarEjercicios({ texto: 'mancuerna' })).lista), ['remo', 'curl']);
  assert.equal(pedidos.find((p) => p.ruta === '/training/exercises/search').cuerpo.q, 'mancuerna');
});

test('alimentos: por cantidades y orden; lo que no está verificado, solo si se pide', async () => {
  const { catalogo } = con();
  assert.deepEqual(ids(await catalogo.buscarAlimentos({ proteinasMinimas: 20, orden: 'más proteínas por caloría' })), ['pollo', 'queso']);
  assert.deepEqual(ids(await catalogo.buscarAlimentos({ proteinasMinimas: 20, orden: 'más proteínas', incluirSinVerificar: true })), ['barrita', 'pollo', 'queso']);
  assert.deepEqual(ids(await catalogo.buscarAlimentos({ grupo: 'DAIRY', kcalMaximas: 100 })), ['leche']);
  // Sin dato de fibra va al final, no como cero ni primero.
  assert.equal(ids(await catalogo.buscarAlimentos({ orden: 'más fibra' })).at(-1), 'arroz');
});

test('recetas: con y sin alimentos, sin tildes, y sin un grupo entero', async () => {
  const { catalogo } = con();
  assert.deepEqual(ids((await catalogo.buscarRecetas({ conAlimentos: ['POLLO'], sinAlimentos: ['arróz'] })).lista), ['gratinado']);
  const sinLacteos = await catalogo.buscarRecetas({ sinGrupos: ['DAIRY'] });
  assert.deepEqual(ids(sinLacteos.lista), ['bowl']);
  assert.equal(sinLacteos.sinSaber, 1);
  assert.deepEqual(ids((await catalogo.buscarRecetas({ tipo: 'LUNCH_OR_DINNER', kcalMaximas: 300 })).lista), ['bowl']);
});

test('«sin lácteos» también saca la manteca y el chocolate con leche, que BE guarda en otros grupos', () => {
  const lacteos = new Set(['DAIRY']);
  for (const [grupo, nombre] of [['FATS', 'Manteca sin sal'], ['SWEETS', 'Chocolate con leche'], ['GRAINS', 'Croissant de manteca'], ['VEGETABLES', 'Puré de papas casero con leche entera y manteca'], ['DAIRY', 'Queso azul'], ['SWEETS', 'Dulce de leche']]) {
    assert.equal(esDeAlgunGrupo(lacteos, grupo, nombre), true, nombre);
  }
  for (const [grupo, nombre] of [['LEGUMES', 'Bebida de almendras sin azúcar'], ['NUTS', 'Pasta de maní cremosa, sin sal'], ['NUTS', 'Manteca de maní'], ['FRUITS', 'Leche de coco'], ['FATS', 'Aceite de oliva']]) {
    assert.equal(esDeAlgunGrupo(lacteos, grupo, nombre), false, nombre);
  }
  assert.equal(esDeAlgunGrupo(new Set(['EGGS']), 'GRAINS', 'Fideos al huevo hervidos'), true);
  assert.equal(esDeAlgunGrupo(new Set(['EGGS']), 'FATS', 'Mayonesa'), true);
  assert.equal(esDeAlgunGrupo(new Set(['MEAT']), 'FATS', 'Manteca sin sal'), false);
});

test('la cuenta: la hace BE, con la unidad de cada alimento, y lo que falta no es cero', async () => {
  const { catalogo, pedidos } = con();
  const r = await catalogo.calcular([
    { nombre: 'Desayuno', alimentos: [{ id: 'leche', cantidad: 200 }] },
    { nombre: 'Almuerzo', alimentos: [{ id: 'pollo', cantidad: 150 }, { id: 'arroz', cantidad: 200 }] },
    { nombre: 'Cena', recetas: [{ id: 'gratinado', porciones: 0.5 }] },
  ]);
  const cuentas = pedidos.filter((p) => p.ruta === '/nutrition/recipe-calculations');
  assert.equal(cuentas.length, 2);
  assert.deepEqual(cuentas[0].cuerpo.ingredients[0], { catalogItemId: 'leche', catalogItemVersionId: 'v-leche', quantity: { value: 200, unit: 'ml' }, preparationState: 'AS_PURCHASED' });
  assert.equal(r.comidas[1].cuenta.kcal, 440);
  assert.deepEqual(r.comidas[1].cuenta.incompletos, ['fibra']);
  assert.equal(r.comidas[2].cuenta.kcal, 210);
  assert.equal(r.total.kcal, 120 + 440 + 210);
  assert.deepEqual(r.total.incompletos, ['fibra']);
});

test('un id que no existe no llega a BE', async () => {
  const { catalogo, pedidos } = con();
  await assert.rejects(catalogo.calcular([{ nombre: 'A', alimentos: [{ id: 'pollo', cantidad: 1 }] }, { nombre: 'B', alimentos: [{ id: 'nada', cantidad: 1 }] }]), /No hay un alimento/);
  assert.equal(pedidos.filter((p) => p.ruta === '/nutrition/recipe-calculations').length, 0);
});

test('un dato que falta entero queda sin valor, nunca en cero', () => {
  const c = cuentaDe({ energyKcal: { value: null, missing: [] }, proteinG: { value: '0', missing: [] } });
  assert.equal(c.kcal, null);
  assert.equal(c.proteinas, 0);
  assert.deepEqual(c.incompletos, ['kcal', 'carbohidratos', 'grasas', 'fibra']);
});

test('una lectura que falla no queda guardada, y un catálogo a medias no se contesta', async () => {
  let falla = true;
  const { catalogo } = con({ responder: (p) => (falla && p.ruta === '/training/be-templates' ? new Response('{}', { status: 500 }) : null) });
  await assert.rejects(catalogo.plantillas());
  falla = false;
  assert.equal((await catalogo.plantillas()).length, 1);
  const infinito = con({ responder: (p) => (p.ruta === '/training/exercises/search' ? new Response(JSON.stringify({ data: [], page: { hasMore: true, nextCursor: 'x' } })) : null) });
  await assert.rejects(infinito.catalogo.buscarEjercicios({}), /no se pudo leer entero/);
});
