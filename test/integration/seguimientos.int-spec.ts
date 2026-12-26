/**
 * DL-252 · API-CAR-02, cómo viene cada persona de un vistazo. Lo que se prueba: que hay una fila por persona y área aunque no
 * haya nada pendiente; que la revisión y el plan siguen las reglas de la cola (API-DSH-02) y del tablero (API-DSH-03); que la
 * página es de personas y el PDP decide solo por las suyas; y que lo denegado no aparece ni se explica.
 */
import type { INestApplication } from '@nestjs/common';
import { ColaDeRevisionesResponseSchema, DashboardResponseSchema, SeguimientosResponseSchema, type SeguimientosResponse } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { borradorSembrado, medicionSembrada, registrarBorrador, sembrarEspecificaciones, type CircuitoAntropometrico } from './soporte-antropometria';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { activarPlanDeEntrenamiento, borradorDeEjecucion, circuitoListoParaPlanificarEntrenamiento, crearBorradorDeEntrenamiento, ejecucion } from './soporte-entrenamiento';
import { activar, circuitoListoParaPlanificar, crearBorrador, cuerpoDeRevision, PUNTAJE_PROHIBIDO } from './soporte-nutricion';
import { prepararAsesorado, prepararProfesional, revocarB2, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = () => `seg-${++contador}-${randomUUID().slice(0, 4)}`;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const seguimientos = async (pro: Parte, query = ''): Promise<SeguimientosResponse> =>
  SeguimientosResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/me/follow-ups${query}`).expect(200)).body);
const de = (r: SeguimientosResponse, adviseeId: string) => r.data.items.filter((i) => i.advisee.identityId === adviseeId);
const enDias = (n: number): string => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Una persona con un plan de Nutrición activado, con o sin próxima revisión. */
async function conPlan(pro: Parte, nextReviewAt?: string) {
  const c = await circuitoListoParaPlanificar(app, etiqueta(), pro);
  const b = await crearBorrador(app, c, nextReviewAt ? { nextReviewAt } : {});
  await activar(app, pro, b.planId, b.version).expect(200);
  return { ...c, planId: b.planId };
}
async function revisar(pro: Parte, adviseeId: string, versionId: string, resultado: string, extra: Record<string, unknown> = {}): Promise<void> {
  const r = await conSesion(app, pro.token).post(`/api/v1/advisees/${adviseeId}/nutrition/reviews`).send(cuerpoDeRevision([{ type: 'PLAN_VERSION', id: versionId }], resultado, extra)).expect(201);
  await conSesion(app, pro.token).post(`/api/v1/nutrition/reviews/${r.body.data.reviewId as string}/apply`).send({ expectedVersion: 'v1' }).expect(200);
}

describe('API-CAR-02 · los tres hechos', () => {
  it('TEST-CAR-020: la revisión en pie y el plan vigente, con las reglas de la cola y del tablero; quien no tiene nada pendiente también está', async () => {
    const pro = await prepararProfesional(app, etiqueta(), ['NUTRICION']);
    const lejana = await conPlan(pro, enDias(60));
    const vencida = await conPlan(pro, '2026-01-15');
    const resuelta = await conPlan(pro, '2026-01-15');
    await revisar(pro, resuelta.ase.id, resuelta.planId, 'MAINTAIN');
    const conFechaNueva = await conPlan(pro, '2026-01-15');
    await revisar(pro, conFechaNueva.ase.id, conFechaNueva.planId, 'MAINTAIN', { nextReviewAt: enDias(20) });
    const sinAcordar = await conPlan(pro);
    const finalizado = await conPlan(pro, enDias(10));
    await revisar(pro, finalizado.ase.id, finalizado.planId, 'FINALIZE', { description: 'Cierre del seguimiento.' });
    const soloBorrador = await circuitoListoParaPlanificar(app, etiqueta(), pro);
    await crearBorrador(app, soloBorrador, { nextReviewAt: enDias(5) });

    const r = await seguimientos(pro);
    const fila = (c: { ase: Parte }) => {
      const filas = de(r, c.ase.id);
      expect(filas).toHaveLength(1);
      expect(filas[0]!.domain).toBe('nutrition');
      return [filas[0]!.nextReviewDate, filas[0]!.activeVersionSince !== null];
    };
    expect(fila(lejana)).toEqual([enDias(60), true]);
    expect(fila(vencida)).toEqual(['2026-01-15', true]);
    expect(fila(resuelta)).toEqual([null, true]);
    expect(fila(conFechaNueva)).toEqual([enDias(20), true]);
    expect(fila(sinAcordar)).toEqual([null, true]);
    expect(fila(finalizado)).toEqual([null, false]);
    expect(fila(soloBorrador)).toEqual([null, false]);
    expect(r.data).toMatchObject({ partialView: false, timeZone: 'America/Argentina/Buenos_Aires' });

    // La activación es la del tablero, y la fecha en pie, la de la cola: no hay otra definición.
    for (const c of [lejana, vencida, finalizado]) {
      const { nutrition } = DashboardResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/advisees/${c.ase.id}/dashboard`).expect(200)).body).data.domains;
      if (!nutrition.available) throw new Error('el tablero tiene que mostrar Nutrición');
      expect(de(r, c.ase.id)[0]!.activeVersionSince).toBe(nutrition.summary?.activePlan?.activatedAt ?? null);
    }
    const cola = ColaDeRevisionesResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/review-queue').expect(200)).body);
    expect(cola.data.length).toBeGreaterThan(0);
    for (const i of cola.data) expect(de(r, i.advisee.identityId)[0]!.nextReviewDate).toBe(i.agreedReviewDate);
    expect(JSON.stringify(r)).not.toMatch(PUNTAJE_PROHIBIDO);
  });

  it('TEST-CAR-021: el último registro de cada área, sin cota; en Antropometría, solo la toma registrada, y nunca revisión ni plan', async () => {
    const pro = await prepararProfesional(app, etiqueta(), ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    const a = await conPlan(pro, enDias(30));
    expect(de(await seguimientos(pro), a.ase.id)[0]!.lastActivityAt).toBeNull();
    const dia = (await conSesion(app, a.ase.token).get('/api/v1/me/nutrition/today').expect(200)).body.data.activePlan.dayTypes[0];
    const comida = dia.meals[0];
    const ocurrio = new Date();
    const { recordId, version } = (
      await conSesion(app, a.ase.token)
        .post('/api/v1/me/nutrition/meal-records', claveDeIdempotencia())
        .send({ kind: 'PLAN_OPTION', activePlanId: a.planId, dayTypeId: dia.dayTypeId, mealId: comida.mealId, optionId: comida.options[0].optionId, occurredAt: ocurrio.toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null })
        .expect(201)
    ).body.data;
    expect(de(await seguimientos(pro), a.ase.id)[0]!.lastActivityAt).toBe(ocurrio.toISOString());
    // Una comida que la persona deshizo no es actividad (DL-121).
    await conSesion(app, a.ase.token).post(`/api/v1/nutrition/meal-records/${recordId}/annulment`).send({ reason: 'Me equivoqué de comida', expectedVersion: version }).expect(201);
    expect(de(await seguimientos(pro), a.ase.id)[0]!.lastActivityAt).toBeNull();

    // Entrenamiento, con otra persona: la sesión de hace tres semanas es la última. Va por SQL, como en las otras pruebas.
    const e = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta(), pro);
    const b = await crearBorradorDeEntrenamiento(app, e, { nextReviewAt: enDias(12) });
    await activarPlanDeEntrenamiento(app, pro, b.planId, b.version).expect(200);
    const fecha = enDias(-21);
    const borrador = borradorDeEjecucion(e, b.planId, { fecha });
    await prisma.$executeRawUnsafe(borrador.sql);
    await prisma.$executeRawUnsafe(ejecucion(e, b.planId, borrador.id, { fecha }).sql);

    // Y Antropometría, con esa misma persona: en preparación no es un dato; registrada, sí.
    const v = await vinculoCompleto(app, pro, e.ase, 'ANTROPOMETRIA');
    const c: CircuitoAntropometrico = { pro, ase: e.ase, vinculoId: v.vinculoId, consentId: v.consentId as string, ...(await sembrarEspecificaciones(prisma)) };
    const toma = await borradorSembrado(prisma, c);
    const antes = de(await seguimientos(pro), e.ase.id);
    expect(antes.map((i) => [i.domain, i.lastActivityAt === null, i.nextReviewDate, i.activeVersionSince === null])).toEqual([
      ['training', false, enDias(12), false],
      ['anthropometry', true, null, true],
    ]);
    expect(antes[0]!.lastActivityAt!.slice(0, 10)).toBe(fecha);
    await medicionSembrada(prisma, c, toma);
    await registrarBorrador(prisma, toma);
    const despues = de(await seguimientos(pro), e.ase.id)[1]!;
    expect(despues).toMatchObject({ domain: 'anthropometry', nextReviewDate: null, activeVersionSince: null });
    expect(despues.lastActivityAt).not.toBeNull();
  });
});

