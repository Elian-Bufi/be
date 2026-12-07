/**
 * DL-220 · los gráficos de la Vista general adjuntos a una revisión, contra PostgreSQL real (API-NUT-18/19 y API-TRN-22/23):
 * - hasta ocho (desde el pedido del 2026-12-04; antes, tres), cada uno con su gráfico, su período y su nota; se guardan con
 *   la revisión, en su orden, y vuelven al leerla, también a la persona (REV-A: sin notas ocultas);
 * - también los de Analizar (`chart: 'ANALYSIS'` con `graph`): un sugerido del registro con su ejercicio, o uno armado;
 * - una revisión sin gráficos responde como siempre: sin el campo;
 * - lo que no pasa es un 422 con la ruta de cada problema: un gráfico de otra área, una nota vacía, un período al revés,
 *   el mismo gráfico dos veces, más de ocho, uno de Analizar sin `graph`, uno fuera del registro o de la otra área; y no
 *   se registra nada;
 * - DL-227: la persona, con la APK nueva (`review-charts-2`), recibe todo, en la lectura y en la lista; con la anterior, lo
 *   que entiende. Una revisión de ocho, leída con el esquema congelado de la APK 0.37 (`fixtures/revisiones-de-la-apk-0.37.json`,
 *   un extracto de `scripts/congelar-lo-que-lee-la-apk.mjs be-apk-0.37.0-candidata.1`), pasa.
 */
import type { INestApplication } from '@nestjs/common';
import { RevisionDeEntrenamientoResponseSchema, RevisionResponseSchema } from '@be/domain';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from './soporte';
import { appDePrueba, conSesion } from './soporte-api';
import { circuitoConPlanDeEntrenamientoActivo } from './soporte-entrenamiento';
import { circuitoConPlanActivo, cuerpoDeRevision, registrarComida } from './soporte-nutricion';

let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
});

const SEMANA = { start: '2026-09-07', end: '2026-12-03' };

// Lo que lee la APK 0.37 en sus revisiones: el esquema de cada respuesta y las cabeceras con que pide.
const APK_037 = JSON.parse(readFileSync(join(RAIZ, 'test', 'integration', 'fixtures', 'revisiones-de-la-apk-0.37.json'), 'utf8')) as {
  readonly cabeceras: Readonly<Record<string, string>>;
  readonly lecturas: Readonly<Record<string, { readonly respuesta: unknown }>>;
};
const { fromJSONSchema } = require(require.resolve('zod', { paths: [join(RAIZ, 'packages', 'domain')] })) as { fromJSONSchema: (esquema: unknown) => { safeParse: (x: unknown) => { success: boolean; error?: unknown } } };
const comoLaApk037 = (operacion: string, cuerpo: unknown) => fromJSONSchema(APK_037.lecturas[operacion]!.respuesta).safeParse(cuerpo);

