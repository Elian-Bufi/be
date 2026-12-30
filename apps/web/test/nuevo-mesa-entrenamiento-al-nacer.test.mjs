// Los kilos de un plan que nació de una plantilla propia: del 1RM de la persona, sin pisar lo escrito.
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
const { objetivosEfectivos } = await import('@be/domain');
const N = await import('../src/app/nuevo/mesa/entrenamiento/al-nacer.ts');

const kg = (value) => ({ value, unit: 'kg' });
const enPct = (id, version, value, mas = {}) => ({ prescriptionId: id, exerciseVersionId: version, intensity: { criterion: 'PERCENT_RM', target: { value } }, sets: [{ repetitions: { value: 5 } }], ...mas });
const estado = (prescriptions, plan = {}) => ({
  bloques: [{ blockId: 'f', label: 'Base', sessions: [{ sessionId: 's', label: 'A', instructions: null, prescriptions }] }],
  planificacion: { startDate: null, weeks: null, goal: null, phases: [], ...plan },
  agenda: null,
  notacion: 'RIR',
  proximaRevision: null,
});
const citados = { sent: { exerciseId: 'E1', nombre: 'Sentadilla con barra' }, banca: { exerciseId: 'E2', nombre: 'Press de banca con barra' } };
const vigente = (value) => ({ origen: 'DECLARED', valor: kg(value), fecha: '2026-12-28', banda: null, serie: null, entryId: 'x' });
const nacer = (e, ...de) => N.losKilosAlNacer(e, citados, (v) => citados[v].nombre, new Map(de));
const llevan = (e) => e.bloques[0].sessions[0].prescriptions.map((p) => objetivosEfectivos(p).map((o) => o.suggestedLoad?.value ?? null));

test('salen de su 1RM, y se dice a cuáles les falta', () => {
  const e = estado([enPct('a', 'sent', 80), enPct('b', 'sent', 60), enPct('c', 'banca', 70)]);
  const r = nacer(e, ['E1', vigente(100)]);
  assert.deepEqual(llevan(r.estado), [[80], [60], [null]]);
  assert.equal(r.que, 'Kilos puestos desde su 1RM en 1 ejercicio. A 1 le falta el 1RM.');
  const nada = nacer(e);
  assert.deepEqual([nada.estado === e, nada.que, nada.quedaron], [true, null, null], 'sin ningún 1RM no cambia nada');
});

test('lo que la plantilla ya traía con kilos queda, y se avisa que no son los suyos', () => {
  const e = estado([enPct('a', 'sent', 80, { suggestedLoad: kg(100) }), enPct('b', 'banca', 70)]);
  const r = nacer(e, ['E1', vigente(60)], ['E2', vigente(50)]);
  assert.deepEqual(llevan(r.estado), [[100], [35]]);
  assert.match(r.que, /1 ejercicio quedó con otros kilos, que no son los de su 1RM\.$/);
  const solo = nacer(estado([enPct('a', 'sent', 80, { suggestedLoad: kg(100) })]), ['E1', vigente(60)]);
  assert.deepEqual([solo.que, solo.quedaron], [null, '1 ejercicio quedó con otros kilos, que no son los de su 1RM.']);
});

test('el cartel no culpa al 1RM cuando lo que choca es la unidad, ni a los kilos que ya eran los suyos', () => {
  const lb = (value) => ({ ...vigente(value), valor: { value, unit: 'lb' } });
  const serie = (suggestedLoad) => ({ repetitions: { value: 5 }, ...(suggestedLoad ? { suggestedLoad } : {}) });
  const justa = nacer(estado([enPct('a', 'sent', 80, { sets: [serie(kg(80)), serie()] })]), ['E1', vigente(100)]);
  assert.deepEqual([llevan(justa.estado), justa.que], [[[80, 80]], 'Kilos puestos desde su 1RM en 1 ejercicio.']);
  const mezcla = nacer(estado([enPct('a', 'sent', 80), enPct('b', 'sent', 80, { sets: [serie(kg(60)), serie()] })]), ['E1', lb(225)]);
  assert.equal(mezcla.que, 'Kilos puestos desde su 1RM en 1 ejercicio. En 1 ejercicio hay cargas en otra unidad que su 1RM: esas no se tocaron.');
  const doble = nacer(estado([enPct('a', 'sent', 80, { suggestedLoad: kg(100) })]), ['E1', lb(100)]);
  assert.deepEqual([doble.que, doble.quedaron], [null, 'En 1 ejercicio hay cargas en otra unidad que su 1RM: esas no se tocaron.'], '100 kg con un máximo de 100 lb se avisa');
});

test('en la copia de una plantilla de BE las aproximaciones están solo dichas: nacen con los kilos', () => {
  const warmUps = [{ prescriptionId: 'a', mode: 'FROM_WORKING_LOAD', workingLoadShares: [40, 60, 80], step: 2.5 }];
  const r = nacer(estado([enPct('a', 'sent', 80)], { warmUps }), ['E1', vigente(100)]).estado;
  assert.deepEqual(llevan(r), [[32.5, 47.5, 65, 80]]);
  assert.deepEqual(r.bloques[0].sessions[0].prescriptions[0].sets.map((s) => s.repetitions.value), [10, 10, 10, 5]);
  // Si no entran todas las que se escribieron, no se borra ninguna.
  const escritas = [12, 8, 4].map((value) => ({ repetitions: { value }, setKind: 'WARM_UP', note: String(value) }));
  const chica = nacer(estado([enPct('a', 'sent', 75, { sets: [...escritas, { repetitions: { value: 5 } }] })], { warmUps }), ['E1', vigente(10)]).estado;
  assert.deepEqual(chica.bloques[0].sessions[0].prescriptions[0].sets.map((s) => s.note ?? null), ['12', '8', '4', null]);
});

test('las aproximaciones que calcula BE también toman sus kilos; las hechas a mano, no', () => {
  const sets = [{ repetitions: { value: 10 }, setKind: 'WARM_UP' }, { repetitions: { value: 6 }, setKind: 'WARM_UP' }, { repetitions: { value: 5 } }];
  const de = (mode) => nacer(estado([enPct('a', 'sent', 80, { sets })], { warmUps: [{ prescriptionId: 'a', mode, workingLoadShares: [50, 75], step: 2.5 }] }), ['E1', vigente(100)]).estado;
  assert.deepEqual(llevan(de('FROM_WORKING_LOAD')), [[40, 60, 80]]);
  assert.deepEqual(de('FROM_WORKING_LOAD').bloques[0].sessions[0].prescriptions[0].sets.map((s) => s.repetitions.value), [10, 6, 5], 'con sus repeticiones');
  assert.deepEqual(llevan(de('MANUAL')), [[null, null, 80]]);
});

test('solo en el borrador que salió de una plantilla y nadie tocó, y una vez', () => {
  const plan = (mas) => ({ planId: 'p', state: 'DRAFT', version: 'v1', templateOrigin: { templateId: 't', templateVersionId: 'v' }, ...mas });
  assert.equal(N.esperaSusKilos(plan()), true);
  for (const mas of [{ version: 'v2' }, { state: 'ACTIVATED' }, { templateOrigin: null }, { templateOrigin: undefined }]) assert.equal(N.esperaSusKilos(plan(mas)), false, JSON.stringify(mas));
  N.yaTieneSusKilos('p');
  assert.equal(N.esperaSusKilos(plan()), false, 'si se deshizo, no se vuelve a hacer');
});
