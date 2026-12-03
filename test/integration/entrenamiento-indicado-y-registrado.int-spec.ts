/**
 * DL-217 · `TRAINING_PRESCRIBED_VS_RECORDED` de API-PRJ-01 contra PostgreSQL real (la Vista general de la ficha):
 * - lo indicado: las fechas previstas por la agenda de la versión activada y las series por semana del plan, por zona;
 * - lo registrado: las sesiones con la fecha prevista que resuelven (o ninguna) y sus series efectivas, por zona del
 *   ejercicio que se hizo;
 * - el PDP decide como en las claves vecinas: otra área ve «no disponible», y la persona y un profesional ajeno, 404.
 * Las reglas finas (calentamiento, sustituciones, versiones que se suceden) las prueba el dominio
 * (`entrenamiento-indicado-y-registrado.test.ts`).
 */
import type { INestApplication } from '@nestjs/common';
import { diaDeLaSemana, EjercicioDeCatalogoResponseSchema, HoyDeEntrenamientoResponseSchema, ProyeccionResponseSchema } from '@be/domain';
import { randomUUID } from 'node:crypto';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { activarPlanDeEntrenamiento, circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';
import { prepararProfesional, vinculoCompleto } from './soporte-vinculo';

let app: INestApplication;
let contador = 0;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
});

const CLAVE = 'TRAINING_PRESCRIBED_VS_RECORDED';
const sumar = (fecha: string, dias: number) => new Date(new Date(`${fecha}T00:00:00.000Z`).getTime() + dias * 86_400_000).toISOString().slice(0, 10);
const serie = (setIndex: number) => ({ setIndex, load: { value: 40, unit: 'kg' }, completedRepetitions: 10, rir: 2, perceivedExertion: null });
const series = (n: number) => Array.from({ length: n }, () => ({ repetitions: { value: 10 } }));

async function registrar(token: string, sesion: string, cambios: Record<string, unknown>): Promise<string> {
  const apk = conSesion(app, token);
  const hoy = HoyDeEntrenamientoResponseSchema.parse((await apk.get('/api/v1/me/training/today').expect(200)).body).data;
  const ocurrencia = hoy.occurrences.find((o) => o.plannedSession.sessionId === sesion)!.occurrenceId;
  const b = (await apk.put(`/api/v1/training/occurrences/${ocurrencia}/execution-draft`).send({}).expect(201)).body.data;
  const g = (await apk.patch(`/api/v1/training/execution-drafts/${b.draftId}`).send({ expectedVersion: b.version, changes: cambios }).expect(200)).body.data;
  return (await apk.post(`/api/v1/training/execution-drafts/${b.draftId}/confirm`, claveDeIdempotencia()).send({ expectedVersion: g.version }).expect(201)).body.data.executionId as string;
}

/**
 * Un plan con dos sesiones de ejercicios propios con zonas, la agenda (A hoy, B mañana) y dos sesiones registradas hoy. Con
 * sinZonas, la sesión B suma un ejercicio propio sin zonas y con el grupo general «Piernas» (DL-217, ampliación).
 */
