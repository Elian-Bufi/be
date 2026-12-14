/**
 * DL-236 · el informe de revisión (`informe-de-revision.ts`): la validación (lo que falta para registrar, con su ruta, y lo
 * que no tiene sentido ni en el borrador), las letras de las señales en todo el informe, el tramo sobre los gráficos
 * alineados (un solo recuadro), la evidencia examinada que reemplaza las casillas, lo que lee la APK anterior, la dirección
 * del progreso del recap y el acceso que pide cada gráfico.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accesoDelGrafico, graficoVisible } from './acceso-del-informe';
import { CAPACIDAD_INFORME_DE_REVISION, CAPACIDADES_CONOCIDAS, capacidadesDeclaradas } from './compatibilidad-de-clientes';
import {
  claveDelGraficoDelInforme,
  instantaneaDelInforme,
  InstantaneaDeLosGraficosSchema,
  LIMITES_DE_LA_INSTANTANEA,
  LoIndicadoDeLaSerieSchema,
  loIndicadoEnElPeriodo,
  puntosDeLaSerie,
  SerieDeLaInstantaneaSchema,
  ValoresDeLaSerieSchema,
  valoresDeLosPuntos,
} from './contratos-informe-de-revision';
import {
  AVISO_DEL_INFORME_PARA_LA_APP_ANTERIOR,
  bandasSobreLosGraficos,
  conLetras,
  direccionDeLaConstancia,
  direccionDelCambio,
  esUnLogro,
  evidenciaExaminada,
  graficosDelInformeComoAdjuntos,
  hallazgosDeLaInterpretacion,
  informeComoTexto,
  informeParaGuardar,
  InformeDeRevisionSchema,
  letraDeLaSenal,
  problemasDelInforme,
  RECAP_POR_DEFECTO,
  type Hallazgo,
  type InformeDeRevision,
} from './informe-de-revision';
import { mejoresSeriesPorSesion, progresoDeFuerza } from './progreso-del-informe';

const ENERGIA = { kind: 'SUGGESTED' as const, chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null };
const PROTEINA = { kind: 'CUSTOM' as const, title: 'Proteína', series: [{ metricId: 'nutricion.proteinas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' as const };
const PESO = { kind: 'CUSTOM' as const, title: 'Peso', series: [{ metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' as const };
const SESIONES = { kind: 'CUSTOM' as const, title: 'Sesiones', series: [{ metricId: 'entrenamiento.series-registradas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' as const };
const PERIODO = { start: '2026-11-27', end: '2026-12-07' };
const TOMA_A = '11111111-1111-4111-8111-111111111111';
const TOMA_B = '22222222-2222-4222-8222-222222222222';

/** El ejemplo de la maqueta (Carolina, Nutrición): gráficos alineados con un tramo, la figura con un punto y las fotos. */
const ALINEADOS: Hallazgo = {
  title: 'Del 1 al 4 de diciembre, los registros se cortaron',
  explanation: 'En el tramo A, del 1 al 4 de diciembre, registraste solo 2 de los 4 días. No los contamos como cero.',
  evidence: { kind: 'CHARTS', charts: [ENERGIA, PROTEINA, PESO], period: PERIODO },
  signals: [{ kind: 'RANGE', start: '2026-12-01', end: '2026-12-04', label: 'Semana de exámenes' }],
};
const FIGURA: Hallazgo = {
  title: 'Tu cintura bajó 1,8 cm, en la dirección de tu objetivo',
  explanation: 'Bajaron la cintura (B) y los pliegues, y el brazo se mantuvo igual.',
  evidence: { kind: 'FIGURE', currentTakeId: TOMA_A, comparedTakeId: TOMA_B, measures: ['perimetro-cintura', 'suma-6-pliegues-isak'] },
  signals: [{ kind: 'POINT', at: { kind: 'TAKE', takeId: TOMA_A }, siteKey: 'perimetro-cintura', label: null }],
};
const FOTOS: Hallazgo = {
  title: 'También se nota en la foto de frente',
  explanation: 'Con la misma pose y la misma distancia, la diferencia en la cintura también se ve.',
  evidence: { kind: 'PHOTOS', pose: 'FRONT', checkAId: '33333333-3333-4333-8333-333333333333', checkBId: '44444444-4444-4444-8444-444444444444', mode: 'CURTAIN' },
  signals: [],
};
const INFORME: InformeDeRevision = { findings: [ALINEADOS, FIGURA, FOTOS], recap: RECAP_POR_DEFECTO };

