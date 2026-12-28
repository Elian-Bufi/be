/**
 * Lo que una revisión dibuja al pedirlo, en la versión nueva: los gráficos que se le adjuntaron (`revisiones/adjuntos.ts`) y la etapa del
 * plan que terminó al lado de la que empezó (`revisiones/dos-etapas.ts`).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { HOY, id, PLANES } from './muestra-de-revisiones.mjs';

const D = await import('../../../packages/domain/dist/index.js');
const A = await import('../src/app/nuevo/personas/ficha/revisiones/adjuntos.ts');
const E = await import('../src/app/nuevo/personas/ficha/revisiones/dos-etapas.ts');
const { REGISTRO_DE_GRAFICOS } = await import('../src/app/pro/advisees/graficos/registros.ts');

const ETAPAS = D.etapasDeLaRevision(id(222), PLANES);

test('uno armado con series se dibuja como se guardó; una tarjeta de antes, solo si las series la dicen entera', () => {
  const graph = { kind: 'CUSTOM', title: 'Peso', series: [{ metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: 'kg' }], mode: 'PANELS' };
  assert.deepEqual(A.comoGraficos({ chart: 'ANALYSIS', graph }), [graph]);
  assert.deepEqual(A.comoGraficos({ chart: 'NUTRITION_DAY_BY_DAY' })[0].series.map((s) => s.metricId), ['nutricion.energia', 'nutricion.proteinas', 'nutricion.carbohidratos', 'nutricion.grasas']);
  assert.equal(A.comoGraficos({ chart: 'TRAINING_STRENGTH_BY_EXERCISE' }).length, 3, 'uno por ejercicio');
  // Estos dicen otra cosa que las series por día: no se los reemplaza por uno parecido.
  for (const chart of ['NUTRITION_MACRO_SHARE', 'NUTRITION_WEEK_BY_WEEK', 'NUTRITION_WEIGHT', 'NUTRITION_MEAL_TIMES', 'TRAINING_SETS_BY_ZONE', 'TRAINING_STRENGTH', 'TRAINING_AGENDA']) assert.deepEqual(A.comoGraficos({ chart }), [], chart);
});

test('lo que se dibuja existe: cada gráfico es válido, está en el registro y cada serie en el catálogo', () => {
  for (const chart of Object.keys(D.NOMBRE_DEL_GRAFICO_DE_LA_REVISION))
    for (const g of A.comoGraficos({ chart })) {
      D.GraficoDelEnfoqueSchema.parse(g);
      if (g.kind === 'SUGGESTED') assert.ok(REGISTRO_DE_GRAFICOS.grafico(g.chartId).series.length > 0, g.chartId);
      else for (const s of g.series) assert.ok(D.serieDisponible(s.metricId), s.metricId);
    }
  for (const [que, { id: serie, unidad }] of Object.entries(E.SERIE_DE)) assert.ok(D.serieDisponible(serie, unidad), que);
});

test('el tiempo va desde que empezó la de antes hasta que otra reemplazó a la de después, o hasta hoy', () => {
  assert.deepEqual(E.elTiempoDeLasDos(ETAPAS, PLANES, HOY), { desde: '2026-01-10', hasta: HOY });
  const tercera = { planId: id(224), numero: 3, dia: '2026-08-01' };
  assert.deepEqual(E.elTiempoDeLasDos(ETAPAS, [...PLANES, tercera], HOY), { desde: '2026-01-10', hasta: '2026-08-01' });
  assert.equal(E.elTiempoDeLasDos({ ...ETAPAS, antes: { planId: id(999), numero: 1 } }, PLANES, HOY), null);
});

const vigencia = (n, label, from, to) => ({ planVersionId: id(n), domain: 'NUTRITION', label, activatedAt: `${from}T15:00:00.000Z`, endedAt: to ? `${to}T15:00:00.000Z` : null, endReason: null, from, to });
const punto = (dia, value, mas = {}) => ({ pointId: `p:${dia}:${value}`, date: dia, dateEnd: null, at: null, value, quality: 'COMPLETE', n: 1, segment: 's', corrected: false, partialBucket: false, dataClass: null, method: null, planVersionIds: [], coverage: null, missing: [], detail: [], sources: [], sourcesTruncated: false, ...mas });
const comparar = (puntos, mas = {}) =>
  E.lasDosEtapas({ area: 'nutricion', etapas: ETAPAS, planes: [vigencia(221, 'v1', '2026-01-10', '2026-05-17'), vigencia(222, 'v2', '2026-05-17', null)], que: 'ENERGY', puntos, leido: { desde: '2026-01-10', hasta: HOY }, hoy: HOY, ahora: `${HOY}T15:00:00.000Z`, ...mas });
const dias = (mes, valores) => valores.map((v, i) => punto(`2026-${mes}-${String(i + 1).padStart(2, '0')}`, v));

test('cada día va en su etapa, y lo que tiene algo sin registrar se ve aparte', () => {
  const d = comparar([...dias('03', [1900, 2000, 2100, 2200, 2000]), ...dias('07', [1500, 1600, 1700, 1600, 1550]), punto('2026-07-20', 400, { quality: 'PARTIAL' })]);
  assert.deepEqual(d.lados.map((l) => [l.etapa.rotulo, l.mediana, l.n]), [['versión 1', 2000, 5], ['versión 2', 1600, 5]]);
  assert.deepEqual(d.lados[1].afuera, ['1 con algún dato faltante']);
  assert.equal(d.dibujable, true);
});

test('con pocos días de un lado no se dibuja y se dice cuánto hace falta; sin una de las dos, no se inventa', () => {
  const d = comparar([...dias('03', [1900, 2000]), ...dias('07', [1500, 1600, 1700, 1600, 1550])]);
  assert.deepEqual([d.dibujable, d.falta.hacen, d.falta.hay], [false, 5, [2, 5]]);
  assert.equal(comparar([], { planes: [vigencia(222, 'v2', '2026-05-17', null)] }), null);
});

test('la comparación y los gráficos se abren acá, sin decir cuál etapa estuvo mejor', () => {
  const leer = (a) => readFileSync(new URL(`../src/app/nuevo/personas/ficha/revisiones/${a}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(leer('lo-que-dejo.tsx'), /<Ir\b/);
  assert.match(leer('lo-que-dejo.tsx'), /<LasDosEtapas/);
  assert.match(leer('las-dos-etapas.tsx'), /no quiere decir que fue por el plan/);
  assert.doesNotMatch(leer('las-dos-etapas.tsx'), /mejor|peor|mejoró|empeoró/i);
  assert.match(leer('los-adjuntos.tsx'), /graficos\.length === 0\) return enLaAnterior/, 'el que acá no se dibuja conserva su camino');
});