async function caso(sinZonas = false) {
  const c = await circuitoListoParaPlanificarEntrenamiento(app, `piyr-${++contador}-${randomUUID().slice(0, 6)}`);
  const pro = conSesion(app, c.pro.token);
  const propio = async (nombre: string, muscleZones: { zoneId: string; role: 'PRIMARY' | 'SECONDARY' }[], classification?: Record<string, unknown>) =>
    EjercicioDeCatalogoResponseSchema.parse(
      (await pro.post('/api/v1/training/exercises').send({ name: `${nombre} ${randomUUID().slice(0, 6)}`, muscleZones, didacticResources: [], provenance: { type: 'MANUAL_ENTRY' }, ...(classification ? { classification } : {}) }).expect(201)).body,
    ).data;
  const remo = await propio('Remo sintético', [
    { zoneId: 'dorsal', role: 'PRIMARY' },
    { zoneId: 'biceps', role: 'SECONDARY' },
  ]);
  const sentadilla = await propio('Sentadilla sintética', [
    { zoneId: 'cuadriceps', role: 'PRIMARY' },
    { zoneId: 'gluteos', role: 'PRIMARY' },
  ]);
  const hip = sinZonas ? await propio('Hip thrust sintético', [], { muscleGroup: 'LEGS', equipment: [], movementPattern: null, joints: null }) : null;
  const delB = [{ prescriptionId: 'rx-sent', exerciseVersionId: sentadilla.versionId, sets: series(2), intensity: null }, ...(hip ? [{ prescriptionId: 'rx-hip', exerciseVersionId: hip.versionId, sets: series(3), intensity: null }] : [])];
  const estructura = {
    blocks: [
      {
        label: 'Bloque 1',
        purpose: 'Fuerza',
        sessions: [
          { sessionId: 'ses-a', label: 'Tirón', prescriptions: [{ prescriptionId: 'rx-remo', exerciseVersionId: remo.versionId, sets: series(3), intensity: null }] },
          { sessionId: 'ses-b', label: 'Piernas', prescriptions: delB },
        ],
      },
    ],
  };
  const hoy = HoyDeEntrenamientoResponseSchema.parse((await conSesion(app, c.ase.token).get('/api/v1/me/training/today').expect(200)).body).data.date;
  const b = (await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, initialStructure: estructura }).expect(201)).body.data;
  const agenda = {
    startDate: hoy,
    sessions: [
      { sessionId: 'ses-a', weekdays: [diaDeLaSemana(hoy)] },
      { sessionId: 'ses-b', weekdays: [diaDeLaSemana(sumar(hoy, 1))] },
    ],
    moves: [],
  };
  const conAgenda = (await pro.patch(`/api/v1/training/plans/${b.planId}`).send({ expectedVersion: b.version, changes: estructura, agenda }).expect(200)).body.data;
  await activarPlanDeEntrenamiento(app, c.pro, b.planId, conAgenda.version).expect(200);
  const a = await registrar(c.ase.token, 'ses-a', { granularity: 'SET', sessionCondition: 'COMPLETED', exercises: [{ prescriptionId: 'rx-remo', performedExerciseVersionId: remo.versionId, sets: [serie(1), serie(2), serie(3)] }] });
  // La de mañana, hecha hoy: se registra fuera de lo previsto en el período.
  const bHoy = await registrar(c.ase.token, 'ses-b', {
    granularity: 'SET',
    sessionCondition: 'COMPLETED',
    exercises: [{ prescriptionId: 'rx-sent', performedExerciseVersionId: sentadilla.versionId, sets: [serie(1), serie(2)] }, ...(hip ? [{ prescriptionId: 'rx-hip', performedExerciseVersionId: hip.versionId, sets: [serie(1), serie(2), serie(3)] }] : [])],
  });
  return { c, pro, hoy, planId: b.planId as string, a, bHoy, leer: (q = `?periodStart=${sumar(hoy, -6)}&periodEnd=${hoy}`) => pro.get(`/api/v1/advisees/${c.ase.id}/projections/${CLAVE}${q}`) };
}