test('DL-236 · el informe de la maqueta pasa el esquema y está completo para registrar', () => {
  assert.equal(InformeDeRevisionSchema.safeParse(INFORME).success, true);
  assert.deepEqual(problemasDelInforme(INFORME, 'REGISTRO', { area: 'NUTRITION' }), []);
  // El recap, de entrada, sin fotos, sin medidas y sin progreso (CA-06).
  assert.deepEqual(RECAP_POR_DEFECTO, { format: 'STORY_9_16', items: [], includePhotos: false, includeMeasures: false, progress: { physical: null, strength: null, consistency: null } });
});

test('DL-236 · el esquema: de 1 a 6 hallazgos, título hasta 90, explicación hasta 1.200, hasta 3 gráficos y 3 señales', () => {
  const muchos = { findings: Array.from({ length: 7 }, () => ALINEADOS) };
  assert.equal(InformeDeRevisionSchema.safeParse(muchos).success, false);
  assert.equal(InformeDeRevisionSchema.safeParse({ findings: [{ ...ALINEADOS, title: 'x'.repeat(91) }] }).success, false);
  assert.equal(InformeDeRevisionSchema.safeParse({ findings: [{ ...ALINEADOS, explanation: 'x'.repeat(1201) }] }).success, false);
  assert.equal(InformeDeRevisionSchema.safeParse({ findings: [{ ...ALINEADOS, evidence: { kind: 'CHARTS', charts: [ENERGIA, PROTEINA, PESO, SESIONES], period: PERIODO } }] }).success, false);
  assert.equal(InformeDeRevisionSchema.safeParse({ findings: [{ ...ALINEADOS, signals: Array.from({ length: 4 }, () => ALINEADOS.signals[0]) }] }).success, false);
  assert.equal(InformeDeRevisionSchema.safeParse({ findings: [{ ...ALINEADOS, signals: [{ kind: 'RANGE', start: '2026-12-01', end: '2026-12-02', label: 'x'.repeat(41) }] }] }).success, false);
});

test('DL-236 · CA-03: sin explicación no se registra, y lo dice con la ruta; el borrador lo acepta', () => {
  const sin = { findings: [ALINEADOS, FIGURA, { ...FOTOS, explanation: '  ' }] };
  assert.deepEqual(problemasDelInforme(sin, 'REGISTRO'), [{ code: 'REPORT_FINDING_EXPLANATION_REQUIRED', path: 'report.findings[2].explanation' }]);
  assert.deepEqual(problemasDelInforme(sin, 'BORRADOR'), []);
  assert.deepEqual(problemasDelInforme({ findings: [] }, 'REGISTRO'), [{ code: 'REPORT_FINDINGS_REQUIRED', path: 'report.findings' }]);
  const vacio = { title: '', explanation: '', evidence: null, signals: [] };
  assert.deepEqual(
    problemasDelInforme({ findings: [vacio] }, 'REGISTRO').map((p) => p.code),
    ['REPORT_FINDING_TITLE_REQUIRED', 'REPORT_FINDING_EXPLANATION_REQUIRED', 'REPORT_FINDING_EVIDENCE_REQUIRED'],
  );
  assert.deepEqual(problemasDelInforme({ findings: [vacio] }, 'BORRADOR'), []);
});

