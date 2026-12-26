/**
 * DL-236 (WP-INFORME-REVISION) · el informe de revisión por la API real, contra PostgreSQL con todas las migraciones:
 * - **el borrador** (API-INF-02 a 04): uno por profesional, persona y área, guardado con su versión (409 si otro guardado
 *   ganó), con las letras que pone BE; registrar lo descarta;
 * - **registrar** (API-NUT-18 y API-TRN-22 con `report`): completo (CA-03, con la ruta), sin la bandeja de gráficos ni la
 *   interpretación suelta; la interpretación son los hallazgos y la evidencia examinada sale de lo adjuntado (RF-INF-14);
 * - **inmutable**: la base no deja cambiar ni borrar una versión; **corregir** (API-INF-05) suma la siguiente;
 * - **las salidas** (API-INF-06 y 07): el acceso de hoy (lo que ya no se ve, «no disponible»), la foto retirada, sin las
 *   notas propias;
 * - **el interruptor apagado**: la revisión de hoy, idéntica; **la APK anterior**: los gráficos sin las señales y el aviso.
 *
 * Los ejemplos de cuerpo de esta prueba son los que usa el armado del website (el contrato es estable).
 */
import type { INestApplication } from '@nestjs/common';
import { BorradorDeInformeResponseSchema, claveDelGraficoDelInforme, valoresDeLosPuntos, EvidenciaDeRevisionResponseSchema, InformeParaLasSalidasResponseSchema, RevisionDeEntrenamientoResponseSchema, RevisionResponseSchema } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from './soporte';
import { compartirFotos, guardarChequeo } from './soporte-fotos-de-chequeo';
import { leerContenido } from './soporte-recetas';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { circuitoConPlanDeEntrenamientoActivo } from './soporte-entrenamiento';
import { circuitoConPlanActivo, cuerpoDeRevision, registrarComida } from './soporte-nutricion';
import { prepararProfesional, revocarB2, vinculoCompleto } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let apagada: INestApplication;
/** El informe prendido y las fotos de chequeo apagadas. */
let sinFotos: INestApplication;
let contador = 0;

beforeAll(async () => {
  // Pedido del 2026-12-10: las fotos de chequeo reales en el informe, con la función prendida.
  app = await appDePrueba({ informeDeRevision: { modo: 'TODOS', profesionales: [] }, fotosDeChequeo: { activas: true, profesionales: null } });
  apagada = await appDePrueba();
  sinFotos = await appDePrueba({ informeDeRevision: { modo: 'TODOS', profesionales: [] } });
}, 120_000);
afterAll(async () => {
  await app?.close();
  await apagada?.close();
  await sinFotos?.close();
  await prisma.$disconnect();
});
afterEach(() => jest.restoreAllMocks());

