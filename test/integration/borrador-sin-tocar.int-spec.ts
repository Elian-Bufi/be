/**
 * DL-232 D-2 (a ratificar) · Un borrador que sigue siendo la copia exacta de la versión vigente no es un pendiente.
 *
 * «Ajustar el plan» y «Nueva versión del plan» crean la versión nueva desde la vigente apenas se tocan; si nadie cambia
 * nada, el tablero decía «Plan en borrador» y la ficha «Seguir el borrador» por algo que nadie empezó (crítica externa del
 * 2026-12-07). Lo que estas pruebas fijan:
 * - en Nutrición y en Entrenamiento, la copia sin tocar no aparece en la cartera (API-CAR-01) ni como borrador del resumen
 *   de la ficha (API-DSH-03);
 * - tampoco frena (revisión del PR 377): una versión nueva, una plantilla o aplicar una revisión con AJUSTAR la descartan
 *   (DESCARTADA, como API-PLN-07 y API-PLE-05) y ocupan su lugar; un borrador con algo cambiado sigue frenando;
 * - con un cambio (en la estructura o, en Nutrición, en los rangos indicados), vuelve a ser un pendiente.
 * Un borrador que nace de una revisión (AJUSTAR) sigue siendo un pendiente sin tocarlo (`comprension.int-spec.ts`), y uno
 * en blanco también (`cartera-por-conjuntos.int-spec.ts`, la persona A).
 */