describe('API-CAR-02 · páginas y acceso', () => {
  it('TEST-CAR-022: la página es de personas: las áreas de una viajan juntas, no se repite ni se omite a nadie, y el PDP decide solo por las de la página', async () => {
    const pro = await prepararProfesional(app, etiqueta(), ['NUTRICION', 'ENTRENAMIENTO']);
    const personas: Parte[] = [];
    for (let k = 0; k < 3; k++) {
      const ase = await prepararAsesorado(app, etiqueta(), { a3: true });
      await vinculoCompleto(app, pro, ase, 'NUTRICION');
      await vinculoCompleto(app, pro, ase, 'ENTRENAMIENTO');
      personas.push(ase);
    }
    const decididas = () => prisma.decisionDeAcceso.findMany({ where: { operacion: 'API-CAR-02', actorId: pro.id }, distinct: ['sujetoId'], select: { sujetoId: true } });
    const primera = await seguimientos(pro, '?limit=2');
    // De la vinculada más recientemente a la más antigua, y cada una con sus dos áreas.
    expect(primera.data.items.map((i) => [i.advisee.identityId, i.domain])).toEqual([personas[2]!, personas[1]!].flatMap((p) => [[p.id, 'nutrition'], [p.id, 'training']]));
    expect(primera.page).toMatchObject({ limit: 2, hasMore: true });
    expect((await decididas()).map((d) => d.sujetoId).sort()).toEqual([personas[1]!.id, personas[2]!.id].sort());
    const segunda = await seguimientos(pro, `?limit=2&cursor=${primera.page.nextCursor}`);
    expect(segunda.data.items.map((i) => i.advisee.identityId)).toEqual([personas[0]!.id, personas[0]!.id]);
    expect(segunda.page).toEqual({ limit: 2, nextCursor: null, hasMore: false });
    for (const q of ['?cursor=no', '?limit=0', '?limit=51', '?domain=nutrition']) await conSesion(app, pro.token).get(`/api/v1/me/follow-ups${q}`).expect(400);
  });

  it('TEST-CAR-023: un área que el PDP deniega no aparece y deja el aviso; otro profesional y la propia persona no ven nada; sin sesión, 401', async () => {
    const pro = await prepararProfesional(app, etiqueta(), ['NUTRICION']);
    const a = await conPlan(pro, enDias(15));
    const b = await conPlan(pro);
    await revocarB2(app, a.ase, a.consentId).expect(200);
    const r = await seguimientos(pro);
    expect(r.data.partialView).toBe(true);
    expect(r.data.items.map((i) => i.advisee.identityId)).toEqual([b.ase.id]);
    expect(JSON.stringify(r)).not.toContain(a.ase.id);
    const otro = await prepararProfesional(app, etiqueta(), ['NUTRICION']);
    for (const parte of [otro, b.ase]) {
      const vacio = await seguimientos(parte);
      expect(vacio.data).toMatchObject({ items: [], partialView: false });
      expect(vacio.page.hasMore).toBe(false);
    }
    await request(app.getHttpServer()).get('/api/v1/me/follow-ups').expect(401);
  });
});
