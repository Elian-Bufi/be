/**
 * DL-263 · series por tiempo en el editor del plan de Entrenamiento: «40 s» se escribe donde van las repeticiones.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const d = await import('@be/domain');
const P = await import('../src/app/pro/advisees/training/planilla-de-series.ts');
const A = await import('../src/app/pro/advisees/training/aproximaciones.ts');
const V = await import('../src/app/pro/advisees/avisos-agrupados.ts');
const R = await import('../src/app/pro/advisees/revisar-el-plan.ts');
const fuente = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const EJERCICIO = fuente('../src/app/pro/advisees/training/ejercicio-del-editor.tsx');

const plan = (repetitions) => [{ label: 'F', sessions: [{ label: 'A', prescriptions: [{ exerciseVersionId: 'e1', intensity: null, sets: [{ repetitions }] }] }] }];

test('TEST-STP-030 · el casillero entiende «40 s», «1:30» y «2 min»; un número solo siguen siendo repeticiones', () => {
  assert.deepEqual(P.leerRepeticiones('40 s'), { seconds: 40 });
  assert.deepEqual(P.leerRepeticiones('1:30'), { seconds: 90 });
  assert.deepEqual(P.leerRepeticiones('2 min'), { seconds: 120 });
  assert.deepEqual(P.leerRepeticiones('40'), { value: 40 });
  assert.deepEqual(d.loQueNoDejaGuardarElEntrenamiento(plan({ seconds: 40 })), []);
});

test('TEST-STP-031 · un tiempo que no entra (más de una hora, o cero) no deja guardar y dice cómo se escribe', () => {
  for (const mal of ['61 min', '0 s']) {
    const r = P.leerRepeticiones(mal);
    assert.ok(Number.isNaN(r.seconds), mal);
    assert.deepEqual(d.loQueNoDejaGuardarElEntrenamiento(plan(r)).map((p) => p.path), ['blocks[0].sessions[0].prescriptions[0].sets[0]']);
    const celdas = P.loQueNoSeEntiendeEnLasSeries('e', { sets: [{ repetitions: r }] }, ['la serie 1']);
    assert.deepEqual(celdas.map((c) => c.id), ['e-serie-0']);
    assert.match(celdas[0].como, /un tiempo como 40 s/);
  }
});

test('TEST-STP-032 · las flechas mueven el tiempo de a 5 segundos (20 con Mayúsculas) y no lo pasan a repeticiones', () => {
  assert.equal(P.tiempoConUnPaso('40 s', true), '45 s');
  assert.equal(P.tiempoConUnPaso('40 s', false), '35 s');
  assert.equal(P.tiempoConUnPaso('42 s', true), '45 s');
  assert.equal(P.tiempoConUnPaso('40 s', true, true), '1 min');
  assert.equal(P.tiempoConUnPaso('5 s', false), null);
  assert.equal(P.tiempoConUnPaso('60 min', true), null);
  for (const t of ['40', '8-12', '']) assert.equal(P.tiempoConUnPaso(t, true), null, t);
  // La celda prueba primero el tiempo, con el teclado y con las flechitas.
  assert.equal(EJERCICIO.match(/tiempoConUnPaso\(texto/g)?.length, 2);
});

test('TEST-STP-033 · con una serie por tiempo ya no falta nada: «Antes de activar» no la marca', () => {
  const sinReps = (r) => R.loQueQuedaSinCompletarEnEntrenamiento(plan(r)).filter((p) => p.code === R.INCOMPLETO.sinRepeticiones).length;
  assert.deepEqual([sinReps(null), sinReps({ seconds: 40 })], [1, 0]);
  assert.equal(V.COPY_AVISOS_AGRUPADOS.completadas('series 1 a 3', '40 s'), 'Series 1 a 3: 40 s');
  assert.equal(V.COPY_AVISOS_AGRUPADOS.completadas('series 1 a 3', '10'), 'Series 1 a 3: 10 repeticiones');
  assert.equal(A.resumenDeLasAproximaciones({ exerciseVersionId: 'e', intensity: null, sets: [{ setKind: 'WARM_UP', repetitions: { seconds: 20 }, suggestedLoad: { value: 10, unit: 'kg' } }] }), '20 s × 10 kg');
});
