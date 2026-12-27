/**
 * «Qué cambió» en el plan que dejó una revisión (`app/nuevo/personas/ficha/revisiones/que-cambio.ts`): un plan escrito de nuevo trae otros
 * identificadores, y aun así tiene que leerse qué cambió adentro. Lo que no se puede emparejar sin elegir queda como estaba.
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

const { conLosMismosIds, loQueCambio, sinLosQueSonOtro } = await import('../src/app/nuevo/personas/ficha/revisiones/que-cambio.ts');

const parte = (id, nombre, adentro = []) => ({ id, nombre, adentro });
const item = (n, cantidad) => ({ itemId: `i-${n}`, catalogItemId: `c-${n}`, quantity: { value: cantidad, unit: 'g' }, preparationState: null, note: null });
/** Un plan de un día; `v` cambia todos sus identificadores. */
const plan = (v, comidas) => ({
  dayTypes: [{ dayTypeId: `d-${v}`, label: 'Todos los días', meals: comidas.map(([nombre, opciones], i) => ({ mealId: `m-${v}-${i}`, label: nombre, prescriptionMode: 'OPTIONS', options: opciones.map(([label, items], j) => ({ optionId: `o-${v}-${i}-${j}`, label, items })) })) }],
});

test('un plan escrito de nuevo dice qué cambió adentro, no que se fue todo y vino todo', () => {
  const antes = plan('a', [['Desayuno', [['Avena con leche', [item(1, 40)]], ['Tostadas', [item(2, 60)]]]], ['Cena', [['Tarta de acelga', [item(3, 200)]]]]]);
  const despues = plan('b', [['Desayuno', [['Avena con leche', [item(1, 60)]], ['Tostadas', [item(2, 60)]]]], ['Cena', [['Guiso de lentejas', [item(4, 250)]]]]]);
  assert.deepEqual(loQueCambio({ area: 'nutricion', antes, despues }), {
    modificados: 1,
    agregados: 1,
    quitados: 1,
    lista: ['+ Cena · Guiso de lentejas (Todos los días)', '− Cena · Tarta de acelga (Todos los días)', 'Desayuno · Avena con leche (Todos los días): cambió lo que lleva'],
  });
  assert.deepEqual(loQueCambio({ area: 'nutricion', antes, despues: plan('c', [['Desayuno', [['Avena con leche', [item(1, 40)]], ['Tostadas', [item(2, 60)]]]], ['Cena', [['Tarta de acelga', [item(3, 200)]]]]]) }).lista, [], 'escrito de nuevo e igual: no cambió nada');
});

test('las partes se emparejan por su nombre y en su lugar, y solo si no hay que elegir', () => {
  const agenda = { dias: ['s-1', 's-2'] };
  const deAntes = [parte('f-1', 'Fase 1', [parte('s-1', 'Pecho'), parte('s-2', 'Pecho'), parte('s-3', 'Piernas')])];
  const van = (deDespues, x = agenda) => conLosMismosIds(x, deAntes, deDespues);
  assert.deepEqual(van([parte('f-9', 'Fase 1', [parte('s-7', 'Pecho'), parte('s-8', 'Pecho')])]), { dias: ['s-7', 's-8'] }, 'dos y dos, en orden; y los días de entrenamiento nombran a las nuevas');
  assert.deepEqual(van([parte('f-9', 'Fase 1', [parte('s-7', 'Pecho')])]), agenda, 'dos y una: no se elige');
  assert.deepEqual(van([parte('f-9', 'Fase 2', [parte('s-7', 'Pecho'), parte('s-8', 'Pecho')])]), agenda, 'en otro lugar no es la misma');
  const conservada = [parte('f-1', 'Fase 1', [parte('s-3', 'Piernas'), parte('s-9', 'Pecho')]), parte('f-2', 'Fase 2', [parte('s-1', 'Pecho')])];
  assert.deepEqual(van(conservada), { dias: ['s-1', 's-9'] }, 'la que conserva su identificador es ella, aunque se haya mudado');
  assert.equal(van(deAntes), agenda, 'sin nada que emparejar, queda la misma');
});

const pone = (prescriptionId, exerciseId, repeticiones, version = '1') => ({
  prescriptionId,
  order: 1,
  exerciseId,
  exerciseVersionId: `${exerciseId}-v${version}`,
  exerciseName: exerciseId,
  sets: [1, 2, 3].map((setIndex) => ({ setIndex, repetitions: { value: repeticiones }, restSeconds: null, note: null, target: { rir: 2, rpe: null, suggestedLoad: null } })),
  intensity: null,
  suggestedLoad: null,
  professionalParameters: [],
  note: null,
});
const planDeEntrenamiento = (...ejercicios) => ({ planId: 'p', planning: null, agenda: null, blocks: [{ blockId: 'f1', label: 'Fase 1', order: 1, note: null, microcycles: [], sessions: [{ sessionId: 's1', label: 'Pierna A', order: 1, instructions: null, prescriptions: ejercicios }] }] });
const deEntrenamiento = (antes, despues) => loQueCambio({ area: 'entrenamiento', antes: planDeEntrenamiento(...antes), despues: planDeEntrenamiento(...despues) });

test('un ejercicio que ocupa el lugar de otro no es el mismo con otras series', () => {
  const dice = deEntrenamiento([pone('a-1', 'Sentadilla', 8), pone('a-4', 'Prensa', 10)], [pone('a-1', 'Sentadilla', 8), pone('a-4', 'Talones', 15)]);
  assert.deepEqual([dice.modificados, dice.agregados, dice.quitados], [0, 1, 1]);
  assert.ok(dice.lista.some((x) => /^\+ .*Talones/.test(x)) && dice.lista.some((x) => /^− .*Prensa/.test(x)), dice.lista.join(' | '));
});

test('si la fase es otra y la sesión es la misma, adentro se reconoce igual al ejercicio que tomó el lugar de otro', () => {
  const de = (blockId, ...ejercicios) => {
    const p = planDeEntrenamiento(...ejercicios);
    return { ...p, blocks: p.blocks.map((b) => ({ ...b, blockId, label: blockId })) };
  };
  const { lista } = loQueCambio({ area: 'entrenamiento', antes: de('Hipertrofia', pone('a-4', 'Prensa', 10), pone('a-6', 'Talones', 15)), despues: de('Fuerza', pone('a-4', 'Talones', 15)) });
  assert.equal(lista.some((x) => /Talones/.test(x)), false, lista.join(' | '));
  assert.ok(lista.some((x) => /^− .*Prensa/.test(x)), lista.join(' | '));
});

test('dos que cambiaron de lugar siguen siendo ellos; con otra versión del mismo ejercicio, también', () => {
  const vuelta = deEntrenamiento([pone('a-1', 'Sentadilla', 8), pone('a-2', 'Prensa', 10)], [pone('a-1', 'Prensa', 10), pone('a-2', 'Sentadilla', 8)]);
  assert.deepEqual([vuelta.agregados, vuelta.quitados], [0, 0], vuelta.lista.join(' | '));
  const otraVersion = deEntrenamiento([pone('a-1', 'Sentadilla', 8)], [pone('b-1', 'Sentadilla', 8, '2')]);
  assert.deepEqual([otraVersion.agregados, otraVersion.quitados], [0, 0], otraVersion.lista.join(' | '));
  const igual = planDeEntrenamiento(pone('a-1', 'Sentadilla', 8));
  assert.equal(sinLosQueSonOtro(igual, planDeEntrenamiento(pone('a-1', 'Sentadilla', 12))), igual, 'si es el mismo ejercicio, no se toca nada');
});
