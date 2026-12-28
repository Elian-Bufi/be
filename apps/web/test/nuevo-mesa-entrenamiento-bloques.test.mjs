// Los bloques que se guardan y se suman, y los kilos de todo el plan desde el 1RM, en la mesa de Entrenamiento.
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
const B = await import('../src/app/nuevo/mesa/entrenamiento/bloques.ts');
const K = await import('../src/app/nuevo/mesa/entrenamiento/kilos.ts');
const C = await import('../src/app/nuevo/mesa/entrenamiento/cambios.ts');

const kg = (value) => ({ value, unit: 'kg' });
const ej = (id, mas = {}) => ({ prescriptionId: id, exerciseVersionId: `v-${id}`, intensity: null, sets: [{ repetitions: { value: 8 }, rir: 2, suggestedLoad: kg(20) }], ...mas });
const estado = (...sessions) => ({ bloques: [{ blockId: 'f', label: 'Base', sessions }], planificacion: { startDate: null, weeks: null, goal: null, phases: [] }, agenda: null, notacion: 'RIR', proximaRevision: null });
const sesion = (prescriptions, mas = {}) => ({ sessionId: 's', label: 'A', instructions: 'Tomá agua', prescriptions, ...mas });
const L = { fase: 0, micro: null, sesion: 0 };
const deLaSesion = (e) => C.sesionEn(e.bloques, L);
const ids = () => {
  let n = 0;
  return () => `n${++n}`;
};
const enSuperserie = () => sesion([ej('a', { exerciseGroupId: 'g-1' }), ej('b', { exerciseGroupId: 'g-1' }), ej('c')], { exerciseGroups: [{ groupId: 'g-1', label: 'Superserie', kind: 'ROUNDS', rounds: 1 }] });

test('un bloque lleva solo lo marcado, y media superserie no es una superserie', () => {
  const s = enSuperserie();
  assert.equal(B.soloEstos(s, new Set([0, 1, 2])), s, 'entera, queda como está');
  const dos = B.soloEstos(s, new Set([0, 1]));
  assert.deepEqual(dos.prescriptions.map((p) => p.prescriptionId), ['a', 'b']);
  assert.equal(dos.exerciseGroups.length, 1);
  assert.equal(dos.instructions, null, 'lo que se le dice al empezar es de la sesión');
  const una = B.soloEstos(s, new Set([1, 2]));
  assert.equal(una.exerciseGroups?.length ?? 0, 0);
  assert.equal(una.prescriptions[0].exerciseGroupId ?? null, null);
  assert.equal(s.prescriptions.length, 3, 'no toca la que recibe');
});

test('sumar un bloque: al principio o al final, con sus kilos y su RIR', () => {
  const e = estado(sesion([ej('x')]));
  const bloque = sesion([ej('a'), ej('b')]);
  const nombres = (r) => deLaSesion(r).prescriptions.map((p) => p.exerciseVersionId);
  const arriba = B.sumarElBloque(e, L, bloque, 'AL_PRINCIPIO', ids());
  assert.deepEqual(nombres(arriba), ['v-a', 'v-b', 'v-x']);
  assert.deepEqual(nombres(B.sumarElBloque(e, L, bloque, 'AL_FINAL', ids())), ['v-x', 'v-a', 'v-b']);
  const [primero] = deLaSesion(arriba).prescriptions;
  assert.deepEqual([primero.sets[0].suggestedLoad, primero.sets[0].rir], [kg(20), 2]);
  assert.equal(deLaSesion(arriba).label, 'A');
  assert.equal(deLaSesion(arriba).instructions, 'Tomá agua');
  assert.equal(nombres(e).length, 1);
});

test('sumado dos veces, sus superseries no se mezclan', () => {
  const nuevoId = ids();
  const una = B.sumarElBloque(estado(enSuperserie()), L, enSuperserie(), 'AL_PRINCIPIO', nuevoId);
  const dos = deLaSesion(B.sumarElBloque(una, L, enSuperserie(), 'AL_FINAL', nuevoId));
  assert.equal(new Set(dos.exerciseGroups.map((g) => g.groupId)).size, 3);
  for (const g of dos.exerciseGroups) assert.equal(dos.prescriptions.filter((p) => p.exerciseGroupId === g.groupId).length, 2);
  assert.equal(new Set(dos.prescriptions.map((p) => p.prescriptionId)).size, 9);
});

