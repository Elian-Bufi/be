/**
 * La mesa de comidas: lo de adentro de un plato (`app/nuevo/mesa/comidas/plato.ts`), sumar una receta y los problemas que se dicen al
 * activar, con el lugar donde se corrigen.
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

const P = await import('../src/app/nuevo/mesa/comidas/plato.ts');
const E = await import('../src/app/nuevo/mesa/comidas/estructura.ts');
const B = await import('../src/app/nuevo/mesa/comidas/borrador.ts');

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [ARROZ, POLLO, LECHE] = [id(1), id(2), id(3)];
const cada100 = (energyKcal, proteinG, carbohydrateG, fatG, referenceAmount = '100g') => ({ referenceAmount, energyKcal, proteinG, carbohydrateG, fatG, fiberG: null });
const QUE_TRAEN = new Map([[ARROZ, cada100(130, 2, 28, 1)], [POLLO, cada100(165, 31, 0, 4)], [LECHE, cada100(60, 3, 5, 3, '100ml')]]);
const enGramos = () => 'g';
const guardado = { itemId: id(9), catalogItemId: ARROZ, quantity: { value: 240, unit: 'g' }, preparationState: 'COOKED', note: 'sin sal', householdMeasure: { kind: 'CUP', count: 1, amountPerUnit: 240 } };

test('lo que no se toca vuelve igual, con su medida casera, su nota y su identificador', () => {
  const [f] = P.filasDe([guardado], enGramos);
  // Se lee como se escribió: «1 taza», no «240 g».
  assert.equal(f.cuanto, '1');
  assert.equal(P.enQueVa(f), 'CUP');
  assert.deepEqual(P.itemDe(f), guardado);
});

test('en una medida casera viajan los gramos y cuántas son, con el peso que se guardó', () => {
  const [f] = P.filasDe([guardado], enGramos);
  const { quantity, householdMeasure } = P.itemDe({ ...f, cuanto: '1,5' });
  assert.deepEqual(quantity, { value: 360, unit: 'g' });
  assert.deepEqual(householdMeasure, { kind: 'CUP', count: 1.5, amountPerUnit: 240 });
  // Si hoy la taza pesa otra cosa en el catálogo, la que se eligió sigue como estaba.
  assert.deepEqual(P.medidasDe(guardado, [{ kind: 'CUP', amount: 200 }, { kind: 'TABLESPOON', amount: 15 }]), [{ kind: 'CUP', amount: 240 }, { kind: 'TABLESPOON', amount: 15 }]);
  assert.deepEqual(P.medidasDe({ ...guardado, householdMeasure: undefined }, []), []);
});

test('pasar de tazas a gramos no cambia cuánto es; a tazas se redondea a un cuarto y se ve', () => {
  const [f] = P.filasDe([guardado], enGramos);
  const enG = P.enOtraMedida(f, null, 'g');
  assert.equal(enG.cuanto, '240');
  assert.deepEqual(P.itemDe(enG).quantity, { value: 240, unit: 'g' });
  assert.equal('householdMeasure' in P.itemDe(enG), false, 'eligió gramos: la medida no viaja');
  const deVuelta = P.enOtraMedida({ ...enG, cuanto: '100' }, { kind: 'CUP', amount: 240 }, 'g');
  assert.equal(deVuelta.cuanto, '0,42', 'a media taza serían 120: ya es otra cantidad');
  assert.equal(P.enOtraMedida({ ...enG, cuanto: '118' }, { kind: 'CUP', amount: 240 }, 'g').cuanto, '0,5', 'a un cuarto, si casi no se corre');
  // Vuelve a lo que estaba: es el mismo, no un cambio.
  assert.deepEqual(P.itemDe(P.enOtraMedida(enG, { kind: 'CUP', amount: 240 }, 'g')), guardado);
});

test('cuántas medidas: hasta cien, y nunca una cantidad que da cero', () => {
  const [f] = P.filasDe([guardado], enGramos);
  assert.equal(P.queTiene({ ...f, cuanto: '2' }), null);
  assert.match(P.queTiene({ ...f, cuanto: '101' }), /Hasta 100/);
  assert.equal(typeof P.queTiene({ ...f, cuanto: '0' }), 'string');
});

test('con otra cantidad, la medida casera de antes no viaja; lo demás sí', () => {
  const [f] = P.filasDe([guardado], enGramos);
  const { householdMeasure: _medida, ...resto } = guardado;
  assert.deepEqual(P.itemDe({ ...P.enOtraMedida(f, null, 'g'), cuanto: '180,5' }), { ...resto, quantity: { value: 180.5, unit: 'g' } });
  assert.equal(P.itemDe({ ...f, cuanto: '' }).quantity, null);
});

test('una cantidad grande se escribe sin punto de miles y se vuelve a leer igual', () => {
  const [f] = P.filasDe([{ ...guardado, quantity: { value: 1250, unit: 'g' }, householdMeasure: undefined }], enGramos);
  assert.equal(f.cuanto, '1250');
  assert.equal(P.itemDe({ ...f, vino: 'otra' }).quantity.value, 1250);
});

test('lo que no se entiende, el cero y lo desmedido no se guardan; vacía es sin cantidad', () => {
  const con = (cuanto) => P.queTiene({ cuanto, vino: '' });
  for (const x of ['abc', '0', '-5', '20000']) assert.equal(typeof con(x), 'string', x);
  for (const x of ['', ' ', '80', '12,5']) assert.equal(con(x), null, x);
});

test('sin cantidad, la unidad es la del catálogo aunque llegue después de abrir la ventana', () => {
  const [f] = P.filasDe([{ catalogItemId: LECHE, quantity: null, preparationState: null, note: null }], enGramos);
  assert.equal(P.conSuUnidad(f, null).unidad, 'g');
  assert.deepEqual(P.itemDe({ ...P.conSuUnidad(f, 'ml'), cuanto: '200' }).quantity, { value: 200, unit: 'ml' });
  // Con cantidad, la suya no se cambia.
  assert.equal(P.conSuUnidad(P.filasDe([guardado], enGramos)[0], 'ml').unidad, 'g');
});

test('un plato que cambió en otra pestaña no es el que se abrió; los identificadores no cuentan', () => {
  const { itemId: _id, ...sinId } = guardado;
  const abierto = { label: 'Arroz', items: [sinId] };
  assert.equal(P.esElMismoPlato(abierto, { optionId: id(8), label: 'Arroz', items: [guardado] }), true);
  assert.equal(P.esElMismoPlato(abierto, { label: 'Arroz', items: [{ ...sinId, quantity: { value: 100, unit: 'g' } }] }), false);
});

test('al activar, si la próxima revisión cambió en otra pestaña, se ve la que se va a activar', () => {
  const hoy = '2026-12-27';
  const elegida = { tipo: 'EN_SEMANAS', semanas: 1 };
  assert.equal(B.laFechaQueRige(elegida, '2027-01-03', hoy), elegida);
  assert.deepEqual(B.laFechaQueRige(elegida, '2027-02-01', hoy), { tipo: 'FECHA', fecha: '2027-02-01', yaEstaba: true });
  assert.deepEqual(B.laFechaQueRige(elegida, null, hoy), { tipo: 'NADA' });
});

test('un alimento nuevo entra sin cantidad y sin decir si va crudo: no lo inventa BE', () => {
  const filas = P.sumarFila(P.filasDe([guardado], enGramos), LECHE, 'ml');
  assert.deepEqual(P.itemDe(filas[1]), { catalogItemId: LECHE, quantity: null, preparationState: null, note: null });
  assert.equal(new Set(filas.map((f) => f.clave)).size, 2);
  assert.deepEqual(P.itemDe({ ...filas[1], cuanto: '200' }).quantity, { value: 200, unit: 'ml' });
});

test('suma lo que se sabe y dice cuántos quedan afuera: lo que falta no es cero', () => {
  const filas = P.filasDe([guardado, { catalogItemId: POLLO, quantity: { value: 100, unit: 'g' }, preparationState: 'RAW' }, { catalogItemId: LECHE, quantity: null, preparationState: null }], enGramos);
  const { total, afuera } = P.loQueSuman(filas, QUE_TRAEN);
  assert.equal(Math.round(Number(total.energyKcal.exacto)), 477);
  assert.equal(afuera, 1);
  assert.deepEqual(P.loQueSuman(filas.slice(2), QUE_TRAEN), { total: null, afuera: 1 });
});

const plan = () => [{ dayTypeId: id(20), label: 'Todos los días', meals: [{ mealId: id(21), label: 'Almuerzo', prescriptionMode: 'DISH_OPTIONS', options: [{ optionId: id(22), label: 'Tarta', items: [] }, { label: 'Guiso', items: [guardado] }] }] }];

test('el plato vuelve a su opción aunque se haya movido, y si ya no está se sabe', () => {
  const e = plan();
  const lugar = { i: 0, j: 0, k: 0 };
  const girada = E.moverLaOpcion(e, lugar, { i: 0, j: 0, k: 2 }).estructura;
  assert.equal(girada[0].meals[0].options[1].label, 'Tarta');
  assert.deepEqual(P.dondeQuedo(girada, lugar, { optionId: id(22), label: 'Tarta' }), { i: 0, j: 0, k: 1 });
  assert.equal(P.dondeQuedo(E.quitarLaOpcion(e, lugar), lugar, { optionId: id(22), label: 'Tarta' }), null);
  // Una nueva todavía no tiene identificador: vale su lugar, si sigue siendo ella.
  assert.deepEqual(P.dondeQuedo(e, { i: 0, j: 0, k: 1 }, { label: 'Guiso' }), { i: 0, j: 0, k: 1 });
  assert.equal(P.dondeQuedo(e, lugar, { label: 'Guiso' }), null);
});

test('una receta entra al final, con su nombre y sin alimentos: su porción la arma BE', () => {
  const r = E.sumarUnaReceta(plan(), { i: 0, j: 0 }, { recipeVersionId: id(30), name: 'Budín' });
  assert.deepEqual(r.lugar, { i: 0, j: 0, k: 2 });
  assert.deepEqual(r.estructura[0].meals[0].options[2], { label: 'Budín', items: [], recipeVersionId: id(30) });
});

test('lo que impide activar se dice con su lugar, para ir a corregirlo', () => {
  const vacia = B.decirElProblema({ code: 'OPTION_ITEM_REQUIRED', path: 'dayTypes[0].meals[0].options[0]' }, plan(), {});
  assert.equal(vacia.que, 'todavía no tiene alimentos');
  assert.deepEqual(vacia.opcion, { i: 0, j: 0, k: 0 });
  const cruda = B.decirElProblema({ code: 'PREPARATION_STATE_REQUIRED', path: 'dayTypes[0].meals[0].options[1].items[0].preparationState' }, plan(), { [ARROZ]: 'Arroz' });
  assert.match(cruda.donde, /Guiso, Arroz$/);
  assert.deepEqual(cruda.opcion, { i: 0, j: 0, k: 1 });
  assert.equal(B.decirElProblema({ code: 'DAY_TYPE_REQUIRED', path: 'dayTypes' }, [], {}).opcion, null);
});

test('mirar en qué se mide no cambia cuánto es, ni inventa una cantidad', () => {
  const taza = { kind: 'CUP', amount: 240 };
  const cucharada = { kind: 'TABLESPOON', amount: 15 };
  const con = (quantity) => ({ catalogItemId: 'x', quantity, preparationState: 'RAW', note: null });
  for (const g of [5, 100, 2000]) {
    const [f] = P.filasDe([con({ value: g, unit: 'g' })], () => 'g');
    const ida = P.enOtraMedida(P.enOtraMedida(f, taza, 'g'), cucharada, 'g');
    assert.deepEqual(P.itemDe(P.enOtraMedida(ida, null, 'g')), con({ value: g, unit: 'g' }));
  }
  const [cinco] = P.filasDe([con({ value: 5, unit: 'g' })], () => 'g');
  assert.equal(P.enOtraMedida(cinco, taza, 'g').cuanto, '0,02', 'no un cuarto de taza, que son 60 g');
  const [tres] = P.filasDe([con({ value: 3, unit: 'unit' })], () => 'g');
  const enTazas = P.enOtraMedida(tres, taza, 'g');
  assert.equal(enTazas.cuanto, '', 'de tres unidades no se sabe cuántas tazas son');
  assert.deepEqual(P.itemDe(P.enOtraMedida(enTazas, null, 'unit')), con({ value: 3, unit: 'unit' }));
  const [nada] = P.filasDe([con(null)], () => 'g');
  assert.equal(P.enOtraMedida(nada, taza, 'g').cuanto, '');
  // Lo que se escribe en la medida nueva sí cuenta.
  assert.equal(P.itemDe(P.enOtraMedida({ ...P.enOtraMedida(cinco, taza, 'g'), cuanto: '1' }, null, 'g')).quantity.value, 240);
  // Cambiar cómo se pesa en el medio no se pierde al volver.
  assert.equal(P.itemDe(P.enOtraMedida(P.conPreparacion(P.enOtraMedida(cinco, taza, 'g'), 'COOKED'), null, 'g')).preparationState, 'COOKED');
});

test('al guardar un plato como receta, la nota que se desmarca no viaja', async () => {
  const { conLasNotasElegidas } = await import('../src/app/nuevo/mesa/comidas/notas-de-la-receta.ts');
  const { cuerpoDeLaReceta } = await import('../src/app/pro/advisees/nutrition/opcion-como-receta.ts');
  const plato = { label: 'Arroz con pollo', items: [guardado, { ...guardado, catalogItemId: POLLO, note: 'sin piel' }] };
  const nombres = { [ARROZ]: 'Arroz', [POLLO]: 'Pollo' };
  const versiones = new Map([[ARROZ, id(11)], [POLLO, id(12)]]);
  const descripcion = (sin) => cuerpoDeLaReceta(conLasNotasElegidas(plato, new Set(sin)), 0, nombres, versiones).cuerpo.description;
  assert.equal(descripcion([]), 'Arroz: sin sal\nPollo: sin piel');
  assert.equal(descripcion([0]), 'Pollo: sin piel');
  assert.equal(descripcion([0, 1]), null);
  assert.equal(plato.items[0].note, 'sin sal', 'el plan no cambia hasta guardar');
});

test('la nota de un alimento se escribe y se borra sin tocar lo demás', () => {
  const [f] = P.filasDe([guardado], enGramos);
  assert.deepEqual(P.itemDe(P.conNota(f, 'con limón')), { ...guardado, note: 'con limón' });
  assert.equal(P.itemDe(P.conNota(f, '')).note, null);
});

test('cambiar solo el objetivo deja algo por guardar: si no, el plan no se activa', async () => {
  const { citaOtroObjetivo, pedidoDeGuardado } = await import('../src/app/nuevo/mesa/comidas/guardado.ts');
  const base = { objectiveVersionId: id(20), version: 'v1' };
  assert.deepEqual([null, id(20), id(21)].map((x) => citaOtroObjetivo(base, x)), [false, false, true]);
  const pedido = (objetivoVigente) => pedidoDeGuardado({ base, estructura: [], proximaRevision: null, objetivoVigente });
  assert.equal(pedido(id(21)).objectiveVersionId, id(21));
  assert.equal('objectiveVersionId' in pedido(id(20)), false);
});
