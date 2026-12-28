// Lo que encontró la revisión de la mesa de Entrenamiento: cada prueba fija una falla que ya pasó.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PlanificacionDelPlanSchema, planificacionPodada } from '@be/domain';
import { register } from 'node:module';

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
const A = await import('../src/app/nuevo/mesa/entrenamiento/aproximaciones.ts');
const J = await import('../src/app/nuevo/mesa/entrenamiento/juntar.ts');
const C = await import('../src/app/nuevo/mesa/entrenamiento/cambios.ts');
const P = await import('../src/app/nuevo/mesa/entrenamiento/progresion.ts');
const { conLoEscrito } = await import('../src/app/nuevo/mesa/entrenamiento/series.ts');

const kg = (value) => ({ value, unit: 'kg' });
const serie = (carga) => ({ repetitions: { value: 8 }, ...(carga ? { suggestedLoad: kg(carga) } : {}) });
const ej = (id, cuantas = 3, carga = 80) => ({ prescriptionId: id, exerciseVersionId: `v-${id}`, intensity: null, sets: Array.from({ length: cuantas }, () => serie(carga)) });
const estado = (...prescriptions) => ({ bloques: [{ blockId: 'f', label: 'Base', sessions: [{ sessionId: 's', label: 'A', prescriptions }] }], planificacion: { startDate: null, weeks: null, goal: null, phases: [] }, agenda: null, notacion: 'RIR', proximaRevision: null });
const L = { fase: 0, micro: null, sesion: 0 };
const suya = (e, n = 0) => C.sesionEn(e.bloques, L).prescriptions[n];
const nuevoId = () => 'nuevo';
const deAprox = (p) => p.sets.filter((s) => s.setKind === 'WARM_UP').map((s) => s.suggestedLoad?.value ?? null);
const cuantas = (p) => p.sets.filter((s) => s.setKind !== 'WARM_UP').length;

let numero = 0;
const otroId = () => `n${(numero += 1)}`;
const conSets = (id, sets, mas = {}) => ({ prescriptionId: id, exerciseVersionId: `v-${id}`, intensity: null, sets, ...mas });
const conPlan = (e, planificacion) => ({ ...e, planificacion: { ...e.planificacion, ...planificacion } });
const COMO = { mode: 'FROM_WORKING_LOAD', workingLoadShares: [40, 60, 80], step: 2.5 };
const aprox = (p) => p.sets.filter((s) => s.setKind === 'WARM_UP');

test('las aproximaciones calculadas solo nombran el RIR si el ejercicio lo pide', () => {
  for (const intensity of [null, { criterion: 'PERCENT_RM', target: { value: 70 } }]) {
    const r = A.conAproximaciones(estado({ ...ej('a'), intensity }), L, 0, COMO, 3, nuevoId);
    assert.deepEqual(aprox(suya(r)).map((s) => 'rir' in s), [false, false, false]);
  }
  const con = A.conAproximaciones(estado({ ...ej('a'), intensity: { criterion: 'RIR', target: { value: 2 } } }), L, 0, COMO, 3, nuevoId);
  assert.deepEqual(aprox(suya(con)).map((s) => s.rir), [null, null, null], 'con RIR, dicen que no toman el común');
});

test('recalcular las aproximaciones conserva la nota y el descanso de cada una', () => {
  const e = C.conElEjercicio(A.conAproximaciones(estado(ej('a')), L, 0, COMO, 3, nuevoId), L, 0, (p) => ({ ...p, sets: p.sets.map((s, n) => (n === 1 ? { ...s, note: 'pausa abajo', restSeconds: 120 } : s)) }));
  const r = A.conAproximaciones(e, L, 0, { ...COMO, step: 5 }, 3, nuevoId);
  assert.deepEqual(aprox(suya(r)).map((s) => [s.note ?? null, s.restSeconds]), [[null, 60], ['pausa abajo', 120], [null, 60]]);
  assert.deepEqual(deAprox(suya(r)), [30, 50, 65]);
});

test('los kilos comunes pasan a cada serie al escribir una: las cuentas salen de lo que se ve', () => {
  let p = conSets('a', Array.from({ length: 4 }, () => ({ repetitions: { value: 8 } })), { suggestedLoad: kg(60) });
  for (const n of [0, 1, 2, 3]) p = conLoEscrito(p, n, 'carga', '100', { notacion: 'RIR', unidad: 'kg' }).p;
  assert.deepEqual(['suggestedLoad' in p, ...p.sets.map((s) => s.suggestedLoad.value)], [false, 100, 100, 100, 100]);
  assert.deepEqual(deAprox(suya(A.conAproximaciones(estado(p), L, 0, COMO, 3, nuevoId))), [40, 60, 80]);
  const una = conLoEscrito(conSets('b', [{ repetitions: null }, { repetitions: null }], { suggestedLoad: kg(60) }), 1, 'carga', '70', { notacion: 'RIR', unidad: 'kg' }).p;
  assert.deepEqual(una.sets.map((s) => s.suggestedLoad.value), [60, 70], 'la que no se tocó sigue igual');
});

const conCore = () => {
  const e = estado(ej('a'), { ...ej('b'), exerciseGroupId: 'core' }, ej('c'));
  return C.conSuSesion(e, L, (s) => ({ ...s, exerciseGroups: [{ groupId: 'core', label: 'Core', kind: 'SEQUENTIAL' }] }));
};
test('quitar o sacar un ejercicio no toca los grupos de los demás', () => {
  const grupos = (e) => C.sesionEn(e.bloques, L).exerciseGroups?.map((g) => g.label);
  assert.deepEqual(grupos(C.quitarEjercicio(conCore(), L, 0)), ['Core']);
  assert.equal(grupos(C.quitarEjercicio(conCore(), L, 1)), undefined, 'el suyo, vacío, se va');
});

