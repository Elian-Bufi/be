/**
 * Las bandas de la mesa (`app/nuevo/personas/ficha/revisiones/mesa/dibujos.ts`): el número del período, qué hay en un tramo, lo indicado
 * sesión por sesión y dónde cae lo que se marca.
 */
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

const Di = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/dibujos.ts');

const HOY = '2026-12-25';
const PERIODO = { desde: '2026-12-14', hasta: HOY };
const plano = (t) => t.replaceAll('\u00a0', ' ');
const linea = (puntos, mas = {}) => ({ tipo: 'linea', puntos: puntos.map(([dia, valor]) => ({ dia, valor, tramo: 'a' })), unidad: 'kg', cada: ['sesión', 'sesiones'], indicado: [], ...mas });
const punto = (date, value, falta = 0) => ({ pointId: date, date, dateEnd: null, at: null, value, quality: falta ? 'PARTIAL' : 'COMPLETE', n: 4, segment: 'a', coverage: { records: 4, recordsWithQuantities: 4 - falta, recordsWithoutQuantities: falta, daysWithData: null, daysInBucket: null, planMeals: null }, missing: [], detail: [] });
const comidas = (dias) => ({ tipo: 'comidas', metrica: 'ENERGY', puntos: dias.map((d) => punto(...d)), objetivo: [{ desde: '2026-01-01', hasta: null, valor: 1850 }] });

test('el número del período: la media de las comidas con su objetivo, y la última carga con de dónde venía', () => {
  const con = Di.enNumeros(comidas([['2026-12-14', 1800], ['2026-12-15', 1900], ['2026-12-16', 1800], ['2026-12-17', 1900]]), PERIODO, HOY);
  assert.deepEqual([con.numero, plano(con.unidad), con.nota], ['1.850', 'kcal por día', 'Objetivo 1.850. 4 de 12 días con registros.']);
  const pocas = Di.enNumeros(comidas([['2026-12-14', 1800], ['2026-12-15', 1900]]), PERIODO, HOY);
  assert.equal(pocas.numero, null);
  assert.match(pocas.nota, /cuatro días/);
  assert.equal(Di.enNumeros(comidas([]), PERIODO, HOY).nota, 'Sin comidas registradas en el período.');
  const carga = Di.enNumeros(linea([['2026-12-01', 45], ['2026-12-15', 47.5], ['2026-12-20', 50]], { indicado: [{ desde: '2026-12-15', hasta: '2026-12-20', min: 47.5, max: 50 }] }), PERIODO, HOY);
  assert.deepEqual([carga.numero, plano(carga.nota)], ['50', '2 sesiones, de 47,5 a 50; indicado 47,5 a 50 kg.']);
  assert.equal(Di.enNumeros(linea([['2026-12-15', 50], ['2026-12-20', 50]]), PERIODO, HOY).nota, '2 sesiones, siempre igual.');
  assert.deepEqual(Di.enNumeros(linea([['2026-12-01', 45]]), PERIODO, HOY), { numero: null, unidad: '', nota: 'Sin sesiones en el período.' });
});

test('qué hay en un tramo, sin inventar lo que no hay', () => {
  const c = comidas([['2026-12-14', 1800], ['2026-12-15', 900, 1], ['2026-12-16', 1800]]);
  assert.equal(plano(Di.loQueHayEn(c, { desde: '2026-12-14', hasta: '2026-12-14' }, HOY)), 'lun 14 dic: 1.800 kcal.');
  assert.match(plano(Di.loQueHayEn(c, { desde: '2026-12-15', hasta: '2026-12-15' }, HOY)), /al menos 900 kcal/);
  assert.match(Di.loQueHayEn(c, { desde: '2026-12-20', hasta: '2026-12-20' }, HOY), /sin comidas registradas/);
  assert.match(plano(Di.loQueHayEn(c, { desde: '2026-12-14', hasta: '2026-12-16' }, HOY)), /lun 1\.800, mar al menos 900 y mié 1\.800 kcal/);
  const l = linea([['2026-12-15', 47.5], ['2026-12-20', 50]]);
  assert.equal(plano(Di.loQueHayEn(l, PERIODO, HOY)), 'del 14 dic al 25 dic: de 47,5 a 50 kg, en 2 sesiones.');
  assert.equal(plano(Di.loQueHayEn(l, { desde: '2026-12-16', hasta: '2026-12-16' }, HOY)), 'mié 16 dic: sin sesiones.');
});

