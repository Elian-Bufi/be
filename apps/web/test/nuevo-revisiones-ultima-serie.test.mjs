/**
 * Cómo rindió en cada sesión (`app/nuevo/personas/ficha/revisiones/ultima-serie.ts`): la última serie que hizo, la misma que muestran
 * Analizar y el informe, con lo que tenía indicado en esa serie.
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

const { laUltimaSerie } = await import('../src/app/nuevo/personas/ficha/revisiones/ultima-serie.ts');

const TODO = { desde: '2026-12-01', hasta: '2026-12-25' };
const SENTADILLA = { clave: 'e:E1', unidad: 'kg' };
/** Una sesión: lo indicado a cada serie y lo que anotó en cada una, [carga, repeticiones, rir]. */
const sesion = (n, date, indicadas, series) => ({
  executionId: `x${n}`,
  planId: 'p',
  date,
  occurredAt: `${date}T20:00:00.000Z`,
  recordedAt: `${date}T21:00:00.000Z`,
  plannedSession: {
    label: 'Día 1',
    prescriptions: [{ prescriptionId: 'a', order: 1, exerciseId: 'E1', exerciseVersionId: 'V1', exerciseName: 'Sentadilla', sets: indicadas.map(([min, max], i) => ({ setIndex: i + 1, repetitions: { min, max }, note: null })), intensity: { criterion: 'RIR', target: { value: 2 } }, suggestedLoad: null, professionalParameters: [], note: null }],
  },
  original: {
    granularity: series ? 'SET' : null,
    sessionCondition: series ? 'COMPLETED' : 'NOT_COMPLETED',
    reason: null,
    sessionSummary: null,
    exercises: series ? [{ prescriptionId: 'a', prescribedExerciseVersionId: 'V1', prescribedExerciseName: 'Sentadilla', performedExerciseVersionId: 'V1', performedExerciseName: 'Sentadilla', substituted: false, sets: series.map(([carga, reps, rir], i) => ({ setIndex: i + 1, load: carga === null ? null : { value: carga, unit: 'kg' }, completedRepetitions: reps, rir, perceivedExertion: null })), executionSummary: null }] : [],
  },
  corrections: [],
  effectiveView: { kind: 'ORIGINAL' },
});
const de = (ejecuciones, entre = TODO, que = SENTADILLA) => laUltimaSerie({ ejecuciones, objetivosPorVersion: new Map() }, que, entre);
const enCorto = (puntos) => puntos.map((p) => [p.dia, p.valor]);

const TRES = [
  sesion(3, '2026-12-20', [[5, 6], [5, 6], [8, 10]], [[60, 6, 2], [60, 5, 1], [50, 9, 0]]),
  sesion(1, '2026-12-05', [[6, 8], [6, 8]], [[55, 8, 3], [50, 7, 1]]),
  sesion(2, '2026-12-12', [[6, 8], [6, 8]], [[57.5, 8, 2], [52.5, 6, 1]]),
];

test('de cada sesión, la última serie: ni la primera, ni la de más carga, ni un promedio', () => {
  const s = de(TRES);
  assert.deepEqual(enCorto(s.carga.puntos), [['2026-12-05', 50], ['2026-12-12', 52.5], ['2026-12-20', 50]]);
  assert.deepEqual(enCorto(s.repeticiones.puntos), [['2026-12-05', 7], ['2026-12-12', 6], ['2026-12-20', 9]]);
  assert.deepEqual(enCorto(s.rir.puntos), [['2026-12-05', 1], ['2026-12-12', 1], ['2026-12-20', 0]]);
});

test('lo indicado es lo de esa misma serie, y se corta donde cambió', () => {
  const s = de(TRES);
  assert.deepEqual(s.repeticiones.indicado, [
    { desde: '2026-12-05', hasta: '2026-12-12', min: 6, max: 8 },
    { desde: '2026-12-20', hasta: '2026-12-20', min: 8, max: 10 },
  ]);
  assert.deepEqual(s.rir.indicado, [{ desde: '2026-12-05', hasta: '2026-12-20', min: 2, max: 2 }]);
  assert.deepEqual(s.carga.indicado, []);
});

test('lo que no se anotó no es cero, y una sesión no realizada no tiene punto', () => {
  const s = de([sesion(1, '2026-12-05', [[6, 8]], [[null, 8, null]]), sesion(2, '2026-12-12', [[6, 8]], null)]);
  assert.deepEqual([s.carga.puntos, s.rir.puntos], [[], []]);
  assert.deepEqual(enCorto(s.repeticiones.puntos), [['2026-12-05', 8]]);
});

test('solo lo de ese tiempo y de ese ejercicio', () => {
  assert.deepEqual(enCorto(de(TRES, { desde: '2026-12-10', hasta: '2026-12-15' }).carga.puntos), [['2026-12-12', 52.5]]);
  const otro = de(TRES, TODO, { clave: 'e:E2', unidad: 'kg' });
  assert.deepEqual([otro.carga.puntos, otro.repeticiones.indicado], [[], []]);
  // En otra unidad es otra serie: no se convierte ni se mezcla.
  assert.deepEqual(de(TRES, TODO, { clave: 'e:E1', unidad: 'lb' }).carga.puntos, []);
});
