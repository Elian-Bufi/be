/**
 * DL-263 · series por tiempo, por la API real contra PostgreSQL.
 *
 * - El plan guarda `{ seconds }` donde van las repeticiones, y el que declara `training-timed-sets-1` lo recibe así.
 * - Quien no la declara (la APK instalada) recibe el plan entero, con el tiempo en la nota de la serie, y puede registrar.
 * - Una serie es una sola cosa: repeticiones y tiempo juntos, o un tiempo fuera de 1 segundo a una hora, es un 400 sin cambios.
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_OBJETIVOS_POR_SERIE, CAPACIDAD_SERIES_POR_TIEMPO, CAPACIDAD_TIPOS_DE_SERIE, PlanConObjetivosResponseSchema, valorDeCapacidades } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, conSesion } from './soporte-api';
import { activarPlanDeEntrenamiento, circuitoListoParaPlanificarEntrenamiento, crearBorradorDeEntrenamiento, estructuraDeEntrenamiento } from './soporte-entrenamiento';
import { conLaApk } from './soporte-por-serie';

const prisma = new PrismaClient();
let app: INestApplication;
beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const LA_INSTALADA = valorDeCapacidades([CAPACIDAD_OBJETIVOS_POR_SERIE, CAPACIDAD_TIPOS_DE_SERIE]);
const LA_QUE_SABE = valorDeCapacidades([CAPACIDAD_OBJETIVOS_POR_SERIE, CAPACIDAD_TIPOS_DE_SERIE, CAPACIDAD_SERIES_POR_TIEMPO]);

function conLasSeriesDeLaBanca(sets: Record<string, unknown>[]): Record<string, unknown> {
  const e = estructuraDeEntrenamiento() as { blocks: { sessions: { prescriptions: { prescriptionId: string; sets: unknown[] }[] }[] }[] };
  e.blocks[0]!.sessions[0]!.prescriptions.find((p) => p.prescriptionId === 'rx-banca')!.sets = sets;
  return e;
}
type Cuerpo = { data: { blocks: { sessions: { prescriptions: { prescriptionId: string; sets: Record<string, unknown>[] }[] }[] }[] } };
const laBanca = (b: Cuerpo) => b.data.blocks[0]!.sessions[0]!.prescriptions.find((p) => p.prescriptionId === 'rx-banca')!.sets;
const etiqueta = (n: string) => `${n}-${randomUUID().slice(0, 4)}`;

describe('DL-263 · series por tiempo', () => {
  it('TEST-STP-020: se guarda, se activa y sale con su tiempo para quien lo sabe leer; la app instalada lo recibe en la nota', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('por-tiempo'));
    const b = await crearBorradorDeEntrenamiento(app, c, { initialStructure: conLasSeriesDeLaBanca([{ repetitions: { seconds: 40 } }, { repetitions: { seconds: 90 }, note: 'codos bajo los hombros' }, { repetitions: { value: 8 } }]) });
    await activarPlanDeEntrenamiento(app, c.pro, b.planId, b.version).expect(200);

    const sabe = (await conLaApk(app, c.pro.token, LA_QUE_SABE).get(`/api/v1/training/plans/${b.planId}/detail`).expect(200)).body as Cuerpo;
    PlanConObjetivosResponseSchema.parse(sabe);
    expect(laBanca(sabe).map((s) => (s.target as { repetitions: unknown }).repetitions)).toEqual([{ seconds: 40 }, { seconds: 90 }, { value: 8 }]);

    const instalada = (await conLaApk(app, c.pro.token, LA_INSTALADA).get(`/api/v1/training/plans/${b.planId}/detail`).expect(200)).body as Cuerpo;
    expect(JSON.stringify(instalada)).not.toContain('"seconds"');
    expect(laBanca(instalada).map((s) => [(s.target as { repetitions: unknown }).repetitions, s.note])).toEqual([[null, '40 s'], [null, '1:30 min · codos bajo los hombros'], [{ value: 8 }, null]]);

    const deSiempre = (await conSesion(app, c.pro.token).get(`/api/v1/training/plans/${b.planId}`).expect(200)).body as Cuerpo;
    expect(laBanca(deSiempre).map((s) => s.repetitions)).toEqual([null, null, { value: 8 }]);
  });

  it('TEST-STP-021: repeticiones y tiempo juntos, cero, o más de una hora: 400, y el plan no cambia', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('por-tiempo-mal'));
    const antes = await prisma.versionDePlanDeEntrenamiento.count();
    for (const repetitions of [{ value: 8, seconds: 40 }, { seconds: 0 }, { seconds: 3601 }]) {
      await expect(crearBorradorDeEntrenamiento(app, c, { initialStructure: conLasSeriesDeLaBanca([{ repetitions }]) })).rejects.toThrow(/400/);
    }
    expect(await prisma.versionDePlanDeEntrenamiento.count()).toBe(antes);
  });
});
