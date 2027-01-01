/**
 * La versión nueva del espacio profesional: las plantillas de comidas, sin pantalla (`app/nuevo/plantillas/comidas`).
 *
 * Los alimentos de esta prueba traen números redondos para que cada total se pueda sacar a mano: el día de ejemplo tiene dos
 * desayunos y tres almuerzos, seis días posibles, y todos sus promedios dan enteros.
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

const L = await import('../src/app/nuevo/plantillas/comidas/lectura.ts');
const C = await import('../src/app/nuevo/plantillas/comidas/comparacion.ts');
const P = await import('../src/app/nuevo/plantillas/comidas/desde-un-plan.ts');

// ─── Los datos ────────────────────────────────────────────────────────────────────────────────

const trae = (energyKcal, proteinG, carbohydrateG, fatG, foodGroup, mas = {}) => ({ composition: { referenceAmount: '100g', energyKcal, proteinG, carbohydrateG, fatG }, foodGroup, retired: false, ...mas });
const CATALOGO = {
  pan: trae('200', '10', '40', '0', 'CEREALS'),
  queso: trae('300', '20', '0', '24', 'DAIRY'),
  yogur: trae('60', '5', '8', '1', 'DAIRY'),
  pollo: trae('170', '30', '0', '5', 'MEAT'),
  arroz: trae('130', '2', '28', '0', 'CEREALS'),
  lentejas: trae('110', '9', '20', '0', 'LEGUMES'),
};
const NOMBRES = { pan: 'Pan de campo', queso: 'Queso fresco', yogur: 'Yogur natural', pollo: 'Pollo a la plancha', arroz: 'Arroz cocido', lentejas: 'Lentejas guisadas' };
const enElCatalogo = (id) => CATALOGO[id] ?? null;

const item = (catalogItemId, gramos, mas = {}) => ({ catalogItemId, quantity: gramos === null ? null : { value: gramos, unit: 'g' }, preparationState: null, note: null, ...mas });
const opcion = (label, ...items) => ({ label, items });
const comida = (label, ...options) => ({ label, prescriptionMode: 'DISH_OPTIONS', options });
const dia = (label, ...meals) => ({ label, meals });
const plantilla = (...dayTypes) => {
  const ids = new Set(dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.map((it) => it.catalogItemId)))));
  return { name: 'De prueba', description: null, structure: { dayTypes }, items: Object.fromEntries([...ids].map((id) => [id, { name: NOMBRES[id] ?? id, available: true }])) };
};

const DESAYUNO = comida('Desayuno', opcion('Tostadas con queso', item('pan', 100), item('queso', 50)), opcion('Yogur', item('yogur', 200)));
const ALMUERZO = comida('Almuerzo', opcion('Pollo con arroz', item('pollo', 200), item('arroz', 100)), opcion('Lentejas', item('lentejas', 300)), opcion('Arroz con pollo', item('pollo', 100), item('arroz', 200)));
const leer = (p, delCatalogo = enElCatalogo) => L.leerPlantillaDeComidas(p, delCatalogo);
const elDia = (...comidas) => leer(plantilla(dia('Todos los días', ...comidas))).dias[0];
const EJEMPLO = elDia(DESAYUNO, ALMUERZO);
const enNumeros = (e) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v === null ? null : Number(v)]));
const deCorrido = (texto) => texto.replaceAll(' ', ' ');

// ─── La cuenta ────────────────────────────────────────────────────────────────────────────────

test('el día va de lo que menos a lo que más da cada comida, y el promedio es el de todos los días posibles', () => {
  assert.deepEqual([EJEMPLO.rango.energyKcal.min, EJEMPLO.rango.energyKcal.max].map(Number), [120 + 330, 350 + 470]);
  assert.deepEqual(enNumeros(EJEMPLO.promedio), { energyKcal: 645, proteinG: 56, carbohydrateG: 76, fatG: 12 });
  assert.equal(EJEMPLO.combinaciones, 6);
  // Armando los seis días de verdad da lo mismo: promediar cada comida alcanza.
  const dias = L.diasPosibles(EJEMPLO, 'energyKcal').map((d) => d.at(-1));
  assert.deepEqual(dias.toSorted((a, b) => a - b), [450, 550, 590, 680, 780, 820]);
  assert.equal(dias.reduce((s, x) => s + x, 0) / dias.length, 645);
});

test('dos opciones de una misma comida nunca se suman', () => {
  const una = elDia(DESAYUNO);
  assert.equal(Number(una.rango.energyKcal.max), 350);
  assert.equal(Number(L.loElegido(una, {}).total.energyKcal), 350);
});

test('sin cantidades no hay calorías, y no son cero', () => {
  const sin = elDia(comida('Desayuno', opcion('Tostadas', item('pan', null), item('queso', null))), comida('Cena', opcion('Pollo', item('pollo', null))));
  assert.deepEqual(L.porQueNoSuma(sin), { tipo: 'sin-cantidades' });
  assert.deepEqual(sin.promedio, { energyKcal: null, proteinG: null, carbohydrateG: null, fatG: null });
  assert.deepEqual(L.diasPosibles(sin, 'energyKcal'), []);
  assert.equal(L.caminoDelDia(sin, 'energyKcal'), null);
  assert.equal(L.rangoCortito(sin.rango.energyKcal), null);
  assert.equal(L.conSuUnidad(sin.promedio.energyKcal, 'energyKcal'), '—');
  assert.equal(L.repartoDelDia(sin.promedio), null);
  assert.equal(sin.combinaciones, 1, 'igual se sabe cuántos días se pueden armar');
});

test('si falta una sola cantidad, el día no se cuenta y se dice cuál falta', () => {
  const falta = L.porQueNoSuma(elDia(DESAYUNO, comida('Cena', opcion('Pollo con arroz', item('pollo', 200), item('arroz', null)))));
  assert.equal(falta.tipo, 'falta');
  assert.deepEqual(falta.rango.faltan, [{ donde: 'Cena · Pollo con arroz', nombre: 'Arroz cocido', motivo: 'SIN_CANTIDAD' }]);
});

test('un día sin comidas, o una comida sin opciones, tampoco es cero', () => {
  assert.equal(L.porQueNoSuma(elDia()).tipo, 'falta');
  const conUnaVacia = elDia(DESAYUNO, comida('Colación'));
  assert.equal(L.porQueNoSuma(conUnaVacia).rango.faltan[0].motivo, 'SIN_OPCIONES');
  assert.equal(conUnaVacia.combinaciones, 2, 'una comida sin opciones no deja en cero las demás');
  assert.equal(elDia().combinaciones, 0);
});

test('mientras el catálogo no llega se está leyendo; si no trae un alimento, falta', () => {
  const p = plantilla(dia('Todos los días', DESAYUNO));
  assert.deepEqual(L.porQueNoSuma(leer(p, (id) => (id === 'queso' ? undefined : enElCatalogo(id))).dias[0]), { tipo: 'leyendo' });
  const sinQueso = L.porQueNoSuma(leer(p, (id) => (id === 'queso' ? null : enElCatalogo(id))).dias[0]);
  assert.deepEqual(sinQueso.rango.faltan.map((f) => [f.nombre, f.motivo]), [['Queso fresco', 'SIN_COMPOSICION']]);
});

test('un plato sin número dice «sin dato» solo si al catálogo le falta uno; sin cantidades o mientras se lee, no', () => {
  const p = plantilla(dia('Todos los días', DESAYUNO));
  const tostadas = (delCatalogo) => leer(p, delCatalogo).dias[0].comidas[0].opciones[0];
  const sinGrasas = { ...CATALOGO.queso, composition: { ...CATALOGO.queso.composition, fatG: undefined } };
  const falta = (o, n = 'energyKcal') => L.leFaltaUnDato(o, n);
  assert.equal(falta(tostadas(enElCatalogo)), false);
  assert.equal(falta(tostadas((id) => (id === 'queso' ? null : enElCatalogo(id)))), true);
  assert.equal(falta(tostadas((id) => (id === 'queso' ? undefined : enElCatalogo(id)))), false, 'todavía se está leyendo');
  assert.equal(falta(elDia(comida('Cena', opcion('Pollo', item('pollo', null)))).comidas[0].opciones[0]), false, 'sin cantidad no es un dato que falte');
  const conQuesoSinGrasas = leer(p, (id) => (id === 'queso' ? sinGrasas : enElCatalogo(id))).dias[0];
  assert.deepEqual([falta(conQuesoSinGrasas.comidas[0].opciones[0], 'fatG'), falta(conQuesoSinGrasas.comidas[0].opciones[0])], [true, false]);
  assert.deepEqual([L.porQueNoSuma(conQuesoSinGrasas), L.porQueNoSuma(conQuesoSinGrasas, 'fatG').tipo], [null, 'falta'], 'las calorías se ven aunque falten las grasas de uno');
});

test('lo que impide sumar un día se dice por alimento, una sola vez aunque esté en varios platos', () => {
  const sin = (motivo, ...nombres) => nombres.map((nombre, i) => ({ donde: `Almuerzo · Opción ${i + 1}`, nombre, motivo }));
  const avena = 'Avena arrollada, cruda';
  assert.equal(L.queFaltaParaSumar(sin('SIN_COMPOSICION', avena, avena)), 'No se pudo leer qué trae «Avena arrollada, cruda».');
  assert.equal(L.queFaltaParaSumar([...sin('SIN_CANTIDAD', 'Arroz', avena), ...sin('EN_UNIDADES', 'Huevo')]), '«Arroz» y «Avena arrollada, cruda» van sin cantidad. «Huevo» va en unidades, y no se sabe cuánto pesa cada una.');
  assert.equal(L.queFaltaParaSumar(sin('SIN_CANTIDAD', 'A', 'B', 'C', 'D')), '«A», «B», «C» y «D» van sin cantidad.', 'por uno solo no se dice «1 más»');
  assert.equal(L.queFaltaParaSumar(sin('SIN_CANTIDAD', 'A', 'B', 'C', 'D', 'E')), '«A», «B», «C» y 2 más van sin cantidad.');
  assert.equal(L.queFaltaParaSumar(L.porQueNoSuma(elDia(DESAYUNO, comida('Colación'))).rango.faltan), '«Colación» no tiene opciones.');
  assert.equal(L.queFaltaParaSumar(L.porQueNoSuma(elDia()).rango.faltan), 'No tiene comidas.');
});

// ─── El dibujo ────────────────────────────────────────────────────────────────────────────────

test('muchos días posibles se dibujan con una muestra fija, que trae los dos bordes', () => {
  const siete = Array.from({ length: 7 }, (_, j) => comida(`Comida ${j + 1}`, ...Array.from({ length: 5 }, (_x, k) => opcion(`${j}-${k}`, item('pan', 10 * (k + 1) + j)))));
  const grande = elDia(...siete);
  assert.equal(grande.combinaciones, 5 ** 7);
  const lineas = L.diasPosibles(grande, 'energyKcal');
  assert.equal(lineas.length, L.LINEAS_DEL_HAZ);
  assert.ok(lineas.every((l) => l.length === 8 && l[0] === 0 && l.every((v, i) => i === 0 || v > l[i - 1])), 'cada línea arranca en cero y sube comida a comida');
  const finales = lineas.map((l) => l.at(-1));
  const cerca = (a, b) => Math.abs(a - b) < 1e-6;
  assert.ok(cerca(Math.min(...finales), Number(grande.rango.energyKcal.min)));
  assert.ok(cerca(Math.max(...finales), Number(grande.rango.energyKcal.max)));
  assert.deepEqual(L.diasPosibles(grande, 'energyKcal'), lineas, 'el mismo día se dibuja siempre igual');
  assert.ok(new Set(lineas.map((l) => l.join(' '))).size > 100, 'casi todas las líneas son de días distintos');
});

test('el camino del día va sumando comida a comida', () => {
  assert.deepEqual(L.caminoDelDia(EJEMPLO, 'energyKcal'), { menos: [0, 120, 450], mas: [0, 350, 820], promedio: [0, 235, 645] });
  assert.deepEqual(L.acumular([]), [0]);
});

test('lo elegido suma una opción de cada comida; lo que no se eligió, la primera', () => {
  assert.equal(Number(L.loElegido(EJEMPLO, {}).total.energyKcal), 350 + 470);
  const elegido = L.loElegido(EJEMPLO, { 'd0-c0': 'd0-c0-o1', 'd0-c1': 'd0-c1-o2' });
  assert.deepEqual(enNumeros(elegido.total), { energyKcal: 120 + 430, proteinG: 10 + 34, carbohydrateG: 16 + 56, fatG: 2 + 5 });
  assert.deepEqual(elegido.camino.energyKcal, [0, 120, 550]);
  assert.equal(L.opcionElegida(EJEMPLO.comidas[0], { 'd0-c0': 'ya-no-esta' }).nombre, 'Tostadas con queso');
});

// ─── Reconocer cada plato ─────────────────────────────────────────────────────────────────────

test('un plato se reconoce por los dos grupos que más calorías ponen', () => {
  assert.deepEqual(EJEMPLO.comidas[0].opciones[0].grupos, ['CEREALS', 'DAIRY']);
  assert.deepEqual(elDia(comida('Cena', opcion('', item('arroz', 100), item('pollo', 200), item('lentejas', 10)))).comidas[0].opciones[0].grupos, ['MEAT', 'CEREALS']);
  assert.deepEqual(elDia(comida('Cena', opcion('', item('queso', null), item('pan', null), item('pollo', null)))).comidas[0].opciones[0].grupos, ['DAIRY', 'CEREALS'], 'sin cantidades, los dos primeros');
});

test('de cada alimento se lee cuánto, cómo y qué conviene saber', () => {
  const p = plantilla(dia('Todos los días', comida('Desayuno', opcion('', item('pan', 80, { preparationState: 'AS_PURCHASED', note: ' tostado ' }), item('yogur', null), item('leche', 100), item('queso', 30)))));
  p.items.leche = { name: 'Leche vieja', available: false };
  const [uno, dos, tres, cuatro] = leer(p, (id) => (id === 'queso' ? { ...CATALOGO.queso, retired: true } : enElCatalogo(id))).dias[0].comidas[0].opciones[0].alimentos;
  assert.equal(uno.cantidad, '80 g');
  assert.ok(uno.preparacion && !uno.preparacion.includes('80'), 'la cantidad y la preparación van aparte');
  assert.equal(uno.nota, 'tostado');
  assert.equal(dos.cantidad, null, 'sin cantidad no es cero gramos');
  assert.deepEqual([uno.aviso, tres.aviso, cuatro.aviso], [null, 'ya-no-esta', 'retirado']);
});

test('una opción sin nombre se dice por su número', () => {
  assert.deepEqual(elDia(comida('Cena', opcion('  ', item('pan', 10)), opcion('Pollo', item('pollo', 10)))).comidas[0].opciones.map((o) => o.nombre), ['Opción 1', 'Pollo']);
});

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

test('lo que da el día, en una frase: un rango, un solo número o los tres macronutrientes', () => {
  const dicho = (d, q) => { const f = L.loQueDaElDia(d, q); return deCorrido(`${f.antes} ${f.cuanto}${f.despues}`); };
  assert.equal(dicho(EJEMPLO, 'kcal'), 'Elija lo que elija, el día da entre 450 y 820 kcal.');
  assert.equal(dicho(EJEMPLO, 'proteinas'), 'Elija lo que elija, el día da entre 37 y 82 g de proteínas.');
  assert.equal(dicho(EJEMPLO, 'macros'), 'En promedio, 56 g de proteínas, 76 de carbohidratos y 12 de grasas.');
  assert.equal(dicho(elDia(comida('Cena', opcion('', item('pan', 100)))), 'kcal'), 'Elija lo que elija, el día da 200 kcal.');
});

test('los números van enteros, con su unidad pegada', () => {
  assert.equal(L.conSuUnidad('1727.9833', 'energyKcal'), '1.728 kcal');
  assert.equal(L.conSuUnidad('96.0612', 'proteinG'), '96 g');
  assert.equal(L.rangoCortito({ tipo: 'rango', min: '1711.75', max: '1744.35' }), '1.712 a 1.744');
  assert.equal(L.rangoCortito({ tipo: 'rango', min: '500.1', max: '500.2' }), '500', 'dos extremos que se leen igual son uno solo');
  assert.equal(deCorrido(L.totalDicho(EJEMPLO.promedio)), '645 kcal, 56 g de proteínas, 76 g de carbohidratos y 12 g de grasas');
});

test('donde no entra el nombre de una comida va cortado, y dos distintas no quedan iguales', () => {
  const nombres = ['Desayuno', 'Media mañana', 'Almuerzo', 'Merienda', 'Pre entreno', 'Post entreno', 'Cena', 'Colación 2', 'Antes de dormir', ' '];
  assert.deepEqual(nombres.map(L.enCorto), ['des.', 'med. mañ.', 'alm.', 'mer.', 'pre ent.', 'post ent.', 'cena', 'col. 2', 'ant. dor.', '']);
});

test('cuántos días distintos tiene y cuántas combinaciones da cada uno', () => {
  const porDia = (...cuantas) => deCorrido(L.comidasPorDia(cuantas.map((n) => ({ meals: Array(n).fill(null) }))));
  assert.deepEqual([porDia(4), porDia(1), porDia(4, 4), porDia(4, 5), porDia(4, 0), porDia()], ['4 comidas', '1 comida', '2 días distintos, de 4 comidas cada uno', '2 días distintos, de 4 a 5 comidas', '4 comidas', '0 comidas']);
  const renglones = (...dias) => L.renglonesDeComidas(leer(plantilla(...dias))).map(deCorrido);
  assert.deepEqual(renglones(dia('Todos', DESAYUNO, ALMUERZO)), ['El mismo día siempre', '6 combinaciones']);
  assert.deepEqual(renglones(dia('Con entrenamiento', DESAYUNO, ALMUERZO), dia('De descanso', DESAYUNO)), ['2 días distintos', 'de 2 a 6 combinaciones por día']);
  assert.deepEqual(renglones(dia('Uno', DESAYUNO), dia('Otro', DESAYUNO)), ['2 días distintos', '2 combinaciones por día']);
  assert.deepEqual(renglones(dia('Vacío')), ['Sin comidas todavía']);
  assert.equal(L.enCombinaciones(1), 'una sola combinación');
  assert.equal(deCorrido(L.enCombinaciones(5 ** 9)), 'más de 100.000 combinaciones');
});

test('el reparto de una tapa suma el día entero, y lo que se mira sale de la dirección', () => {
  const partes = L.repartoDelDia(EJEMPLO.promedio);
  assert.deepEqual(partes.map((p) => p.clave), ['proteinas', 'carbohidratos', 'grasas']);
  assert.ok(Math.abs(partes.reduce((s, p) => s + p.parte, 0) - 100) < 0.2);
  assert.equal(L.queSeMira('grasas'), 'grasas');
  assert.equal(L.queSeMira('cualquier-cosa'), 'kcal');
  assert.equal(L.queSeMira(null), 'kcal');
  assert.deepEqual(L.nutrientesDe('macros'), ['proteinG', 'carbohydrateG', 'fatG']);
  assert.deepEqual(L.nutrientesDe('kcal'), ['energyKcal']);
});

// ─── El plan de una persona ───────────────────────────────────────────────────────────────────

/** Un plan con dos comidas: el desayuno nombra a la persona y una nota cuenta algo suyo. */
const PLAN = {
  dayTypes: [
    {
      dayTypeId: 'dt1',
      label: 'Los días de Ana',
      meals: [
        { mealId: 'm1', label: 'Desayuno', prescriptionMode: 'DISH_OPTIONS', options: [{ optionId: 'o1', label: 'Lo que le gusta a Ana', recipe: null, items: [{ itemId: 'i1', catalogItemId: 'pan', name: 'Pan de campo', quantity: { value: 100, unit: 'g' }, preparationState: null, note: 'Sin sal, por la presión' }] }] },
        { mealId: 'm2', label: 'Cena', prescriptionMode: 'DISH_OPTIONS', options: [{ optionId: 'o2', label: '', recipe: { recipeId: 'r1', recipeVersionId: 'rv1', versionNumber: 2, name: 'Pollo de la abuela', origin: 'OWN', adapted: false }, items: [{ itemId: 'i2', catalogItemId: 'pollo', name: 'Pollo a la plancha', quantity: { value: 200, unit: 'g' }, preparationState: null, note: null }] }] },
      ],
    },
  ],
};
const ESTIMACION = { dayTypes: [{ meals: PLAN.dayTypes[0].meals.map((m) => ({ options: m.options.map((o) => ({ items: o.items.map((it) => ({ itemId: it.itemId, composition: { referenceAmount: '100g', energyKcal: it.itemId === 'i1' ? '250' : '100', proteinG: '1', carbohydrateG: '2', fatG: '3' }, foodGroup: 'CEREALS', retired: false })) })) })) }] };

