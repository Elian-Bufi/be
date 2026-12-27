/** Lo que hizo fuera del plan (`ficha/entrenamiento/fuera-del-plan.ts`): cómo se dice, y que se vea en su fecha sin contarse como sesión. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { SENTADILLA, kg, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const L = await import('../src/app/nuevo/personas/ficha/entrenamiento/lectura.ts');
const S = await import('../src/app/nuevo/personas/ficha/entrenamiento/las-sesiones.ts');
const F = await import('../src/app/nuevo/personas/ficha/entrenamiento/fuera-del-plan.ts');
const { SIN_FILTROS } = await import('../src/app/nuevo/personas/ficha/entrenamiento/direccion.ts');

const U = '\u00a0';
const HOY = '2026-12-25';
let n = 0;
const actividad = (date, mas = {}) => ({ activityId: `a${(n += 1)}`, date, kind: 'RUN', name: null, minutes: 45, effort: null, note: null, corrected: false, recordedAt: `${date}T20:00:00.000Z`, ...mas });
const sesiones = (...fechas) => {
  const ejecuciones = fechas.map((f) => sesion(f, [[SENTADILLA, [serie(kg(50), 8)]]]));
  return S.enLaLista({ ejecuciones, sesiones: L.loQueHizo(ejecuciones) }, new Map(), 'RIR');
};
const como = (renglones) => renglones.map((r) => `${r.fecha} ${r.tipo}`);

test('se dice qué hizo, cuánto duró y cuánto le costó; sin esfuerzo no dice un cero', () => {
  assert.deepEqual(F.enPalabras(actividad('2026-12-20', { kind: 'OTHER', name: 'Remo en el río', minutes: 75, effort: 0 })).nombre, 'Remo en el río');
  const una = F.enPalabras(actividad('2026-12-20', { minutes: 75, effort: 6 }));
  assert.equal(una.nombre, 'Correr');
  assert.equal(una.duro, `1${U}h${U}15${U}min`);
  assert.match(una.costo, /^6 de 10, [a-z]/);
  assert.equal(F.enPalabras(actividad('2026-12-20')).costo, null);
  assert.match(F.enPalabras(actividad('2026-12-20', { effort: 0 })).costo, /^0 de 10, /);
});

test('va en su fecha, entre las sesiones; el mismo día, después de la sesión', () => {
  const lista = F.enUnaLista(sesiones('2026-12-07', '2026-12-14'), [actividad('2026-12-05'), actividad('2026-12-14'), actividad('2026-12-16')], SIN_FILTROS);
  assert.deepEqual(como(lista), ['2026-12-16 actividad', '2026-12-14 sesion', '2026-12-14 actividad', '2026-12-07 sesion', '2026-12-05 actividad']);
});

test('dos del mismo día, la última que anotó primero', () => {
  const [a, b] = [actividad('2026-12-14', { kind: 'WALK' }), actividad('2026-12-14', { kind: 'SWIM' })];
  assert.deepEqual(F.enUnaLista([], [a, b], SIN_FILTROS).map((r) => r.actividad.kind), ['SWIM', 'WALK']);
});

test('respeta las fechas del filtro, y no va cuando se busca algo que solo tiene una sesión', () => {
  const suyas = [actividad('2026-12-05'), actividad('2026-12-14')];
  assert.deepEqual(como(F.enUnaLista([], suyas, { ...SIN_FILTROS, desde: '2026-12-10' })), ['2026-12-14 actividad']);
  assert.deepEqual(como(F.enUnaLista([], suyas, { ...SIN_FILTROS, hasta: '2026-12-10' })), ['2026-12-05 actividad']);
  for (const f of [{ con: 'e:x' }, { version: 'v' }, { que: 'nota' }]) assert.deepEqual(F.enUnaLista([], suyas, { ...SIN_FILTROS, ...f }), []);
});

test('la frase cuenta las de las últimas cuatro semanas, sin las de antes', () => {
  assert.equal(F.lasDeEstasSemanas([actividad('2026-11-27'), actividad('2026-11-28'), actividad(HOY)], HOY), 2);
  assert.equal(F.cuantasActividades(1), '1 actividad');
  assert.equal(F.cuantasActividades(2), '2 actividades');
});
