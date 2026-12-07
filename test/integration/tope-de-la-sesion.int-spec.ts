/**
 * DL-230 (decisión de Dirección del 2026-12-07) por la API real, contra PostgreSQL: una sesión de entrenamiento dura como
 * máximo 12 horas desde que empezó. La APK la cierra sola; el servidor lo sostiene también:
 * - lo marcado a 12 horas o más del inicio no se registra, salvo lo que solo cierra sin afirmar nada;
 * - lo marcado antes se acepta aunque llegue tarde (el teléfono estuvo sin red);
 * - una corrida que pasó el tope no está en curso (API-TIE-04) y no impide empezar otra; el servidor no le escribe un
 *   cierre (su secuencia es del teléfono), así lo que el teléfono marcó antes del tope se registra aunque llegue después
 *   de empezada la otra, y la cierra el cierre por el tope que manda la APK.
 */
import type { INestApplication } from '@nestjs/common';
import { PREFIJO_DEL_CIERRE_POR_TOPE, ResultadoDeEventosResponseSchema, SesionEnCursoResponseSchema, TiemposDeSesionResponseSchema, type BaseDelRelojApi, type EventoDeTiempo, type TiemposDeSesion } from '@be/domain';
import { PrismaClient, type Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, conSesion } from './soporte-api';
import { circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';
import {
  abrirBorrador,
  activar,
  corrida,
  ejerciciosDeLaDemo,
  estructuraDeLaDemo,
  mandarEventos,
  monotonico,
  ocurrenciaDeHoy,
  prescripcionDeLaDemo,
  prescripcionIdDe,
  SESION_DEMO,
  type EjercicioDeLaDemo,
  type PlanDeLaDemo,
} from './soporte-por-serie';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = (nombre: string): string => `${nombre}-${++contador}-${randomUUID().slice(0, 4)}`;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const HORA_S = 3600;
const HORA_MS = HORA_S * 1000;
const [EJ_A, , EJ_C] = SESION_DEMO.exercises as [EjercicioDeLaDemo, EjercicioDeLaDemo, EjercicioDeLaDemo];

/** «Piernas A» y una segunda sesión («Piernas B») activadas, para tener dos borradores el mismo día. */
async function planActivado(nombre: string): Promise<PlanDeLaDemo> {
  const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta(nombre));
  const ejercicios = await ejerciciosDeLaDemo(app, c.pro);
  const segunda = { sessionId: 'piernas-b', label: 'Piernas B', prescriptions: [{ ...prescripcionDeLaDemo(EJ_C, ejercicios.get(EJ_C.catalogFixtureKey)!.versionId), prescriptionId: 'rx-c-b' }] };
  const creado = await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, initialStructure: estructuraDeLaDemo(ejercicios, [segunda]) }).expect(201);
  const plan: PlanDeLaDemo = { ...c, ejercicios, planId: creado.body.data.planId as string, creado: creado.body, guardado: creado.body, version: creado.body.data.version as string };
  await activar(app, plan).expect(200);
  return plan;
}

const registrar = async (plan: PlanDeLaDemo, draftId: string, eventos: readonly EventoDeTiempo[]) => ResultadoDeEventosResponseSchema.parse((await mandarEventos(app, plan.ase, draftId, eventos).expect(200)).body).data;
const tiempos = async (plan: PlanDeLaDemo, draftId: string): Promise<TiemposDeSesion> =>
  TiemposDeSesionResponseSchema.parse((await conSesion(app, plan.ase.token).get(`/api/v1/training/execution-drafts/${draftId}/timing`).expect(200)).body).data;
const enCurso = async (plan: PlanDeLaDemo) => SesionEnCursoResponseSchema.parse((await conSesion(app, plan.ase.token).get('/api/v1/me/training/session-in-progress').expect(200)).body).data.inProgress;

