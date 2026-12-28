/**
 * Lo que hizo la última vez, al lado de cada ejercicio de la mesa, y cuáles están para subir (`mesa/entrenamiento/la-ultima-vez.ts`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { kg, REMO, SENTADILLA, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const { objetivosEfectivos } = await import('../../../packages/domain/dist/index.js');
const V = await import('../src/app/nuevo/mesa/entrenamiento/la-ultima-vez.ts');

const HOY = '2026-12-25';
const NOMBRE = 'Sentadilla con barra';
const LUGAR = { fase: 0, micro: null, sesion: 0 };
const pide = (mas = {}) => ({
  prescriptionId: 'p1',
  exerciseVersionId: 'v1',
  suggestedLoad: { value: 60, unit: 'kg' },
  intensity: { criterion: 'RIR', target: { value: 2 } },
  sets: [{ repetitions: { min: 8, max: 10 } }, { repetitions: { min: 8, max: 10 } }, { repetitions: { min: 8, max: 10 } }],
  ...mas,
});
const estado = (p, planificacion = {}) => ({ notacion: 'RIR', planificacion, bloques: [{ blockId: 'b1', label: 'Base', sessions: [{ sessionId: 's1', label: 'Día 1', prescriptions: [p] }] }] });
const vecesCon = (...series) => V.lasVecesDe([sesion('2026-12-18', [[SENTADILLA, series]])], [SENTADILLA], HOY).get(SENTADILLA);
const sube = (p, veces, planificacion) => V.paraSubir(estado(p, planificacion), { lugar: LUGAR, ejercicio: 0 }, p, veces[0], NOMBRE, HOY);
const TRES = [serie(kg(60), 10, 2), serie(kg(60), 10, 2), serie(kg(60), 10, 3)];

test('la última vez se dice como lo que se pide: juntas si son iguales, una por una si cambian', () => {
  assert.equal(V.enUnRenglon(vecesCon(serie(kg(60), 8, 2), serie(kg(60), 8, 2), serie(kg(60), 8, 2))[0], 'RIR'), '3 × 8 · 60 kg · RIR 2');
  assert.equal(V.enUnRenglon(vecesCon(serie(kg(60), 8, 2), serie(kg(62.5), 7, 1))[0], 'RIR'), '2 × 8 / 7 · 60 / 62,5 kg · RIR 2 / 1');
  assert.equal(V.enUnRenglon(vecesCon(serie(kg(60), 8, 2), serie(kg(60), 8, 1))[0], 'RPE'), '2 × 8 · 60 kg · RPE 8 / 9', 'en un plan en RPE, en RPE');
  assert.equal(V.enUnRenglon(vecesCon(serie(null, 12), serie(null, 12))[0], 'RIR'), '2 × 12', 'lo que no anotó no aparece');
});

test('con una serie sin repeticiones van de a una, en la notación del plan y con su número si falta alguna', () => {
  assert.equal(V.enUnRenglon(vecesCon(serie(kg(60), 8, 2), serie(kg(60), null, 1))[0], 'RPE').replace(/\u00a0/g, ' '), '60 kg × 8 · RPE 8, 60 kg · RPE 9');
});

test('son las suyas, de la más nueva a la más vieja, y ninguna de después de hoy', () => {
  const veces = V.lasVecesDe([sesion('2026-12-01', [[SENTADILLA, [serie(kg(55), 8)]], [REMO, [serie(kg(40), 10)]]]), sesion('2026-12-18', [[SENTADILLA, [serie(kg(60), 8)]]])], [SENTADILLA, REMO, 'otro'], '2026-12-10');
  assert.deepEqual([...veces].map(([, v]) => v.map((x) => x.fecha)), [['2026-12-01'], ['2026-12-01'], []]);
});

test('está para subir si hizo todas las series con el tope de repeticiones, el esfuerzo pedido o más liviano y esa carga', () => {
  const s = sube(pide(), vecesCon(...TRES));
  assert.deepEqual([s.de, s.a, s.unidad, V.cuantoSube(s).replace(/\u00a0/g, ' ')], [60, 62.5, 'kg', '+2,5 kg']);
  assert.match(s.porQue, /^Hizo las 3 series con lo que pide el plan: 3 × 10 · 60 kg · RIR 2 \/ 2 \/ 3, vie 18 dic\.$/);
  const no = { 'una repetición menos': [serie(kg(60), 10, 2), serie(kg(60), 10, 2), serie(kg(60), 9, 2)], 'más esfuerzo': [serie(kg(60), 10, 2), serie(kg(60), 10, 2), serie(kg(60), 10, 1)], 'menos carga': [serie(kg(60), 10, 2), serie(kg(60), 10, 2), serie(kg(57.5), 10, 2)], 'una serie menos': TRES.slice(0, 2), 'sin el RIR': [serie(kg(60), 10), serie(kg(60), 10), serie(kg(60), 10)] };
  for (const [que, series] of Object.entries(no)) assert.equal(sube(pide(), vecesCon(...series)), null, que);
});

test('si de esa sesión escribió algo, no va tildado; y si no se sabe, tampoco', () => {
  const veces = vecesCon(...TRES);
  const { ejecucion } = sube(pide(), veces);
  assert.equal(ejecucion, veces[0].executionId, 'la cuenta dice de qué sesión sale');
  const con = new Map([[ejecucion, [{ text: 'Me molestó la rodilla' }, { text: 'Ya pasó' }]]]);
  assert.deepEqual(V.loQueEscribio(con, ejecucion), ['Me molestó la rodilla', 'Ya pasó'], 'como lo escribió');
  assert.deepEqual([con, null, new Map(), new Map([['otra', [{ text: 'Bien' }]]])].map((notas) => V.sinNadaQueLeer(notas, ejecucion)), [false, false, true, true]);
});

test('lo que tildó sin escribir se dice, y no alcanza para subir', () => {
  const con = (mas) => vecesCon(...TRES.map((s) => ({ ...s, ...mas })));
  const tildadas = con({ recordedAs: 'AS_PLANNED' });
  assert.deepEqual(V.loQueAclara(tildadas[0]), ['tildadas sin escribir']);
  assert.equal(sube(pide(), tildadas), null);
  const delPlan = (...campos) => con({ recordedAs: 'TYPED', fieldOrigins: Object.fromEntries(['load', 'completedRepetitions', 'rir'].map((c) => [c, campos.includes(c) ? 'PLAN' : 'PERSON'])) });
  assert.equal(sube(pide(), delPlan('completedRepetitions')), null);
  assert.equal(sube(pide(), delPlan('rir')), null, 'el esfuerzo que pide el plan no es el que sintió');
  assert.ok(sube(pide(), delPlan('load')), 'la carga del plan es la que tenía que usar');
});

test('con un día liviano y otro pesado, cada uno se compara con lo suyo', () => {
  const en = (label, sessionId, prescriptionId, value) => ({ sessionId, label, prescriptions: [pide({ prescriptionId, suggestedLoad: { value, unit: 'kg' } })] });
  const e = (...sessions) => ({ notacion: 'RIR', planificacion: {}, bloques: [{ blockId: 'b1', label: 'Base', sessions }] });
  const citados = { v1: { exerciseId: SENTADILLA } };
  const vez = { ...vecesCon(...TRES.map((s) => ({ ...s, load: kg(80) })))[0], prescriptionId: 'de-antes', sesion: 'Pesado' };
  const veces = new Map([[SENTADILLA, [vez]]]);
  const dos = e(en('Liviano', 's1', 'p1', 60), en('Pesado', 's2', 'p2', 80));
  assert.deepEqual(V.losQueEstanParaSubir(dos, LUGAR, citados, () => NOMBRE, veces, HOY).map((x) => [x.sesion, x.de, x.a]), [[1, 80, 82.5]]);
  const suya = (estado, sesion) => V.suUltimaVez(estado, { ...LUGAR, sesion }, estado.bloques[0].sessions[sesion].prescriptions[0], citados, veces);
  assert.deepEqual([suya(dos, 0).deOtra, suya(dos, 1).deOtra], [true, false]);
  // Dos sesiones con el mismo nombre no se distinguen; con uno solo en la semana, la última vez es la suya, se llame como se llame.
  const iguales = e(en('Pesado', 's1', 'p1', 60), en('Pesado', 's2', 'p2', 80));
  assert.deepEqual([suya(iguales, 0).deOtra, suya(iguales, 1).deOtra], [true, true]);
  assert.equal(suya(e(en('Otro', 's1', 'p1', 80)), 0).deOtra, false);
  assert.equal(V.suUltimaVez(dos, LUGAR, dos.bloques[0].sessions[0].prescriptions[0], citados, new Map()), null);
});

test('el doble de lo pedido es otra forma de contar la carga, no un paso arriba', () => {
  assert.equal(sube(pide(), vecesCon(serie(kg(120), 10, 2), serie(kg(120), 10, 2), serie(kg(120), 10, 2))), null);
  assert.ok(sube(pide(), vecesCon(serie(kg(65), 10, 2), serie(kg(65), 10, 2), serie(kg(65), 10, 2))));
});

test('no se dice nada de lo que ya sabe cómo avanzar, ni de lo que no tiene una sola carga', () => {
  const veces = vecesCon(...TRES);
  assert.equal(sube(pide({ intensity: { criterion: 'PERCENT_1RM', target: { value: 70 } } }), veces), null, 'en porcentaje');
  assert.equal(sube(pide({ suggestedLoad: null }), veces), null, 'sin carga');
  const escalera = pide({ suggestedLoad: undefined, sets: [50, 55, 60].map((value) => ({ repetitions: { value: 10 }, suggestedLoad: { value, unit: 'kg' } })) });
  assert.equal(sube(escalera, veces), null, 'una carga por serie');
  assert.equal(sube(pide({ sets: [{ repetitions: { seconds: 40 } }] }), veces), null, 'por tiempo');
});

test('subirla cambia las series de trabajo y deja las aproximaciones con lo suyo', () => {
  const p = pide({ sets: [{ repetitions: { value: 5 }, setKind: 'WARM_UP', suggestedLoad: { value: 30, unit: 'kg' } }, ...pide().sets] });
  const s = sube(p, vecesCon(...TRES));
  const e = V.subirlos(estado(p), LUGAR, [{ ...s, sesion: 0, ejercicio: 0 }]);
  assert.deepEqual(objetivosEfectivos(e.bloques[0].sessions[0].prescriptions[0]).map((o) => o.suggestedLoad.value), [30, 62.5, 62.5, 62.5]);
  const citados = { v1: { exerciseId: SENTADILLA } };
  const veces = new Map([[SENTADILLA, vecesCon(...TRES)]]);
  assert.equal(V.losQueEstanParaSubir(estado(p), LUGAR, citados, () => NOMBRE, veces, HOY).length, 1);
  assert.equal(V.losQueEstanParaSubir(e, LUGAR, citados, () => NOMBRE, veces, HOY).length, 0, 'ya subida, no se vuelve a ofrecer');
});
