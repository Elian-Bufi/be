/**
 * DL-238 · los filtros al elegir recetas. Las reglas, sin React (`recipes/filtros-de-recetas-reglas.ts`); las pantallas,
 * leyendo los componentes, como el resto de las pruebas del website:
 * - FR-01: lo elegido se manda a la API como parámetros (el tipo, contiene y sin, la proteína y las calorías, el orden);
 * - FR-02: lo que no se puede pedir se dice y no se manda;
 * - FR-03: el cajón del editor del plan y el Recetario de BE leen la lista filtrada por la API;
 * - FR-04: el editor de recetas marca el tipo de comida (puede ser más de uno).
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const R = await import('../src/app/pro/recipes/filtros-de-recetas-reglas.ts');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const EDITOR = leer('app/pro/advisees/nutrition/editor.tsx');
const PANEL = leer('app/pro/advisees/nutrition/panel-de-recetas.tsx');
const FILTROS = leer('app/pro/recipes/filtros-de-recetas.tsx');
const EDITOR_DE_RECETA = leer('app/pro/recipes/editor-de-receta.tsx');

test('FR-01 · lo elegido va a la API: el tipo, contiene y sin, la proteína, las calorías y el orden por uso', () => {
  assert.deepEqual(R.parametrosDeLosFiltros(R.FILTROS_VACIOS, '', 'recent'), { sort: 'use' }, 'de entrada, las que más usa primero');
  assert.deepEqual(R.parametrosDeLosFiltros({ ...R.FILTROS_VACIOS, porUso: false }, '', 'name'), { sort: 'name' });
  const f = { tipos: ['UNSPECIFIED', 'SNACK', 'BREAKFAST_OR_SNACK_MEAL'], contiene: { id: 'a', nombre: 'Avena' }, sin: { id: 'b', nombre: 'Maní' }, proteinaMinima: '12,5', kcalMinima: '200', kcalMaxima: '450', porUso: true };
  assert.deepEqual(R.parametrosDeLosFiltros(f, '  tarta ', 'recent'), {
    q: 'tarta',
    sort: 'use',
    mealType: 'BREAKFAST_OR_SNACK_MEAL,SNACK,UNSPECIFIED',
    containsFood: 'a',
    withoutFood: 'b',
    minProteinG: '12.5',
    minKcal: '200',
    maxKcal: '450',
  });
  assert.equal(R.cuantosFiltros(f), 7, 'tres tipos, contiene, sin, la proteína y las calorías');
  assert.equal(R.OPCIONES_DE_TIPO.map((o) => o.texto).join(' · '), 'Desayuno o merienda · Almuerzo o cena · Snack · Postre · Bebida o licuado · Sin indicar');
});

test('FR-02 · lo que no se puede pedir se dice y no se manda', () => {
  const alReves = { ...R.FILTROS_VACIOS, kcalMinima: '500', kcalMaxima: '100' };
  assert.equal(R.problemaDeLosFiltros(alReves), 'Las calorías mínimas son más que las máximas.');
  assert.deepEqual(R.parametrosDeLosFiltros(alReves, '', 'recent'), { sort: 'use' });
  assert.match(R.problemaDeLosFiltros({ ...R.FILTROS_VACIOS, proteinaMinima: 'mucha' }), /proteína con números/);
  const mismo = { id: 'x', nombre: 'Leche' };
  assert.match(R.problemaDeLosFiltros({ ...R.FILTROS_VACIOS, contiene: mismo, sin: mismo }), /no puede estar y no estar/);
  assert.match(FILTROS, /role="alert"/);
});

test('FR-03 · el cajón del plan y el Recetario de BE leen la lista filtrada por la API', () => {
  // Pedido del 10/12: el panel de recetas del editor del plan, con los filtros en una columna.
  assert.match(EDITOR, /<PanelDeRecetas\n/);
  assert.match(PANEL, /<FiltrosDeRecetas\n\s+valor=\{filtros\}\n\s+onCambiar=\{setFiltros\}[\s\S]*?\n\s+columna\n/);
  assert.match(PANEL, /leer\(origen, \{ limit: String\(RECETAS_POR_PAGINA\), \.\.\.parametros,/);
  assert.match(PANEL, /de === 'propias' \? api\.listarRecetas\(token, p\) : api\.recetarioDeBe\(token, p\)/);
  assert.match(FILTROS, /className="chip"/, 'los chips de BE');
  assert.match(FILTROS, /api\.buscarEnCatalogo\(token, q\)/, 'contiene y sin, desde el catálogo');
  assert.match(FILTROS, /campo-con-unidad__unidad">g</);
  assert.match(FILTROS, /campo-con-unidad__unidad">kcal</);
});

test('FR-04 · el editor de recetas marca el tipo de comida', () => {
  assert.match(EDITOR_DE_RECETA, /mealTypes: \[\.\.\.tipos\]/);
  assert.match(EDITOR_DE_RECETA, /data-tipo-de-comida=\{t\}/);
  assert.match(EDITOR_DE_RECETA, /setTipos\(d\.mealTypes\)/);
});

test('FR-05 · el tipo arranca con el de la comida, por su nombre (la regla de «Sugerido por el nombre»)', () => {
  const tipo = (n) => R.filtrosDeLaComida(n).tipos;
  assert.deepEqual(tipo('Desayuno'), ['BREAKFAST_OR_SNACK_MEAL']);
  assert.deepEqual(tipo('Merienda'), ['BREAKFAST_OR_SNACK_MEAL']);
  assert.deepEqual(tipo('Almuerzo'), ['LUNCH_OR_DINNER']);
  assert.deepEqual(tipo('Cena liviana'), ['LUNCH_OR_DINNER']);
  assert.deepEqual(tipo('Colación de la mañana'), ['SNACK']);
  assert.deepEqual(tipo('Postre'), ['DESSERT']);
  assert.deepEqual(tipo('Comida 3'), [], 'lo que no se reconoce arranca sin tipo');
  assert.equal(R.filtrosDeLaComida('Desayuno').porUso, true);
  assert.match(PANEL, /useState<FiltrosElegidos>\(\(\) => filtrosDeLaComida\(comida\)\)/);
  // Solo cuenta el último pedido; se lee la pestaña abierta y, de la otra, solo cuántas hay (una receta).
  assert.match(PANEL, /if \(este !== ultimoPedido\.current \|\| sesionPerdida\(r\)\) return;/);
  assert.match(PANEL, /void leer\(otro, \{ limit: '1', \.\.\.parametrosDelOtro \}\)/);
  assert.match(PANEL, /const conFiltros = cuantosFiltros\(filtros\) > 0 \|\| textoPedido\.trim\(\) !== '';/);
  assert.match(leer('app/pro/recipes/recetario-de-be.tsx'), /if \(este !== ultimoPedido\.current \|\| sesionPerdida\(r\)\) return;/);
});

test('FR-06 · en /pro/recipes, los filtros viven en la dirección y viajan al abrir una receta y al volver', () => {
  const f = { tipos: ['SNACK', 'UNSPECIFIED'], contiene: { id: '11d4284a-4e16-56c8-8778-d818fe416702', nombre: 'Avena arrollada' }, sin: null, proteinaMinima: '10', kcalMinima: '', kcalMaxima: '400', porUso: false };
  const consulta = R.consultaDeLosFiltros(f, ' arroz pollo ');
  assert.equal(consulta, 'q=arroz+pollo&tipo=SNACK%2CUNSPECIFIED&contiene=11d4284a-4e16-56c8-8778-d818fe416702&contiene-nombre=Avena+arrollada&proteina=10&kcal-hasta=400&orden=siempre');
  const vuelta = R.filtrosDeLaDireccion(new URLSearchParams(consulta));
  assert.deepEqual(vuelta, { texto: 'arroz pollo', filtros: f });
  assert.equal(R.consultaDeLosFiltros(R.FILTROS_VACIOS, ''), '', 'sin filtros, la dirección limpia (y las que más usa primero)');
  assert.deepEqual(R.filtrosDeLaDireccion(new URLSearchParams('tipo=CENA,SNACK&contiene=no-es-un-id')).filtros.tipos, ['SNACK'], 'lo que no se entiende se ignora');
  const PAGINA = leer('app/pro/recipes/mis-recetas.tsx');
  assert.match(PAGINA, /const completa = \[consulta, consultaDeFiltros\]\.filter\(Boolean\)\.join\('&'\);/, 'abrir y volver conservan los filtros');
  assert.match(PAGINA, /api\.listarRecetas\(token, \{ \.\.\.parametrosDeLaApi, \.\.\.\(cursor \? \{ cursor \} : \{\}\) \}\)/);
  assert.match(PAGINA, /<RecetarioDeBe token=\{token\} sesionPerdida=\{sesionPerdida\} parametros=\{parametrosDeLaApi\}/);
  assert.match(PAGINA, /<FiltrosDeRecetas valor=\{filtros\}/);
});