test('DL-236 · las señales: dentro del período, en la figura sobre una toma y un sitio elegido, en las fotos ninguna', () => {
  const fuera = { ...ALINEADOS, signals: [{ kind: 'RANGE' as const, start: '2026-11-20', end: '2026-11-28', label: null }] };
  assert.deepEqual(problemasDelInforme({ findings: [fuera] }, 'BORRADOR'), [{ code: 'REPORT_SIGNAL_OUTSIDE_PERIOD', path: 'report.findings[0].signals[0]' }]);
  const alReves = { ...ALINEADOS, signals: [{ kind: 'RANGE' as const, start: '2026-12-04', end: '2026-12-01', label: null }] };
  assert.equal(problemasDelInforme({ findings: [alReves] }, 'BORRADOR')[0]?.code, 'REPORT_SIGNAL_DATE_INVALID');
  const tomaEnGraficos = { ...ALINEADOS, signals: [{ kind: 'POINT' as const, at: { kind: 'TAKE' as const, takeId: TOMA_A }, siteKey: null, label: null }] };
  assert.deepEqual(problemasDelInforme({ findings: [tomaEnGraficos] }, 'BORRADOR'), [{ code: 'REPORT_SIGNAL_NOT_ALLOWED', path: 'report.findings[0].signals[0].at' }]);
  const sinSitio = { ...FIGURA, signals: [{ kind: 'POINT' as const, at: { kind: 'TAKE' as const, takeId: TOMA_A }, siteKey: null, label: null }] };
  assert.deepEqual(problemasDelInforme({ findings: [sinSitio] }, 'BORRADOR'), [{ code: 'REPORT_SIGNAL_SITE_REQUIRED', path: 'report.findings[0].signals[0].siteKey' }]);
  const otroSitio = { ...FIGURA, signals: [{ kind: 'POINT' as const, at: { kind: 'TAKE' as const, takeId: TOMA_A }, siteKey: 'perimetro-cadera', label: null }] };
  assert.equal(problemasDelInforme({ findings: [otroSitio] }, 'BORRADOR')[0]?.code, 'REPORT_SIGNAL_SITE_UNKNOWN');
  const tramoEnLaFigura = { ...FIGURA, signals: [{ kind: 'RANGE' as const, start: '2026-12-01', end: '2026-12-02', label: null }] };
  assert.equal(problemasDelInforme({ findings: [tramoEnLaFigura] }, 'BORRADOR')[0]?.code, 'REPORT_SIGNAL_NOT_ALLOWED');
  const enLasFotos = { ...FOTOS, signals: [{ kind: 'POINT' as const, at: { kind: 'DAY' as const, date: '2026-12-01' }, siteKey: null, label: null }] };
  assert.equal(problemasDelInforme({ findings: [enLasFotos] }, 'BORRADOR')[0]?.code, 'REPORT_SIGNAL_NOT_ALLOWED');
  // Lo que tampoco tiene sentido: el mismo gráfico dos veces, la misma toma dos veces, el mismo chequeo dos veces.
  assert.equal(problemasDelInforme({ findings: [{ ...ALINEADOS, evidence: { kind: 'CHARTS', charts: [ENERGIA, ENERGIA], period: PERIODO } }] }, 'BORRADOR')[0]?.code, 'REPORT_CHART_DUPLICATED');
  assert.equal(problemasDelInforme({ findings: [{ ...FIGURA, evidence: { ...FIGURA.evidence!, comparedTakeId: TOMA_A } as Hallazgo['evidence'] }] }, 'BORRADOR')[0]?.code, 'REPORT_TAKES_MUST_DIFFER');
  assert.equal(problemasDelInforme({ findings: [{ ...ALINEADOS, evidence: { kind: 'CHARTS', charts: [{ ...ENERGIA, chartId: 'nutricion.no-existe' }], period: PERIODO } }] }, 'BORRADOR')[0]?.code, 'REPORT_CHART_UNKNOWN');
});