test('la lista de sus ejercicios, corta', () => {
  assert.equal(B.enUnaLista(['Remo']), 'Remo');
  assert.equal(B.enUnaLista(['A', 'B', 'C', 'D']), 'A, B, C y D');
  assert.equal(B.enUnaLista(['A', 'B', 'C', 'D', 'E']), 'A, B, C y 2 más');
});

const enPct = (id, version, value, mas = {}) => ({ prescriptionId: id, exerciseVersionId: version, intensity: { criterion: 'PERCENT_RM', target: { value } }, sets: [{ repetitions: { value: 5 } }, { repetitions: { value: 5 } }], ...mas });
const citados = { sent: { exerciseId: 'E1', nombre: 'Sentadilla con barra' }, banca: { exerciseId: 'E2', nombre: 'Press de banca con barra' } };
const nombreDe = (v) => citados[v].nombre;
const vigente = (value, unit = 'kg') => ({ origen: 'DECLARED', valor: { value, unit }, fecha: '2026-12-28', banda: null, serie: null, entryId: 'x' });

test('con el 1RM de un ejercicio salen los kilos de todas las sesiones donde está', () => {
  const calentamiento = { repetitions: { value: 10 }, setKind: 'WARM_UP', suggestedLoad: kg(20) };
  const e = estado(sesion([enPct('a', 'sent', 80, { sets: [calentamiento, { repetitions: { value: 5 } }] }), enPct('b', 'banca', 70)]), sesion([enPct('c', 'sent', 60), ej('d', { exerciseVersionId: 'banca' })], { sessionId: 's2' }));
  const van = K.losQueVanEnPorcentaje(e, citados, nombreDe);
  assert.deepEqual(van.map((x) => [x.exerciseId, x.veces.length]), [['E1', 2], ['E2', 1]]);
  assert.equal(K.sinKilos(van[0].veces[0]), true, 'las aproximaciones no cuentan');
  const { estado: r, cambiaron } = K.conLosKilos(e, citados, nombreDe, new Map([['E1', vigente(100)]]));
  assert.equal(cambiaron, 2);
  const [uno, dos] = r.bloques[0].sessions;
  assert.deepEqual([uno.prescriptions[0].suggestedLoad, dos.prescriptions[0].suggestedLoad], [kg(80), kg(60)]);
  assert.deepEqual(uno.prescriptions[0].sets[0].suggestedLoad, kg(20), 'la aproximación queda');
  assert.match(uno.prescriptions[0].intensity.target.reference.description, /100 kg/);
  assert.equal(uno.prescriptions[1], e.bloques[0].sessions[0].prescriptions[1], 'sin 1RM no se toca');
  assert.equal(K.sinKilos(uno.prescriptions[0]), false);
  const otra = K.conLosKilos(r, citados, nombreDe, new Map([['E1', vigente(100)]]));
  assert.deepEqual([otra.cambiaron, otra.estado === r], [0, true], 'repetirlo no cambia nada');
});

test('kilos y libras no se mezclan', () => {
  const e = estado(sesion([enPct('a', 'sent', 80, { sets: [{ repetitions: { value: 5 }, suggestedLoad: { value: 100, unit: 'lb' } }] })]));
  assert.equal(K.conLosKilos(e, citados, nombreDe, new Map([['E1', vigente(100)]])).cambiaron, 0);
});

test('los kilos escritos en una plantilla van guardados, salvo que se los saque', () => {
  const leer = (f) => readFileSync(new URL(`../src/app/nuevo/mesa/entrenamiento/ventanas/${f}`, import.meta.url), 'utf8');
  assert.match(leer('guardar-plantilla.tsx'), /conCarga > 0 && !datos\.conCargas && !LAS_SACO\.has\(draftId\)\) poner\(\{ conCargas: true \}\)/);
  assert.match(leer('habituales.tsx'), /useState\(!persona\)/);
});
