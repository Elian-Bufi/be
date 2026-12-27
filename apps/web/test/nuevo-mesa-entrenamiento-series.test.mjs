import assert from 'node:assert/strict';
import test from 'node:test';
import { objetivosEfectivos, loQueNoDejaGuardarDelEjercicio, problemasDeObjetivosPorSerie } from '@be/domain';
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
const { comoLaPrimera, conLoEscrito, ejerciciosNuevos, enLaUnidad, filasDe, quitarSerie, renglonDe, sumarCalentamiento, sumarSerie, vaEnPorcentaje } = await import('../src/app/nuevo/mesa/entrenamiento/series.ts');

const KG = { notacion: 'RIR', unidad: 'kg' };
const VACIO = { prescriptionId: 'p', exerciseVersionId: 'v', sets: [{ repetitions: null }, { repetitions: null }, { repetitions: null }], intensity: null };
const escribir = (p, n, campo, t, como = KG) => conLoEscrito(p, n, campo, t, como);
const rirDe = (p) => objetivosEfectivos(p).map((o) => o.rir);

test('cada celda se escribe como se dice y se lee igual al volver', () => {
  let p = VACIO;
  for (const [campo, t] of [['repeticiones', '8-12'], ['carga', '62,5'], ['esfuerzo', '2'], ['descanso', '90']]) {
    const r = escribir(p, 0, campo, t);
    assert.equal(r.seLee, true, campo);
    p = r.p;
  }
  const [una] = filasDe(p, 'RIR');
  assert.deepEqual(Object.values(una.celdas).map((c) => c.texto), ['8-12', '62,5', '2', '1:30']);
  assert.deepEqual(p.sets[0].suggestedLoad, { value: 62.5, unit: 'kg' });
  assert.equal(escribir(p, 1, 'repeticiones', '40 s').p.sets[1].repetitions.seconds, 40);
  assert.equal(escribir(p, 1, 'descanso', '2:00').p.sets[1].restSeconds, 120);
  assert.equal(filasDe(escribir(p, 1, 'carga', '1250').p, 'RIR')[1].celdas.carga.texto, '1250');
});

test('lo que no se entiende queda marcado y no deja guardar', () => {
  for (const [campo, t] of [['repeticiones', '12-8'], ['repeticiones', 'abc'], ['carga', '-5'], ['carga', 'x'], ['esfuerzo', '11'], ['descanso', '2:75']]) {
    const r = escribir(VACIO, 0, campo, t);
    assert.equal(r.seLee, false, t);
    assert.equal(filasDe(r.p, 'RIR')[0].celdas[campo].noSeLee, true, t);
    assert.ok(loQueNoDejaGuardarDelEjercicio(r.p, 'x').length > 0, t);
  }
});

test('el esfuerzo de una serie no se lo pone a las demás, y al sacarlos todos el ejercicio deja de pedirlo', () => {
  let p = escribir(VACIO, 1, 'esfuerzo', '3').p;
  assert.deepEqual(rirDe(p), [null, 3, null]);
  p = escribir(p, 0, 'esfuerzo', '1').p;
  assert.deepEqual(rirDe(p), [1, 3, null]);
  assert.deepEqual(problemasDeObjetivosPorSerie(p), []);
  p = escribir(escribir(p, 0, 'esfuerzo', '').p, 1, 'esfuerzo', '').p;
  assert.equal(p.intensity, null);
  assert.ok(p.sets.every((s) => !('rir' in s)));
});

test('lo que venía del ejercicio se ve, y cambiar una serie no mueve a las otras', () => {
  const p = { ...VACIO, suggestedLoad: { value: 60, unit: 'kg' }, restSeconds: 120, intensity: { criterion: 'RIR', target: { value: 2 } } };
  const r = escribir(escribir(p, 2, 'carga', '65').p, 2, 'esfuerzo', '0').p;
  assert.deepEqual(objetivosEfectivos(r).map((o) => o.suggestedLoad.value), [60, 60, 65]);
  assert.deepEqual(rirDe(r), [2, 2, 0]);
  assert.equal(objetivosEfectivos(escribir(p, 0, 'carga', '').p)[0].suggestedLoad, null);
});

test('en RPE se escribe el RPE y se guarda el RIR', () => {
  const r = escribir(VACIO, 0, 'esfuerzo', '8,5', { notacion: 'RPE', unidad: 'kg' });
  assert.equal(r.p.sets[0].rir, 1.5);
  assert.equal(filasDe(r.p, 'RPE')[0].celdas.esfuerzo.texto, '8,5');
});

test('el calentamiento va antes, sin kilos ni esfuerzo heredados; otra serie copia la última', () => {
  const p = { ...VACIO, sets: [{ repetitions: { value: 8 } }], suggestedLoad: { value: 60, unit: 'kg' }, intensity: { criterion: 'RIR', target: { value: 2 } } };
  const c = sumarCalentamiento(p);
  assert.equal(c.sets[0].setKind, 'WARM_UP');
  assert.equal(objetivosEfectivos(c)[0].suggestedLoad, null);
  assert.equal(objetivosEfectivos(c)[0].rir, null);
  assert.deepEqual(sumarSerie(c).sets.at(-1).repetitions, { value: 8 });
  assert.deepEqual(filasDe(sumarSerie(c), 'RIR').map((f) => f.numero), [1, 1, 2]);
  assert.equal(quitarSerie(c, 0).sets.length, 1);
});