test('DL-236 · las letras las pone BE, en orden en todo el informe, aunque el cliente mande otras', () => {
  assert.deepEqual([0, 1, 2, 17].map(letraDeLaSenal), ['A', 'B', 'C', 'R']);
  const conOtra = { ...ALINEADOS, signals: [{ ...ALINEADOS.signals[0]!, letter: 'Z' }, { kind: 'POINT' as const, at: { kind: 'DAY' as const, date: '2026-12-05' }, siteKey: null, label: '  ' }] };
  const h = conLetras([conOtra, FIGURA]);
  assert.deepEqual(h.map((x) => x.signals.map((s) => s.letter)), [['A', 'B'], ['C']]);
  // El nombre vacío es «sin nombre» (`null`); reordenar los hallazgos cambia las letras.
  assert.equal(h[0]!.signals[1]!.label, null);
  assert.deepEqual(conLetras([FIGURA, conOtra]).map((x) => x.signals.map((s) => s.letter)), [['A'], ['B', 'C']]);
  // Lo que se guarda no lleva la letra: la pone la lectura.
  assert.equal('letter' in informeParaGuardar({ findings: [conOtra] }).findings[0]!.signals[0]!, false);
});

test('DL-236 · CA-02: un tramo sobre tres gráficos alineados es un solo recuadro, de las mismas fechas, sobre los tres', () => {
  const bandas = bandasSobreLosGraficos(ALINEADOS, ALINEADOS.signals[0]!);
  assert.deepEqual(bandas, [0, 1, 2].map((chartIndex) => ({ chartIndex, start: '2026-12-01', end: '2026-12-04' })));
  // Un punto en un día, el mismo día en los tres; en la figura, ninguna banda.
  assert.deepEqual(bandasSobreLosGraficos(ALINEADOS, { kind: 'POINT', at: { kind: 'DAY', date: '2026-12-02' }, siteKey: null, label: null }).map((b) => [b.start, b.end]), [['2026-12-02', '2026-12-02'], ['2026-12-02', '2026-12-02'], ['2026-12-02', '2026-12-02']]);
  assert.deepEqual(bandasSobreLosGraficos(FIGURA, FIGURA.signals[0]!), []);
});

test('DL-236 · RF-INF-14: la evidencia examinada es lo adjuntado y lo señalado; reemplaza las casillas', () => {
  const e = evidenciaExaminada(INFORME);
  assert.deepEqual(e.map((x) => [x.kind, x.finding]), [
    ['CHART', 1], ['CHART', 1], ['CHART', 1], ['SIGNAL', 1],
    ['TAKE', 2], ['TAKE', 2], ['SIGNAL', 2],
    ['PHOTO_CHECK', 3], ['PHOTO_CHECK', 3],
  ]);
  assert.deepEqual(e.filter((x) => x.kind === 'SIGNAL').map((x) => (x.kind === 'SIGNAL' ? x.letter : '')), ['A', 'B']);
});

test('DL-236 · CA-08: la APK anterior lee los hallazgos en la interpretación y los gráficos sin las señales, con el aviso', () => {
  const texto = informeComoTexto(INFORME);
  assert.ok(texto.startsWith('1. Del 1 al 4 de diciembre, los registros se cortaron\nEn el tramo A'));
  assert.ok(texto.includes('\n\n3. También se nota en la foto de frente\n'));
  const adjuntos = graficosDelInformeComoAdjuntos(INFORME);
  assert.equal(adjuntos.length, 3);
  assert.deepEqual(adjuntos[0], { chart: 'ANALYSIS', graph: ENERGIA, period: PERIODO, note: 'Hallazgo 1: Del 1 al 4 de diciembre, los registros se cortaron' });
  assert.ok(adjuntos.every((g) => !('signals' in g)));
  assert.match(AVISO_DEL_INFORME_PARA_LA_APP_ANTERIOR, /Actualizá la app/);
  // Con seis hallazgos de tres gráficos, hasta ocho (el esquema de la APK 0.37).
  assert.equal(graficosDelInformeComoAdjuntos({ findings: Array.from({ length: 6 }, () => ALINEADOS) }).length, 8);
});

