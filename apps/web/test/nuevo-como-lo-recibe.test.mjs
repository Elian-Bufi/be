/**
 * «Cómo lo recibe», en las dos mesas: lo que lee la persona de un alimento (`mesa/comidas/lo-que-lee.ts`) y de un ejercicio
 * (`mesa/entrenamiento/como-lo-recibe.ts`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { kg } from './nuevo-entrenamiento-muestra.mjs';

const { loQueLee } = await import('../src/app/nuevo/mesa/comidas/lo-que-lee.ts');
const { enLaSemana, loQueLeePide } = await import('../src/app/nuevo/mesa/entrenamiento/como-lo-recibe.ts');

const g = (value) => ({ value, unit: 'g' });
const serie = (repetitions, suggestedLoad = null, mas = {}) => ({ repetitions, suggestedLoad, rir: null, restSeconds: null, note: null, ...mas });
const ejercicio = (sets, mas = {}) => ({ prescriptionId: 'p1', exerciseVersionId: 'e1', sets, intensity: null, restSeconds: null, note: null, ...mas });
const pide = (e, notacion = 'RIR') => loQueLeePide(e, notacion);

test('un alimento: su cantidad, si la tiene, y al lado solo lo que aclara algo', () => {
  assert.deepEqual(loQueLee({ quantity: g(80), preparationState: 'AS_PURCHASED', note: null }), { cuanto: '80 g', detalle: null });
  assert.equal(loQueLee({ quantity: null, preparationState: null, note: '  ' }).cuanto, null);
  // Una cantidad que todavía no se entiende no se muestra como un número roto.
  assert.equal(loQueLee({ quantity: g(Number.NaN) }).cuanto, null);
  const { detalle } = loQueLee({ quantity: g(80), preparationState: 'COOKED', note: ' Bien escurrido ' });
  assert.match(detalle, /^\S+ · Bien escurrido$/);
});

test('las series iguales van juntas y las distintas, una por una', () => {
  const iguales = pide(ejercicio([serie({ value: 10 }, kg(12.5), { rir: 2, restSeconds: 90 }), serie({ value: 10 }, kg(12.5), { rir: 2, restSeconds: 90 })]));
  assert.equal(iguales.series.length, 1);
  assert.equal(iguales.series[0].rotulo, '2 series');
  assert.match(iguales.series[0].pide, /12,5\skg.*10.*RIR\u00a02/);
  assert.ok(iguales.descanso);
  const distintas = pide(ejercicio([serie({ value: 10 }, kg(10)), serie({ value: 8 }, kg(12.5))]));
  assert.deepEqual(distintas.series.map((s) => s.rotulo), ['Serie 1', 'Serie 2']);
});

test('un descanso que cambia va en cada serie, como en la app', () => {
  const e = pide(ejercicio([120, 120, 180].map((restSeconds) => serie({ value: 8 }, kg(60), { restSeconds }))));
  assert.equal(e.descanso, null);
  assert.equal(e.series.length, 3);
  for (const s of e.series) assert.match(s.pide, / · descanso\u00a0/);
  assert.notEqual(e.series[0].pide, e.series[2].pide);
  assert.equal(e.series[0].pide, e.series[1].pide);
});

test('el calentamiento va aparte y no cuenta para decir que llega sin kilos', () => {
  const e = pide(ejercicio([serie({ value: 12 }, null, { setKind: 'WARM_UP' }), serie({ value: 8 }, kg(40)), serie({ value: 8 }, kg(40))]));
  assert.equal(e.series.length, 2);
  assert.equal(e.series[1].rotulo, '2 series');
  assert.equal(e.sinKilos, false);
  assert.equal(pide(ejercicio([serie({ value: 8 }), serie({ value: 8 })])).sinKilos, true);
  // Por tiempo no se espera un peso.
  assert.equal(pide(ejercicio([serie({ seconds: 30 })])).sinKilos, false);
  assert.equal(pide(ejercicio([serie(null)])).sinKilos, false);
});

test('las notas del ejercicio y de cada serie también las lee', () => {
  const { aclaraciones } = pide(ejercicio([serie({ value: 8 }), serie({ value: 8 }, null, { note: 'Con pausa' })], { note: 'Codos cerca', loadBasis: 'PER_IMPLEMENT' }));
  assert.equal(aclaraciones[0], 'Codos cerca');
  assert.equal(aclaraciones[1], 'Serie 2: Con pausa');
  assert.match(aclaraciones[2], /^Carga: /);
});

test('lo que todavía no se entiende no sale como un número roto', () => {
  const { series } = pide(ejercicio([serie({ value: Number.NaN }, kg(Number.NaN), { rir: Number.NaN })]));
  assert.doesNotMatch(series[0].pide, /NaN/);
  assert.equal(pide(ejercicio([serie({ value: 8 }, kg(Number.NaN))])).sinKilos, true);
});

test('sin progresión, la sesión es la misma en cualquier semana', () => {
  const sesion = { prescriptions: [ejercicio([serie({ value: 8 }, kg(40))])] };
  assert.equal(enLaSemana(sesion, { blockId: 'b1' }, {}, 3, 4, () => 'Algo'), sesion);
  assert.equal(enLaSemana(sesion, {}, {}, 3, 4, () => 'Algo'), sesion);
});
