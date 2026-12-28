// Las aproximaciones que calcula BE y los ejercicios que van juntos, en la mesa de Entrenamiento.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cardioDe, CARDIO_SIN_INDICAR, conElCardio } from '@be/domain';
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

test('BE calcula las aproximaciones y guarda de dónde salieron', () => {
  const e = estado(ej('a'));
  const como = { ...A.comoSeArman(e.planificacion, suya(e), 'Sentadilla con barra'), workingLoadShares: [40, 60, 80] };
  assert.equal(como.mode, 'FROM_WORKING_LOAD');
  const r = A.conAproximaciones(e, L, 0, como, 3, nuevoId);
  assert.deepEqual(deAprox(suya(r)), [32.5, 47.5, 65]);
  assert.equal(cuantas(suya(r)), 3, 'las de trabajo no se tocan');
  assert.deepEqual(r.planificacion.warmUps, [{ prescriptionId: 'a', ...como }]);
  assert.equal(A.estanAlDia(suya(r), como), true);
  const conMas = conLoEscrito(suya(r), 3, 'carga', '100', { notacion: 'RIR', unidad: 'kg' }).p;
  assert.equal(A.estanAlDia(conMas, como), false, 'cambiaron los kilos de trabajo: se dice, no se pisa');
  assert.deepEqual(deAprox(conMas), [32.5, 47.5, 65]);
  const sin = A.conAproximaciones(r, L, 0, como, 0, nuevoId);
  assert.deepEqual([deAprox(suya(sin)), sin.planificacion.warmUps], [[], []]);
});

test('sin kilos de trabajo quedan vacías; las que ya estaban son a mano', () => {
  const e = estado(ej('a', 3, null));
  const como = A.comoSeArman(e.planificacion, suya(e), 'Remo');
  const r = A.conAproximaciones(e, L, 0, como, 2, nuevoId);
  assert.deepEqual(deAprox(suya(r)), [null, null]);
  const escritas = { ...ej('b'), sets: [{ ...serie(20), setKind: 'WARM_UP' }, serie(80)] };
  assert.equal(A.comoSeArman(e.planificacion, escritas, 'Remo').mode, 'MANUAL');
  const una = A.conAproximaciones(estado(escritas), L, 0, { ...como, mode: 'MANUAL' }, 2, nuevoId);
  assert.deepEqual(deAprox(suya(una)), [20, null], 'la escrita queda');
  assert.equal(A.cuantasEntran(ej('c', 18), 6), 2);
});

test('juntar con el de abajo arma una superserie, con una serie por vuelta', () => {
  const s = C.sesionEn(estado(ej('a', 4), ej('b', 2), ej('c', 3)).bloques, L);
  const dos = J.juntarConElDeAbajo(s, 0);
  const [g] = dos.exerciseGroups;
  assert.deepEqual([g.label, g.kind, g.rounds], ['Superserie', 'ROUNDS', 4]);
  assert.deepEqual(dos.prescriptions.map(cuantas), [4, 4, 3]);
  assert.equal(J.noSeJunta(dos, 0), 'Ya van juntos.');
  const tres = J.juntarConElDeAbajo(dos, 1);
  assert.deepEqual([tres.exerciseGroups.length, ...tres.prescriptions.map(cuantas)], [1, 4, 4, 4]);
  assert.match(J.noSeJunta(tres, 2), /debajo/);
  assert.deepEqual(J.conVueltas(tres, g.groupId, 2).prescriptions.map(cuantas), [2, 2, 2]);
  const queda = J.sacarDelGrupo(tres, 1);
  assert.deepEqual(queda.prescriptions.map((p) => [p.prescriptionId, p.exerciseGroupId === g.groupId]), [['a', true], ['c', true], ['b', false]]);
  assert.equal(J.sacarDelGrupo(dos, 0).exerciseGroups, undefined, 'uno solo no es un grupo');
});

test('sacar un ejercicio de la sesión no deja un grupo vacío ni de uno', () => {
  const e = C.conSuSesion(estado(ej('a'), ej('b'), ej('c')), L, (s) => J.juntarConElDeAbajo(s, 0));
  const r = C.quitarEjercicio(e, L, 0);
  assert.deepEqual([C.sesionEn(r.bloques, L).exerciseGroups, suya(r).exerciseGroupId], [undefined, undefined]);
});

test('el cardio no va en vueltas: perdería su duración', () => {
  const cardio = conElCardio({ prescriptionId: 'k', exerciseVersionId: 'v-k', intensity: null, sets: [] }, { ...CARDIO_SIN_INDICAR, duracionMinutos: 20 });
  const s = C.sesionEn(estado(ej('a'), cardio, ej('b')).bloques, L);
  assert.match(J.noSeJunta(s, 0), /cardio/);
  assert.equal(J.juntarConElDeAbajo(s, 0), s);
  assert.equal(cardioDe(s.prescriptions[1]).duracionMinutos, 20);
});