test('el plan de una persona se cuenta con la composición guardada al activarlo, no con la de hoy', () => {
  const [d] = L.leerPlanDeComidas(PLAN, ESTIMACION).dias;
  assert.equal(Number(d.promedio.energyKcal), 250 + 200);
  assert.deepEqual(d.comidas[1].opciones[0].receta, { recipeId: 'r1', origin: 'OWN', nombre: 'Pollo de la abuela' });
  assert.equal(d.comidas[1].opciones[0].nombre, 'Pollo de la abuela', 'sin un nombre tuyo, el de la receta');
  assert.equal(d.comidas[0].opciones[0].receta, null);
});

test('de un plan a una plantilla, lo que se escribió para esa persona se ve de a uno y ninguno viene marcado', () => {
  const textos = P.textosDelPlanDeComidas(PLAN, false);
  const dichos = textos.map((t) => t.texto);
  for (const t of ['Los días de Ana', 'Lo que le gusta a Ana', 'Sin sal, por la presión']) assert.ok(dichos.includes(t), `falta «${t}»`);
  assert.ok(textos.every((t) => t.medida === false), 'ninguno viaja sin que se lo elija');
  assert.equal(textos.find((t) => t.texto.startsWith('Sin sal')).rotulo, 'Nota de Pan de campo, en «Desayuno»');
});