test('al juntar no se pierden series, y las que se suman no repiten la nota', () => {
  const cuatro = conSets('b', [60, 70, 80, 90].map((c, n) => ({ ...serie(c), ...(n === 3 ? { note: 'al fallo' } : {}) })));
  const s = C.sesionEn(estado(ej('a', 2), cuatro).bloques, L);
  const r = J.juntarConElDeAbajo(s, 0);
  assert.deepEqual([r.exerciseGroups[0].rounds, ...r.prescriptions.map(cuantas), J.seriesQueSeFueron(s, r)], [4, 4, 4, 0]);
  const id = r.exerciseGroups[0].groupId;
  const kilos = (x) => x.prescriptions[1].sets.map((y) => y.suggestedLoad.value);
  const dos = J.conVueltas(r, id, 2, r);
  assert.deepEqual([kilos(dos), J.seriesQueSeFueron(r, dos)], [[60, 70], 4]);
  assert.deepEqual(kilos(J.conVueltas(dos, id, 4, r)), [60, 70, 80, 90], 'volver atrás las devuelve');
  assert.deepEqual(J.conVueltas(r, id, 6, r).prescriptions[1].sets.map((x) => x.note ?? null), [null, null, null, 'al fallo', null, null]);
});

const regla = (blockId, prescriptionIds = null, loadStep = 2.5) => ({ blockId, model: 'LINEAR', loadStep, repStep: 0, repRange: null, waves: null, deload: { week: 4, mode: 'LOAD', workingLoadShare: 60, setsRemoved: 1 }, prescriptionIds });
const cargado = () => conPlan(estado(ej('a'), ej('b')), { progressions: [regla('f'), regla('f', ['a'], 5)], warmUps: [{ prescriptionId: 'a', ...COMO }], loadRoundingByExercise: [{ prescriptionId: 'a', step: 1 }] });
const deQuienes = (lista) => (lista ?? []).map((x) => x.prescriptionId);

test('duplicar una fase copia su progresión y su descarga', () => {
  const { estado: e } = C.duplicarFase(cargado(), 0, otroId);
  const copia = e.bloques[1];
  const suyas = e.planificacion.progressions.filter((x) => x.blockId === copia.blockId);
  assert.deepEqual(suyas.map((x) => [x.prescriptionIds, x.loadStep, x.deload.week]).sort(), [[null, 2.5, 4], [[copia.sessions[0].prescriptions[0].prescriptionId], 5, 4]].sort());
  assert.ok(deQuienes(e.planificacion.loadRoundingByExercise).includes(copia.sessions[0].prescriptions[0].prescriptionId));
  assert.equal(PlanificacionDelPlanSchema.safeParse(e.planificacion).success, true);
});

test('la copia de un ejercicio o de una sesión lleva su progresión, sus aproximaciones y su redondeo', () => {
  const uno = C.duplicarEjercicio(cargado(), L, 0, () => 'x');
  const sesion = C.duplicarSesion(cargado(), L, otroId).estado;
  for (const [e, id] of [[uno, 'x'], [sesion, sesion.bloques[0].sessions[1].prescriptions[0].prescriptionId]]) {
    assert.deepEqual(deQuienes(e.planificacion.warmUps), ['a', id]);
    assert.deepEqual(deQuienes(e.planificacion.loadRoundingByExercise), ['a', id]);
    assert.deepEqual(e.planificacion.progressions.map((x) => x.prescriptionIds), [null, ['a'], [id]]);
    assert.equal(PlanificacionDelPlanSchema.safeParse(e.planificacion).success, true);
  }
});

test('a otra fase, la progresión propia queda: se sabe antes y se dice; lo demás va', () => {
  const e = cargado();
  const dos = { ...e, bloques: [...e.bloques, { blockId: 'g', label: 'Fuerza', sessions: [{ sessionId: 't', label: 'B', prescriptions: [] }] }] };
  const hacia = { i: 1, j: null, k: 0 };
  assert.deepEqual([C.dejaSuProgresion(dos, L, 0, hacia), C.dejaSuProgresion(dos, L, 1, hacia), C.dejaSuProgresion(dos, L, 0, { i: 0, j: null, k: 1 })], [true, false, false]);
  const llevado = C.llevarEjercicioA(dos, L, 0, hacia);
  assert.deepEqual(deQuienes(llevado.planificacion.warmUps), ['a'], 'el mismo ejercicio: una sola vez');
  const podada = planificacionPodada(llevado.planificacion, ['f', 'g'], ['a', 'b'], new Map([['a', 'g'], ['b', 'f']]));
  assert.deepEqual(podada.progressions.map((x) => x.prescriptionIds), [null]);
  const copiado = C.copiarEjercicioA(dos, L, 0, hacia, () => 'x');
  assert.deepEqual([deQuienes(copiado.planificacion.warmUps), copiado.planificacion.progressions.length], [['a', 'x'], 2]);
});

test('la doble progresión no pasa de las 50 repeticiones que admite el contrato', () => {
  const doble = (min, max) => P.conElModelo(regla('f'), 'DOUBLE', 2.5, { min, max }).repRange;
  assert.deepEqual([doble(15, 60), doble(55, 70), doble(8, 12)], [{ min: 15, max: 50 }, { min: 49, max: 50 }, { min: 8, max: 12 }]);
});
