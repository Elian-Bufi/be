/** «Lo que cambia» antes de activar: solo lo que cambió, sin el renglón entero dos veces. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soloLoQueCambia } from '../src/app/nuevo/mesa/entrenamiento/lo-que-cambia.ts';

test('LC-01 · de un ejercicio queda solo lo que cambió', () => {
  assert.equal(soloLoQueCambia('Sentadilla: 3 × 8 rep. · 50 kg · RIR 3 → 3 × 8 rep. · 60 kg · RIR 2'), 'Sentadilla: 50 kg · RIR 3 → 60 kg · RIR 2');
  assert.equal(soloLoQueCambia('Peso muerto: 3 × 8 rep. · RIR 3 → 3 × 8 rep. · 60 kg · RIR 3'), 'Peso muerto: ahora con 60 kg');
  assert.equal(soloLoQueCambia('Peso muerto: 3 × 8 rep. · 60 kg → 3 × 8 rep.'), 'Peso muerto: ahora sin 60 kg');
});

test('LC-02 · lo que no se puede acortar sin perder algo queda como vino', () => {
  for (const igual of [
    '+ Remo en Cuerpo completo A',
    'Fase: Base → Fuerza',
    'Fase: Mes 1 · Base → Mes 1 · Fuerza',
    'Sesión: Semana A · Torso → Semana A · Piernas',
    'Sesión: Piernas → Piernas · Glúteos',
    'Piernas, bloque Final: nombre: Final · A → Final · B',
    'Remo → T: 3 × 8 rep. · 40 kg → 3 × 8 rep. · 45 kg',
    'Sentadilla: 4 × 3 → 4 × 6-8',
    'Cuerpo completo A: cambió el orden de los ejercicios',
    'Piernas, bloque Torso: Seguido → En vueltas · descanso al terminar cada vuelta: sin indicar → 01:30',
  ]) assert.equal(soloLoQueCambia(igual), igual);
});
