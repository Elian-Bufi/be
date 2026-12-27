import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AnotarActividadRequestSchema, CorregirActividadRequestSchema } from './contratos-otra-actividad';
import { CLASES_DE_ACTIVIDAD, COPY_OTRA_ACTIVIDAD, desdeDeMisActividades, diaDeActividadValido, duracionDeLaActividad, nombreDeLaActividad } from './otra-actividad';

const UNA = { date: '2026-12-27', kind: 'RUN', name: null, minutes: 45, effort: null, note: null } as const;

test('DL-265 · cada actividad tiene su nombre, y «Otra» dice el que escribió la persona', () => {
  assert.deepEqual(CLASES_DE_ACTIVIDAD.map((kind) => nombreDeLaActividad({ kind, name: null })), ['Caminar', 'Correr', 'Bici', 'Nadar', 'Yoga', 'Fútbol', 'Pádel', 'Otra']);
  assert.equal(nombreDeLaActividad({ kind: 'OTHER', name: 'Escalada' }), 'Escalada');
  assert.equal(COPY_OTRA_ACTIVIDAD.titulo, 'Hice otra actividad');
});

test('DL-265 · la duración se lee en horas y minutos', () => {
  assert.deepEqual([5, 45, 60, 75, 600].map(duracionDeLaActividad), ['5 min', '45 min', '1 h', '1 h 15 min', '10 h']);
});

test('DL-265 · el día: hoy y hasta 30 días atrás; nunca el futuro; al corregir, el que tenía sigue valiendo', () => {
  assert.equal(diaDeActividadValido('2026-12-27', '2026-12-27'), true);
  assert.equal(diaDeActividadValido('2026-11-27', '2026-12-27'), true);
  assert.equal(diaDeActividadValido('2026-11-26', '2026-12-27'), false);
  assert.equal(diaDeActividadValido('2026-12-28', '2026-12-27'), false);
  assert.equal(diaDeActividadValido('2026-11-01', '2026-12-27', '2026-11-01'), true);
});

test('DL-265 · la persona ve doce semanas, desde un lunes', () => {
  assert.equal(desdeDeMisActividades('2026-12-27'), '2026-10-05'); // domingo
  assert.equal(desdeDeMisActividades('2026-12-28'), '2026-10-12'); // lunes
});

test('DL-265 · el pedido: el nombre solo y siempre en «Otra»; el esfuerzo, de 0 a 10 o sin dato; nada de más', () => {
  const vale = (x: unknown) => AnotarActividadRequestSchema.safeParse(x).success;
  assert.equal(vale(UNA), true);
  assert.equal(vale({ ...UNA, effort: 0 }), true);
  assert.equal(vale({ ...UNA, kind: 'OTHER', name: ' Escalada ' }), true);
  assert.equal(AnotarActividadRequestSchema.parse({ ...UNA, kind: 'OTHER', name: ' Escalada ' }).name, 'Escalada');
  for (const mal of [{ kind: 'OTHER' }, { name: 'Trotar' }, { kind: 'OTHER', name: '  ' }, { kind: 'OTHER', name: 'x'.repeat(41) }, { minutes: 0 }, { minutes: 601 }, { minutes: 4.5 }, { effort: 11 }, { effort: 6.5 }, { note: '' }, { note: 'x'.repeat(281) }, { date: '2026-02-31' }, { calorias: 300 }]) {
    assert.equal(vale({ ...UNA, ...mal }), false, JSON.stringify(mal));
  }
  assert.equal(CorregirActividadRequestSchema.safeParse(UNA).success, false);
  assert.equal(CorregirActividadRequestSchema.safeParse({ ...UNA, expectedVersion: 'v2' }).success, true);
});
