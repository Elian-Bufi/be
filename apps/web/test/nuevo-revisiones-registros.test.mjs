/**
 * Los registros del período de una revisión (`app/nuevo/personas/ficha/revisiones/mesa/registros.ts`): qué se puede marcar, el almanaque,
 * las comidas de un día con lo que comió, y una sesión con lo indicado y lo hecho serie por serie.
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

const G = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/registros.ts');
const { comidasFrenteAFrente } = await import('../src/app/nuevo/personas/ficha/revisiones/series.ts');

const HOY = '2026-12-26';
const ZONA = 'America/Argentina/Buenos_Aires';
const PERIODO = { desde: '2026-12-15', hasta: '2026-12-24' };
const plano = (x) => JSON.parse(JSON.stringify(x).replaceAll('\u00a0', ' '));

// ─── Lo que se arma para probar ───
const serieDelPlan = (n, repetitions) => ({ setIndex: n, repetitions, note: null });
const prescripcion = (id, nombre, sets, mas = {}) => ({ prescriptionId: id, order: Number(id), exerciseId: `E${id}`, exerciseVersionId: `V${id}`, exerciseName: nombre, sets, intensity: { criterion: 'RIR', target: { value: 2 } }, suggestedLoad: null, professionalParameters: [], note: null, ...mas });
const hecho = (id, nombre, sets, mas = {}) => ({ prescriptionId: id, prescribedExerciseVersionId: `V${id}`, prescribedExerciseName: nombre, performedExerciseVersionId: `V${id}`, performedExerciseName: nombre, substituted: false, sets, executionSummary: null, ...mas });
const serie = (n, carga, reps, rir, mas = {}) => ({ setIndex: n, load: carga === null ? null : { value: carga, unit: 'kg' }, completedRepetitions: reps, rir, perceivedExertion: null, ...mas });
const sesion = (id, date, prescriptions, exercises, mas = {}) => ({
  executionId: id,
  planId: 'P',
  date,
  timeZone: ZONA,
  occurredAt: `${date}T21:00:00.000Z`,
  recordedAt: `${date}T22:00:00.000Z`,
  plannedSession: { sessionId: 's', label: 'Día 3', prescriptions },
  original: { granularity: 'SET', sessionCondition: 'COMPLETED', reason: null, exercises, sessionSummary: null },
  corrections: [],
  effectiveView: { kind: 'ORIGINAL' },
  ...mas,
});
const PESO_MUERTO = prescripcion('1', 'Peso muerto', [serieDelPlan(1, { value: 5 }), serieDelPlan(2, { min: 6, max: 8 }), serieDelPlan(3, { min: 6, max: 8 })]);
const CAMINATA = prescripcion('2', 'Caminata', [serieDelPlan(1, null)], { intensity: null, professionalParameters: [{ label: 'Duración', value: 15, unit: 'min' }] });
const deEntrenamiento = (registeredExecutions) => ({ area: 'entrenamiento', es: { period: { start: PERIODO.desde, end: PERIODO.hasta, timeZone: ZONA }, registeredExecutions, activePlanVersions: [{ planId: 'P', activatedAt: '2026-05-17T09:00:00.000Z', isEffective: true }], objective: { versionId: 'O' } } });
const LAS_DOS = [sesion('x1', '2026-12-16', [PESO_MUERTO], []), { ...sesion('x2', '2026-12-18', [PESO_MUERTO], []), original: { granularity: null, sessionCondition: 'NOT_COMPLETED', reason: 'Trabajo', exercises: [], sessionSummary: null } }];

const PLAN = { planId: 'P', dayTypes: [{ meals: [{ mealId: 'M', label: 'Desayuno', options: [{ optionId: 'A', label: 'Opción 1', recipe: { name: 'Tostadas con palta' }, items: [{ itemId: 'pan', name: 'Pan integral' }, { itemId: 'palta', name: 'Palta' }] }] }] }] };
const comida = (id, localDate, hora, mas = {}) => ({ executionId: id, planId: 'P', origin: 'PRESCRIBED', occurredAt: `${localDate}T${hora}:00.000Z`, localDate, timeZone: ZONA, mealId: 'M', optionId: 'A', consumedItems: [{ itemId: 'pan', quantity: { value: 60, unit: 'g' } }, { itemId: 'palta', quantity: { value: 40, unit: 'g' } }], observation: null, description: null, portionDescription: null, corrections: [], effectiveView: { kind: 'ORIGINAL' }, ...mas });

// ─── Marcar ───
test('se puede marcar cada registro, cada versión del plan y el objetivo; nada más', () => {
  const candidatas = G.lasCandidatas(deEntrenamiento(LAS_DOS), HOY);
  assert.deepEqual(plano(candidatas.map((c) => [c.tipo, c.id, c.dia, c.texto])), [
    ['EXECUTION', 'x1', '2026-12-16', 'Día 3'],
    ['EXECUTION', 'x2', '2026-12-18', 'Día 3'],
    ['PLAN_VERSION', 'P', null, 'Plan activado el 17 may · vigente'],
    ['OBJECTIVE_VERSION', 'O', null, 'El objetivo vigente'],
  ]);
  assert.deepEqual(G.referenciasMarcadas(candidatas, new Set(['x2', 'O', 'otro'])), [{ type: 'EXECUTION', id: 'x2' }, { type: 'OBJECTIVE_VERSION', id: 'O' }]);
});

// ─── El almanaque ───
test('el almanaque tiene todos los días del período, y va de lunes a domingo', () => {
  const contexto = deEntrenamiento(LAS_DOS);
  const dias = G.losDiasDe(PERIODO, G.lasCandidatas(contexto, HOY), G.losDiasHuecos(contexto, null));
  assert.equal(dias.length, 10);
  assert.deepEqual(dias.filter((d) => d.registros.length > 0).map((d) => [d.dia, d.registros, d.entero]), [['2026-12-16', ['x1'], true], ['2026-12-18', ['x2'], false]]);
  const semanas = G.enSemanas(dias);
  // El 15 es martes: el lunes queda vacío. El 24, jueves.
  assert.deepEqual(semanas.map((s) => s.map((d) => d && Number(d.dia.slice(8)))), [[null, 15, 16, 17, 18, 19, 20], [21, 22, 23, 24, null, null, null]]);
});

test('se abre en el último día con registros, y el que se pide manda si está en el período', () => {
  const dias = [{ dia: '2026-12-15', registros: ['a'] }, { dia: '2026-12-16', registros: ['b'] }, { dia: '2026-12-17', registros: [] }];
  assert.equal(G.elDiaQueSeMira(dias, null), '2026-12-16');
  assert.equal(G.elDiaQueSeMira(dias, '2026-12-17'), '2026-12-17');
  assert.equal(G.elDiaQueSeMira(dias, '2026-11-01'), '2026-12-16');
  assert.equal(G.elDiaQueSeMira(dias.map((d) => ({ ...d, registros: [] })), null), '2026-12-17');
  assert.equal(G.elDiaQueSeMira([], null), null);
});

test('con las flechas se va de a un día o de a una semana, sin salirse', () => {
  const va = (tecla, dia = '2026-12-16') => G.elDiaConLaTecla(dia, tecla, PERIODO);
  assert.deepEqual([va('ArrowLeft'), va('ArrowRight'), va('ArrowDown'), va('ArrowUp'), va('Home'), va('End'), va('a')], ['2026-12-15', '2026-12-17', '2026-12-23', null, '2026-12-15', '2026-12-24', null]);
});

// ─── Las comidas ───
test('una comida dice su hora, cuál fue y lo que comió, en el orden del día', () => {
  const planes = new Map([['P', PLAN]]);
  const registradas = [comida('c2', '2026-12-16', '23:30', { origin: 'OUTSIDE_PRESCRIPTION', mealId: null, optionId: null, consumedItems: [], description: 'Ñoquis con salsa', portionDescription: 'Un plato hondo' }), comida('c1', '2026-12-16', '11:10'), comida('c3', '2026-12-17', '11:00')];
  assert.deepEqual(plano(G.lasComidasDe('2026-12-16', registradas, planes)), [
    { id: 'c1', nombre: '08:10 · Desayuno', que: 'Tostadas con palta: Pan integral 60 g, Palta 40 g', aparte: null },
    { id: 'c2', nombre: '20:30 · Fuera del plan', que: 'Ñoquis con salsa, Un plato hondo', aparte: null },
  ]);
  // Sin el plan no se inventa el nombre.
  assert.equal(G.lasComidasDe('2026-12-16', registradas, new Map())[0].nombre, '08:10 · Comida del plan');
});

test('los números de un día van al lado del objetivo que regía, y uno a medias dice «al menos»', () => {
  const punto = (date, value) => ({ date, dateEnd: null, value, quality: 'COMPLETE' });
  const objetivo = [{ desde: '2026-01-01', hasta: '2026-12-16', valor: 2000 }, { desde: '2026-12-17', hasta: null, valor: 1900 }];
  const de = (dia) => plano(G.losNumerosDelDia(dia, HOY, [{ metrica: 'ENERGY', puntos: [punto('2026-12-16', 1830), punto(HOY, 400)], objetivo }]))[0];
  assert.deepEqual(de('2026-12-16'), { metrica: 'ENERGY', valor: '1.830 kcal', de: '2.000 kcal', entero: true });
  assert.deepEqual(de('2026-12-20'), { metrica: 'ENERGY', valor: null, de: '1.900 kcal', entero: false });
  assert.equal(de(HOY).entero, false);
});

// ─── Las sesiones ───
const unEjercicio = (p, x, mas = {}) => plano(G.lasSesionesDe('2026-12-16', [sesion('x1', '2026-12-16', [p], x ? [x] : [], mas)], new Map(), HOY))[0].ejercicios[0];

test('serie por serie: lo indicado al lado de lo hecho, sin decir si está bien', () => {
  const e = unEjercicio(PESO_MUERTO, hecho('1', 'Peso muerto', [serie(1, 27.5, 5, null), serie(2, 45, 6, 2)]));
  assert.deepEqual(e.series, [
    { numero: 1, indicado: { arriba: '5 rep.', abajo: 'RIR 2' }, hecho: { arriba: '27,5 kg × 5', abajo: null } },
    { numero: 2, indicado: { arriba: '6-8 rep.', abajo: 'RIR 2' }, hecho: { arriba: '45 kg × 6', abajo: 'RIR 2' } },
    // La que falta no es cero ni «no la hizo».
    { numero: 3, indicado: { arriba: '6-8 rep.', abajo: 'RIR 2' }, hecho: null },
  ]);
});

test('con lo indicado a cada serie en su versión del plan, manda eso', () => {
  const objetivos = new Map([['P', new Map([['1', [{ setIndex: 1, target: { rir: 3, suggestedLoad: { value: 40, unit: 'kg' } }, targetOrigin: { rir: 'SET', suggestedLoad: 'SET' } }]]])]]);
  const [s] = plano(G.lasSesionesDe('2026-12-16', [sesion('x1', '2026-12-16', [PESO_MUERTO], [hecho('1', 'Peso muerto', [serie(1, 40, 5, 3)])])], objetivos, HOY));
  assert.deepEqual(s.ejercicios[0].series[0].indicado, { arriba: '40 kg × 5', abajo: 'RIR 3' });
});

test('una serie por tiempo se dice con su duración, sola o con carga (DL-263)', () => {
  const plancha = prescripcion('1', 'Plancha', [serieDelPlan(1, { seconds: 40 }), serieDelPlan(2, { seconds: 90 })], { intensity: null });
  const e = unEjercicio(plancha, hecho('1', 'Plancha', [serie(1, null, null, null, { durationSeconds: 40 })]));
  assert.deepEqual(e.series.map((s) => s.indicado), [{ arriba: '40 s', abajo: null }, { arriba: '1:30 min', abajo: null }]);
  const conCarga = unEjercicio({ ...plancha, suggestedLoad: { value: 20, unit: 'kg' } }, hecho('1', 'Plancha', [serie(1, 20, null, null)]));
  assert.equal(conCarga.series[0].indicado.arriba, '20 kg × 40 s');
  const hechaConCarga = unEjercicio(plancha, hecho('1', 'Plancha', [serie(1, 20, null, 2, { durationSeconds: 40 }), serie(2, null, null, null, { durationSeconds: 90 })]));
  assert.deepEqual(hechaConCarga.series.map((s) => s.hecho), [{ arriba: '20 kg × 40 s', abajo: 'RIR 2' }, { arriba: '1:30 min', abajo: null }]);
});

test('lo que se anotó sin las series va entero: una caminata, un resumen o nada', () => {
  const caminata = unEjercicio(CAMINATA, hecho('2', 'Caminata', null, { executionSummary: { description: '15 minutos de caminata' } }));
  assert.deepEqual([caminata.series, caminata.indicado, caminata.hecho], [[], '15 min', '15 minutos de caminata']);
  const nada = unEjercicio(PESO_MUERTO, null);
  assert.deepEqual([nada.series, nada.indicado, nada.hecho], [[], '5 rep. · RIR 2 / 6-8 rep. · RIR 2 / 6-8 rep. · RIR 2', 'Sin registro']);
});

test('otro ejercicio en lugar del indicado se dice; el calentamiento y lo tildado sin escribir, también', () => {
  const otro = unEjercicio(PESO_MUERTO, hecho('1', 'Hip thrust', [serie(1, 60, 8, 1)], { performedExerciseVersionId: 'V9', substituted: true }));
  assert.deepEqual([otro.nombre, otro.enLugarDe], ['Hip thrust', 'Peso muerto']);
  const e = unEjercicio(PESO_MUERTO, hecho('1', 'Peso muerto', [serie(1, 27.5, 5, null, { recordedAs: 'AS_PLANNED' })]));
  assert.match(e.nota, /Tildó series sin escribir/);
});

test('una sesión no realizada dice por qué y no lista ejercicios; una corregida, cuándo', () => {
  const [s] = plano(G.lasSesionesDe('2026-12-18', LAS_DOS, new Map(), HOY));
  assert.deepEqual([s.condicion, s.hecha, s.aparte, s.ejercicios], ['No realizada', false, 'Trabajo', []]);
  const original = sesion('x1', '2026-12-16', [PESO_MUERTO], [hecho('1', 'Peso muerto', [serie(1, 27.5, 5, null)])]);
  const corregida = { ...original, effectiveView: { kind: 'CORRECTED', correctionId: 'k' }, corrections: [{ correctionId: 'k', reason: 'Me equivoqué', author: { displayName: 'Ana' }, authorRole: 'ADVISEE', recordedAt: '2026-12-17T15:00:00.000Z', correction: { ...original.original, exercises: [hecho('1', 'Peso muerto', [serie(1, 30, 5, null)])] } }] };
  const [c] = plano(G.lasSesionesDe('2026-12-16', [corregida], new Map(), HOY));
  assert.equal(c.aparte, 'Corregida el 17 dic.');
  assert.equal(c.ejercicios[0].series[0].hecho.arriba, '30 kg × 5');
});

// ─── El objetivo al lado ───
test('en números, el objetivo es el que regía al terminar el período; sin pedirlo no hay columna', () => {
  const filas = (mas) => plano(comidasFrenteAFrente({ kcal: [], macros: [{ metrica: 'PROTEIN', puntos: [] }], peso: null, ...mas }, PERIODO, null, HOY));
  const objetivos = { ENERGY: [{ desde: '2026-01-01', hasta: '2026-12-16', valor: 2000 }, { desde: '2026-12-17', hasta: null, valor: 1900 }] };
  assert.deepEqual(filas({ objetivos }).map((f) => f.objetivo), [undefined, '1.900 kcal', undefined]);
  assert.ok(filas({}).every((f) => !('objetivo' in f)));
});