describe('DL-217 · lo indicado y lo registrado de Entrenamiento (API-PRJ-01 TRAINING_PRESCRIBED_VS_RECORDED)', () => {
  it('las fechas previstas resueltas, las sesiones con la que resuelven y las series por zona, indicadas y registradas', async () => {
    const x = await caso();
    const p = ProyeccionResponseSchema.parse((await x.leer().expect(200)).body).data;
    expect([p.projectionKey, p.dataState, p.reason, p.partialView, p.sourceDomains]).toEqual([CLAVE, 'AVAILABLE', null, false, ['TRAINING']]);
    expect(p.derivation).toEqual({ specificationId: 'BE-PRJ-ENTRENAMIENTO-INDICADO-Y-REGISTRADO', version: '1', method: 'AGENDA_Y_SERIES_POR_ZONA_DL196' });
    const r = p.result;
    if (r?.kind !== CLAVE) throw new Error('otra forma');
    // La versión rige desde hoy: la única fecha prevista del período es la de hoy, de la sesión A, y la resolvió la de hoy.
    expect(r.plannedDates.map((f) => [f.date, f.sessionId, f.sessionLabel, f.planVersionId, f.resolvedBy?.executionId ?? null])).toEqual([[x.hoy, 'ses-a', 'Tirón', x.planId, x.a]]);
    expect(r.sessions.map((s) => [s.executionId, s.date, s.sessionId, s.plannedDate, s.sessionCondition]).sort()).toEqual(
      [
        [x.a, x.hoy, 'ses-a', x.hoy, 'COMPLETED'],
        [x.bHoy, x.hoy, 'ses-b', null, 'COMPLETED'],
      ].sort(),
    );
    // Lo indicado, por semana: el remo 3 series un día (dorsal 3, bíceps ½ × 3); la sentadilla 2 series un día.
    expect(r.setsByZone.prescribed).toEqual({
      planVersionId: x.planId,
      weekdays: [diaDeLaSemana(x.hoy), diaDeLaSemana(sumar(x.hoy, 1))].sort((m, n) => ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].indexOf(m) - ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].indexOf(n)),
      sessionsPerWeek: 2,
      zones: [
        { zoneId: 'dorsal', sets: 3 },
        { zoneId: 'biceps', sets: 1.5 },
        { zoneId: 'gluteos', sets: 2 },
        { zoneId: 'cuadriceps', sets: 2 },
      ],
      sessionsWithoutDays: 0,
      exercisesWithoutZones: 0,
      setsWithoutZonesByGroup: [],
    });
    // Lo registrado: las series efectivas de las dos sesiones, en las zonas de cada ejercicio.
    expect(r.setsByZone.recorded).toEqual({
      sessions: 2,
      sessionsWithoutSets: 0,
      setsWithoutZones: 0,
      zones: [
        { zoneId: 'dorsal', sets: 3 },
        { zoneId: 'biceps', sets: 1.5 },
        { zoneId: 'gluteos', sets: 2 },
        { zoneId: 'cuadriceps', sets: 2 },
      ],
      setsWithoutZonesByGroup: [],
    });
    expect(r.planVersions.map((v) => v.planVersionId)).toEqual([x.planId]);
    // Sin un porcentaje ni un puntaje en la respuesta.
    expect(JSON.stringify(p)).not.toMatch(/percent|score|compliance|adherence|volume/i);
    // Solo acepta el período: un filtro de otra clave es un 400.
    expect((await x.leer(`?metric=LOAD`)).status).toBe(400);
  });

  it('DL-217, ampliación: las series de un ejercicio sin zonas van por su grupo general, sin sumar a ninguna zona', async () => {
    const x = await caso(true);
    const p = ProyeccionResponseSchema.parse((await x.leer().expect(200)).body).data;
    const r = p.result;
    if (r?.kind !== CLAVE) throw new Error('otra forma');
    // El hip thrust (3 series, un día por semana) no tiene zonas: «Piernas» del catálogo, sin detalle por músculo.
    expect(r.setsByZone.prescribed?.exercisesWithoutZones).toBe(1);
    expect(r.setsByZone.prescribed?.setsWithoutZonesByGroup).toEqual([{ muscleGroup: 'LEGS', sets: 3 }]);
    expect([r.setsByZone.recorded.setsWithoutZones, r.setsByZone.recorded.setsWithoutZonesByGroup]).toEqual([3, [{ muscleGroup: 'LEGS', sets: 3 }]]);
    // Las zonas no cambian: el hip thrust no suma a los glúteos por su nombre ni por su grupo.
    expect(r.setsByZone.recorded.zones.find((z) => z.zoneId === 'gluteos')).toEqual({ zoneId: 'gluteos', sets: 2 });
  });
  it('un período sin sesiones ni fechas previstas no es cero: NO_DATA, con lo indicado del plan vigente', async () => {
    const x = await caso();
    const p = ProyeccionResponseSchema.parse((await x.leer(`?periodStart=${sumar(x.hoy, -40)}&periodEnd=${sumar(x.hoy, -30)}`).expect(200)).body).data;
    expect([p.dataState, p.reason]).toEqual(['NO_DATA', 'NO_RECORDS_IN_PERIOD']);
    const r = p.result;
    if (r?.kind !== CLAVE) throw new Error('otra forma');
    expect([r.plannedDates, r.sessions, r.setsByZone.prescribed, r.setsByZone.recorded.zones]).toEqual([[], [], null, []]);
  });

  it('el PDP: un profesional de Nutrición con la misma persona no ve nada; la persona y un profesional ajeno, 404', async () => {
    const x = await caso();
    const nut = await prepararProfesional(app, `piyr-nut-${++contador}`, ['NUTRICION']);
    await vinculoCompleto(app, nut, x.c.ase, 'NUTRICION');
    const n = ProyeccionResponseSchema.parse((await conSesion(app, nut.token).get(`/api/v1/advisees/${x.c.ase.id}/projections/${CLAVE}`).expect(200)).body).data;
    expect([n.dataState, n.result, n.sourceDomains]).toEqual(['NOT_AVAILABLE_TO_VIEW', null, []]);
    expect((await conSesion(app, x.c.ase.token).get(`/api/v1/advisees/${x.c.ase.id}/projections/${CLAVE}`)).status).toBe(404);
    const ajeno = await prepararProfesional(app, `piyr-ajeno-${++contador}`, ['ENTRENAMIENTO']);
    expect((await conSesion(app, ajeno.token).get(`/api/v1/advisees/${x.c.ase.id}/projections/${CLAVE}`)).status).toBe(404);
  });
});