/** El mismo plan, con otra receta en la cena: lo que cambia es la opción. */
const conLaCena = (mas) => {
  const [d] = PLAN.dayTypes;
  const [desayuno, cena] = d.meals;
  return { dayTypes: [{ ...d, meals: [desayuno, { ...cena, options: [{ ...cena.options[0], ...mas }] }] }] };
};

test('las recetas de un plan pasan a la plantilla como recetas, y se dice cuáles son (DL-258)', () => {
  const abuela = { nombre: 'Pollo de la abuela', adaptada: false };
  assert.deepEqual(P.recetasDelPlan(PLAN), [abuela]);
  const [d] = PLAN.dayTypes;
  const [adaptado] = conLaCena({ recipe: { ...d.meals[1].options[0].recipe, adapted: true } }).dayTypes;
  assert.deepEqual(P.recetasDelPlan({ dayTypes: [d, d] }), [abuela], 'cada una, una vez');
  assert.deepEqual(P.recetasDelPlan({ dayTypes: [adaptado, d] }), [{ ...abuela, adaptada: true }], 'adaptada en un solo lugar alcanza para decirlo');
  const cena = P.estructuraParaLaPlantilla(PLAN, new Set()).dayTypes[0].meals[1].options[0];
  assert.equal(cena.recipeVersionId, 'rv1', 'viaja la cita, con su versión');
});