test('DL-245 · la lista de revisiones lee los hallazgos de la interpretación, con el título aparte de la explicación', () => {
  const h = hallazgosDeLaInterpretacion(informeComoTexto(INFORME), 3);
  assert.deepEqual(h?.map((x) => [x.numero, x.titulo]), [
    [1, 'Del 1 al 4 de diciembre, los registros se cortaron'],
    [2, 'Tu cintura bajó 1,8 cm, en la dirección de tu objetivo'],
    [3, 'También se nota en la foto de frente'],
  ]);
  assert.equal(h?.[0]?.explicacion, ALINEADOS.explanation);
  // Una explicación con dos párrafos, y uno que empieza con un número: sigue siendo del mismo hallazgo.
  const conParrafos = { findings: [{ ...ALINEADOS, explanation: 'Primero.\n\n2. No es otro hallazgo.' }, FIGURA], recap: RECAP_POR_DEFECTO };
  const p = hallazgosDeLaInterpretacion(informeComoTexto(conParrafos), 2);
  assert.equal(p?.[0]?.explicacion, 'Primero.\n\n2. No es otro hallazgo.');
  assert.equal(p?.[1]?.titulo, FIGURA.title);
  assert.equal(p?.[1]?.explicacion, FIGURA.explanation);
  // Si no se puede partir sin dudas, no se parte a medias: el texto como está.
  const dudoso = { findings: [{ ...ALINEADOS, explanation: 'Antes.\n\n1. Desayuno' }, FIGURA], recap: RECAP_POR_DEFECTO };
  assert.equal(hallazgosDeLaInterpretacion(informeComoTexto(dudoso), 2), null);
  // Otra forma (una interpretación escrita a mano, o con otra cantidad de hallazgos): se muestra como está.
  assert.equal(hallazgosDeLaInterpretacion('Registró comidas 27 de los 31 días.', 1), null);
  assert.equal(hallazgosDeLaInterpretacion(informeComoTexto(INFORME), 4), null);
  assert.equal(hallazgosDeLaInterpretacion(informeComoTexto(INFORME), 0), null);
});

test('DL-236 · la capacidad review-report-1 se declara como las demás', () => {
  assert.equal(CAPACIDAD_INFORME_DE_REVISION, 'review-report-1');
  assert.ok((CAPACIDADES_CONOCIDAS as readonly string[]).includes('review-report-1'));
  assert.ok(capacidadesDeclaradas('review-charts-2, review-report-1').has('review-report-1'));
});

test('DL-236 · RD-05: el progreso se lee contra lo que se busca, y solo lo que va a favor es un logro', () => {
  assert.equal(direccionDelCambio(76, 74.2, 'DECREASE'), 'TOWARD_GOAL');
  assert.equal(direccionDelCambio(76, 77, 'DECREASE'), 'AWAY_FROM_GOAL');
  assert.equal(direccionDelCambio(27.1, 27.1, 'INCREASE'), 'NO_CHANGE');
  assert.equal(direccionDelCambio(27.1, 27.3, 'MAINTAIN'), 'TOWARD_GOAL', 'dentro del 1 %');
  assert.equal(direccionDelCambio(27.1, 28, 'MAINTAIN'), 'AWAY_FROM_GOAL');
  assert.equal(direccionDelCambio(null, 74.2, 'DECREASE'), 'UNKNOWN');
  assert.equal(esUnLogro('TOWARD_GOAL'), true);
  assert.equal(esUnLogro('NO_CHANGE'), false);
  // La constancia, con su base: completa es un logro; sin base, nunca.
  assert.equal(direccionDeLaConstancia({ count: 4, base: 4 }, null), 'TOWARD_GOAL');
  assert.equal(direccionDeLaConstancia({ count: 5, base: 11 }, { count: 3, base: 11 }), 'TOWARD_GOAL');
  assert.equal(direccionDeLaConstancia({ count: 5, base: 11 }, { count: 8, base: 11 }), 'AWAY_FROM_GOAL');
  assert.equal(direccionDeLaConstancia({ count: 0, base: 0 }, null), 'UNKNOWN');
  // El recap: la fuerza y las sesiones de la agenda son de Entrenamiento.
  const conFuerza = { ...INFORME, recap: { ...RECAP_POR_DEFECTO, progress: { physical: null, strength: { metric: 'LOAD' as const, exercises: [TOMA_A] }, consistency: { unit: 'SESSIONS' as const } } } };
  assert.deepEqual(problemasDelInforme(conFuerza, 'REGISTRO', { area: 'NUTRITION' }).map((p) => p.path), ['report.recap.progress.strength', 'report.recap.progress.consistency.unit']);
  assert.deepEqual(problemasDelInforme(conFuerza, 'REGISTRO', { area: 'TRAINING' }), []);
  const recapMalo = { ...INFORME, recap: { ...RECAP_POR_DEFECTO, items: [{ finding: 4, phrase: null }, { finding: 1, phrase: 'Corto' }, { finding: 1, phrase: null }] } };
  assert.deepEqual(problemasDelInforme(recapMalo, 'BORRADOR').map((p) => p.code), ['REPORT_RECAP_FINDING_UNKNOWN', 'REPORT_RECAP_FINDING_DUPLICATED']);
});

