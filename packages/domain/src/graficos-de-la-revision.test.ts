/**
 * DL-220 · los gráficos adjuntos a una revisión (`graficos-de-la-revision.ts`): el esquema (hasta ocho desde el pedido del
 * 2026-12-04, la nota corta) y los problemas con su ruta (otra área, fechas, período al revés o de más de un año, repetidos,
 * nota vacía). Y los de Analizar: un sugerido del registro o uno armado, como los guarda un enfoque.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  areaDelGrafico,
  areaDelGraficoDeAnalizar,
  claveDelGraficoAdjunto,
  GraficosAdjuntosSchema,
  graficosParaGuardar,
  MAXIMO_DE_GRAFICOS_ADJUNTOS,
  NOMBRE_DEL_GRAFICO_DE_LA_REVISION,
  problemasDeLosGraficos,
  GRAFICOS_DE_LA_REVISION,
  graficosQueEntiendeElCliente,
  esGraficoQueSeAdjunta,
  sinLasCapas,
} from './graficos-de-la-revision';
import { CAPACIDAD_GRAFICOS_DE_ANALIZAR, CAPACIDADES_CONOCIDAS, capacidadesDeclaradas, valorDeCapacidades } from './compatibilidad-de-clientes';

const P = { start: '2026-09-07', end: '2026-12-03' };

test('DL-220 · el esquema: hasta ocho (pedido del 2026-12-04), gráficos conocidos y una nota corta', () => {
  assert.equal(MAXIMO_DE_GRAFICOS_ADJUNTOS, 8);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'NUTRITION_WEEK_BY_WEEK', period: P, note: 'Acá vemos el patrón.' }]).success, true);
  assert.equal(GraficosAdjuntosSchema.safeParse(Array.from({ length: 8 }, () => ({ chart: 'NUTRITION_WEEK_BY_WEEK', period: P, note: 'x' }))).success, true, 'ocho entran (los repetidos los dice el 422)');
  assert.equal(GraficosAdjuntosSchema.safeParse(Array.from({ length: 9 }, () => ({ chart: 'NUTRITION_WEEK_BY_WEEK', period: P, note: 'x' }))).success, false);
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

const FUERZA = { kind: 'SUGGESTED' as const, chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'FIXED' as const, exerciseKey: 'e:0b5a7c1e-2f3d-4e5f-8a9b-0c1d2e3f4a5b', unit: 'kg' as const, setIndex: null }, bodyMetric: null };
const ENERGIA = { kind: 'SUGGESTED' as const, chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null };
const CRUCE = { kind: 'SUGGESTED' as const, chartId: 'cruce.energia-y-peso', exercise: null, bodyMetric: null };
const ARMADO = {
  kind: 'CUSTOM' as const,
  title: 'Proteínas y peso',
  series: [
    { metricId: 'nutricion.proteinas', exerciseKey: null, setIndex: null, unit: null },
    { metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null },
  ],
  mode: 'PANELS' as const,
};

test('Pedido del 2026-12-04 · los de Analizar: un sugerido o uno armado, con lo que los define, y nunca datos', () => {
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'ANALYSIS', graph: FUERZA, period: P, note: 'La fuerza sube.' }]).success, true);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'ANALYSIS', graph: ARMADO, period: P, note: 'Juntos.' }]).success, true);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'ANALYSIS', graph: { ...ARMADO, values: [1, 2] }, period: P, note: 'x' }]).success, false, 'configuración, nunca datos');
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'ANALYSIS', graph: { ...ARMADO, series: [] }, period: P, note: 'x' }]).success, false, 'un armado lleva de una a cuatro series');
  assert.equal(GraficosAdjuntosSchema.safeParse([{ chart: 'ANALYSIS', graph: { ...FUERZA, chartId: 'otra-cosa' }, period: P, note: 'x' }]).success, false);
  // Se guardan con lo que los define; los de antes, sin el campo.
  assert.deepEqual(graficosParaGuardar([{ chart: 'ANALYSIS', graph: FUERZA, period: P, note: ' a ' }]), [{ chart: 'ANALYSIS', graph: FUERZA, period: P, note: 'a' }]);
  assert.equal('graph' in graficosParaGuardar([{ chart: 'TRAINING_STRENGTH', period: P, note: 'a' }])[0]!, false);
});

test('Pedido del 2026-12-04 · el área de uno de Analizar y sus problemas: el sugerido de la otra área no va; el cruce, Antropometría y el armado, en las dos', () => {
  assert.equal(areaDelGraficoDeAnalizar(FUERZA), 'ENTRENAMIENTO');
  assert.equal(areaDelGraficoDeAnalizar(ENERGIA), 'NUTRICION');
  assert.equal(areaDelGraficoDeAnalizar(CRUCE), null);
  assert.equal(areaDelGraficoDeAnalizar(ARMADO), 'NUTRICION', 'Nutrición con Antropometría es de Nutrición');
  assert.equal(areaDelGraficoDeAnalizar({ ...ARMADO, series: [...ARMADO.series, { metricId: 'entrenamiento.sesiones', exerciseKey: null, setIndex: null, unit: null }] }), null);
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: ENERGIA, period: P, note: 'a' }, { chart: 'ANALYSIS', graph: CRUCE, period: P, note: 'b' }, { chart: 'ANALYSIS', graph: ARMADO, period: P, note: 'c' }], 'NUTRICION'), []);
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: FUERZA, period: P, note: 'a' }], 'NUTRICION'), [{ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[0].graph.chartId' }]);
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', period: P, note: 'a' }], 'NUTRICION'), [{ code: 'REVIEW_CHART_GRAPH_REQUIRED', path: 'attachedCharts[0].graph' }]);
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'NUTRITION_WEEK_BY_WEEK', graph: ENERGIA, period: P, note: 'a' }], 'NUTRICION'), [{ code: 'REVIEW_CHART_GRAPH_NOT_ALLOWED', path: 'attachedCharts[0].graph' }]);
  // El mismo de Analizar dos veces es repetido; con otro ejercicio, no.
  const otroEjercicio = { ...FUERZA, exercise: { ...FUERZA.exercise, exerciseKey: 'e:1b5a7c1e-2f3d-4e5f-8a9b-0c1d2e3f4a5b' } };
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: FUERZA, period: P, note: 'a' }, { chart: 'ANALYSIS', graph: otroEjercicio, period: P, note: 'b' }], 'ENTRENAMIENTO'), []);
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: FUERZA, period: P, note: 'a' }, { chart: 'ANALYSIS', graph: { ...FUERZA }, period: P, note: 'b' }], 'ENTRENAMIENTO'), [{ code: 'REVIEW_CHART_DUPLICATED', path: 'attachedCharts[1].chart' }]);
  assert.equal(claveDelGraficoAdjunto({ chart: 'TRAINING_STRENGTH' }), 'TRAINING_STRENGTH', 'los de antes se reconocen por su código');
  assert.notEqual(claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: ARMADO }), claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: { ...ARMADO, mode: 'OVERLAY' } }));
});

test('DL-227 · la APK anterior recibe solo lo que entiende: sin los de Analizar y hasta tres; la nueva, todo', () => {
  assert.equal(CAPACIDAD_GRAFICOS_DE_ANALIZAR, 'review-charts-2');
  assert.ok(capacidadesDeclaradas(valorDeCapacidades([...CAPACIDADES_CONOCIDAS])).has(CAPACIDAD_GRAFICOS_DE_ANALIZAR), 'todas juntas entran en la cabecera');
  const graficos = [
    { chart: 'ANALYSIS' as const, graph: FUERZA, period: P, note: 'a' },
    { chart: 'TRAINING_WEEK_BY_WEEK' as const, period: P, note: 'b' },
    { chart: 'TRAINING_SETS_BY_ZONE' as const, period: P, note: 'c' },
    { chart: 'TRAINING_STRENGTH' as const, period: P, note: 'd' },
    { chart: 'TRAINING_AGENDA' as const, period: P, note: 'e' },
  ];
  const revision = { reviewId: 'r', attachedCharts: graficos };
  assert.deepEqual(graficosQueEntiendeElCliente(revision, true), revision);
  assert.deepEqual(graficosQueEntiendeElCliente(revision, false).attachedCharts?.map((g) => g.note), ['b', 'c', 'd']);
  // Solo de Analizar: la revisión va sin el campo, como una sin gráficos.
  assert.equal('attachedCharts' in graficosQueEntiendeElCliente({ reviewId: 'r', attachedCharts: [graficos[0]!] }, false), false);
  const sinGraficos: { readonly reviewId: string; readonly attachedCharts?: typeof graficos } = { reviewId: 'r' };
  assert.deepEqual(graficosQueEntiendeElCliente(sinGraficos, false), { reviewId: 'r' });
});

test('DL-227 · el servidor valida el registro y el área de un armado: un sugerido que no existe, una serie desconocida, un armado de la otra área', () => {
  const conoce = (id: string) => ['nutricion.proteinas', 'antropometria.peso', 'entrenamiento.carga'].includes(id);
  // Un identificador con la forma correcta que no está en el registro.
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: { ...CRUCE, chartId: 'cruce.no-existe' }, period: P, note: 'a' }], 'NUTRICION'), [{ code: 'REVIEW_CHART_UNKNOWN', path: 'attachedCharts[0].graph.chartId' }]);
  // Un armado de Nutrición en una revisión de Entrenamiento; con series de las dos áreas, pasa.
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: ARMADO, period: P, note: 'a' }], 'ENTRENAMIENTO', conoce), [{ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[0].graph.series' }]);
  const deLasDos = { ...ARMADO, series: [...ARMADO.series, { metricId: 'entrenamiento.carga', exerciseKey: null, setIndex: null, unit: null }] };
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: deLasDos, period: P, note: 'a' }], 'ENTRENAMIENTO', conoce), []);
  // Una serie que el catálogo no conoce.
  const conUnaDesconocida = { ...ARMADO, series: [ARMADO.series[0]!, { metricId: 'nutricion.no-existe', exerciseKey: null, setIndex: null, unit: null }] };
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: conUnaDesconocida, period: P, note: 'a' }], 'NUTRICION', conoce), [{ code: 'REVIEW_CHART_UNKNOWN', path: 'attachedCharts[0].graph.series[1].metricId' }]);
  assert.equal(esGraficoQueSeAdjunta('entrenamiento.fuerza-estimada'), true);
  assert.equal(esGraficoQueSeAdjunta('entrenamiento.no-existe'), false);
});

test('Revisión de #376 · un armado se suma sin las capas que se veían encima, y lo dice', () => {
  assert.equal(sinLasCapas(['EVENTS', 'PLAN_BANDS']), 'sin las bandas ni los eventos');
  assert.equal(sinLasCapas(['TARGETS']), 'sin el objetivo ni lo indicado');
  assert.equal(sinLasCapas([]), '');
  const conCapas = { chart: 'ANALYSIS' as const, graph: ARMADO, omittedLayers: ['EVENTS' as const, 'PLAN_BANDS' as const], period: P, note: 'a' };
  assert.equal(GraficosAdjuntosSchema.safeParse([conCapas]).success, true);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ ...conCapas, omittedLayers: ['OTRA'] }]).success, false);
  assert.equal(GraficosAdjuntosSchema.safeParse([{ ...conCapas, omittedLayers: [] }]).success, false);
  assert.deepEqual(problemasDeLosGraficos([conCapas], 'NUTRICION'), []);
  assert.deepEqual(graficosParaGuardar([conCapas])[0]!.omittedLayers, ['PLAN_BANDS', 'EVENTS'], 'en el orden de siempre');
  // Solo un armado: ni un sugerido ni uno de la tarjeta las llevan.
  assert.deepEqual(problemasDeLosGraficos([{ ...conCapas, graph: FUERZA }], 'ENTRENAMIENTO'), [{ code: 'REVIEW_CHART_GRAPH_NOT_ALLOWED', path: 'attachedCharts[0].omittedLayers' }]);
  assert.deepEqual(problemasDeLosGraficos([{ chart: 'NUTRITION_WEEK_BY_WEEK', omittedLayers: ['EVENTS'], period: P, note: 'a' }], 'NUTRICION'), [{ code: 'REVIEW_CHART_GRAPH_NOT_ALLOWED', path: 'attachedCharts[0].omittedLayers' }]);
  // Las capas no cambian qué gráfico es: con y sin ellas, el mismo.
  assert.equal(claveDelGraficoAdjunto(conCapas), claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: ARMADO }));
});