const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const dias = (n: number) => {
  const d = new Date(`${HOY}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const PERIODO = { start: dias(-10), end: HOY };
const ENERGIA = { kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null };
const PROTEINA = { kind: 'CUSTOM', title: 'Proteína', series: [{ metricId: 'nutricion.proteinas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' };
const PESO = { kind: 'CUSTOM', title: 'Peso', series: [{ metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' };
const CHEQUEO_A = '33333333-3333-4333-8333-333333333333';
const CHEQUEO_B = '44444444-4444-4444-8444-444444444444';

/** Un hallazgo de gráficos alineados con un tramo, como el de la maqueta. */
const alineados = (charts: unknown[] = [ENERGIA, PROTEINA]) => ({
  title: 'Del 1 al 4, los registros se cortaron',
  explanation: 'En el tramo A registraste solo 2 de los 4 días. No los contamos como cero.',
  evidence: { kind: 'CHARTS', charts, period: PERIODO },
  signals: [{ kind: 'RANGE', start: dias(-6), end: dias(-3), label: 'Semana de exámenes' }],
});
const RECAP = { format: 'STORY_9_16', items: [{ finding: 1, phrase: 'Los registros se cortaron' }], includePhotos: false, includeMeasures: false, progress: { physical: null, strength: null, consistency: null } };
/** El cuerpo de la revisión con informe: la decisión de siempre, sin casillas ni interpretación suelta (las pone BE). */
const conInforme = (report: unknown, resultado = 'ADJUST') => ({ ...cuerpoDeRevision([], resultado), period: { ...PERIODO, timeZone: 'America/Argentina/Buenos_Aires' }, interpretation: '', report });

describe('DL-236 · el borrador del informe (API-INF-02 a 04)', () => {
  it('se guarda entero con su versión (409 si otro guardado ganó), vuelve con las letras de BE y se descarta', async () => {
    const c = await circuitoConPlanActivo(app, `inf-borr-${++contador}`);
    const pro = conSesion(app, c.pro.token);
    const ruta = `/api/v1/advisees/${c.ase.id}/review-report-drafts/nutrition`;
    expect((await pro.get('/api/v1/review-reports/availability').expect(200)).body).toEqual({ data: { enabled: true } });
    expect(BorradorDeInformeResponseSchema.parse((await pro.get(ruta).expect(200)).body).data).toBeNull();

    // Incompleto se guarda: es trabajo en curso. La letra la pone BE (la del cliente se ignora).
    const incompleto = { findings: [{ ...alineados(), explanation: '', signals: [{ ...alineados().signals[0], letter: 'Z' }] }], recap: RECAP };
    const cuerpo = { expectedVersion: 0, period: PERIODO, report: incompleto, decision: { result: 'ADJUST', rationale: '', nextAction: { description: '', nextReviewAt: null } } };
    const v1 = BorradorDeInformeResponseSchema.parse((await pro.put(ruta).send(cuerpo).expect(200)).body).data!;
    expect(v1).toMatchObject({ adviseeId: c.ase.id, area: 'NUTRITION', version: 1, period: PERIODO });
    expect(v1.report.findings[0]!.signals[0]).toEqual({ kind: 'RANGE', letter: 'A', start: dias(-6), end: dias(-3), label: 'Semana de exámenes' });
    // Otra pestaña con la versión vieja: 409, y no pisa nada.
    expect((await pro.put(ruta).send(cuerpo).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    const v2 = BorradorDeInformeResponseSchema.parse((await pro.put(ruta).send({ ...cuerpo, expectedVersion: 1 }).expect(200)).body).data!;
    expect(v2.version).toBe(2);
    expect(BorradorDeInformeResponseSchema.parse((await pro.get(ruta).expect(200)).body).data!.version).toBe(2);
    // Lo que no tiene sentido ni en un borrador: una señal fuera del período, con su ruta.
    const fuera = { ...cuerpo, expectedVersion: 2, report: { findings: [{ ...alineados(), signals: [{ kind: 'RANGE', start: dias(-30), end: dias(-20), label: null }] }] } };
    expect((await pro.put(ruta).send(fuera).expect(422)).body.error.details.issues).toEqual([{ code: 'REPORT_SIGNAL_OUTSIDE_PERIOD', path: 'report.findings[0].signals[0]' }]);
    // Otra área en la ruta no existe; descartar con la versión vieja, 409; con la vigente, se descarta.
    await pro.get(`/api/v1/advisees/${c.ase.id}/review-report-drafts/anthropometry`).expect(404);
    await pro.post(`${ruta}/discard`).send({ expectedVersion: 1 }).expect(409);
    await pro.post(`${ruta}/discard`).send({ expectedVersion: 2 }).expect(200);
    expect(BorradorDeInformeResponseSchema.parse((await pro.get(ruta).expect(200)).body).data).toBeNull();
  });
});

describe('DL-236 · registrar, inmutable y corregir', () => {
  it('registrar valida que esté completo (CA-03), descarta el borrador y deja el informe de solo agregar; corregir suma una versión', async () => {
    const c = await circuitoConPlanActivo(app, `inf-reg-${++contador}`);
    await registrarComida(app, c.ase, c.planId, c.dia).expect(201);
    const pro = conSesion(app, c.pro.token);
    const borrador = `/api/v1/advisees/${c.ase.id}/review-report-drafts/nutrition`;
    await pro.put(borrador).send({ expectedVersion: 0, period: PERIODO, report: { findings: [alineados()] }, decision: null }).expect(200);
    const registrar = (cuerpo: object) => pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo);

    // CA-03: sin explicación no se registra, y lo dice con la ruta del campo.
    const sinExplicacion = await registrar(conInforme({ findings: [alineados(), { ...alineados([PROTEINA]), explanation: ' ' }], recap: RECAP })).expect(422);
    expect(sinExplicacion.body.error.details.issues).toEqual([{ code: 'REPORT_FINDING_EXPLANATION_REQUIRED', path: 'report.findings[1].explanation' }]);
    // El informe reemplaza la bandeja de gráficos y la interpretación suelta.
    const conBandeja = await registrar({ ...conInforme({ findings: [alineados()] }), interpretation: 'Algo.', attachedCharts: [{ chart: 'NUTRITION_WEEK_BY_WEEK', period: PERIODO, note: 'x' }] }).expect(422);
    expect(conBandeja.body.error.details.issues.map((i: { code: string }) => i.code)).toEqual(['REPORT_REPLACES_ATTACHED_CHARTS', 'REPORT_INTERPRETATION_NOT_ALLOWED']);

    const r = RevisionResponseSchema.parse((await registrar(conInforme({ findings: [alineados()], recap: RECAP })).expect(201)).body).data;
    expect(r.report).toEqual({ version: 1, recordedAt: expect.any(String), findings: 1 });
    expect(r.interpretation).toBe('1. Del 1 al 4, los registros se cortaron\nEn el tramo A registraste solo 2 de los 4 días. No los contamos como cero.');
    expect(r.evidenceReferences).toEqual([]);
    expect('attachedCharts' in r).toBe(false);
    // Registrar descartó el borrador.
    expect(BorradorDeInformeResponseSchema.parse((await pro.get(borrador).expect(200)).body).data).toBeNull();

    // La salida del profesional: los hallazgos con sus letras, la decisión, la firma y el recap.
    const salida = InformeParaLasSalidasResponseSchema.parse((await pro.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(salida).toMatchObject({ reviewId: r.reviewId, area: 'NUTRITION', version: { number: 1, reason: null, previousNumber: null }, decision: { result: 'ADJUST' }, recap: RECAP });
    expect(salida.findings[0]!.signals.map((s) => s.letter)).toEqual(['A']);
    expect(salida.findings[0]!.evidence).toEqual({ kind: 'CHARTS', period: PERIODO, charts: [{ graph: ENERGIA, availability: 'AVAILABLE' }, { graph: PROTEINA, availability: 'AVAILABLE' }] });
    expect(salida.progress).toEqual({ physical: null, strength: null, consistency: null });

    // Inmutable: la base no deja cambiar ni borrar una versión registrada.
    await expect(prisma.$executeRawUnsafe(`UPDATE "version_de_informe_de_revision" SET "numero" = 9 WHERE "revision_nutricional_id" = '${r.reviewId}'`)).rejects.toThrow();
    await expect(prisma.$executeRawUnsafe(`DELETE FROM "version_de_informe_de_revision" WHERE "revision_nutricional_id" = '${r.reviewId}'`)).rejects.toThrow();

    // Corregir: una versión nueva que remite a la anterior, con su motivo; con la versión vieja, 409.
    const corregir = (expectedVersion: number) =>
      pro.post(`/api/v1/reviews/${r.reviewId}/report/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion, reason: 'Faltaba el peso.', report: { findings: [alineados([ENERGIA, PROTEINA]), { ...alineados([ENERGIA]), title: 'Otro hallazgo', signals: [] }], recap: RECAP } });
    const v2 = InformeParaLasSalidasResponseSchema.parse((await corregir(1).expect(201)).body).data;
    expect(v2.version).toMatchObject({ number: 2, reason: 'Faltaba el peso.', previousNumber: 1 });
    expect(v2.findings).toHaveLength(2);
    await corregir(1).expect(409);
    const filas = await prisma.versionDeInformeDeRevision.findMany({ where: { revisionNutricionalId: r.reviewId }, orderBy: { numero: 'asc' } });
    expect(filas.map((f) => [f.numero, f.predecesoraId])).toEqual([[1, null], [2, filas[0]!.id]]);
    // La revisión dice cuál es la vigente; su decisión no cambió.
    const leida = RevisionResponseSchema.parse((await pro.get(`/api/v1/nutrition/reviews/${r.reviewId}`).expect(200)).body).data;
    expect(leida).toMatchObject({ result: 'ADJUST', report: { version: 2, findings: 2 } });
    // API-NUT-17: las revisiones anteriores, con la versión vigente (la interpretación corregida, no la de la v1).
    const contexto = (await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/review-context`).expect(200)).body.data;
    const anterior = contexto.previousReviews.find((x: { reviewId: string }) => x.reviewId === r.reviewId);
    expect(anterior).toMatchObject({ report: { version: 2, findings: 2 }, interpretation: leida.interpretation });
    expect(anterior.interpretation).toContain('2. Otro hallazgo');
    // RF-INF-14: API-NUT-19-EVIDENCIA devuelve la evidencia examinada de la versión vigente (lo adjuntado y lo señalado).
    const evidencia = EvidenciaDeRevisionResponseSchema.parse((await pro.get(`/api/v1/nutrition/reviews/${r.reviewId}/evidence`).expect(200)).body).data;
    expect(evidencia.items).toEqual([]);
    expect(evidencia.report!.version).toBe(2);
    expect(evidencia.report!.examined.map((e) => [e.kind, e.finding])).toEqual([['CHART', 1], ['CHART', 1], ['SIGNAL', 1], ['CHART', 2]]);
  });

  it('Entrenamiento: registra con informe por API-TRN-22, y la persona lo lee con su recap de constancia', async () => {
    const c = await circuitoConPlanDeEntrenamientoActivo(app, `inf-trn-${++contador}`);
    const pro = conSesion(app, c.pro.token);
    const SESIONES = { kind: 'CUSTOM', title: 'Sesiones', series: [{ metricId: 'entrenamiento.series-registradas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' };
    const recap = { ...RECAP, format: 'CAROUSEL_4_5', progress: { physical: null, strength: null, consistency: { unit: 'DAYS' } } };
    const r = RevisionDeEntrenamientoResponseSchema.parse(
      (await pro.post(`/api/v1/advisees/${c.ase.id}/training/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [alineados([SESIONES])], recap })).expect(201)).body,
    ).data;
    expect(r.report).toMatchObject({ version: 1 });
    const ase = conSesion(app, c.ase.token);
    const deLaPersona = InformeParaLasSalidasResponseSchema.parse((await ase.get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(deLaPersona.recap.format).toBe('CAROUSEL_4_5');
    expect(deLaPersona.progress.consistency).toMatchObject({ availability: 'AVAILABLE', unit: 'DAYS', base: 11, achievement: expect.any(Boolean) });
    // La fuerza no va en una revisión de Nutrición, pero sí en Entrenamiento (con la base de la agenda).
    await ase.get(`/api/v1/reviews/${r.reviewId}/report`).expect(404);
  });
});