test('DL-236 · la fuerza del recap: la mejor serie de la primera sesión frente a la de la última', () => {
  const serie = (date: string, load: number, repetitions: number | null) => ({ date, load, unit: 'kg' as const, repetitions, estimated1rm: null });
  const x = progresoDeFuerza([serie('2026-11-28', 60, 8), serie('2026-12-02', 62.5, 8), serie('2026-12-05', 65, 6)], 'LOAD');
  assert.deepEqual([x.first?.load, x.last?.load, x.difference, x.direction], [60, 65, 5, 'TOWARD_GOAL']);
  assert.equal(progresoDeFuerza([serie('2026-11-28', 60, 8)], 'LOAD').direction, 'UNKNOWN', 'con una sola sesión no hay con qué comparar');
  assert.equal(progresoDeFuerza([serie('2026-11-28', 60, 8), serie('2026-12-05', 55, 8)], 'LOAD').direction, 'AWAY_FROM_GOAL');
  assert.deepEqual(mejoresSeriesPorSesion([], TOMA_A), []);
});

test('DL-236 · RN-INF-04: cada gráfico pide sus alcances (y los hábitos, si dibuja el registro diario)', () => {
  assert.deepEqual(accesoDelGrafico(PROTEINA), { alcances: ['NUTRICION'], habitos: false });
  assert.deepEqual(accesoDelGrafico(PESO).alcances, ['ANTROPOMETRIA']);
  const pasos = { kind: 'CUSTOM' as const, title: 'Pasos', series: [{ metricId: 'registro-diario.pasos', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' as const };
  assert.equal(accesoDelGrafico(pasos).habitos, true);
  assert.equal(graficoVisible(accesoDelGrafico(PROTEINA), new Set(['NUTRICION']), false), true);
  assert.equal(graficoVisible(accesoDelGrafico(SESIONES), new Set(['NUTRICION']), false), false, 'Entrenamiento ya no se puede ver');
  assert.equal(graficoVisible(accesoDelGrafico(pasos), new Set(['NUTRICION']), false), false, 'sin los hábitos');
});

test('DL-240 · la serie de la instantánea en texto: un lugar por día, los días sin dato y los que no trae, y sus topes', () => {
  const periodo = { start: '2026-12-01', end: '2026-12-05' };
  const valores = valoresDeLosPuntos([['2026-12-01', 1800], ['2026-12-02', 1650.12345], ['2026-12-04', null], ['2026-11-30', 9], ['2026-12-09', 9]], periodo);
  assert.equal(valores, '1800;1650.123;;n', 'los de afuera no van; tres decimales; el último vacío no se escribe');
  assert.ok(ValoresDeLaSerieSchema.safeParse(valores).success);
  assert.deepEqual(puntosDeLaSerie(valores, periodo), [['2026-12-01', 1800], ['2026-12-02', 1650.123], ['2026-12-04', null]]);
  // Lo que pasa del período no se lee, y un texto mal formado no se acepta.
  assert.deepEqual(puntosDeLaSerie('1;2;3', { start: '2026-12-01', end: '2026-12-02' }), [['2026-12-01', 1], ['2026-12-02', 2]]);
  for (const malo of ['1,5', 'x', '1;;-', ';;1e5']) assert.equal(ValoresDeLaSerieSchema.safeParse(malo).success, false, malo);
  // Más de 800 días con números largos: se corta por el final, sin pasar el tope ni partir un número.
  const anio = { start: '2025-01-01', end: '2027-06-30' };
  const largos = Array.from({ length: 900 }, (_, n) => [new Date(Date.UTC(2025, 0, 1 + n)).toISOString().slice(0, 10), -123456.789] as const);
  const cortado = valoresDeLosPuntos(largos, anio);
  assert.ok(cortado.length <= LIMITES_DE_LA_INSTANTANEA.caracteresPorSerie);
  assert.ok(cortado.length > LIMITES_DE_LA_INSTANTANEA.caracteresPorSerie - 12, 'llena lo que puede');
  assert.ok(cortado.split(';').every((v) => v === '-123456.789'));
});

test('DL-244 · lo indicado de la instantánea: opcional, recortado al período del gráfico y con su tope', () => {
  const periodo = { start: '2026-12-01', end: '2026-12-14' };
  const grafico = { kind: 'SUGGESTED' as const, chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null };
  const informe = InformeDeRevisionSchema.parse({ findings: [{ title: 'Uno', explanation: 'En A.', evidence: { kind: 'CHARTS', charts: [grafico], period: periodo }, signals: [] }], recap: RECAP_POR_DEFECTO });
  const key = claveDelGraficoDelInforme(grafico);
  const objetivo = {
    kind: 'TARGET' as const,
    steps: [
      { start: '2026-11-20', end: '2026-12-05', low: 2100, high: 2100, label: 'Objetivo · 2.100 kcal' },
      { start: '2026-12-06', end: '2026-12-31', low: 1950, high: 1950, label: 'Objetivo · 1.950 kcal' },
      { start: '2027-01-01', end: '2027-01-31', low: 1800, high: 1800, label: 'Afuera' },
      { start: '2026-12-03', end: '2026-12-04', low: 9, high: 3, label: 'Al revés' },
    ],
  };
  const serie = { metricId: 'nutricion.energia', label: 'Calorías registradas', unit: 'kcal', values: '1800;n;2313' };
  const guardada = instantaneaDelInforme(informe, InstantaneaDeLosGraficosSchema.parse({ dataAsOf: '2026-12-14', charts: [{ key, title: 'Energía', period: periodo, series: [{ ...serie, indicated: objetivo }] }] }));
  assert.deepEqual(guardada?.charts[0]?.series[0]?.indicated, {
    kind: 'TARGET',
    steps: [
      { start: '2026-12-01', end: '2026-12-05', low: 2100, high: 2100, label: 'Objetivo · 2.100 kcal' },
      { start: '2026-12-06', end: '2026-12-14', low: 1950, high: 1950, label: 'Objetivo · 1.950 kcal' },
    ],
  });
  // Una instantánea de antes, sin lo indicado, sigue valiendo igual; y una que solo traía tramos de afuera queda sin él.
  const sinNada = instantaneaDelInforme(informe, { dataAsOf: '2026-12-14', charts: [{ key, title: 'Energía', period: periodo, series: [serie] }] });
  assert.equal('indicated' in (sinNada?.charts[0]?.series[0] ?? {}), false);
  assert.equal(loIndicadoEnElPeriodo({ kind: 'RANGE', steps: [{ start: '2027-01-01', end: '2027-01-02', low: 8, high: 10, label: 'Indicado 8 a 10 rep' }] }, periodo), undefined);
  // El tope: tramos y rótulo.
  const muchos = { kind: 'RANGE' as const, steps: Array.from({ length: LIMITES_DE_LA_INSTANTANEA.tramosDeLoIndicado + 1 }, () => ({ start: '2026-12-01', end: '2026-12-02', low: 8, high: 10, label: 'x' })) };
  assert.equal(LoIndicadoDeLaSerieSchema.safeParse(muchos).success, false);
  assert.equal(LoIndicadoDeLaSerieSchema.safeParse({ kind: 'RANGE', steps: [{ start: '2026-12-01', end: '2026-12-02', low: 8, high: 10, label: 'x'.repeat(121) }] }).success, false);
  assert.equal(SerieDeLaInstantaneaSchema.safeParse({ ...serie, indicated: { kind: 'OTRO', steps: [] } }).success, false);
});