/**
 * Escribir una receta en la versión nueva: qué falta, qué se le pregunta a BE y qué se guarda (`app/nuevo/recetas/borrador.ts`), y lo
 * que la pantalla no puede perder del editor anterior.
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

const B = await import('../src/app/nuevo/recetas/borrador.ts');
const P = await import('../src/app/nuevo/mesa/comidas/plato.ts');
const D = await import('@be/domain');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const POLLO = '11111111-1111-4111-8111-111111111111';
const LECHE = '22222222-2222-4222-8222-222222222222';
const V1 = 'aaaaaaaa-1111-4111-8111-111111111111';
const V2 = 'bbbbbbbb-1111-4111-8111-111111111111';

const RECETA = {
  name: 'Pollo con leche',
  description: null,
  mealTypes: ['LUNCH_OR_DINNER'],
  servings: 2,
  ingredients: [
    { order: 1, catalogItemId: POLLO, catalogItemVersionId: V1, name: 'Pollo', quantity: { value: 312.5, unit: 'g' }, preparationState: 'RAW' },
    { order: 2, catalogItemId: LECHE, catalogItemVersionId: V2, name: 'Leche', quantity: { value: 200, unit: 'ml' }, preparationState: 'AS_PURCHASED' },
  ],
  steps: ['Cortar el pollo.', 'Cocinar\ny servir.'],
};
const conCuanto = (lleva, clave, cuanto) => B.cambiarUno(lleva, clave, (f) => ({ ...f, cuanto }));
const comoSePesa = (lleva, clave, estado) => B.cambiarUno(lleva, clave, (f) => P.conPreparacion(f, estado));

test('abrir una receta y guardarla sin tocar nada manda lo mismo que había', () => {
  const b = B.borradorDe(RECETA);
  const escrita = B.recetaEscrita(b);
  assert.deepEqual(escrita.ingredients, RECETA.ingredients.map(({ catalogItemId, catalogItemVersionId, quantity, preparationState }) => ({ catalogItemId, catalogItemVersionId, quantity, preparationState })));
  assert.equal(escrita.name, RECETA.name);
  assert.equal(escrita.description, null);
  assert.deepEqual(escrita.steps, ['Cortar el pollo.', 'Cocinar y servir.'], 'un paso con un salto adentro sigue siendo un paso');
  assert.deepEqual(B.loQueFalta(b), []);
  assert.ok(D.CrearRecetaRequestSchema.safeParse(escrita).success);
});

test('un ingrediente nuevo no trae ni cantidad ni cómo se pesa: las dos cosas se piden', () => {
  let lleva = B.sumarUno([], { catalogItemId: POLLO, versionId: V1, name: 'Pollo' }, 'g');
  const b = { ...B.RECETA_EN_BLANCO, nombre: 'Uno', lleva };
  assert.deepEqual(B.loQueFalta(b).map((f) => f.en), ['cantidad', 'como-se-pesa']);
  assert.equal(B.laPregunta(b).pedido, null, 'sin nada que contar no se pregunta');
  lleva = conCuanto(lleva, 0, '150');
  assert.equal(B.laPregunta({ ...b, lleva }).pedido, null, 'BE no elige si va crudo o cocido');
  lleva = comoSePesa(lleva, 0, 'COOKED');
  assert.deepEqual(B.loQueFalta({ ...b, lleva }), []);
  assert.deepEqual(B.laPregunta({ ...b, lleva }).pedido, { servings: 1, ingredients: [{ catalogItemId: POLLO, catalogItemVersionId: V1, quantity: { value: 150, unit: 'g' }, preparationState: 'COOKED' }] });
});

test('el mismo alimento puede ir dos veces, y cada uno se cambia por su lado', () => {
  const a = { catalogItemId: POLLO, versionId: V1, name: 'Pollo' };
  let lleva = B.sumarUno(B.sumarUno([], a, 'g'), { ...a, versionId: V2 }, 'g');
  assert.notEqual(lleva[0].clave, lleva[1].clave);
  lleva = conCuanto(lleva, lleva[1].clave, '80');
  assert.equal(lleva[0].cuanto, '');
  assert.deepEqual(lleva.map((i) => i.versionId), [V1, V2], 'cada uno cita su versión');
});

test('la cuenta va con lo que ya se puede contar y dice cuántos quedan afuera', () => {
  const b = B.borradorDe(RECETA);
  const q = B.laPregunta({ ...b, lleva: conCuanto(b.lleva, 0, '') });
  assert.equal(q.afuera, 1);
  assert.deepEqual(q.cuentan, [{ order: 1, name: 'Leche' }], 'BE nombra a cada uno por su lugar en lo que se mandó');
  assert.ok(D.CalcularRecetaRequestSchema.safeParse(q.pedido).success);
});

test('las cantidades: con coma, nunca cero, y hasta lo que admite una receta', () => {
  const { lleva } = B.borradorDe(RECETA);
  const dice = (cuanto) => B.queTieneLaCantidad(conCuanto(lleva, 0, cuanto)[0]);
  assert.equal(dice('12,5'), null);
  assert.equal(dice('5000'), null);
  assert.equal(dice('5001'), 'Hasta 5.000 g.');
  assert.equal(dice('0'), 'Tiene que ser más de cero.');
  assert.equal(dice(''), 'Falta cuánto.');
  assert.ok(dice('mucho'));
});

test('una medida casera se guarda en lo que pesa', () => {
  const { lleva } = B.borradorDe(RECETA);
  const enTazas = B.cambiarUno(lleva, 0, (f) => ({ ...P.enOtraMedida(f, { kind: 'CUP', amount: 240 }, 'g'), cuanto: '2' }));
  assert.deepEqual(B.laPregunta({ porciones: 2, lleva: enTazas }).pedido.ingredients[0].quantity, { value: 480, unit: 'g' });
  assert.equal(enTazas[0].versionId, V1, 'sigue citando la misma versión');
  // Doce tazas de algo que pesa medio kilo cada una pasan el tope de la receta, aunque se escriba «12».
  const demasiado = B.cambiarUno(lleva, 0, (f) => ({ ...P.enOtraMedida(f, { kind: 'CUP', amount: 500 }, 'g'), cuanto: '12' }));
  assert.equal(B.queTieneLaCantidad(demasiado[0]), 'Hasta 5.000 g.');
});

test('los pasos se pegan enteros: el número y la viñeta se sacan, las cantidades no', () => {
  assert.deepEqual(B.pasosDe('1. Cortar\n2) Hervir\n\n- Servir\n• Comer\nPaso 5: lavar'), ['Cortar', 'Hervir', 'Servir', 'Comer', 'lavar']);
  assert.deepEqual(B.pasosDe('2 tazas de agua a hervir\n1.5 litros más\n180 °C durante 20 minutos'), ['2 tazas de agua a hervir', '1.5 litros más', '180 °C durante 20 minutos']);
  assert.equal(B.queTienenLosPasos(Array(20).fill('Uno').join('\n')), null);
  assert.match(B.queTienenLosPasos(Array(21).fill('Uno').join('\n')), /^Hay 21 pasos y entran 20\./);
  assert.match(B.queTienenLosPasos(`Uno\n${'x'.repeat(501)}`), /^El paso 2 tiene 501 letras y entran 500\./);
});

test('después de un corte se sabe si quedó', () => {
  const escrita = B.recetaEscrita(B.borradorDe(RECETA));
  assert.ok(B.yaEstaAsi({ ...RECETA, steps: ['Cortar el pollo.', 'Cocinar y servir.'] }, escrita));
  assert.ok(!B.yaEstaAsi({ ...RECETA, servings: 3 }, escrita));
  assert.ok(!B.yaEstaAsi({ ...RECETA, steps: ['Cortar el pollo.', 'Cocinar y servir.'], ingredients: RECETA.ingredients.slice(0, 1) }, escrita));
});

test('el peso de una porción solo se dice si todo va en gramos', () => {
  const b = B.borradorDe(RECETA);
  assert.equal(B.pesoDeUnaPorcion(b), null, 'gramos y mililitros no se suman');
  assert.equal(B.pesoDeUnaPorcion({ ...b, lleva: b.lleva.slice(0, 1) }), 156);
});

test('dónde queda entre las del Recetario: los empates y las que no tienen dato no cuentan', () => {
  assert.equal(B.entreLasDeBe(500, [400, 450, 500, 600, null]), 'Del Recetario de BE, 2 tienen menos calorías por porción y 1, más.');
  assert.equal(B.entreLasDeBe(300, [400, 500]), 'Ninguna del Recetario de BE tiene menos calorías por porción.');
  assert.equal(B.entreLasDeBe(null, [400]), null);
  assert.equal(B.entreLasDeBe(300, []), null);
});

test('los topes son los del contrato', () => {
  const base = B.recetaEscrita(B.borradorDe(RECETA));
  const T = B.TOPES_DE_LA_RECETA;
  const pasa = (c) => D.CrearRecetaRequestSchema.safeParse({ ...base, ...c }).success;
  for (const [campo, tope, con] of [
    ['name', T.nombre, (n) => 'x'.repeat(n)],
    ['description', T.descripcion, (n) => 'x'.repeat(n)],
    ['servings', T.porciones, (n) => n],
    ['steps', T.pasos, (n) => Array(n).fill('Uno')],
    ['steps', T.paso, (n) => ['x'.repeat(n)]],
    ['ingredients', T.ingredientes, (n) => Array(n).fill(base.ingredients[0])],
    ['ingredients', T.cantidad, (n) => [{ ...base.ingredients[0], quantity: { value: n, unit: 'g' } }]],
  ]) {
    assert.ok(pasa({ [campo]: con(tope) }), `${campo} ${tope}`);
    assert.ok(!pasa({ [campo]: con(tope + 1) }), `${campo} ${tope + 1}`);
  }
});

test('la pantalla no pierde nada del editor anterior', () => {
  const editor = leer('app/nuevo/recetas/editor.tsx');
  for (const que of ['etiqueta="Cómo se llama"', 'etiqueta="De qué se trata"', 'etiqueta="Para qué comida"', '<Porciones', 'api.calcularReceta(', 'api.buscarEnCatalogo(', 'ESTADOS', 'medidasDe(', 'COPY_RECETAS.avisoDeCantidades', '<LoQueFaltaContar', '<ElegirFoto', 'versionNumber + 1']) assert.ok(editor.includes(que), que);
  assert.match(leer('app/nuevo/recetas/foto.tsx'), /ProcedenciaDeMedioSchema\.options[\s\S]*faltaLaProcedencia/, 'de dónde sale la foto se pide siempre');
  const proponer = leer('app/nuevo/recetas/proponer.tsx');
  assert.match(proponer, /\{CESION_DE_LA_FOTO\.texto\}/, 'la cesión se lee entera');
  assert.match(proponer, /if \(conFoto && !acepto\)/, 'sin aceptarla no se manda');
});

test('desde las recetas nuevas ya no se sale a la versión anterior', () => {
  for (const a of ['recetas.tsx', 'detalle.tsx', 'editor.tsx', 'foto.tsx', 'proponer.tsx', 'lista.tsx']) assert.doesNotMatch(leer(`app/nuevo/recetas/${a}`), /SE_ABRE_EN_LA_ANTERIOR|'\/pro\/recipes/, a);
  assert.doesNotMatch(leer('app/nuevo/mesa/comidas/abierta.tsx'), /hrefParaEditar|pro\/recipes'/);
});
