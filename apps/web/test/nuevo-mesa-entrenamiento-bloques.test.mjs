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
const { objetivosEfectivos, sinElUnoRM } = await import('@be/domain');
const B = await import('../src/app/nuevo/mesa/entrenamiento/bloques.ts');
const K = await import('../src/app/nuevo/mesa/entrenamiento/kilos.ts');
const S = await import('../src/app/nuevo/mesa/entrenamiento/series.ts');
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
const todos = () => true;
const ninguno = () => false;
const vigente = (value, unit = 'kg') => ({ origen: 'DECLARED', valor: { value, unit }, fecha: '2026-12-28', banda: null, serie: null, entryId: 'x' });

test('con el 1RM de un ejercicio salen los kilos de todas las sesiones donde está', () => {
  const calentamiento = { repetitions: { value: 10 }, setKind: 'WARM_UP', suggestedLoad: kg(20) };
  const e = estado(sesion([enPct('a', 'sent', 80, { sets: [calentamiento, { repetitions: { value: 5 } }] }), enPct('b', 'banca', 70)]), sesion([enPct('c', 'sent', 60), ej('d', { exerciseVersionId: 'banca' })], { sessionId: 's2' }));
  const van = K.losQueVanEnPorcentaje(e, citados, nombreDe);
  assert.deepEqual(van.map((x) => [x.exerciseId, x.veces.length]), [['E1', 2], ['E2', 1]]);
  assert.equal(K.sinKilos(van[0].veces[0]), true, 'las aproximaciones no cuentan');
  const { estado: r, cambiaron } = K.conLosKilos(e, citados, nombreDe, new Map([['E1', vigente(100)]]), todos);
  assert.equal(cambiaron, 2);
  const [uno, dos] = r.bloques[0].sessions;
  assert.deepEqual([uno.prescriptions[0].suggestedLoad, dos.prescriptions[0].suggestedLoad], [kg(80), kg(60)]);
  assert.deepEqual(uno.prescriptions[0].sets[0].suggestedLoad, kg(20), 'la aproximación queda');
  assert.match(uno.prescriptions[0].intensity.target.reference.description, /100 kg/);
  assert.equal(uno.prescriptions[1], e.bloques[0].sessions[0].prescriptions[1], 'sin 1RM no se toca');
  assert.equal(K.sinKilos(uno.prescriptions[0]), false);
  const otra = K.conLosKilos(r, citados, nombreDe, new Map([['E1', vigente(100)]]), todos);
  assert.deepEqual([otra.cambiaron, otra.estado === r], [0, true], 'repetirlo no cambia nada');
});

test('kilos y libras no se mezclan', () => {
  const e = estado(sesion([enPct('a', 'sent', 80, { sets: [{ repetitions: { value: 5 }, suggestedLoad: { value: 100, unit: 'lb' } }] })]));
  assert.equal(K.conLosKilos(e, citados, nombreDe, new Map([['E1', vigente(100)]]), todos).cambiaron, 0);
  const comun = estado(sesion([enPct('a', 'sent', 80, { suggestedLoad: { value: 100, unit: 'lb' } })]));
  assert.equal(K.conLosKilos(comun, citados, nombreDe, new Map([['E1', vigente(100)]]), todos).estado, comun, 'tampoco si las libras son de todo el ejercicio');
});

test('una aproximación sin nada propio no toma los kilos de trabajo: queda con lo que llevaba', () => {
  const sets = [{ repetitions: { value: 10 }, setKind: 'WARM_UP' }, { repetitions: { value: 5 } }];
  const de = (mas) => {
    const e = estado(sesion([enPct('a', 'sent', 80, { sets, ...mas })]));
    return objetivosEfectivos(deLaSesion(K.conLosKilos(e, citados, nombreDe, new Map([['E1', vigente(100)]]), todos).estado).prescriptions[0]).map((o) => o.suggestedLoad?.value ?? null);
  };
  assert.deepEqual(de({}), [null, 80], 'así vuelve lo que se guardó sin kilos');
  assert.deepEqual(de({ suggestedLoad: kg(30) }), [30, 80]);
});

