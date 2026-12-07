/**
 * DL-220 · los gráficos de la Vista general adjuntos a una revisión, contra PostgreSQL real (API-NUT-18/19 y API-TRN-22/23):
 * - hasta ocho (desde el pedido del 2026-12-04; antes, tres), cada uno con su gráfico, su período y su nota; se guardan con
 *   la revisión, en su orden, y vuelven al leerla, también a la persona (REV-A: sin notas ocultas);
 * - también los de Analizar (`chart: 'ANALYSIS'` con `graph`): un sugerido del registro con su ejercicio, o uno armado;
 * - una revisión sin gráficos responde como siempre: sin el campo;
 * - lo que no pasa es un 422 con la ruta de cada problema: un gráfico de otra área, una nota vacía, un período al revés,
 *   el mismo gráfico dos veces, más de ocho, uno de Analizar sin `graph` o un sugerido de la otra área; y no se registra nada.
 */
import type { INestApplication } from '@nestjs/common';
import { RevisionDeEntrenamientoResponseSchema, RevisionResponseSchema } from '@be/domain';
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
  it('Pedido del 2026-12-04 · ocho, también de Analizar, vuelven en su orden y con lo que los define', async () => {
    const c = await circuitoConPlanDeEntrenamientoActivo(app, 'graf-ocho');
    const pro = conSesion(app, c.pro.token);
    const evidencia = [{ type: 'PLAN_VERSION', id: c.planId }];
    const graficos = [
      { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'FIXED', exerciseKey: 'e:0b5a7c1e-2f3d-4e5f-8a9b-0c1d2e3f4a5b', unit: 'kg', setIndex: null }, bodyMetric: null }, period: SEMANA, note: 'La sentadilla sube.' },
      { chart: 'ANALYSIS', graph: { kind: 'SUGGESTED', chartId: 'cruce.energia-y-peso', exercise: null, bodyMetric: null }, period: SEMANA, note: 'Un cruce va en las dos áreas.' },
      { chart: 'ANALYSIS', graph: { kind: 'CUSTOM', title: 'Series y sueño', series: [{ metricId: 'entrenamiento.sesiones', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' }, period: SEMANA, note: 'Armado.' },
      { chart: 'TRAINING_WEEK_BY_WEEK', period: SEMANA, note: 'Uno.' },
      { chart: 'TRAINING_SETS_BY_ZONE', period: SEMANA, note: 'Dos.' },
      { chart: 'TRAINING_STRENGTH', period: SEMANA, note: 'Tres.' },
      { chart: 'TRAINING_AGENDA', period: SEMANA, note: 'Cuatro.' },
      { chart: 'TRAINING_SETS_BY_MUSCLE', period: SEMANA, note: 'Cinco.' },
    ];
    const r = RevisionDeEntrenamientoResponseSchema.parse((await pro.post(`/api/v1/advisees/${c.ase.id}/training/reviews`).send({ ...cuerpoDeRevision(evidencia, 'ADJUST'), attachedCharts: graficos }).expect(201)).body).data;
    expect(r.attachedCharts).toEqual(graficos);
    expect(RevisionDeEntrenamientoResponseSchema.parse((await pro.get(`/api/v1/training/reviews/${r.reviewId}`).expect(200)).body).data.attachedCharts).toEqual(graficos);
    // La persona: con la APK nueva (`review-charts-2`), los ocho; con la anterior, los que entiende (sin los de Analizar, tres).
    const persona = conSesion(app, c.ase.token);
    const nueva = (await persona.get(`/api/v1/me/training/reviews/${r.reviewId}`).set('X-BE-Capabilities', 'review-charts-2').expect(200)).body.data;
    expect(nueva.attachedCharts).toEqual(graficos);
    const anterior = (await persona.get(`/api/v1/me/training/reviews/${r.reviewId}`).expect(200)).body.data;
    expect(anterior.attachedCharts).toEqual(graficos.filter((g) => g.chart !== 'ANALYSIS').slice(0, 3));
  });
});