import type { INestApplication } from '@nestjs/common';
import { CarteraResponseSchema, DashboardResponseSchema, type CarteraResponse } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { Response } from 'supertest';
import { appDePrueba, conSesion } from './soporte-api';
import { esperarQueEsperen, pidDeLaTransaccion } from './soporte-concurrencia';
import { circuitoConPlanDeEntrenamientoActivo, estructuraDeEntrenamiento } from './soporte-entrenamiento';
import { circuitoConPlanActivo, cuerpoDeRevision, estructura } from './soporte-nutricion';
import type { Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = () => `bst-${++contador}-${randomUUID().slice(0, 4)}`;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const cartera = async (pro: Parte): Promise<CarteraResponse> => CarteraResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/portfolio?limit=50').expect(200)).body);
const borradoresDe = async (pro: Parte, adviseeId: string) => (await cartera(pro)).data.items.filter((i) => i.advisee.identityId === adviseeId && i.kind === 'PLAN_DRAFT_PENDING');
const panel = async (pro: Parte, adviseeId: string) => DashboardResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/advisees/${adviseeId}/dashboard`).expect(200)).body).data.domains;

describe('DL-232 D-2 · la copia sin tocar de la vigente no es un pendiente', () => {
  it('Nutrición: la copia sin tocar no está en la cartera ni en la ficha; con un cambio en los rangos o en la estructura, sí', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const pro = c.pro;
    const nueva = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    expect(await borradoresDe(pro, c.ase.id)).toEqual([]);
    const resumen = (await panel(pro, c.ase.id)).nutrition;
    if (!resumen.available || !resumen.summary) throw new Error('nutrición tenía que estar disponible');
    expect(resumen.summary.draftPlan).toBeNull();
    expect(resumen.summary.activePlan?.planVersionId).toBe(c.planId);
    // Tampoco frena (revisión del PR 377): otra «Nueva versión» la descarta y ocupa su lugar; sigue habiendo un solo borrador.
    const otra = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    expect(otra.planId).not.toBe(nueva.planId);
    expect((await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: nueva.planId } })).estado).toBe('DESCARTADA');
    expect(await prisma.versionDePlanNutricional.count({ where: { plan: { asesoradoId: c.ase.id }, estado: 'BORRADOR' } })).toBe(1);

    // Un rango indicado (se guarda aparte de la estructura, con su propia revisión): ya es trabajo empezado.
    const dia = (otra.dayTypes as { dayTypeId: string }[])[0]!;
    await conSesion(app, pro.token)
      .put(`/api/v1/nutrition/plans/${otra.planId}/ranges`)
      .send({ expectedRevision: 0, bodyWeight: null, dayTypes: [{ dayTypeId: dia.dayTypeId, day: { protein: { unit: 'g', min: 100, max: 140 } }, meals: [] }] })
      .expect(200);
    expect((await borradoresDe(pro, c.ase.id)).map((i) => [i.domain, i.open.view])).toEqual([['nutrition', 'plan']]);
    const conRango = (await panel(pro, c.ase.id)).nutrition;
    expect(conRango.available && conRango.summary?.draftPlan?.planVersionId).toBe(otra.planId);
    // Con un cambio, frena como siempre: otra versión nueva da 409 con el borrador que hay.
    const frenada = await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(409);
    expect(frenada.body.error).toMatchObject({ code: 'RESOURCE_CONFLICT', details: { draftPlanId: otra.planId } });
  });

  it('Nutrición: un cambio en la estructura también la vuelve un pendiente', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const nueva = (await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    expect(await borradoresDe(c.pro, c.ase.id)).toEqual([]);
    await conSesion(app, c.pro.token).patch(`/api/v1/nutrition/plans/${nueva.planId}`).send({ expectedVersion: nueva.version, changes: estructura(c.arroz, c.pollo) }).expect(200);
    expect((await borradoresDe(c.pro, c.ase.id)).length).toBe(1);
  });

  it('Entrenamiento: la copia de la instantánea, sin tocar, no está; con la estructura cambiada, sí', async () => {
    const c = await circuitoConPlanDeEntrenamientoActivo(app, etiqueta());
    const pro = c.pro;
    const nueva = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    expect(await borradoresDe(pro, c.ase.id)).toEqual([]);
    const resumen = (await panel(pro, c.ase.id)).training;
    if (!resumen.available || !resumen.summary) throw new Error('entrenamiento tenía que estar disponible');
    expect(resumen.summary.draftPlan).toBeNull();
    // No frena: otra versión nueva la descarta y ocupa su lugar.
    const otra = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    expect((await prisma.versionDePlanDeEntrenamiento.findUniqueOrThrow({ where: { id: nueva.planId } })).estado).toBe('DESCARTADA');

    // Una estructura distinta (otro nombre de bloque): un pendiente, en la cartera y en la ficha, y frena como siempre.
    const cambiada = estructuraDeEntrenamiento() as { blocks: { label: string }[] };
    cambiada.blocks[0]!.label = 'Bloque 1, ajustado';
    await conSesion(app, pro.token).patch(`/api/v1/training/plans/${otra.planId}`).send({ expectedVersion: otra.version, changes: cambiada }).expect(200);
    expect((await borradoresDe(pro, c.ase.id)).map((i) => i.domain)).toEqual(['training']);
    const conCambio = (await panel(pro, c.ase.id)).training;
    expect(conCambio.available && conCambio.summary?.draftPlan?.planVersionId).toBe(otra.planId);
    await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(409);
  });

  it('«Ajustar el plan», salir sin cambios y aplicar una revisión con AJUSTAR: la copia sin tocar no la frena', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const pro = c.pro;
    const sinTocar = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    const revision = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision([{ type: 'PLAN_VERSION', id: c.planId }], 'ADJUST')).expect(201)).body.data;
    const aplicada = (await conSesion(app, pro.token).post(`/api/v1/nutrition/reviews/${revision.reviewId}/apply`).send({ expectedVersion: 'v1' }).expect(200)).body.data.application;
    expect(aplicada.createdPlanId).not.toBe(sinTocar.planId);
    expect((await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: sinTocar.planId } })).estado).toBe('DESCARTADA');
    // El borrador que dejó la revisión sí es un pendiente, con su revisión de origen.
    const resumen = (await panel(pro, c.ase.id)).nutrition;
    expect(resumen.available && resumen.summary?.draftPlan).toMatchObject({ planVersionId: aplicada.createdPlanId, fromReviewId: revision.reviewId });
    expect((await borradoresDe(pro, c.ase.id)).length).toBe(1);
  });

  it('un borrador con un cambio sigue frenando la revisión con AJUSTAR (422, con el borrador que hay)', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const pro = c.pro;
    const tocado = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    await conSesion(app, pro.token).patch(`/api/v1/nutrition/plans/${tocado.planId}`).send({ expectedVersion: tocado.version, changes: estructura(c.arroz, c.pollo) }).expect(200);
    const revision = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision([{ type: 'PLAN_VERSION', id: c.planId }], 'ADJUST')).expect(201)).body.data;
    const r = await conSesion(app, pro.token).post(`/api/v1/nutrition/reviews/${revision.reviewId}/apply`).send({ expectedVersion: 'v1' }).expect(422);
    expect(r.body.error).toMatchObject({ code: 'CONTINUITY_ACTION_NOT_APPLICABLE', details: { reason: 'DRAFT_EXISTS', draftPlanId: tocado.planId, draftSince: expect.any(String) } });
    // Crítica de Elián del 2026-12-10: «Usar ese borrador para el ajuste» aplica la revisión sobre él, sin crear otro.
    const sobre = await conSesion(app, pro.token).post(`/api/v1/nutrition/reviews/${revision.reviewId}/apply`).send({ expectedVersion: 'v1', useExistingDraft: true }).expect(200);
    expect(sobre.body.data.application.createdPlanId).toBe(tocado.planId);
    expect(await prisma.versionDePlanNutricional.count({ where: { estado: 'BORRADOR', plan: { asesoradoId: c.ase.id } } })).toBe(1);
    expect((await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: tocado.planId } })).estado).toBe('BORRADOR');
  });

  it('el descarte implícito queda en la auditoría, como API-PLN-07 (TA-63)', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const copia = (await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-PLN-07', resultado: 'EXITO', motivo: 'COPIA_SIN_TOCAR', recursoId: copia.planId, actorId: c.pro.id } })).toBe(1);
  });
});

/**
 * Revisión del PR 377 · el descarte implícito frente al guardado del editor, en paralelo. El orden lo pone la base: una
 * transacción de la prueba retiene la fila del plan, cada pedido sale cuando el anterior ya quedó esperando
 * (`pg_stat_activity`), y al soltarla siguen en ese orden. Sin pausas.
 */
describe('Revisión del PR 377 · el descarte implícito y el guardado no se pisan', () => {
  async function enOrden(versionId: string, pedidos: readonly (() => Promise<Response>)[]): Promise<Response[]> {
    const { planId } = await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: versionId }, select: { planId: true } });
    const enviados: Promise<Response>[] = [];
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "plan_nutricional" WHERE "id" = ${planId}::uuid FOR UPDATE`;
        const pid = await pidDeLaTransaccion(tx);
        for (const [i, pedido] of pedidos.entries()) {
          enviados.push(pedido());
          await esperarQueEsperen(prisma, i + 1, { que: `${i + 1} pedidos esperando la fila del plan (la retiene el proceso ${pid})` });
        }
      },
      { timeout: 40_000, maxWait: 10_000 },
    );
    return Promise.all(enviados);
  }

  it('el guardado llega primero: el borrador queda con el cambio y la versión nueva da 409 (no se pierde nada)', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const copia = (await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    const [guardado, nueva] = await enOrden(copia.planId, [
      () => conSesion(app, c.pro.token).patch(`/api/v1/nutrition/plans/${copia.planId}`).send({ expectedVersion: copia.version, changes: estructura(c.arroz, c.pollo) }).then((r) => r),
      () => conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).then((r) => r),
    ]);
    expect(guardado!.status).toBe(200);
    expect(nueva!.status).toBe(409);
    expect(nueva!.body.error).toMatchObject({ code: 'RESOURCE_CONFLICT', details: { draftPlanId: copia.planId } });
    expect((await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: copia.planId } })).estado).toBe('BORRADOR');
    expect(await prisma.versionDePlanNutricional.count({ where: { plan: { asesoradoId: c.ase.id }, estado: 'BORRADOR' } })).toBe(1);
  });

  it('la versión nueva llega primero: descarta la copia y el guardado sobre la descartada no escribe (404, como lo descartado)', async () => {
    const c = await circuitoConPlanActivo(app, etiqueta());
    const copia = (await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(201)).body.data;
    const antes = await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: copia.planId } });
    const [nueva, guardado] = await enOrden(copia.planId, [
      () => conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).then((r) => r),
      () => conSesion(app, c.pro.token).patch(`/api/v1/nutrition/plans/${copia.planId}`).send({ expectedVersion: copia.version, changes: estructura(c.arroz, c.pollo) }).then((r) => r),
    ]);
    expect(nueva!.status).toBe(201);
    expect(guardado!.status).toBe(404);
    const despues = await prisma.versionDePlanNutricional.findUniqueOrThrow({ where: { id: copia.planId } });
    expect(despues.estado).toBe('DESCARTADA');
    expect(despues.contenido).toEqual(antes.contenido);
    expect(await prisma.versionDePlanNutricional.count({ where: { plan: { asesoradoId: c.ase.id }, estado: 'BORRADOR' } })).toBe(1);
  });
});