describe('DL-236 · las salidas: el acceso de hoy, la foto retirada y sin notas propias', () => {
  it('RN-INF-04: lo que el profesional ya no puede ver queda «no disponible»; el resto se ve; la persona ve lo suyo', async () => {
    const pro = await prepararProfesional(app, `inf-acc-${++contador}`, ['NUTRICION', 'ANTROPOMETRIA']);
    const c = await circuitoConPlanActivo(app, `inf-acc-${contador}`, pro);
    const antropometria = await vinculoCompleto(app, pro, c.ase, 'ANTROPOMETRIA');
    const s = conSesion(app, pro.token);
    const r = RevisionResponseSchema.parse((await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [alineados([ENERGIA, PESO])] })).expect(201)).body).data;
    const antes = InformeParaLasSalidasResponseSchema.parse((await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(antes.findings[0]!.evidence.kind === 'CHARTS' && antes.findings[0]!.evidence.charts.map((g) => g.availability)).toEqual(['AVAILABLE', 'AVAILABLE']);
    // La persona deja de compartirle Antropometría: el peso queda «no disponible», nunca otro dato en su lugar.
    await revocarB2(app, c.ase, antropometria.consentId as string).expect(200);
    const despues = InformeParaLasSalidasResponseSchema.parse((await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(despues.findings[0]!.evidence.kind === 'CHARTS' && despues.findings[0]!.evidence.charts.map((g) => [g.graph, g.availability])).toEqual([[ENERGIA, 'AVAILABLE'], [PESO, 'UNAVAILABLE']]);
    // Y ya no lo puede adjuntar en una corrección.
    const corregir = await s.post(`/api/v1/reviews/${r.reviewId}/report/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, reason: 'Sumo el peso.', report: { findings: [alineados([ENERGIA, PESO])] } }).expect(422);
    expect(corregir.body.error.details.issues).toEqual([{ code: 'REPORT_EVIDENCE_NOT_ACCESSIBLE', path: 'report.findings[0].evidence.charts[1]' }]);
    // La persona ve lo suyo.
    const deLaPersona = InformeParaLasSalidasResponseSchema.parse((await conSesion(app, c.ase.token).get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(deLaPersona.findings[0]!.evidence.kind === 'CHARTS' && deLaPersona.findings[0]!.evidence.charts.map((g) => g.availability)).toEqual(['AVAILABLE', 'AVAILABLE']);
  });

  it('las fotos reales (pedido del 2026-12-10): sin el permiso, como si no hubiera chequeos; con él, se adjuntan y se ven con la sesión; la borrada, «foto retirada»', async () => {
    const c = await circuitoConPlanActivo(app, `inf-foto-${++contador}`);
    const s = conSesion(app, c.pro.token);
    const antes = await guardarChequeo(app, c.ase, dias(-30), ['FRONT', 'SIDE']);
    const despues = await guardarChequeo(app, c.ase, HOY, ['FRONT']);
    const hallazgo = { title: 'Se nota en la foto de frente', explanation: 'Con la misma pose, la diferencia se ve.', evidence: { kind: 'PHOTOS', pose: 'FRONT', checkAId: antes.checkInId, checkBId: despues.checkInId, mode: 'CURTAIN' }, signals: [] };
    // DL-235, punto 2: sin el permiso de las fotos, lo mismo que si no hubiera chequeos (no se adjuntan).
    const sinCompartir = await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [hallazgo] })).expect(422);
    expect(sinCompartir.body.error.details.issues.map((i: { path: string; code: string }) => [i.path, i.code])).toEqual([
      ['report.findings[0].evidence.checkAId', 'REPORT_PHOTO_NOT_SHARED'],
      ['report.findings[0].evidence.checkBId', 'REPORT_PHOTO_NOT_SHARED'],
    ]);
    await compartirFotos(app, c.ase, c.pro);
    const r = RevisionResponseSchema.parse((await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [hallazgo] })).expect(201)).body).data;

    // El profesional: las dos, con rutas de API-FCH-07 (no al portador), que se bajan con su sesión.
    const delPro = InformeParaLasSalidasResponseSchema.parse((await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data.findings[0]!.evidence;
    if (delPro.kind !== 'PHOTOS') throw new Error('fotos');
    expect([delPro.mode, delPro.checkA.state, delPro.checkB.state, delPro.checkA.date, delPro.checkB.date]).toEqual(['CURTAIN', 'AVAILABLE', 'AVAILABLE', dias(-30), HOY]);
    expect(delPro.checkA.imagePath).toMatch(new RegExp(`^/advisees/${c.ase.id}/check-in-photos/content/[A-Za-z0-9_-]+$`));
    const bytes = await leerContenido(app, delPro.checkB.imagePath!).set('Authorization', `Bearer ${c.pro.token}`).expect(200);
    expect(bytes.headers['content-type']).toBe('image/webp');
    await leerContenido(app, delPro.checkB.imagePath!).expect(401);
    // Cada ruta dada queda en la auditoría con la operación de la lectura (una por foto), y cada entrega también.
    const fotoB = despues.photos[0]!.photoId;
    // Revisión del PR 397: solo las fotos de los hallazgos (el frente de los dos chequeos), no la de perfil que también hay.
    const fotoA = antes.photos.find((p) => p.pose === 'FRONT')!.photoId;
    const rutas = await prisma.registroDeAuditoria.findMany({ where: { operacion: 'API-INF-06', motivo: 'RUTA_FIRMADA', actorId: c.pro.id, sujetoId: c.ase.id, recursoTipo: 'FotoDeChequeo' } });
    expect(rutas.map((x) => x.recursoId).sort()).toEqual([fotoA, despues.photos[0]!.photoId].sort());
    // El recap (`photos=none`) no pide las fotos: ni rutas ni filas nuevas en la auditoría.
    const recap = InformeParaLasSalidasResponseSchema.parse((await s.get(`/api/v1/reviews/${r.reviewId}/report?photos=none`).expect(200)).body).data.findings[0]!.evidence;
    expect(recap.kind === 'PHOTOS' && [recap.checkA.imagePath, recap.checkB.imagePath]).toEqual([null, null]);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-INF-06', motivo: 'RUTA_FIRMADA', actorId: c.pro.id, sujetoId: c.ase.id } })).toBe(2);
    await s.get(`/api/v1/reviews/${r.reviewId}/report?photos=todas`).expect(400);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-FCH-07', motivo: 'FOTO_ENTREGADA', recursoId: fotoB } })).toBe(1);

    // La persona: las suyas, con la ruta de lo propio.
    const deLaPersona = InformeParaLasSalidasResponseSchema.parse((await conSesion(app, c.ase.token).get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body).data.findings[0]!.evidence;
    if (deLaPersona.kind !== 'PHOTOS') throw new Error('fotos');
    expect(deLaPersona.checkA.imagePath).toMatch(/^\/media\/content\//);
    await leerContenido(app, deLaPersona.checkA.imagePath!).expect(200);

    // DL-235, punto 3: la persona borra la foto de frente del primero: «foto retirada» en las dos lecturas, nunca otra.
    await conSesion(app, c.ase.token).delete(`/api/v1/me/check-in-photos/${antes.checkInId}/photos/${fotoA}`).set('Idempotency-Key', claveDeIdempotencia()).expect(200);
    for (const lectura of [s.get(`/api/v1/reviews/${r.reviewId}/report`), conSesion(app, c.ase.token).get(`/api/v1/me/reviews/${r.reviewId}/report`)]) {
      const e = InformeParaLasSalidasResponseSchema.parse((await lectura.expect(200)).body).data.findings[0]!.evidence;
      if (e.kind !== 'PHOTOS') throw new Error('fotos');
      expect(e.checkA).toEqual({ checkId: antes.checkInId, date: dias(-30), state: 'WITHDRAWN', imagePath: null });
      expect(e.checkB.state).toBe('AVAILABLE');
    }

    // Deja de compartirlas: para el profesional, como si no hubiera chequeos; la ruta que ya tenía deja de servir.
    const vieja = delPro.checkB.imagePath!;
    await conSesion(app, c.ase.token).post('/api/v1/me/sharing-choices/withdrawal').send({ key: `CHECK_IN_PHOTOS:${c.pro.id}` }).expect(200);
    const sinPermiso = InformeParaLasSalidasResponseSchema.parse((await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data.findings[0]!.evidence;
    if (sinPermiso.kind !== 'PHOTOS') throw new Error('fotos');
    expect([sinPermiso.checkA.state, sinPermiso.checkB.state, sinPermiso.checkA.imagePath, sinPermiso.checkB.imagePath]).toEqual(['UNAVAILABLE', 'UNAVAILABLE', null, null]);
    await leerContenido(app, vieja).set('Authorization', `Bearer ${c.pro.token}`).expect(404);
    const denegadas = await prisma.decisionDeAcceso.findMany({ where: { operacion: 'API-INF-06', actorId: c.pro.id, sujetoId: c.ase.id, resultado: 'DENEGADA' } });
    expect(denegadas.some((d) => JSON.stringify(d.dimensionesDesfavorables) === JSON.stringify(['CONSENTIMIENTO']))).toBe(true);
    // La persona sigue viendo las suyas.
    const suyas = InformeParaLasSalidasResponseSchema.parse((await conSesion(app, c.ase.token).get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body).data.findings[0]!.evidence;
    expect(suyas.kind === 'PHOTOS' && suyas.checkB.state).toBe('AVAILABLE');
  });

  it('las fotos con la función apagada para ese profesional: como si no hubiera chequeos', async () => {
    const c = await circuitoConPlanActivo(sinFotos, `inf-foto-apagada-${++contador}`);
    const s = conSesion(sinFotos, c.pro.token);
    const hallazgo = { title: 'Fotos', explanation: 'Con la misma pose.', evidence: { kind: 'PHOTOS', pose: 'FRONT', checkAId: '33333333-3333-4333-8333-333333333333', checkBId: '44444444-4444-4444-8444-444444444444', mode: 'SIDE_BY_SIDE' }, signals: [] };
    const r = await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [hallazgo] })).expect(422);
    expect(r.body.error.details.issues.map((i: { code: string }) => i.code)).toEqual(['REPORT_PHOTO_NOT_SHARED', 'REPORT_PHOTO_NOT_SHARED']);
  });

  it('RN-INF-05: las notas propias del profesional nunca salen, ni para él ni para la persona', async () => {
    const c = await circuitoConPlanActivo(app, `inf-npp-${++contador}`);
    const s = conSesion(app, c.pro.token);
    const secreto = `Nota propia que nunca sale ${contador}`;
    await s.post(`/api/v1/advisees/${c.ase.id}/professional-notes`).send({ text: secreto }).expect(201);
    const r = RevisionResponseSchema.parse((await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [alineados()] })).expect(201)).body).data;
    expect(JSON.stringify((await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body)).not.toContain(secreto);
    expect(JSON.stringify((await conSesion(app, c.ase.token).get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body)).not.toContain(secreto);
  });
});

describe('DL-236 · el interruptor y la APK anterior', () => {
  it('apagar el interruptor no deja nada colgado: el reintento devuelve lo guardado y API-INF-06 sigue leyendo; registrar sin informe descarta el borrador', async () => {
    const c = await circuitoConPlanActivo(app, `inf-colgado-${++contador}`);
    const reg = await registrarComida(app, c.ase, c.planId, c.dia).expect(201);
    const clave = claveDeIdempotencia();
    const cuerpo = conInforme({ findings: [alineados()] });
    const r = (await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', clave).send(cuerpo).expect(201)).body.data;
    // La misma Idempotency-Key con el interruptor ya apagado: lo guardado, no el 400.
    const s = conSesion(apagada, c.pro.token);
    const repetida = (await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', clave).send(cuerpo).expect(201)).body.data;
    expect(repetida.reviewId).toBe(r.reviewId);
    // Lo ya registrado se sigue leyendo, también la revisión con `report`.
    expect(InformeParaLasSalidasResponseSchema.parse((await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data.version.number).toBe(1);
    expect((await s.get(`/api/v1/nutrition/reviews/${r.reviewId}`).expect(200)).body.data.report).toMatchObject({ version: 1 });
    // Registrar una revisión sin informe también descarta el borrador del informe de esa persona y esa área.
    const pro = conSesion(app, c.pro.token);
    const borrador = `/api/v1/advisees/${c.ase.id}/review-report-drafts/nutrition`;
    await pro.put(borrador).send({ expectedVersion: 0, period: PERIODO, report: { findings: [alineados()] }, decision: null }).expect(200);
    await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeRevision([{ type: 'EXECUTION', id: reg.body.data.executionId }], 'MAINTAIN', { nextReviewAt: '2030-01-01' })).expect(201);
    expect(BorradorDeInformeResponseSchema.parse((await pro.get(borrador).expect(200)).body).data).toBeNull();
  });
  it('CA-07: apagado, la revisión de hoy queda idéntica: `report` es un campo desconocido y la familia INF no existe', async () => {
    const c = await circuitoConPlanActivo(apagada, `inf-off-${++contador}`);
    const reg = await registrarComida(apagada, c.ase, c.planId, c.dia).expect(201);
    const s = conSesion(apagada, c.pro.token);
    expect((await s.get('/api/v1/review-reports/availability').expect(200)).body).toEqual({ data: { enabled: false } });
    const conReport = await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [alineados()] })).expect(400);
    expect(conReport.body.error).toMatchObject({ code: 'UNKNOWN_FIELD', details: { issues: [{ code: 'UNKNOWN_FIELD', path: 'report' }] } });
    await s.get(`/api/v1/advisees/${c.ase.id}/review-report-drafts/nutrition`).expect(404);
    await s.put(`/api/v1/advisees/${c.ase.id}/review-report-drafts/nutrition`).send({ expectedVersion: 0, period: null, report: { findings: [] }, decision: null }).expect(404);
    // La revisión de siempre, sin el campo nuevo.
    const r = (await s.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeRevision([{ type: 'EXECUTION', id: reg.body.data.executionId }], 'MAINTAIN', { nextReviewAt: '2030-01-01' })).expect(201)).body.data;
    expect('report' in r).toBe(false);
    // Sin informe registrado no hay nada que leer: el 404 de siempre.
    await s.get(`/api/v1/reviews/${r.reviewId}/report`).expect(404);
  });

  it('CA-08: la APK anterior lee los gráficos del informe sin las señales y el aviso; la nueva, el informe entero', async () => {
    const c = await circuitoConPlanActivo(app, `inf-apk-${++contador}`);
    const r = RevisionResponseSchema.parse(
      (await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(conInforme({ findings: [alineados()] })).expect(201)).body,
    ).data;
    const ase = conSesion(app, c.ase.token);
    const APK_037 = JSON.parse(readFileSync(join(RAIZ, 'test', 'integration', 'fixtures', 'revisiones-de-la-apk-0.37.json'), 'utf8')) as { readonly cabeceras: Readonly<Record<string, string>>; readonly lecturas: Readonly<Record<string, { readonly respuesta: unknown }>> };
    const { fromJSONSchema } = require(require.resolve('zod', { paths: [join(RAIZ, 'packages', 'domain')] })) as { fromJSONSchema: (esquema: unknown) => { safeParse: (x: unknown) => { success: boolean } } };
    // Una APK con review-charts-2 y sin review-report-1: sin `report`, los gráficos de los hallazgos con su número y título, y el aviso.
    const intermedia = (await ase.get(`/api/v1/me/nutrition/reviews/${r.reviewId}`).set('X-BE-Surface', 'APK').set('X-BE-Capabilities', 'review-charts-2').expect(200)).body;
    expect('report' in intermedia.data).toBe(false);
    expect(intermedia.data.attachedCharts).toEqual([
      { chart: 'ANALYSIS', graph: ENERGIA, period: PERIODO, note: 'Hallazgo 1: Del 1 al 4, los registros se cortaron' },
      { chart: 'ANALYSIS', graph: PROTEINA, period: PERIODO, note: 'Hallazgo 1: Del 1 al 4, los registros se cortaron' },
    ]);
    expect(intermedia.data.interpretation).toMatch(/Actualizá la app para verlo completo\.$/);
    // La APK 0.37 (sin review-charts-2) no sabe dibujar gráficos de Analizar (DL-227): le llega el informe como texto y el aviso.
    let vieja = ase.get(`/api/v1/me/nutrition/reviews/${r.reviewId}`);
    for (const [k, v] of Object.entries(APK_037.cabeceras)) vieja = vieja.set(k, v);
    const leida = (await vieja.expect(200)).body;
    expect('report' in leida.data).toBe(false);
    expect(leida.data.attachedCharts).toBeUndefined();
    expect(JSON.stringify(leida)).not.toContain('Semana de exámenes');
    expect(leida.data.interpretation).toMatch(/Actualizá la app para verlo completo\.$/);
    expect(fromJSONSchema(APK_037.lecturas['API-NUT-19-PROPIA']!.respuesta).safeParse(leida).success).toBe(true);
    // La APK nueva declara review-report-1: la revisión dice dónde leer el informe, con sus señales.
    const nueva = (await ase.get(`/api/v1/me/nutrition/reviews/${r.reviewId}`).set('X-BE-Capabilities', 'review-charts-2,review-report-1').expect(200)).body.data;
    expect(nueva.report).toMatchObject({ version: 1, findings: 1 });
    expect('attachedCharts' in nueva).toBe(false);
    const informe = InformeParaLasSalidasResponseSchema.parse((await ase.get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(informe.findings[0]!.signals).toEqual([{ kind: 'RANGE', letter: 'A', start: dias(-6), end: dias(-3), label: 'Semana de exámenes' }]);
  });
});

describe('DL-240 · la instantánea de los gráficos', () => {
  it('se guarda con la versión (solo los gráficos del informe), la lee el profesional y la corrección la conserva', async () => {
    const c = await circuitoConPlanActivo(app, `inf-inst-${++contador}`);
    const pro = conSesion(app, c.pro.token);
    const clave = claveDelGraficoDelInforme(ENERGIA as Parameters<typeof claveDelGraficoDelInforme>[0]);
    const grafico = (key: string) => ({ key, title: 'Calorías', period: PERIODO, series: [{ metricId: 'nutricion.energia', label: 'Calorías', unit: 'kcal', values: valoresDeLosPuntos([[PERIODO.start, 1800], [PERIODO.end, null]], PERIODO) }] });
    const cuerpo = { ...conInforme({ findings: [alineados()] }), reportChartData: { dataAsOf: PERIODO.end, charts: [{ ...grafico(clave), period: { start: PERIODO.start, end: PERIODO.start } }, grafico(clave), grafico('otro-grafico-que-no-esta')] } };
    // «Lo que vio el autor»: el de otro período y el que no es de ningún hallazgo se descartan.
    const r = (await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(201)).body.data;
    const leida = InformeParaLasSalidasResponseSchema.parse((await pro.get(`/api/v1/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(leida.chartData).toEqual({ dataAsOf: PERIODO.end, charts: [grafico(clave)] });
    // DL-253: la persona recibe la misma, para ver en su app los gráficos que miró su profesional. La figura, no.
    const deLaPersona = InformeParaLasSalidasResponseSchema.parse((await conSesion(app, c.ase.token).get(`/api/v1/me/reviews/${r.reviewId}/report`).expect(200)).body).data;
    expect(deLaPersona.chartData).toEqual(leida.chartData);
    expect('figure' in deLaPersona).toBe(false);
    // Corregir sin instantánea conserva la de la versión anterior para los mismos gráficos.
    const v2 = InformeParaLasSalidasResponseSchema.parse(
      (await pro.post(`/api/v1/reviews/${r.reviewId}/report/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, reason: 'Corrijo el título.', report: { findings: [{ ...alineados(), title: 'Otro título' }] } }).expect(201)).body,
    ).data;
    expect(v2.chartData?.charts.map((x) => x.key)).toEqual([clave]);
  });
});