test('antes de guardar se dice con qué cantidades pasa una receta, y qué se queda en ese plan', () => {
  const una = { nombre: 'Pollo de la abuela', adaptada: false };
  const dicho = (recetas, conCantidades) => {
    const { titulo, detalle } = P.comoPasanLasRecetas(recetas, conCantidades);
    return `${titulo} ${detalle}`;
  };
  assert.equal(P.comoPasanLasRecetas([], false), null);
  assert.equal(dicho([una], false), '«Pollo de la abuela» pasa como receta. Con su foto y sus pasos. Con su porción de siempre, aunque no copies las cantidades.');
  assert.equal(dicho([una], true), '«Pollo de la abuela» pasa como receta. Con su foto y sus pasos.');
  assert.match(dicho([{ ...una, adaptada: true }], false), /lo que cambiaste para esa persona no pasa\.$/);
  assert.match(dicho([{ ...una, adaptada: true }], true), /como la adaptaste para esa persona\.$/);
  const cinco = ['A', 'B', 'C', 'D', 'E'].map((nombre) => ({ nombre, adaptada: false }));
  assert.match(dicho(cinco, false), /^Pasan 5 recetas: «A», «B», «C» y 2 más\. Cada una con su foto/);
  assert.match(dicho(cinco.slice(0, 4), false), /^Pasan 4 recetas: «A», «B», «C» y «D»\./);
});