test('«Todas como la 1» deja el calentamiento y las notas; las libras no cambian los números', () => {
  const p = { ...VACIO, sets: [{ repetitions: { value: 5 }, setKind: 'WARM_UP' }, { repetitions: { value: 8 }, suggestedLoad: { value: 60, unit: 'kg' }, note: 'a' }, { repetitions: null, note: 'b' }, { repetitions: null }] };
  const r = comoLaPrimera(p);
  assert.deepEqual(r.sets.map((s) => s.repetitions.value), [5, 8, 8, 8]);
  assert.deepEqual(r.sets.map((s) => s.note), [undefined, 'a', 'b', undefined]);
  assert.deepEqual(enLaUnidad(r, 'lb').sets[1].suggestedLoad, { value: 60, unit: 'lb' });
  assert.equal(vaEnPorcentaje({ ...p, intensity: { criterion: 'PERCENT_RM', target: { value: 75 } } }), true);
});

test('la unidad escrita manda, y una serie en otra unidad que la columna lo dice', () => {
  const enLibras = escribir(escribir(VACIO, 0, 'carga', '60').p, 1, 'carga', '135 lb').p;
  assert.deepEqual(enLibras.sets.map((s) => s.suggestedLoad ?? null), [{ value: 60, unit: 'kg' }, { value: 135, unit: 'lb' }, null]);
  assert.deepEqual(filasDe(enLibras, 'RIR').map((f) => f.celdas.carga.texto), ['60', '135 lb', '']);
  assert.match(renglonDe(enLibras, 'RIR'), /60 kg \/ 135 lb \/ —$/);
  // Lo que se ve, escrito de vuelta, es lo mismo.
  assert.deepEqual(escribir(enLibras, 1, 'carga', '135 lb').p.sets[1].suggestedLoad, { value: 135, unit: 'lb' });
  assert.deepEqual(escribir(VACIO, 0, 'carga', '60KG', { notacion: 'RIR', unidad: 'lb' }).p.sets[0].suggestedLoad, { value: 60, unit: 'kg' });
});

test('otra serie no se lleva la nota de la última, que en esta mesa no se ve', () => {
  const p = sumarSerie({ ...VACIO, sets: [{ repetitions: { value: 8 }, note: 'Hasta el fallo' }] });
  assert.deepEqual(p.sets, [{ repetitions: { value: 8 }, note: 'Hasta el fallo' }, { repetitions: { value: 8 } }]);
});

test('los que entran del catálogo: con una serie para completar, y el cardio por duración', () => {
  const [fuerza, cardio] = ejerciciosNuevos([{ versionId: 'a' }, { versionId: 'b', classification: { muscleGroup: 'CARDIO' } }], null, () => 'id');
  assert.deepEqual(fuerza.sets, [{ repetitions: null }]);
  assert.equal(fuerza.prescriptionId, 'id');
  // El dominio deja el cardio con una sola serie, sin repeticiones.
  assert.deepEqual(cardio.sets, [{ repetitions: null }]);
  assert.equal(cardio.professionalParameters[0].label, 'Duración');
});

test('el renglón dice los kilos de cada serie cuando cambian, sin los del calentamiento', () => {
  const con = (...kilos) => ({ ...VACIO, sets: [{ repetitions: { value: 5 }, setKind: 'WARM_UP', suggestedLoad: { value: 20, unit: 'kg' } }, ...kilos.map((value) => ({ repetitions: { value: 8 }, suggestedLoad: value === null ? null : { value, unit: 'kg' } }))] });
  assert.match(renglonDe(con(60, 62.5, 65), 'RIR'), / · 60 \/ 62,5 \/ 65 kg$/);
  assert.match(renglonDe(con(60, null), 'RIR'), / · 60 \/ — kg$/);
  assert.equal(renglonDe(con(60, 60), 'RIR').match(/60/g).length, 1);
});

test('un problema nombra el ejercicio y numera la serie como la pantalla', async () => {
  const { queDicen } = await import('../src/app/nuevo/mesa/entrenamiento/problemas.ts');
  const { loQueNoDejaGuardarDelEjercicio: revisar } = await import('@be/domain');
  const sentadilla = { prescriptionId: 'p', exerciseVersionId: 'v', intensity: { criterion: 'RIR', target: { value: 2 } }, sets: [{ repetitions: { value: 5 }, setKind: 'WARM_UP' }, { repetitions: { value: 8 }, rir: Number.NaN }] };
  const bloques = [{ label: 'Base', sessions: [{ label: 'Pierna', prescriptions: [sentadilla] }] }];
  const [uno] = queDicen(revisar(sentadilla, 'blocks[0].sessions[0].prescriptions[0]'), bloques, () => 'Sentadilla');
  assert.match(uno.texto, /Sentadilla → Serie 1: /);
  assert.equal(uno.ejercicio, 0);
});
