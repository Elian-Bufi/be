/**
 * ED-32 · La receta nueva entra como opción de su comida, sin salir del plan (WP-EDITORES-PROFESIONAL; V3 N-03).
 * TEST-EDP-030 en su parte del website: la opción guarda `recipeVersionId`; agregar no toca la estructura de entrada; el
 * reintento no duplica; si la comida ya no está o llegó al tope, no se agrega en otra. DL-228: la opción se adapta para la
 * persona, «Volver a la receta» y el guardado sin respuesta (ED-61) con una opción de receta.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const R = await import('../src/app/pro/advisees/nutrition/receta-en-el-plan.ts');

const opcion = (label) => ({ label, items: [] });
const comida = (label, options, mealId) => ({ ...(mealId ? { mealId } : {}), label, prescriptionMode: 'DISH_OPTIONS', options });
const plan = () => [
  { dayTypeId: 'd1', label: 'Entrenamiento', meals: [comida('Desayuno', [opcion('A')], 'm1'), comida('Merienda', [opcion('Fruta')], 'm2')] },
  { label: 'Descanso', meals: [comida('Colación', [opcion('Opción 1')])] },
];
const budin = { recipeVersionId: 'rv1', name: 'Budín' };

test('ED-32 · la receta entra como la opción siguiente de su comida, con su versión, sin tocar la estructura de entrada', () => {
  const e = plan();
  const antes = structuredClone(e);
  const r = R.agregarLaReceta(e, { i: 0, j: 1, mealId: 'm2', label: 'Merienda', nombre: 'Merienda' }, budin);
  assert.equal(r.tipo, 'agregada');
  assert.deepEqual([r.i, r.j, r.k], [0, 1, 1]);
  assert.deepEqual(r.estructura[0].meals[1].options[1], { label: 'Budín', items: [], recipeVersionId: 'rv1' });
  assert.deepEqual(e, antes);
  // El reintento con la misma versión no la duplica: la encuentra.
  const otra = R.agregarLaReceta(r.estructura, { i: 0, j: 1, mealId: 'm2', label: 'Merienda', nombre: 'Merienda' }, budin);
  assert.deepEqual(otra, { tipo: 'ya-estaba', i: 0, j: 1, k: 1 });
});

test('ED-32 · la comida se busca por su identidad aunque se haya movido; una nueva, por su lugar y su nombre', () => {
  const e = plan();
  // La merienda subió al primer lugar mientras se escribía la receta.
  [e[0].meals[0], e[0].meals[1]] = [e[0].meals[1], e[0].meals[0]];
  const r = R.agregarLaReceta(e, { i: 0, j: 1, mealId: 'm2', label: 'Merienda', nombre: 'Merienda' }, budin);
  assert.deepEqual([r.tipo, r.i, r.j], ['agregada', 0, 0]);
  // Una comida nueva (sin identidad): su lugar y su nombre tal como está escrito.
  assert.equal(R.agregarLaReceta(plan(), { i: 1, j: 0, mealId: null, label: 'Colación', nombre: 'Colación' }, budin).tipo, 'agregada');
  // Si en ese lugar ahora hay otra comida, no se agrega ahí.
  assert.deepEqual(R.agregarLaReceta(plan(), { i: 1, j: 0, mealId: null, label: 'Cena', nombre: 'Cena' }, budin), { tipo: 'no-se-pudo', motivo: 'YA_NO_ESTA' });
  // Si se quitó, tampoco.
  const sinMerienda = plan();
  sinMerienda[0].meals.splice(1, 1);
  assert.deepEqual(R.agregarLaReceta(sinMerienda, { i: 0, j: 1, mealId: 'm2', label: 'Merienda', nombre: 'Merienda' }, budin), { tipo: 'no-se-pudo', motivo: 'YA_NO_ESTA' });
});

test('ED-32 · con doce opciones, no se agrega y se dice por qué; el texto ofrece reintentar', () => {
  const e = plan();
  e[0].meals[1].options = Array.from({ length: 12 }, (_, n) => opcion(`O${n}`));
  assert.deepEqual(R.agregarLaReceta(e, { i: 0, j: 1, mealId: 'm2', label: 'Merienda', nombre: 'Merienda' }, budin), { tipo: 'no-se-pudo', motivo: 'TOPE' });
  assert.match(R.COPY_RECETA_NUEVA.noSeAgrego('Merienda', 'TOPE'), /12 opciones/);
  assert.equal(R.COPY_RECETA_NUEVA.agregarla('Merienda'), 'Agregarla a Merienda');
  assert.equal(R.COPY_RECETA_NUEVA.agregada('Budín', 1, 'Merienda'), '«Budín» quedó en Mis recetas (versión 1) y es la opción 2 de Merienda.');
});

test('ED-32 · una comida nueva que gana su identidad con el autoguardado mientras el cuadro está abierto sigue siendo la misma', () => {
  const e = plan();
  // El cuadro se abrió con la colación sin identidad; el autoguardado le dio una.
  e[1].meals[0].mealId = 'm9';
  const r = R.agregarLaReceta(e, { i: 1, j: 0, mealId: null, label: 'Colación', nombre: 'Colación' }, budin);
  assert.deepEqual([r.tipo, r.i, r.j], ['agregada', 1, 0]);
  assert.equal(r.estructura[1].meals[0].mealId, 'm9');
  // Si en ese lugar ahora hay otra comida, con identidad o sin ella, no se agrega ahí.
  e[1].meals[0].label = 'Cena';
  assert.deepEqual(R.agregarLaReceta(e, { i: 1, j: 0, mealId: null, label: 'Colación', nombre: 'Colación' }, budin), { tipo: 'no-se-pudo', motivo: 'YA_NO_ESTA' });
});

test('ED-33 · la receta reemplaza la «Opción 1» sin tocar de una comida nueva; si ya tiene algo, va al final', () => {
  // Sin tocar: la receta queda como opción 1 y no sobra una opción vacía que impida activar.
  const r = R.agregarLaReceta(plan(), { i: 1, j: 0, mealId: null, label: 'Colación', nombre: 'Colación' }, budin);
  assert.equal(r.k, 0);
  assert.deepEqual(r.estructura[1].meals[0].options, [{ label: 'Budín', items: [], recipeVersionId: 'rv1' }]);
  assert.equal(R.COPY_RECETA_NUEVA.agregada('Budín', r.k, 'Colación'), '«Budín» quedó en Mis recetas (versión 1) y es la opción 1 de Colación.');
  // Lo mismo al elegir una receta que ya existe.
  assert.deepEqual(R.opcionesConLaReceta([opcion('Opción 1')], budin), { opciones: [{ label: 'Budín', items: [], recipeVersionId: 'rv1' }], k: 0 });
  // Tocada (con un ítem, con otro nombre, con una receta o con otra opción al lado): la receta se suma al final.
  const item = { catalogItemId: 'c1', quantity: null, preparationState: null, note: null };
  assert.equal(R.opcionesConLaReceta([{ label: 'Opción 1', items: [item] }], budin).k, 1);
  assert.equal(R.opcionesConLaReceta([opcion('Avena')], budin).k, 1);
  assert.equal(R.opcionesConLaReceta([{ label: 'Opción 1', items: [], recipeVersionId: 'rv0' }], budin).k, 1);
  assert.equal(R.opcionesConLaReceta([opcion('Opción 1'), opcion('Opción 2')], budin).k, 2);
  const lista = [opcion('Opción 1')];
  R.opcionesConLaReceta(lista, budin);
  assert.deepEqual(lista, [opcion('Opción 1')]);
});

// ─── DL-228 · la opción de receta, adaptada para la persona ───────────────────────────────────────────────────────────

const leer = (ruta) => readFileSync(new URL(`../src/app/pro/advisees/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const itemDe = (catalogItemId, value, extra = {}) => ({ catalogItemId, quantity: { value, unit: 'g' }, preparationState: 'COOKED', note: null, ...extra });
const PORCION = [itemDe('arroz', 160, { itemId: 'i1' }), itemDe('pollo', 120, { itemId: 'i2' })];
const guardadaSinAdaptar = { recipe: { recipeVersionId: 'rv1', adapted: false }, items: PORCION };

test('DL-228 · adaptada en pantalla: frente a la porción guardada, tecla a tecla; sin ítems o sin lo guardado, no se afirma', () => {
  const enPantalla = (items, recipeVersionId = 'rv1') => ({ label: 'Budín', recipeVersionId, items });
  assert.equal(R.adaptadaEnPantalla(enPantalla(structuredClone(PORCION)), guardadaSinAdaptar), false, 'la porción tal cual');
  assert.equal(R.adaptadaEnPantalla(enPantalla([PORCION[1], PORCION[0]]), guardadaSinAdaptar), false, 'en otro orden');
  assert.equal(R.adaptadaEnPantalla(enPantalla([itemDe('arroz', 100, { itemId: 'i1' }), PORCION[1]]), guardadaSinAdaptar), true, 'otra cantidad');
  assert.equal(R.adaptadaEnPantalla(enPantalla([...PORCION, itemDe('palta', 40)]), guardadaSinAdaptar), true, 'un alimento más');
  assert.equal(R.adaptadaEnPantalla(enPantalla([PORCION[0]]), guardadaSinAdaptar), true, 'uno menos');
  // Lo guardado ya adaptado sigue adaptado hasta que vuelva el guardado.
  assert.equal(R.adaptadaEnPantalla(enPantalla(structuredClone(PORCION)), { ...guardadaSinAdaptar, recipe: { recipeVersionId: 'rv1', adapted: true } }), true);
  // Sin ítems (recién agregada, «Volver a la receta» o «Usar la versión N»): la arma la API al guardar.
  assert.equal(R.adaptadaEnPantalla(enPantalla([]), { ...guardadaSinAdaptar, recipe: { recipeVersionId: 'rv1', adapted: true } }), false);
  // Otra versión guardada, nada guardado o una opción de alimentos: no se afirma nada.
  assert.equal(R.adaptadaEnPantalla(enPantalla([PORCION[0]], 'rv2'), guardadaSinAdaptar), false);
  assert.equal(R.adaptadaEnPantalla(enPantalla([PORCION[0]]), null), false);
  assert.equal(R.adaptadaEnPantalla({ label: 'Fruta', items: [PORCION[0]] }, guardadaSinAdaptar), false);
});

test('DL-228 · «Volver a la receta» deja la opción sin ítems (la porción se arma al guardar) y no toca la de entrada', () => {
  const adaptada = { optionId: 'o1', label: 'Budín', recipeVersionId: 'rv1', items: [itemDe('arroz', 100, { itemId: 'i1' })] };
  assert.deepEqual(R.opcionDeVueltaALaReceta(adaptada), { optionId: 'o1', label: 'Budín', recipeVersionId: 'rv1', items: [] });
  assert.equal(adaptada.items.length, 1);
  const deAlimentos = { label: 'Fruta', items: [itemDe('banana', 100)] };
  assert.equal(R.opcionDeVueltaALaReceta(deAlimentos), deAlimentos, 'una opción de alimentos no cambia');
});

test('DL-228 · ED-61: lo mandado sin ítems se compara con la porción que armó la API, sin conflicto falso', () => {
  const comida = (options) => [{ dayTypeId: 'd1', label: 'Día', meals: [{ mealId: 'm1', label: 'Merienda', prescriptionMode: 'DISH_OPTIONS', options }] }];
  const mandada = comida([{ label: 'Budín', items: [], recipeVersionId: 'rv1' }, { label: 'Fruta', items: [itemDe('banana', 100)] }]);
  const guardada = comida([{ optionId: 'o1', label: 'Budín', items: PORCION, recipeVersionId: 'rv1' }, { optionId: 'o2', label: 'Fruta', items: [itemDe('banana', 100, { itemId: 'i9' })] }]);
  const r = R.conLaPorcionArmada(mandada, guardada);
  assert.deepEqual(r[0].meals[0].options[0].items, PORCION.map(({ itemId: _i, ...it }) => it));
  assert.deepEqual(r[0].meals[0].options[1], mandada[0].meals[0].options[1], 'una de alimentos queda como se mandó');
  assert.deepEqual(mandada[0].meals[0].options[0].items, [], 'no toca lo mandado');
  // Con ítems, o con otra versión guardada, queda como se mandó: lo que no coincide sigue siendo un conflicto.
  const conItems = comida([{ label: 'Budín', items: [itemDe('arroz', 100)], recipeVersionId: 'rv1' }]);
  assert.deepEqual(R.conLaPorcionArmada(conItems, guardada)[0].meals[0].options[0].items, [itemDe('arroz', 100)]);
  const otraVersion = comida([{ label: 'Budín', items: [], recipeVersionId: 'rv2' }]);
  assert.deepEqual(R.conLaPorcionArmada(otraVersion, guardada)[0].meals[0].options[0].items, []);
});

test('DL-228 · el editor: la opción de receta con su tabla editable, su origen, «Adaptada» y «Volver a la receta»', () => {
  const comida = leer('nutrition/comida-del-editor.tsx');
  // La tabla de ítems ya no es solo de las opciones de alimentos: va también en una de receta con ítems.
  assert.match(comida, /\{opcion\.items\.length === 0 \? \(\n\s+opcion\.recipeVersionId \? null : <p className="nota">Esta opción todavía no tiene ítems\.<\/p>\n\s+\) : \(/);
  // «Agregar ítem» también en una de receta, salvo sin ítems (sumar uno reemplazaría la porción que se arma al guardar).
  assert.match(comida, /\{opcion\.recipeVersionId && opcion\.items\.length === 0 \? null : \(/);
  assert.match(comida, /<OpcionDeReceta receta=\{recetas\[opcion\.recipeVersionId\] \?\? null\} sinItems=\{opcion\.items\.length === 0\} adaptada=\{adaptada\(k\)\} alVolver=\{\(\) => alVolverALaReceta\(k\)\} \/>/);
  assert.match(comida, /data-volver-a-la-receta/);
  assert.match(comida, /\{nueva\.adaptada \? \(/, '«Usar la versión N» avisa antes, sin confirm()');
  assert.doesNotMatch(comida, /confirm\(/);
  const editor = leer('nutrition/editor.tsx');
  // DL-258: la receta citada ya la conserva el dominio (`plantillas-de-plan.test.ts`), con sus ítems.
  assert.match(editor, /return estructuraNutricionalComoEntrada\(v\)\.dayTypes;/, 'aEntrada conserva los ítems de la opción de receta');
  assert.match(editor, /x\[i\]!\.meals\[j\]!\.options\[k\] = opcionDeVueltaALaReceta\(op\);/);
  // Los textos: el origen, la marca y la foto de la receta (RP-24), sin palabras que califiquen.
  const C = R.COPY_RECETA_EN_EL_PLAN;
  assert.equal(C.deLaReceta('Budín de avena', 2, 'OWN'), 'De la receta «Budín de avena» (v2) · Mis recetas');
  assert.equal(C.deLaReceta('Budín de avena', 2, 'BE_RECIPE_BOOK'), 'De la receta «Budín de avena» (v2) · Recetario de BE');
  assert.equal(C.deLaReceta('Budín de avena', 2, null), 'De la receta «Budín de avena» (v2)');
  assert.equal(C.adaptada, 'Adaptada para esta persona');
  // El plan activo (solo lectura) dice lo mismo que el editor de una opción adaptada; si no, la porción de la receta.
  assert.match(leer('nutrition/estructura-del-plan.tsx'), /\{PEGADO\}· \{o\.recipe\.adapted \? COPY_RECETA_EN_EL_PLAN\.adaptada : COPY_RECETAS\.porcionDeLaOpcion\}/);
  assert.match(C.laFotoEsDeLaReceta, /Mis recetas/);
  for (const t of [C.sinAdaptar, C.conAdaptacion, C.vuelta('Budín'), C.usarLaNuevaDescarta(3), C.laFotoEsDeLaReceta, C.queHaceVolver(2)]) assert.doesNotMatch(t, /cumplimiento|adherencia|volumen|%/i, t);
});