test('lo escrito a mano no cambia sin pedirlo: se llena solo lo que falta', () => {
  const aMano = [70, 75].map((n) => ({ repetitions: { value: 5 }, suggestedLoad: kg(n) }));
  const e = estado(sesion([enPct('a', 'sent', 80, { sets: aMano }), enPct('b', 'sent', 80, { sets: [aMano[0], { repetitions: { value: 5 } }] }), enPct('c', 'banca', 70)]));
  const de = new Map([['E1', vigente(100)], ['E2', vigente(60)]]);
  const llevan = (r) => deLaSesion(r.estado).prescriptions.map((p) => objetivosEfectivos(p).map((o) => o.suggestedLoad?.value ?? null));
  const sinPisar = K.conLosKilos(e, citados, nombreDe, de, ninguno);
  assert.deepEqual([llevan(sinPisar), sinPisar.cambiaron], [[[70, 75], [70, 80], [42.5, 42.5]], 2]);
  const pisando = K.conLosKilos(e, citados, nombreDe, de, (x) => x === 'E1');
  assert.deepEqual([llevan(pisando), pisando.cambiaron], [[[80, 80], [80, 80], [42.5, 42.5]], 3]);
  assert.deepEqual(K.cargasDeHoy(e.bloques[0].sessions[0].prescriptions[0]), [kg(70), kg(75)]);
});

test('si los kilos ya eran esos, igual queda dicho de qué 1RM salen', () => {
  const vieja = { criterion: 'PERCENT_RM', target: { value: 80, reference: { description: '1RM 100 kg · declarado el 1 dic' } } };
  const r = K.conLosKilos(estado(sesion([enPct('a', 'sent', 80, { suggestedLoad: kg(80), intensity: vieja })])), citados, nombreDe, new Map([['E1', vigente(101)]]), ninguno);
  assert.equal(r.cambiaron, 0);
  assert.match(deLaSesion(r.estado).prescriptions[0].intensity.target.reference.description, /101 kg/);
});

test('el 1RM de una persona no viaja en un bloque ni en una plantilla', () => {
  const de = { criterion: 'PERCENT_RM', target: { value: 80, reference: { description: '1RM 100 kg' } } };
  const s = sinElUnoRM(sesion([enPct('a', 'sent', 80, { intensity: de }), ej('b')]));
  assert.deepEqual(s.prescriptions[0].intensity, { criterion: 'PERCENT_RM', target: { value: 80, reference: null } }, 'el porcentaje queda');
  const v = readFileSync(new URL('../src/app/nuevo/mesa/entrenamiento/ventanas/habituales.tsx', import.meta.url), 'utf8');
  assert.equal(v.match(/sinElUnoRM\(/g).length, 2, 'al guardar y al traer uno de antes');
  assert.match(readFileSync(new URL('../src/app/nuevo/plantillas/desde-un-plan.ts', import.meta.url), 'utf8'), /sessions\.map\(sinElUnoRM\)/);
});

test('los kilos escritos en una plantilla van guardados, salvo que se los saque', () => {
  const leer = (f) => readFileSync(new URL(`../src/app/nuevo/mesa/entrenamiento/ventanas/${f}`, import.meta.url), 'utf8');
  assert.match(leer('guardar-plantilla.tsx'), /const conCargas = datos\.conCargas \|\| \(conCarga > 0 && !LAS_SACO\.has\(draftId\)\)/);
  assert.match(leer('guardar-plantilla.tsx'), /if \(faltaDecirlo\) poner\(\{ conCargas \}\);\s+setPedido\(true\)/, 'se manda al guardar, no al abrir');
  assert.match(leer('habituales.tsx'), /useState\(!persona\)/);
});

test('lo que va por lado lo dice en su renglón', () => {
  const r = (mas) => S.renglonDe(ej('a', { repetitionBasis: 'PER_SIDE', ...mas }), 'RIR');
  assert.match(r({}), /^1 × 8 rep\. por lado · /);
  assert.match(r({ sets: [{ repetitions: { seconds: 40 } }] }), /^1 × 40 s por lado/);
  assert.doesNotMatch(r({ sets: [{ repetitions: null }] }), /por lado/);
  assert.doesNotMatch(r({ repetitionBasis: null }), /por lado/);
});