test('la nota de un alimento de una receta se ofrece solo si pasan las cantidades: sin ellas no llega', () => {
  const [d] = PLAN.dayTypes;
  const plan = conLaCena({ items: d.meals[1].options[0].items.map((it) => ({ ...it, note: 'Sin piel' })) });
  const ofrecidos = (conCantidades) => P.textosDelPlanDeComidas(plan, conCantidades).map((t) => t.texto);
  assert.ok(ofrecidos(true).includes('Sin piel'));
  assert.ok(!ofrecidos(false).includes('Sin piel'));
  assert.ok(ofrecidos(false).includes('Sin sal, por la presión'), 'la de un alimento suelto, siempre');
});

// ─── Recetas en una plantilla (DL-258) ─────────────────────────────────────────────────────────

const conReceta = (label, recipeVersionId, ...items) => ({ ...opcion(label, ...items), recipeVersionId });
const TARTA = { recipeId: 'r9', recipeVersionId: 'rv9', versionNumber: 3, name: 'Tarta de queso', origin: 'BE_RECIPE_BOOK' };

test('una opción de receta trae la receta y sus alimentos; las de antes se leen igual que siempre', () => {
  const cena = comida('Cena', conReceta('Opción 1', 'rv9', item('queso', 100)), conReceta('La de los viernes', 'rv9', item('queso', 100)), opcion('Pollo', item('pollo', 100)));
  const p = { ...plantilla(dia('Todos los días', cena)), recipes: { rv9: TARTA } };
  const [d] = leer(p).dias;
  const [sinNombre, conNombre, suelta] = d.comidas[0].opciones;
  assert.deepEqual(sinNombre.receta, { recipeId: 'r9', origin: 'BE_RECIPE_BOOK', nombre: 'Tarta de queso' });
  assert.equal(sinNombre.nombre, 'Tarta de queso', '«Opción 1» no dice qué se come');
  assert.equal(conNombre.nombre, 'La de los viernes', 'el que le pusiste vos no se cambia');
  assert.deepEqual([suelta.receta, suelta.nombre], [null, 'Pollo']);
  assert.equal(Number(sinNombre.total.energyKcal.exacto), 300, 'se cuenta con los alimentos de su porción');
  assert.deepEqual(L.recetasDeLosDias([d, d]).map((r) => r.recipeId), ['r9'], 'su foto se pide una vez');
  assert.deepEqual(L.recetasDeLosDias([EJEMPLO]), []);
});

