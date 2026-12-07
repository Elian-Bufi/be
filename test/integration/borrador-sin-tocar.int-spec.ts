/**
 * DL-232 D-2 (a ratificar) · Un borrador que sigue siendo la copia exacta de la versión vigente no es un pendiente.
 *
 * «Ajustar el plan» y «Nueva versión del plan» crean la versión nueva desde la vigente apenas se tocan; si nadie cambia
 * nada, el tablero decía «Plan en borrador» y la ficha «Seguir el borrador» por algo que nadie empezó (crítica externa del
 * 2026-12-07). Lo que estas pruebas fijan:
 * - en Nutrición y en Entrenamiento, la copia sin tocar no aparece en la cartera (API-CAR-01) ni como borrador del resumen
 *   de la ficha (API-DSH-03); sigue existiendo, y crear otra da 409 con la que hay (se reusa, no se duplica);
 * - con un cambio (en la estructura o, en Nutrición, en los rangos indicados), vuelve a ser un pendiente.
 * Un borrador que nace de una revisión (AJUSTAR) sigue siendo un pendiente sin tocarlo (`comprension.int-spec.ts`), y uno
 * en blanco también (`cartera-por-conjuntos.int-spec.ts`, la persona A).
 */
import type { INestApplication } from '@nestjs/common';
import { CarteraResponseSchema, DashboardResponseSchema, type CarteraResponse } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, conSesion } from './soporte-api';
import { circuitoConPlanDeEntrenamientoActivo, estructuraDeEntrenamiento } from './soporte-entrenamiento';
import { circuitoConPlanActivo, estructura } from './soporte-nutricion';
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
    // Sigue existiendo y es el único: «Nueva versión» o «Ajustar» lo vuelven a abrir, no crean otro.
    const otra = await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(409);
    expect(otra.body.error).toMatchObject({ code: 'RESOURCE_CONFLICT', details: { draftPlanId: nueva.planId } });

    // Un rango indicado (se guarda aparte de la estructura, con su propia revisión): ya es trabajo empezado.
    const dia = (nueva.dayTypes as { dayTypeId: string }[])[0]!;
    await conSesion(app, pro.token)
      .put(`/api/v1/nutrition/plans/${nueva.planId}/ranges`)
      .send({ expectedRevision: 0, bodyWeight: null, dayTypes: [{ dayTypeId: dia.dayTypeId, day: { protein: { unit: 'g', min: 100, max: 140 } }, meals: [] }] })
      .expect(200);
    expect((await borradoresDe(pro, c.ase.id)).map((i) => [i.domain, i.open.view])).toEqual([['nutrition', 'plan']]);
    const conRango = (await panel(pro, c.ase.id)).nutrition;
    expect(conRango.available && conRango.summary?.draftPlan?.planVersionId).toBe(nueva.planId);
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
    await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: c.planId }).expect(409);

    // Una estructura distinta (otro nombre de bloque): un pendiente, en la cartera y en la ficha.
    const cambiada = estructuraDeEntrenamiento() as { blocks: { label: string }[] };
    cambiada.blocks[0]!.label = 'Bloque 1, ajustado';
    await conSesion(app, pro.token).patch(`/api/v1/training/plans/${nueva.planId}`).send({ expectedVersion: nueva.version, changes: cambiada }).expect(200);
    expect((await borradoresDe(pro, c.ase.id)).map((i) => i.domain)).toEqual(['training']);
    const conCambio = (await panel(pro, c.ase.id)).training;
    expect(conCambio.available && conCambio.summary?.draftPlan?.planVersionId).toBe(nueva.planId);
  });
});
