/**
 * DL-211, la parte que faltó: los ejemplos de los vacíos de la ficha del profesional. Las fechas salen de «hoy», los nombres
 * inventados llevan «(ejemplo)» y ningún texto califica.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { terminosProhibidosDeEntrenamientoEn } from './copy-entrenamiento';
import {
  CUANDO_EN_LA_FICHA,
  diaCortoDelEjemplo,
  estadoDelAreaDeEjemplo,
  planDeEntrenamientoDeEjemplo,
  planDeNutricionDeEjemplo,
  registrosDeNutricionDeEjemplo,
  revisionDeEjemplo,
  sesionesDeEntrenamientoDeEjemplo,
} from './ejemplos-de-la-ficha';

const HOY = '2026-12-02';

test('DL-211 en la ficha: las fechas salen de hoy, lo inventado se marca «(ejemplo)» y la duración del plan es la de E01 (mutaciones: una fecha fija, un nombre sin la marca, otra cuenta de la duración)', () => {
  assert.equal(diaCortoDelEjemplo('2026-12-02'), '2 dic');
  assert.deepEqual(
    sesionesDeEntrenamientoDeEjemplo(HOY).map((s) => [s.fecha, s.sesion]),
    [
      ['2026-12-01', 'Piernas A (ejemplo)'],
      ['2026-11-29', 'Torso A (ejemplo)'],
      ['2026-11-26', 'Piernas A (ejemplo)'],
    ],
  );
  assert.equal(registrosDeNutricionDeEjemplo(HOY)[0]!.fecha, '2026-12-01');
  assert.ok(registrosDeNutricionDeEjemplo(HOY).flatMap((d) => d.comidas).some((c) => c.registrado.endsWith('(ejemplo)')));
  assert.match(planDeNutricionDeEjemplo(HOY).encabezado, /^Día de entrenamiento \(ejemplo\) · versión 1 · desde el 2 dic$/);
  const plan = planDeEntrenamientoDeEjemplo();
  assert.equal(plan.sesion, 'Piernas A (ejemplo)');
  assert.equal(plan.duracion, '≈ 24 min · descansos 16 min + series 8 min');
  assert.equal(estadoDelAreaDeEjemplo('NUTRICION', HOY)[1]!.valor, 'Versión 1 · activada el 11 nov');
  assert.match(estadoDelAreaDeEjemplo('ENTRENAMIENTO', HOY)[2]!.valor, /^Piernas A \(ejemplo\) · 1 dic · Completa$/);
  assert.match(revisionDeEjemplo('NUTRICION', HOY).encabezado, /^Mantener · 25 nov · aplicada el 25 nov$/);
  assert.match(revisionDeEjemplo('ENTRENAMIENTO', HOY).fundamento, /\(ejemplo\)$/);
});

test('DL-211 en la ficha: ningún texto de los ejemplos califica ni usa un término prohibido', () => {
  const textos = JSON.stringify([
    CUANDO_EN_LA_FICHA,
    estadoDelAreaDeEjemplo('NUTRICION', HOY),
    estadoDelAreaDeEjemplo('ENTRENAMIENTO', HOY),
    planDeNutricionDeEjemplo(HOY),
    planDeEntrenamientoDeEjemplo(),
    registrosDeNutricionDeEjemplo(HOY),
    sesionesDeEntrenamientoDeEjemplo(HOY),
    revisionDeEjemplo('NUTRICION', HOY),
    revisionDeEjemplo('ENTRENAMIENTO', HOY),
  ]);
  assert.doesNotMatch(textos, /cumpli|adherencia|racha|volumen|%|\bbien\b|\bmal\b/i);
  assert.deepEqual(terminosProhibidosDeEntrenamientoEn(textos), []);
});