test('si la receta no vino, la opción se lee con sus alimentos y no nombra ninguna', () => {
  const cena = comida('Cena', conReceta('Opción 1', 'rv9', item('queso', 100)));
  for (const recipes of [undefined, {}, { otra: TARTA }]) {
    const [o] = leer({ ...plantilla(dia('Todos los días', cena)), recipes }).dias[0].comidas[0].opciones;
    assert.deepEqual([o.receta, o.nombre, o.alimentos.length], [null, 'Opción 1', 1]);
  }
  // Tampoco sus alimentos: queda vacía y se dice, sin un total inventado.
  const [d] = leer({ ...plantilla(dia('Todos los días', comida('Cena', conReceta('', 'rv9')))), recipes: { rv9: TARTA } }).dias;
  assert.deepEqual([d.comidas[0].opciones[0].nombre, d.comidas[0].opciones[0].total.energyKcal.exacto], ['Tarta de queso', null]);
  assert.equal(L.porQueNoSuma(d).tipo, 'falta');
});

test('una receta con su porción no hace pasar por falla a una plantilla sin cantidades', () => {
  const cena = comida('Cena', conReceta('Opción 1', 'rv9', item('queso', 100)), opcion('Pollo', item('pollo', null)));
  const con = (...comidas) => leer({ ...plantilla(dia('Todos los días', ...comidas)), recipes: { rv9: TARTA } }).dias[0];
  assert.deepEqual(L.porQueNoSuma(con(cena)), { tipo: 'sin-cantidades' });
  // Si algo suelto sí la lleva, lo que falta se sigue nombrando.
  assert.equal(L.porQueNoSuma(con(cena, DESAYUNO)).tipo, 'falta');
  assert.equal(L.porQueNoSuma(con(comida('Cena', conReceta('Opción 1', 'rv9', item('queso', 100))))), null, 'solo recetas: el día se cuenta');
});

