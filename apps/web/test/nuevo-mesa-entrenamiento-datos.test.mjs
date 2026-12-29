/** El tempo y el agarre de un ejercicio en la mesa nueva (`mesa/entrenamiento/datos-propios.ts`), y cómo los lee la persona. */
import assert from 'node:assert/strict';
import test from 'node:test';
import './nuevo-entrenamiento-muestra.mjs';

const D = await import('../src/app/nuevo/mesa/entrenamiento/datos-propios.ts');
const R = await import('../src/app/nuevo/mesa/entrenamiento/como-lo-recibe.ts');
const dominio = await import('../../../packages/domain/dist/index.js');

const base = { exerciseVersionId: '00000000-0000-4000-8000-000000000001', sets: [{ repetitions: { value: 10 } }], intensity: null, suggestedLoad: null, note: null };
const con = (...professionalParameters) => ({ ...base, professionalParameters });

test('se escribe, se cambia y vacío se saca, sin tocar los demás', () => {
  const uno = D.conElDato(base, 'Tempo', 'bajar en 3 segundos');
  assert.deepEqual(uno.professionalParameters, [{ label: 'Tempo', value: 'bajar en 3 segundos', unit: null }]);
  assert.equal(base.professionalParameters, undefined, 'no toca lo que recibe');
  const dos = D.conElDato(con({ label: 'Inclinación', value: 30, unit: '°' }, ...uno.professionalParameters), 'Agarre', 'neutro');
  assert.deepEqual(dos.professionalParameters.map((q) => q.label), ['Inclinación', 'Tempo', 'Agarre']);
  assert.deepEqual(D.conElDato(dos, 'Tempo', '  ').professionalParameters.map((q) => q.label), ['Inclinación', 'Agarre']);
  assert.equal(D.conElDato(base, 'Tempo', ''), base);
});

test('el que se puso en el editor anterior se ve acá, aunque esté en minúscula', () => {
  const p = con({ label: 'tempo ', value: '3-1-1' }, { label: 'Pausa', value: 2.5, unit: 's' });
  assert.equal(D.elDato(p, 'Tempo'), '3-1-1');
  assert.deepEqual(D.losOtros(p), [{ lugar: 1, texto: 'Pausa: 2,5 s' }]);
  assert.deepEqual(D.sinElOtro(p, 1).professionalParameters.map((q) => q.label), ['tempo ']);
});

test('con doce ya no entra otro, pero el que está se cambia', () => {
  const doce = con({ label: 'Tempo', value: 'lento' }, ...Array.from({ length: 11 }, (_, n) => ({ label: `Dato ${n}`, value: 'x' })));
  assert.equal(D.conElDato(doce, 'Agarre', 'prono'), doce);
  assert.equal(D.elDato(D.conElDato(doce, 'Tempo', 'más lento'), 'Tempo'), 'más lento');
});

test('en el cardio, su duración no se repite como dato aparte', () => {
  const p = { ...base, sets: [{ repetitions: null }], professionalParameters: [...dominio.parametrosDelCardio({ duracionMinutos: 30, distancia: null, intensidad: null }), { label: 'Pendiente', value: 2, unit: '%' }] };
  assert.deepEqual(D.losOtros(p).map((o) => o.texto), ['Pendiente: 2 %']);
});

test('la persona los lee entre las aclaraciones, y lo escrito cumple el contrato', () => {
  const p = D.conElDato(D.conElDato(base, 'Tempo', 'bajar en 3 segundos'), 'Agarre', 'prono y ancho');
  assert.deepEqual(R.loQueLeePide(p, 'RIR').aclaraciones, ['Tempo: bajar en 3 segundos', 'Agarre: prono y ancho']);
  for (const q of p.professionalParameters) dominio.ParametroProfesionalSchema.parse(q);
});
