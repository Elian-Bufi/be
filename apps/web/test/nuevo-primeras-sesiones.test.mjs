/** A quién le falta la primera sesión (`app/nuevo/personas/primeras.ts`) y las últimas personas que se abrieron (`datos/ultimas-personas.ts`). */
import assert from 'node:assert/strict';
import test from 'node:test';
import './nuevo-entrenamiento-muestra.mjs';

const { cuandoLaHizo, deEntrenamiento } = await import('../src/app/nuevo/personas/primeras.ts');
const { CONTEXTO } = await import('../src/app/nuevo/personas/ficha/entrenamiento/primera/guardado.ts');

const AHORA = Date.parse('2026-12-28T15:00:00Z');
const persona = (id, desde, { alcance = 'ENTRENAMIENTO', conAcceso = true } = {}) => ({ identityId: id, nombre: `Persona ${id}`, vinculos: [{ alcance, conAcceso, desde }] });

test('solo quienes comparten Entrenamiento hoy, las más nuevas primero', () => {
  const { recientes, deAntes } = deEntrenamiento(
    [
      persona('vieja', '2025-03-01T12:00:00Z'),
      persona('nueva', '2026-12-01T12:00:00Z'),
      persona('novisima', '2026-12-20T12:00:00Z'),
      persona('otra', '2026-12-20T12:00:00Z', { alcance: 'NUTRICION' }),
      persona('pausa', '2026-12-20T12:00:00Z', { conAcceso: false }),
    ],
    AHORA,
  );
  assert.deepEqual(recientes.map((p) => p.id), ['novisima', 'nueva']);
  assert.deepEqual(deAntes.map((p) => p.id), ['vieja']);
});

test('cuenta desde que compartió Entrenamiento, no desde su primer vínculo', () => {
  const p = { identityId: 'a', nombre: 'A', vinculos: [{ alcance: 'NUTRICION', conAcceso: true, desde: '2025-01-01T12:00:00Z' }, { alcance: 'ENTRENAMIENTO', conAcceso: true, desde: '2026-12-10T12:00:00Z' }] };
  assert.equal(deEntrenamiento([p], AHORA).recientes[0].desde, '2026-12-10T12:00:00Z');
});

test('la hizo si hay una evaluación de primera sesión: la última', () => {
  const de = (occurredAt, context) => ({ occurredAt, context });
  assert.equal(cuandoLaHizo([]), null);
  assert.equal(cuandoLaHizo([de('2026-12-01T12:00:00Z', null), de('2026-12-02T12:00:00Z', 'En el club')]), null);
  assert.equal(cuandoLaHizo([de('2026-12-01T12:00:00Z', CONTEXTO.empieza), de('2026-12-09T12:00:00Z', CONTEXTO.entrena), de('2026-12-10T12:00:00Z', 'Otra')]), '2026-12-09T12:00:00Z');
});