/** Un cierre que no afirma nada, como lo manda la APK al llegar al tope: un instante declarado y su prefijo. */
function cierrePorTope(base: number, s: number, runId: string, sequence: number): EventoDeTiempo {
  return { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', eventId: `${PREFIJO_DEL_CIERRE_POR_TOPE}-${randomUUID()}`, runId, sequence, compoundActionId: null, at: { civil: new Date(base + s * 1000).toISOString(), monotonic: null, source: 'DECLARED' } };
}

const ANCLA_DEL_ARRANQUE = 'arranque-de-la-prueba';

/** El inicio de una corrida que llegó a la API en `base` (hace horas), guardado como habría quedado. */
async function inicioOlvidado(plan: PlanDeLaDemo, draftId: string, base: number, runId: string, reloj: BaseDelRelojApi): Promise<EventoDeTiempo> {
  const [inicio] = corrida([{ s: 0, evento: { type: 'SESSION_STARTED' } }], base, runId, 1, reloj === 'ELAPSED_SINCE_BOOT' ? ANCLA_DEL_ARRANQUE : undefined, reloj);
  await prisma.eventoDeTiempoDeEntrenamiento.create({
    data: {
      borradorId: draftId,
      asesoradoId: plan.ase.id,
      corridaId: inicio!.runId,
      secuencia: 1,
      eventoId: inicio!.eventId,
      tipo: 'SESION_INICIADA',
      contenido: inicio as unknown as Prisma.InputJsonValue,
      instanteCivil: new Date(inicio!.at.civil),
      anclaMonotonica: inicio!.at.monotonic!.anchor,
      msMonotonicos: inicio!.at.monotonic!.ms,
      baseDelReloj: reloj === 'ELAPSED_SINCE_BOOT' ? 'DESDE_EL_ARRANQUE' : 'DEL_PROCESO',
      origenDelInstante: 'MONOTONICO',
      procedencia: { fuente: 'PROPIA', casoDeUso: 'PRUEBA', operacion: 'SIEMBRA', superficie: null, requestId: null },
      momentoDeRecepcion: new Date(base),
    },
  });
  return inicio!;
}

describe('DL-230 · el tope de 12 horas de una sesión de entrenamiento', () => {
  it('lo marcado antes del tope se registra aunque llegue tarde; lo de después no; cerrar por el tope sí, con todo lo anterior intacto', async () => {
    const plan = await planActivado('tope-eventos');
    const { draftId } = await abrirBorrador(app, plan.ase, await ocurrenciaDeHoy(app, plan.ase));
    const base = Date.now() - 14 * HORA_MS;
    const a = prescripcionIdDe(EJ_A);
    // El teléfono estuvo sin red: manda ahora lo que marcó hace 14 horas, hasta un descanso a las 11 h 59.
    const antes = corrida(
      [
        { s: 0, evento: { type: 'SESSION_STARTED' } },
        { s: 10, evento: { type: 'EXERCISE_ACTIVATED', prescriptionId: a } },
        { s: 12 * HORA_S - 60, evento: { type: 'REST_STARTED', restId: 'descanso-a1', prescriptionId: a, setIndex: 1 } },
      ],
      base,
      'corrida-tope',
    );
    expect((await registrar(plan, draftId, antes)).results.map((r) => r.status)).toEqual(['RECORDED', 'RECORDED', 'RECORDED']);
    // Terminar ese descanso a las 12 h 01, o la sesión entera: ya no. La sesión se cerró por el tope.
    const fuera = corrida([{ s: 12 * HORA_S + 60, evento: { type: 'REST_FINISHED', restId: 'descanso-a1' } }], base, 'corrida-tope', 4);
    expect((await registrar(plan, draftId, fuera)).results).toEqual([{ eventId: fuera[0]!.eventId, status: 'REJECTED', reason: 'SESSION_FINISHED' }]);
    // Cerrarla sin afirmar nada siempre se puede: la medición abierta queda incompleta y la sesión se cierra por el tope.
    const incompleta: EventoDeTiempo = { type: 'MEASUREMENT_LEFT_INCOMPLETE', measurementId: 'descanso-a1', eventId: `medicion-${randomUUID()}`, runId: 'corrida-tope', sequence: 4, compoundActionId: null, at: { civil: new Date(base + 14 * HORA_MS).toISOString(), monotonic: null, source: 'DECLARED' } };
    const cierre = await registrar(plan, draftId, [incompleta, cierrePorTope(base, 14 * HORA_S, 'corrida-tope', 5)]);
    expect(cierre.results.map((r) => r.status)).toEqual(['RECORDED', 'RECORDED']);
    // Nada se inventa: sin un fin, los tiempos de la sesión y del descanso quedan sin dato, nunca en cero ni en 12 h.
    expect(cierre.timing).toMatchObject({ state: 'LEFT_INCOMPLETE', finishedAt: null, openMeasurement: null, session: { elapsed: { ms: null, quality: 'INCOMPLETE' }, withoutPauses: { ms: null, quality: 'INCOMPLETE' } } });
    expect(cierre.timing.rests.map((d) => [d.restId, d.finishedAt, d.duration])).toEqual([['descanso-a1', null, { ms: null, quality: 'INCOMPLETE' }]]);
    // Lo registrado antes sigue igual, en su orden.
    expect((await tiempos(plan, draftId)).events.map((e) => e.event.eventId)).toEqual([...antes.map((e) => e.eventId), incompleta.eventId, expect.stringMatching(new RegExp(`^${PREFIJO_DEL_CIERRE_POR_TOPE}-`))]);
  });

  it('una corrida que pasó el tope no está en curso ni impide empezar otra, y su atraso de antes del tope se registra igual; una de menos de 12 horas sigue impidiéndolo', async () => {
    const plan = await planActivado('tope-en-curso');
    const d1 = (await abrirBorrador(app, plan.ase, await ocurrenciaDeHoy(app, plan.ase))).draftId;
    const d2 = (await abrirBorrador(app, plan.ase, await ocurrenciaDeHoy(app, plan.ase, 'piernas-b'))).draftId;
    const base = Date.now() - 13 * HORA_MS;
    // La corrida de d1 empezó hace 13 horas, y su inicio llegó a la API entonces: se guarda como habría quedado. El reloj es
    // el desde el arranque, el de la APK: sigue contando con el teléfono dormido.
    const inicio = await inicioOlvidado(plan, d1, base, 'corrida-olvidada', 'ELAPSED_SINCE_BOOT');
    // Para el titular ya no está en curso.
    expect(await enCurso(plan)).toBeNull();
    // Y no impide empezar otra: la nueva se registra, y a la olvidada el servidor no le escribe nada (su secuencia es del
    // teléfono que la lleva).
    const nueva = await registrar(plan, d2, corrida([{ s: 13 * HORA_S, evento: { type: 'SESSION_STARTED' } }], base, 'corrida-nueva'));
    expect(nueva.results.map((r) => r.status)).toEqual(['RECORDED']);
    expect((await tiempos(plan, d1)).events.map((e) => e.event.eventId)).toEqual([inicio!.eventId]);
    expect(await enCurso(plan)).toMatchObject({ draftId: d2, runId: 'corrida-nueva' });
    // El caso de la revisión del PR 378: en el gimnasio, sin señal, solo había subido el inicio. Lo que el teléfono marcó
    // antes del tope llega después de empezada la otra sesión, con sus secuencias, y se registra entero.
    const atraso = corrida(
      [
        { s: 10, evento: { type: 'EXERCISE_ACTIVATED', prescriptionId: prescripcionIdDe(EJ_A) } },
        { s: HORA_S, evento: { type: 'REST_STARTED', restId: 'descanso-olvidado', prescriptionId: prescripcionIdDe(EJ_A), setIndex: 1 } },
      ],
      base,
      'corrida-olvidada',
      2,
      ANCLA_DEL_ARRANQUE,
      'ELAPSED_SINCE_BOOT',
    );
    expect((await registrar(plan, d1, atraso)).results.map((r) => r.status)).toEqual(['RECORDED', 'RECORDED']);
    // Lo de después del tope, no; y el cierre por el tope que manda la APK cierra la olvidada con todo lo anterior intacto.
    const tarde = corrida([{ s: 12 * HORA_S + 60, evento: { type: 'REST_FINISHED', restId: 'descanso-olvidado' } }], base, 'corrida-olvidada', 4, ANCLA_DEL_ARRANQUE, 'ELAPSED_SINCE_BOOT');
    expect((await registrar(plan, d1, tarde)).results.map((r) => r.reason)).toEqual(['SESSION_FINISHED']);
    const incompleta: EventoDeTiempo = { type: 'MEASUREMENT_LEFT_INCOMPLETE', measurementId: 'descanso-olvidado', eventId: `medicion-${randomUUID()}`, runId: 'corrida-olvidada', sequence: 4, compoundActionId: null, at: { civil: new Date(base + 13 * HORA_MS).toISOString(), monotonic: null, source: 'DECLARED' } };
    const cerrada = await registrar(plan, d1, [incompleta, cierrePorTope(base, 13 * HORA_S, 'corrida-olvidada', 5)]);
    expect(cerrada.results.map((r) => r.status)).toEqual(['RECORDED', 'RECORDED']);
    expect(cerrada.timing).toMatchObject({ state: 'LEFT_INCOMPLETE', finishedAt: null, session: { elapsed: { ms: null, quality: 'INCOMPLETE' } } });
    expect((await tiempos(plan, d1)).events.map((e) => e.event.eventId)).toEqual([inicio!.eventId, ...atraso.map((e) => e.eventId), incompleta.eventId, expect.stringMatching(new RegExp(`^${PREFIJO_DEL_CIERRE_POR_TOPE}-`))]);
    expect(await enCurso(plan)).toMatchObject({ draftId: d2, runId: 'corrida-nueva' });

    // Revisión del PR 378: con el reloj del proceso (no cuenta el reposo), lo que llega 12 h después de recibido el inicio
    // no prueba que fue antes del tope: se rechaza, aunque diga «una hora»; cerrar sin afirmar, sí.
    const conProceso = await planActivado('tope-del-proceso');
    const d3 = (await abrirBorrador(app, conProceso.ase, await ocurrenciaDeHoy(app, conProceso.ase))).draftId;
    await inicioOlvidado(conProceso, d3, base, 'corrida-del-proceso', 'PROCESS_MONOTONIC');
    const delProceso = corrida([{ s: HORA_S, evento: { type: 'EXERCISE_ACTIVATED', prescriptionId: prescripcionIdDe(EJ_A) } }], base, 'corrida-del-proceso', 2);
    expect((await registrar(conProceso, d3, delProceso)).results.map((r) => r.reason)).toEqual(['SESSION_FINISHED']);
    expect((await registrar(conProceso, d3, [cierrePorTope(base, 13 * HORA_S, 'corrida-del-proceso', 2)])).results.map((r) => r.status)).toEqual(['RECORDED']);

    // Una corrida de menos de 12 horas sigue en curso y sigue impidiendo empezar otra.
    const otro = await planActivado('tope-reciente');
    const r1 = (await abrirBorrador(app, otro.ase, await ocurrenciaDeHoy(app, otro.ase))).draftId;
    const r2 = (await abrirBorrador(app, otro.ase, await ocurrenciaDeHoy(app, otro.ase, 'piernas-b'))).draftId;
    const hace11 = Date.now() - 11 * HORA_MS;
    await registrar(otro, r1, corrida([{ s: 0, evento: { type: 'SESSION_STARTED' } }], hace11, 'corrida-reciente'));
    expect(await enCurso(otro)).toMatchObject({ draftId: r1 });
    const bloqueada = await registrar(otro, r2, [{ ...corrida([{ s: 0, evento: { type: 'SESSION_STARTED' } }], Date.now(), 'corrida-bloqueada')[0]!, at: monotonico(Date.now(), 0, 'proceso-dos') }]);
    expect(bloqueada.results.map((r) => r.reason)).toEqual(['ANOTHER_SESSION_IN_PROGRESS']);
    expect((await tiempos(otro, r1)).state).toBe('IN_PROGRESS');
  });
});