test('lo que no se marca no pasa; los alimentos pasan siempre y el plan no se toca', () => {
  const antes = JSON.stringify(PLAN);
  const nada = JSON.stringify(P.estructuraParaLaPlantilla(PLAN, new Set()));
  assert.doesNotMatch(nada, /Ana|presión/);
  assert.match(nada, /"catalogItemId":"pan"/);
  assert.match(nada, /"catalogItemId":"pollo"/);
  const textos = P.textosDelPlanDeComidas(PLAN, true);
  const elDeLaNota = textos.find((t) => t.texto.startsWith('Sin sal'));
  const conLaNota = JSON.stringify(P.estructuraParaLaPlantilla(PLAN, new Set([elDeLaNota.lugar])));
  assert.match(conLaNota, /Sin sal, por la presión/);
  assert.doesNotMatch(conLaNota, /Ana/);
  const todo = P.estructuraParaLaPlantilla(PLAN, new Set(textos.map((t) => t.lugar)));
  assert.deepEqual([todo.dayTypes[0].label, todo.dayTypes[0].meals[0].options[0].label], ['Los días de Ana', 'Lo que le gusta a Ana']);
  assert.equal(JSON.stringify(PLAN), antes);
});

// ─── Dos días ─────────────────────────────────────────────────────────────────────────────────

const MERIENDA = comida('Merienda', opcion('Yogur', item('yogur', 100)));
const OTRO = elDia(comida('desayuno ', opcion('Pan', item('pan', 100))), MERIENDA, comida('Cena', opcion('Pollo', item('pollo', 100))));

test('las comidas se emparejan por su nombre, y las que tiene una sola quedan en su lugar del día', () => {
  const pares = C.comidasDeLasDos(EJEMPLO, OTRO);
  assert.deepEqual(pares.map((p) => [p.nombre, p.a !== null, p.b !== null]), [['Desayuno', true, true], ['Merienda', false, true], ['Cena', false, true], ['Almuerzo', true, false]]);
  assert.equal(new Set(pares.map((p) => p.clave)).size, pares.length);
});