// Ocho de cada área, también de Analizar: un sugerido, un cruce (va en las dos) y un armado.
const DE_ANALIZAR_NUT = [
  { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null }, period: SEMANA, note: 'Las kcal de cada día.' },
  { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'cruce.energia-y-peso', exercise: null, bodyMetric: null }, period: SEMANA, note: 'Un cruce va en las dos áreas.' },
  { chart: 'ANALYSIS', graph: { kind: 'CUSTOM', title: 'Proteínas y peso', series: [{ metricId: 'nutricion.proteinas', exerciseKey: null, setIndex: null, unit: null }, { metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' }, omittedLayers: ['PLAN_BANDS', 'EVENTS'], period: SEMANA, note: 'Armado, sin las bandas ni los eventos.' },
];
const OCHO_DE_NUTRICION = [
  ...DE_ANALIZAR_NUT,
  { chart: 'NUTRITION_WEEK_BY_WEEK', period: SEMANA, note: 'Uno.' },
  { chart: 'NUTRITION_MACRO_SHARE', period: SEMANA, note: 'Dos.' },
  { chart: 'NUTRITION_MACROS_PER_DAY', period: SEMANA, note: 'Tres.' },
  { chart: 'NUTRITION_DAY_BY_DAY', period: SEMANA, note: 'Cuatro.' },
  { chart: 'NUTRITION_WEIGHT', period: SEMANA, note: 'Cinco.' },
];
const OCHO_DE_ENTRENAMIENTO = [
  { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'FIXED', exerciseKey: 'e:0b5a7c1e-2f3d-4e5f-8a9b-0c1d2e3f4a5b', unit: 'kg', setIndex: null }, bodyMetric: null }, period: SEMANA, note: 'La sentadilla sube.' },
  { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'cruce.energia-y-peso', exercise: null, bodyMetric: null }, period: SEMANA, note: 'Un cruce va en las dos áreas.' },
  { chart: 'ANALYSIS', graph: { kind: 'CUSTOM', title: 'Carga y series', series: [{ metricId: 'entrenamiento.series-registradas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' }, period: SEMANA, note: 'Armado.' },
  { chart: 'TRAINING_WEEK_BY_WEEK', period: SEMANA, note: 'Uno.' },
  { chart: 'TRAINING_SETS_BY_ZONE', period: SEMANA, note: 'Dos.' },
  { chart: 'TRAINING_STRENGTH', period: SEMANA, note: 'Tres.' },
  { chart: 'TRAINING_AGENDA', period: SEMANA, note: 'Cuatro.' },
  { chart: 'TRAINING_SETS_BY_MUSCLE', period: SEMANA, note: 'Cinco.' },
];
/** Lo que entiende la APK anterior: sin los de Analizar, hasta tres. */
const loQueEntiende = (graficos: readonly { chart: string }[]) => graficos.filter((g) => g.chart !== 'ANALYSIS').slice(0, 3);

describe('DL-220 · gráficos adjuntos a la revisión', () => {
  it('Nutrición: se guardan con su período y su nota, vuelven al leerla (también a la persona) y sin gráficos no hay campo', async () => {
    const c = await circuitoConPlanActivo(app, 'graf-nut');
    const reg = await registrarComida(app, c.ase, c.planId, c.dia).expect(201);
    const evidencia = [{ type: 'EXECUTION', id: reg.body.data.executionId as string }];
    const pro = conSesion(app, c.pro.token);
    const graficos = [
      { chart: 'NUTRITION_WEEK_BY_WEEK', period: SEMANA, note: '  Acá vemos que los fines de semana bajan los registros.  ' },
      { chart: 'NUTRITION_MACRO_SHARE', period: SEMANA, note: 'Las proteínas quedan por debajo del objetivo.' },
    ];
    const r = RevisionResponseSchema.parse((await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: graficos }).expect(201)).body).data;
    expect(r.attachedCharts).toEqual([
      { chart: 'NUTRITION_WEEK_BY_WEEK', period: SEMANA, note: 'Acá vemos que los fines de semana bajan los registros.' },
      { chart: 'NUTRITION_MACRO_SHARE', period: SEMANA, note: 'Las proteínas quedan por debajo del objetivo.' },
    ]);
    // El profesional la vuelve a leer igual; la persona también (REV-A: completa, sin notas ocultas).
    expect(RevisionResponseSchema.parse((await pro.get(`/api/v1/nutrition/reviews/${r.reviewId}`).expect(200)).body).data.attachedCharts).toEqual(r.attachedCharts);
    expect(RevisionResponseSchema.parse((await conSesion(app, c.ase.token).get(`/api/v1/me/nutrition/reviews/${r.reviewId}`).expect(200)).body).data.attachedCharts).toEqual(r.attachedCharts);

    // Sin gráficos: la revisión de siempre, sin el campo.
    const sin = (await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'MAINTAIN', { nextReviewAt: '2030-01-01' })).expect(201)).body.data;
    expect('attachedCharts' in sin).toBe(false);
  });

  it('Nutrición: lo que no pasa es un 422 con la ruta de cada problema, y no se registra nada', async () => {
    const c = await circuitoConPlanActivo(app, 'graf-nut-mal');
    const reg = await registrarComida(app, c.ase, c.planId, c.dia).expect(201);
    const evidencia = [{ type: 'EXECUTION', id: reg.body.data.executionId as string }];
    const pro = conSesion(app, c.pro.token);
    const enviar = (attachedCharts: unknown) => pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send({ ...cuerpoDeRevision(evidencia, 'MAINTAIN', { nextReviewAt: '2030-01-01' }), attachedCharts });
    const mal = await enviar([
      { chart: 'TRAINING_WEEK_BY_WEEK', period: SEMANA, note: 'De otra área.' },
      { chart: 'NUTRITION_MACROS_PER_DAY', period: { start: '2026-12-03', end: '2026-09-07' }, note: '   ' },
      { chart: 'NUTRITION_MACROS_PER_DAY', period: SEMANA, note: 'Repetido.' },
    ]).expect(422);
    expect(mal.body.error.code).toBe('VALIDATION_FAILED');
    expect(mal.body.error.details.issues).toEqual([
      { code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[0].chart' },
      { code: 'REVIEW_CHART_PERIOD_INVALID', path: 'attachedCharts[1].period' },
      { code: 'REVIEW_CHART_NOTE_REQUIRED', path: 'attachedCharts[1].note' },
      { code: 'REVIEW_CHART_DUPLICATED', path: 'attachedCharts[2].chart' },
    ]);
    // Más de ocho, o un gráfico que no existe: el esquema lo frena antes (400).
    const nueve = Array.from({ length: 9 }, () => ({ chart: 'NUTRITION_WEEK_BY_WEEK', period: SEMANA, note: 'x' }));
    expect((await enviar(nueve)).status).toBe(400);
    // Uno de Analizar sin lo que lo define, o un sugerido de Entrenamiento en una revisión de Nutrición: 422 con su ruta.
    const deAnalizar = await enviar([
      { chart: 'ANALYSIS', period: SEMANA, note: 'Sin cuál.' },
      { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'MOST_RECORDED', rank: 1 }, bodyMetric: null }, period: SEMANA, note: 'De otra área.' },
    ]).expect(422);
    expect(deAnalizar.body.error.details.issues).toEqual([
      { code: 'REVIEW_CHART_GRAPH_REQUIRED', path: 'attachedCharts[0].graph' },
      { code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[1].graph.chartId' },
    ]);
    // Revisión de #376: el registro y el catálogo los valida el servidor, no solo la forma; y el área de un armado.
    const fueraDelRegistro = await enviar([
      { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'nutricion.no-esta-en-el-registro', exercise: null, bodyMetric: null }, period: SEMANA, note: 'x' },
      { chart: 'ANALYSIS', graph: { kind: 'CUSTOM', title: 'Una serie que no existe', series: [{ metricId: 'nutricion.no-existe', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' }, period: SEMANA, note: 'x' },
      { chart: 'ANALYSIS', graph: { kind: 'CUSTOM', title: 'De Entrenamiento', series: [{ metricId: 'entrenamiento.series-registradas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' }, period: SEMANA, note: 'x' },
    ]).expect(422);
    expect(fueraDelRegistro.body.error.details.issues).toEqual([
      { code: 'REVIEW_CHART_UNKNOWN', path: 'attachedCharts[0].graph.chartId' },
      { code: 'REVIEW_CHART_UNKNOWN', path: 'attachedCharts[1].graph.series[0].metricId' },
      { code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[2].graph.series' },
    ]);
    expect((await enviar([{ chart: 'NUTRITION_PIE', period: SEMANA, note: 'x' }])).status).toBe(400);
    // Nada quedó registrado.
    const contexto = (await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/review-context`).expect(200)).body.data;
    expect(contexto.previousReviews).toEqual([]);
  });

  it('Entrenamiento: los suyos se guardan y vuelven; uno de Nutrición es de otra área', async () => {
    const c = await circuitoConPlanDeEntrenamientoActivo(app, 'graf-trn');
    const pro = conSesion(app, c.pro.token);
    const evidencia = [{ type: 'PLAN_VERSION', id: c.planId }];
    const graficos = [{ chart: 'TRAINING_SETS_BY_ZONE', period: SEMANA, note: 'Piernas con el doble de series que el tirón.' }];
    const r = RevisionDeEntrenamientoResponseSchema.parse((await pro.post(`/api/v1/advisees/${c.ase.id}/training/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: graficos }).expect(201)).body).data;
    expect(r.attachedCharts).toEqual(graficos);
    expect(RevisionDeEntrenamientoResponseSchema.parse((await pro.get(`/api/v1/training/reviews/${r.reviewId}`).expect(200)).body).data.attachedCharts).toEqual(graficos);
    const otra = await pro.post(`/api/v1/advisees/${c.ase.id}/training/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: [{ chart: 'NUTRITION_WEEK_BY_WEEK', period: SEMANA, note: 'x' }] }).expect(422);
    expect(otra.body.error.details.issues).toEqual([{ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[0].chart' }]);
  });
  it('DL-227 · Nutrición: ocho, también de Analizar, vuelven en su orden; la persona los recibe según su APK, en la lectura y en la lista', async () => {
    const c = await circuitoConPlanActivo(app, 'graf-ocho-nut');
    const reg = await registrarComida(app, c.ase, c.planId, c.dia).expect(201);
    const evidencia = [{ type: 'EXECUTION', id: reg.body.data.executionId as string }];
    const pro = conSesion(app, c.pro.token);
    const r = RevisionResponseSchema.parse((await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: OCHO_DE_NUTRICION }).expect(201)).body).data;
    expect(r.attachedCharts).toEqual(OCHO_DE_NUTRICION);
    expect(RevisionResponseSchema.parse((await pro.get(`/api/v1/nutrition/reviews/${r.reviewId}`).expect(200)).body).data.attachedCharts).toEqual(OCHO_DE_NUTRICION);
    const persona = conSesion(app, c.ase.token);
    // La APK nueva: todo, en la lectura y en la lista.
    expect((await persona.get(`/api/v1/me/nutrition/reviews/${r.reviewId}`).set('X-BE-Capabilities', 'review-charts-2').expect(200)).body.data.attachedCharts).toEqual(OCHO_DE_NUTRICION);
    const listaNueva = (await persona.get('/api/v1/me/nutrition/reviews').set('X-BE-Capabilities', 'review-charts-2').expect(200)).body.data as { reviewId: string; attachedCharts?: unknown }[];
    expect(listaNueva.find((x) => x.reviewId === r.reviewId)?.attachedCharts).toEqual(OCHO_DE_NUTRICION);
    // La anterior: lo que entiende, en la lectura y en la lista.
    expect((await persona.get(`/api/v1/me/nutrition/reviews/${r.reviewId}`).expect(200)).body.data.attachedCharts).toEqual(loQueEntiende(OCHO_DE_NUTRICION));
    const listaAnterior = (await persona.get('/api/v1/me/nutrition/reviews').expect(200)).body.data as { reviewId: string; attachedCharts?: unknown }[];
    expect(listaAnterior.find((x) => x.reviewId === r.reviewId)?.attachedCharts).toEqual(loQueEntiende(OCHO_DE_NUTRICION));
    // La APK 0.37, con sus cabeceras y su esquema congelado: la lectura y la lista pasan.
    const lectura037 = await persona.get(`/api/v1/me/nutrition/reviews/${r.reviewId}`).set(APK_037.cabeceras).expect(200);
    expect(comoLaApk037('API-NUT-19-PROPIA', lectura037.body).success).toBe(true);
    expect(lectura037.body.data.attachedCharts).toEqual(loQueEntiende(OCHO_DE_NUTRICION));
    const lista037 = await persona.get('/api/v1/me/nutrition/reviews').set(APK_037.cabeceras).expect(200);
    expect(comoLaApk037('API-NUT-19-LISTA', lista037.body).success).toBe(true);
    // Sin el filtro, la 0.37 no la podría leer: la forma nueva no pasa su esquema.
    expect(comoLaApk037('API-NUT-19-PROPIA', { data: { ...lectura037.body.data, attachedCharts: OCHO_DE_NUTRICION } }).success).toBe(false);
  });

  it('DL-227 · Entrenamiento: ocho, también de Analizar, vuelven en su orden; la persona los recibe según su APK, en la lectura y en la lista', async () => {
    const c = await circuitoConPlanDeEntrenamientoActivo(app, 'graf-ocho-trn');
    const pro = conSesion(app, c.pro.token);
    const evidencia = [{ type: 'PLAN_VERSION', id: c.planId }];
    const r = RevisionDeEntrenamientoResponseSchema.parse((await pro.post(`/api/v1/advisees/${c.ase.id}/training/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: OCHO_DE_ENTRENAMIENTO }).expect(201)).body).data;
    expect(r.attachedCharts).toEqual(OCHO_DE_ENTRENAMIENTO);
    expect(RevisionDeEntrenamientoResponseSchema.parse((await pro.get(`/api/v1/training/reviews/${r.reviewId}`).expect(200)).body).data.attachedCharts).toEqual(OCHO_DE_ENTRENAMIENTO);
    const persona = conSesion(app, c.ase.token);
    expect((await persona.get(`/api/v1/me/training/reviews/${r.reviewId}`).set('X-BE-Capabilities', 'review-charts-2').expect(200)).body.data.attachedCharts).toEqual(OCHO_DE_ENTRENAMIENTO);
    const listaNueva = (await persona.get('/api/v1/me/training/reviews').set('X-BE-Capabilities', 'review-charts-2').expect(200)).body.data as { reviewId: string; attachedCharts?: unknown }[];
    expect(listaNueva.find((x) => x.reviewId === r.reviewId)?.attachedCharts).toEqual(OCHO_DE_ENTRENAMIENTO);
    expect((await persona.get(`/api/v1/me/training/reviews/${r.reviewId}`).expect(200)).body.data.attachedCharts).toEqual(loQueEntiende(OCHO_DE_ENTRENAMIENTO));
    const listaAnterior = (await persona.get('/api/v1/me/training/reviews').expect(200)).body.data as { reviewId: string; attachedCharts?: unknown }[];
    expect(listaAnterior.find((x) => x.reviewId === r.reviewId)?.attachedCharts).toEqual(loQueEntiende(OCHO_DE_ENTRENAMIENTO));
    const lectura037 = await persona.get(`/api/v1/me/training/reviews/${r.reviewId}`).set(APK_037.cabeceras).expect(200);
    expect(comoLaApk037('API-TRN-23-PROPIA', lectura037.body).success).toBe(true);
    const lista037 = await persona.get('/api/v1/me/training/reviews').set(APK_037.cabeceras).expect(200);
    expect(comoLaApk037('API-TRN-23-LISTA', lista037.body).success).toBe(true);
    // Un armado solo de Nutrición no va en una revisión de Entrenamiento.
    const otra = await pro.post(`/api/v1/advisees/${c.ase.id}/training/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: [DE_ANALIZAR_NUT[2]] }).expect(422);
    expect(otra.body.error.details.issues).toEqual([{ code: 'REVIEW_CHART_OF_ANOTHER_AREA', path: 'attachedCharts[0].graph.series' }]);
  });
});