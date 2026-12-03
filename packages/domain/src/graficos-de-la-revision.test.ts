/**
 * DL-220 · los gráficos adjuntos a una revisión (`graficos-de-la-revision.ts`): el esquema (hasta tres, la nota corta) y
 * los problemas con su ruta (otra área, fechas, período al revés o de más de un año, repetidos, nota vacía).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaDelGrafico, GraficosAdjuntosSchema, graficosParaGuardar, NOMBRE_DEL_GRAFICO_DE_LA_REVISION, problemasDeLosGraficos, GRAFICOS_DE_LA_REVISION } from './graficos-de-la-revision';

const P = { start: '2026-09-07', end: '2026-12-03' };

test('DL-220 · el esquema: hasta tres, gráficos conocidos y una nota corta', () => {
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'NUTRITION_WEEK_BY_WEEK', period: P, note: 'Acá vemos el patrón.' }]).success, true);
  assert.equal(GraficosAdjuntosSchema.safeParse(Array.from({ length: 4 }, () => ({ chart: 'NUTRITION_WEEK_BY_WEEK', period: P, note: 'x' }))).success, false);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'OTRO', period: P, note: 'x' }]).success, false);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'TRAINING_STRENGTH', period: P, note: 'x'.repeat(281) }]).success, false);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'TRAINING_STRENGTH', period: P, note: 'x', data: [1, 2] }]).success, false, 'configuración, nunca datos');
});

test('DL-220 · los problemas, con su ruta: otra área, fechas, período al revés o largo, repetidos y nota vacía', () => {
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'NUTRITION_WEEK_BY_WEEK', period: P, note: 'ok' }], 'NUTRICION'), []);
  assert.deepEqual(
    problemasDeLosGraficos(
      [
        { chart: 'TRAINING_WEEK_BY_WEEK', period: P, note: 'x' },
        { chart: 'NUTRITION_MACRO_SHARE', period: { start: '2026-02-30', end: '2026-03-01' }, note: 'x' },
        { chart: 'NUTRITION_MACROS_PER_DAY', period: { start: '2025-01-01', end: '2026-12-03' }, note: ' ' },
      ],
      'NUTRICION',
    ),
    [
      { code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[0].chart' },
      { code: 'REVIEW_CHART_PERIOD_INVALID', path: 'attachedCharts[1].period.start' },
      { code: 'REVIEW_CHART_PERIOD_TOO_LONG', path: 'attachedCharts[2].period' },
      { code: 'REVIEW_CHART_NOTE_REQUIRED', path: 'attachedCharts[2].note' },
    ],
  );
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'TRAINING_STRENGTH', period: P, note: 'a' }, { chart: 'TRAINING_STRENGTH', period: P, note: 'b' }], 'ENTRENAMIENTO'), [{ code: 'REVIEW_CHART_DUPLICATED', path: 'attachedCharts[1].chart' }]);
  assert.deepEqual(graficosParaGuardar([{ chart: 'TRAINING_STRENGTH', period: P, note: '  con espacios  ' }]), [{ chart: 'TRAINING_STRENGTH', period: P, note: 'con espacios' }]);
});

test('DL-220 · cada gráfico tiene su área y su nombre, sin palabras que califiquen', () => {
  assert.equal(areaDelGrafico('NUTRITION_MACRO_SHARE'), 'NUTRICION');
  assert.equal(areaDelGrafico('TRAINING_SETS_BY_ZONE'), 'ENTRENAMIENTO');
  for (const g of GRAFICOS_DE_LA_REVISION) assert.ok(NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g].titulo.length > 0);
  assert.doesNotMatch(JSON.stringify(NOMBRE_DEL_GRAFICO_DE_LA_REVISION), /cumplimiento|adherencia|volumen/i);
});