test('la que no tiene una comida suma cero en ella, y el dibujo sigue a la misma altura', () => {
  const pares = C.comidasDeLasDos(EJEMPLO, OTRO);
  const { comidas, dia: d } = C.filasPorComida(EJEMPLO, OTRO, pares, 'energyKcal');
  assert.deepEqual(comidas.map((f) => [f.nombre, f.diferencia]), [['Desayuno', 200 - 235], ['Merienda', 60], ['Cena', 170], ['Almuerzo', -410]]);
  assert.equal(comidas[1].a, 'no-la-tiene');
  assert.equal(d.diferencia, 200 + 60 + 170 - 645);
  assert.deepEqual(C.caminoEnLasDos(pares, 'a', 'energyKcal').promedio, [0, 235, 235, 235, 645]);
  assert.deepEqual(C.caminoEnLasDos(pares, 'b', 'energyKcal').promedio, [0, 200, 260, 430, 430]);
});

test('si a una le falta un dato, la diferencia no se inventa', () => {
  const sin = elDia(comida('Desayuno', opcion('Pan', item('pan', null))));
  const pares = C.comidasDeLasDos(EJEMPLO, sin);
  const { comidas, dia: d } = C.filasPorComida(EJEMPLO, sin, pares, 'energyKcal');
  assert.equal(comidas[0].b, 'sin-dato');
  assert.deepEqual([comidas[0].diferencia, d.diferencia], [null, null]);
  assert.equal(C.diferenciaDicha(null, 'energyKcal'), '—');
  assert.equal(C.caminoEnLasDos(pares, 'b', 'energyKcal'), null);
});

test('la diferencia se dice con su signo, y con la unidad solo donde hace falta', () => {
  assert.equal(deCorrido(C.diferenciaDicha(168.2, 'energyKcal')), '+168 kcal');
  assert.equal(deCorrido(C.diferenciaDicha(-41, 'proteinG')), '−41 g');
  assert.equal(C.diferenciaDicha(168.2, 'energyKcal', true), '+168');
  assert.equal(C.diferenciaDicha(0.3, 'fatG'), 'igual');
});

test('la tilde dice cuál queda más cerca del objetivo: por mucho, por poco o ninguna', () => {
  assert.deepEqual(C.quienQuedaMasCerca(1500, 1950, 2000), { lado: 'b', cuanto: 'bastante' });
  assert.deepEqual(C.quienQuedaMasCerca(1950, 1890, 2000), { lado: 'a', cuanto: 'un-poco' });
  assert.deepEqual(C.quienQuedaMasCerca(2200, 1900, 2000), { lado: 'b', cuanto: 'un-poco' }, 'pasarse también es quedar lejos');
  assert.equal(C.quienQuedaMasCerca(1980, 2020, 2000), null, 'a la misma distancia, ninguna');
  assert.equal(C.quienQuedaMasCerca(1500, 1950, null), null, 'sin objetivo no hay contra qué');
  assert.equal(C.quienQuedaMasCerca(null, 1950, 2000), null);
  assert.equal(C.quienQuedaMasCerca(10, 12, 0), null);
});

test('cara a cara: entre dos plantillas, la flecha; con una persona, la tilde contra su objetivo', () => {
  const entreDos = C.caraACaraDeComidas(EJEMPLO, OTRO);
  assert.ok(entreDos.every((f) => f.masCerca === null && f.detalle === null));
  assert.deepEqual(entreDos[0].mas, { lado: 'a', cuanto: 'bastante' });
  const varia = entreDos.find((f) => f.clave === 'varia');
  assert.deepEqual([varia.a, varia.b].map(deCorrido), ['370 kcal', '0 kcal']);
  assert.ok(!entreDos.some((f) => f.clave === 'por-kilo'), 'sin su peso no hay proteínas por kilo');

  const conAlguien = C.caraACaraDeComidas(EJEMPLO, OTRO, { energyKcal: 640, proteinG: 60, carbohydrateG: null, fatG: 12 }, 80);
  const de = (clave) => conAlguien.find((f) => f.clave === clave);
  assert.deepEqual([de('energyKcal').mas, de('energyKcal').masCerca], [null, { lado: 'a', cuanto: 'bastante' }]);
  assert.equal(deCorrido(de('energyKcal').detalle), 'objetivo 640 kcal');
  assert.equal(de('carbohydrateG').detalle, null, 'un macronutriente sin indicar no tiene contra qué');
  assert.deepEqual([de('por-kilo').a, de('por-kilo').b].map(deCorrido), ['0,7 g', '0,6 g']);
});