test('el eje: lunes con pocas semanas, meses con muchas', () => {
  const doce = Di.ejeDeLaMesa(Di.loQueSeVe('12', HOY, { desde: '2025-12-20', hasta: HOY }), HOY);
  assert.deepEqual([doce.dias, doce.hasta, doce.meses.length], [84, HOY, 12]);
  assert.ok(doce.meses.every((m) => new Date(`${m.dia}T12:00:00Z`).getUTCDay() === 1));
  const anio = Di.ejeDeLaMesa(Di.loQueSeVe('anio', HOY, { desde: '2025-12-20', hasta: HOY }), HOY);
  assert.equal(anio.desde, '2025-12-20');
  assert.equal(anio.meses.length, 12);
});

test('un clic en una línea vale por la sesión más cercana, si hay una cerca; nunca después de hoy', () => {
  const eje = Di.ejeDeLaMesa({ desde: '2026-11-28', hasta: HOY }, HOY);
  const l = linea([['2026-12-05', 45], ['2026-12-20', 50]]);
  assert.equal(Di.elDiaTocado(l, eje, 7.9 / 28, HOY), '2026-12-05');
  assert.equal(Di.elDiaTocado(l, eje, 14.5 / 28, HOY), '2026-12-12');
  assert.equal(Di.elDiaTocado(comidas([]), eje, 14.5 / 28, HOY), '2026-12-12');
  assert.deepEqual([Di.diaEn(eje, -1, HOY), Di.diaEn(eje, 2, HOY)], ['2026-11-28', HOY]);
  assert.deepEqual(Di.entreDos('2026-12-20', '2026-12-05'), { desde: '2026-12-05', hasta: '2026-12-20' });
});

test('las flechas van de un día con datos al que sigue, y no se salen', () => {
  const dias = ['2026-12-05', '2026-12-12', '2026-12-20'];
  assert.equal(Di.conLaTecla(dias, null, 'ArrowLeft'), '2026-12-20');
  assert.equal(Di.conLaTecla(dias, null, 'ArrowRight'), '2026-12-20');
  assert.equal(Di.conLaTecla(dias, '2026-12-12', 'ArrowLeft'), '2026-12-05');
  assert.equal(Di.conLaTecla(dias, '2026-12-12', 'ArrowRight'), '2026-12-20');
  assert.equal(Di.conLaTecla(dias, '2026-12-20', 'ArrowRight'), '2026-12-20');
  assert.equal(Di.conLaTecla(dias, '2026-12-05', 'ArrowLeft'), '2026-12-05');
  // Desde un día sin datos, al que sigue y al anterior.
  assert.equal(Di.conLaTecla(dias, '2026-12-08', 'ArrowRight'), '2026-12-12');
  assert.equal(Di.conLaTecla(dias, '2026-12-08', 'ArrowLeft'), '2026-12-05');
  assert.deepEqual([Di.conLaTecla(dias, null, 'Home'), Di.conLaTecla(dias, null, 'End'), Di.conLaTecla(dias, null, 'a'), Di.conLaTecla([], null, 'Home')], ['2026-12-05', '2026-12-20', null, null]);
});

test('lo indicado sale de cada sesión, y se corta donde cambió', () => {
  const sesion = (n, date, min, max, rir) => ({
    executionId: `x${n}`,
    planId: 'p',
    date,
    occurredAt: `${date}T20:00:00.000Z`,
    recordedAt: `${date}T21:00:00.000Z`,
    plannedSession: { label: 'Día 1', prescriptions: [{ prescriptionId: 'a', order: 1, exerciseId: 'E1', exerciseVersionId: 'V1', exerciseName: 'Sentadilla', sets: [{ setIndex: 1, repetitions: { min, max }, note: null }], intensity: { criterion: 'RIR', target: { value: rir } }, suggestedLoad: null, note: null }] },
    original: { granularity: 'SET', sessionCondition: 'COMPLETED', reason: null, exercises: [], sessionSummary: null },
    corrections: [],
    effectiveView: { kind: 'ORIGINAL' },
  });
  const ejecuciones = [sesion(3, '2026-12-20', 5, 6, 2), sesion(1, '2026-12-05', 6, 8, 2), sesion(2, '2026-12-12', 6, 8, 2)];
  assert.deepEqual(Di.franjasDeLoIndicado(ejecuciones, 'E1', 'repeticiones', 'kg'), [
    { desde: '2026-12-05', hasta: '2026-12-12', min: 6, max: 8 },
    { desde: '2026-12-20', hasta: '2026-12-20', min: 5, max: 6 },
  ]);
  assert.deepEqual(Di.franjasDeLoIndicado(ejecuciones, 'E1', 'rir', 'kg'), [{ desde: '2026-12-05', hasta: '2026-12-20', min: 2, max: 2 }]);
  assert.deepEqual(Di.franjasDeLoIndicado(ejecuciones, 'E1', 'carga', 'kg'), []);
  assert.deepEqual(Di.franjasDeLoIndicado(ejecuciones, 'E2', 'rir', 'kg'), []);
});
