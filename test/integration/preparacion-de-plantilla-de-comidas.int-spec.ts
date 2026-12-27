/**
 * DL-266 — las plantillas de comidas a medio hacer: crearlas, dejarlas y seguirlas sin una persona (API-TPN-06 a 13).
 *
 * Contra PostgreSQL real: el autoguardado no toca ninguna versión y conserva lo escrito; la revisión dice qué impide guardar y
 * qué queda para completar; guardar crea la plantilla o la versión siguiente y borra la preparación, sin cambiar los planes; un
 * alimento que ya estaba y se retiró se conserva; una receta se guarda como su cita; lo ajeno es 404; y de dos escrituras a la
 * vez pasa una sola, ordenadas por la base.
 */
import type { INestApplication } from '@nestjs/common';
import {
  ListaDePlantillasNutricionalesResponseSchema,
  ListaDePreparacionesDePlantillaDeComidasResponseSchema,
  PlantillaNutricionalResponseSchema,
  PreparacionDePlantillaDeComidasResponseSchema,
  RevisionDePreparacionResponseSchema,
  type PreparacionDePlantillaDeComidas,
} from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, claveDeIdempotencia, conSesion, resumenDeRespuestas } from './soporte-api';
import { esperarQueEsperen } from './soporte-concurrencia';
import { circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';
import { alimentoSinCompartir, circuitoListoParaPlanificar, estructura, type Circuito } from './soporte-nutricion';
import { RECETAS, alimentosUsda, crearReceta, cuerpoDeReceta, estructuraConRecetas } from './soporte-recetas';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = () => `pcm-${++contador}-${randomUUID().slice(0, 4)}`;
beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const EN_CURSO = '/api/v1/nutrition/plan-template-drafts';
const PLANTILLAS = '/api/v1/nutrition/plan-templates';
const leida = (body: unknown): PreparacionDePlantillaDeComidas => PreparacionDePlantillaDeComidasResponseSchema.parse(body).data;
type EnCurso = { readonly draftId: string; readonly version: string };
const pro = (c: Circuito) => conSesion(app, c.pro.token);
const nueva = async (c: Circuito, cuerpo: Record<string, unknown> = {}) => leida((await pro(c).post(EN_CURSO, claveDeIdempotencia()).send(cuerpo).expect(201)).body);
const guardar = (c: Circuito, p: EnCurso, cuerpo: Record<string, unknown>) => pro(c).patch(`${EN_CURSO}/${p.draftId}`).send({ expectedVersion: p.version, ...cuerpo });
const guardada = async (c: Circuito, p: EnCurso, cuerpo: Record<string, unknown>) => leida((await guardar(c, p, cuerpo).expect(200)).body);
const revisada = async (c: Circuito, p: EnCurso) => RevisionDePreparacionResponseSchema.parse((await pro(c).post(`${EN_CURSO}/${p.draftId}/review`).send({ expectedVersion: p.version }).expect(200)).body).data;
const publicar = (c: Circuito, p: EnCurso) => pro(c).post(`${EN_CURSO}/${p.draftId}/publish`, claveDeIdempotencia()).send({ expectedVersion: p.version });
const publicada = async (c: Circuito, p: EnCurso) => PlantillaNutricionalResponseSchema.parse((await publicar(c, p).expect(201)).body).data;
const abierta = async (c: Circuito, templateId: string, estado: 200 | 201 = 201) => leida((await pro(c).put(`${PLANTILLAS}/${templateId}/draft`).send({}).expect(estado)).body);
const codigos = (issues: readonly { code: string; path: string }[]) => issues.map((x) => `${x.code} ${x.path}`);
async function plantilla(c: Circuito, name: string, extra: Record<string, unknown> = {}) {
  return publicada(c, await guardada(c, await nueva(c), { structure: estructura(c.arroz, c.pollo), name, ...extra }));
}

describe('DL-266 · una plantilla de comidas nueva, de a poco', () => {
  it('nace en blanco, se deja incompleta, se sigue y se guarda; mientras tanto no es una plantilla', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const p = await nueva(c);
    expect(p).toMatchObject({ templateId: null, baseVersionId: null, version: 'v1', name: '', templateState: null, copyQuantities: false, mealCount: 0, items: {}, recipes: {} });
    expect(p.structure.dayTypes).toEqual([{ dayTypeId: expect.any(String), label: 'Día habitual', meals: [] }]);
    expect(await revisada(c, p)).toMatchObject({ valid: false, issues: [{ code: 'TEMPLATE_NAME_REQUIRED' }, { code: 'TEMPLATE_MEAL_REQUIRED' }], toComplete: [] });

    // A medias: una comida con alimentos y otra sin nada todavía.
    const aMedias = estructura(c.arroz, c.pollo) as { dayTypes: { meals: { options: unknown[] }[] }[] };
    aMedias.dayTypes[0]!.meals[1]!.options = [];
    const g = await guardada(c, p, { structure: aMedias, name: 'Semana tipo' });
    expect(g).toMatchObject({ version: 'v2', name: 'Semana tipo', mealCount: 2 });
    expect(Object.values(g.items).map((i) => `${i.name} ${i.available}`).sort()).toEqual(['Arroz blanco true', 'Pechuga de pollo true']);
    // Lo escrito queda, aunque el interruptor de las cantidades esté apagado.
    expect(g.structure.dayTypes[0]!.meals[0]!.options[0]!.items[0]).toMatchObject({ itemId: expect.any(String), quantity: { value: 100, unit: 'g' } });
    expect(await revisada(c, g)).toMatchObject({ valid: true, issues: [], toComplete: [{ code: 'MEAL_OPTION_REQUIRED', path: 'dayTypes[0].meals[1]' }] });
    expect(ListaDePlantillasNutricionalesResponseSchema.parse((await pro(c).get(PLANTILLAS).expect(200)).body).data).toEqual([]);
    expect(ListaDePreparacionesDePlantillaDeComidasResponseSchema.parse((await pro(c).get(EN_CURSO).expect(200)).body).data.map((x) => [x.draftId, x.name])).toEqual([[p.draftId, 'Semana tipo']]);

    // Otro día se retoma tal cual quedó; guardar lo mismo conserva los identificadores.
    const retomada = leida((await pro(c).get(`${EN_CURSO}/${p.draftId}`).expect(200)).body);
    expect(retomada).toEqual(g);
    expect((await guardada(c, retomada, { structure: retomada.structure })).structure).toEqual(g.structure);

    const t = await publicada(c, { ...p, version: 'v3' });
    expect(t).toMatchObject({ name: 'Semana tipo', versionNumber: 1, copiedQuantities: false, mealCount: 2, origin: null });
    expect(JSON.stringify(t.structure)).not.toContain('"value"');
    await pro(c).get(`${EN_CURSO}/${p.draftId}`).expect(404);
    expect(await prisma.preparacionDePlantillaNutricional.count({ where: { profesionalId: c.pro.id } })).toBe(0);
  });

  it('no se guarda lo que no se puede ni en un borrador; el nombre tomado se dice en la revisión y es 409 al guardar', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    await plantilla(c, 'Semana tipo');
    const p = await nueva(c);
    const otro = await circuitoListoParaPlanificar(app, etiqueta());
    const ajeno = (await alimentoSinCompartir(prisma, otro.pro.id, `Ajeno ${etiqueta()}`)).catalogItemId;
    const r = await guardar(c, p, { structure: estructura(ajeno, c.pollo) }).expect(422);
    expect(r.body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: { issues: [{ code: 'CATALOG_REFERENCE_INVALID', path: 'dayTypes[0].meals[0].options[0].items[0].catalogItemId' }] } });
    await guardar(c, { ...p, version: 'v9' }, { structure: estructura(c.arroz, c.pollo) }).expect(409);
    await guardar(c, p, { structure: estructura(c.arroz, c.pollo), objectiveVersionId: c.objectiveVersionId }).expect(400);
    const g = await guardada(c, p, { structure: estructura(c.arroz, c.pollo), name: 'SEMANA  tipo' });
    expect(g.version).toBe('v2');
    expect(codigos((await revisada(c, g)).issues)).toEqual(['TEMPLATE_NAME_TAKEN name']);
    expect((await publicar(c, g).expect(409)).body.error.code).toBe('TEMPLATE_NAME_TAKEN');
    // El rechazo no se comió lo preparado: con otro nombre se guarda.
    await publicada(c, await guardada(c, g, { structure: g.structure, name: 'Otra semana' }));
  });

  it('un alimento que ya estaba y se retiró se conserva y lo dice la revisión; no se puede sumar uno retirado', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const propio = await alimentoSinCompartir(prisma, c.pro.id, 'Granola de prueba', undefined, new Date(Date.now() - 60_000));
    const g = await guardada(c, await nueva(c), { structure: estructura(propio.catalogItemId, c.pollo), name: 'Con granola' });
    const v = await prisma.versionDeElementoNutricional.findUniqueOrThrow({ where: { id: propio.versionId } });
    await prisma.versionDeElementoNutricional.create({ data: { elementoId: v.elementoId, predecesoraId: v.id, nombre: v.nombre, composicion: v.composicion!, disponibilidad: 'RETIRADO', procedencia: v.procedencia! } });
    const leidaDeNuevo = leida((await pro(c).get(`${EN_CURSO}/${g.draftId}`).expect(200)).body);
    expect(leidaDeNuevo.items[propio.catalogItemId]).toEqual({ name: 'Granola de prueba', available: false });
    const otraVez = await guardada(c, g, { structure: g.structure });
    expect(codigos((await revisada(c, otraVez)).issues)).toEqual(['CATALOG_REFERENCE_INVALID dayTypes[0].meals[0].options[0].items[0].catalogItemId']);
    expect((await publicar(c, otraVez).expect(422)).body.error.code).toBe('OPERATION_NOT_READY');
    await guardar(c, await nueva(c), { structure: estructura(propio.catalogItemId, c.pollo) }).expect(422);
  });

  it('una opción de receta se guarda como su cita y se lee con los alimentos de una porción', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const receta = (await crearReceta(app, c.pro, cuerpoDeReceta(RECETAS[2]!, await alimentosUsda(app, c.pro))).expect(201)).body.data as { recipeVersionId: string };
    const g = await guardada(c, await nueva(c), { structure: estructuraConRecetas([{ label: 'Lentejas', recipeVersionId: receta.recipeVersionId }], c.pollo), name: 'Con receta', copyQuantities: true });
    const opcion = (s: PreparacionDePlantillaDeComidas['structure']) => s.dayTypes[0]!.meals[0]!.options[0]!;
    const enLaBase = async () => opcion((await prisma.preparacionDePlantillaNutricional.findUniqueOrThrow({ where: { id: g.draftId } })).estructura as unknown as PreparacionDePlantillaDeComidas['structure']);
    expect(opcion(g.structure).items.length).toBeGreaterThan(1);
    expect(g.recipes[receta.recipeVersionId]).toMatchObject({ origin: 'OWN' });
    expect(await enLaBase()).toMatchObject({ recipeVersionId: receta.recipeVersionId, items: [] });
    // El editor devuelve lo que leyó: sigue siendo la receta, no una copia adaptada.
    const g2 = await guardada(c, g, { structure: g.structure });
    expect(await enLaBase()).toMatchObject({ recipeVersionId: receta.recipeVersionId, items: [] });
    expect((await revisada(c, g2)).toComplete).toEqual([]);
    const t = await publicada(c, g2);
    expect(t.structure.dayTypes[0]!.meals[0]!.options[0]!.recipeVersionId).toBe(receta.recipeVersionId);
    // Abrirla de nuevo no es un cambio.
    expect(codigos((await revisada(c, await abierta(c, t.templateId))).issues)).toEqual(['TEMPLATE_UNCHANGED dayTypes']);
  });
});

describe('DL-266 · cambiar una plantilla existente', () => {
  it('una sola preparación; sin cambios no hay versión; guardar suma la siguiente y descartar no toca nada', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    // Guardada por API-TPN-01, que no le pone identificadores: igual tiene que reconocer que no cambió.
    const t = PlantillaNutricionalResponseSchema.parse((await pro(c).post(PLANTILLAS, claveDeIdempotencia()).send({ name: 'Molde', description: 'De siempre', structure: estructura(c.arroz, c.pollo), copyQuantities: true }).expect(201)).body).data;
    const p = await abierta(c, t.templateId);
    expect(p).toMatchObject({ templateId: t.templateId, baseVersionId: t.versionId, baseVersionNumber: 1, name: 'Molde', description: 'De siempre', templateState: 'ACTIVE', copyQuantities: true });
    expect((await abierta(c, t.templateId, 200)).draftId).toBe(p.draftId);
    expect(codigos((await revisada(c, p)).issues)).toEqual(['TEMPLATE_UNCHANGED dayTypes']);
    await publicar(c, p).expect(422);
    expect((await guardar(c, p, { structure: p.structure, name: 'Otro' }).expect(422)).body.error.details.issues[0].code).toBe('TEMPLATE_METADATA_NOT_IN_DRAFT');

    const cambiada = structuredClone(p.structure);
    cambiada.dayTypes[0]!.meals.pop();
    const v2 = await publicada(c, await guardada(c, p, { structure: cambiada }));
    expect(v2).toMatchObject({ templateId: t.templateId, versionNumber: 2, mealCount: 1, copiedQuantities: true, name: 'Molde' });
    expect((await prisma.versionDePlantillaDePlanNutricional.findUniqueOrThrow({ where: { id: t.versionId } })).numero).toBe(1);

    const otra = await abierta(c, t.templateId);
    await pro(c).post(`${EN_CURSO}/${otra.draftId}/discard`, claveDeIdempotencia()).send({ expectedVersion: otra.version }).expect(200);
    expect(PlantillaNutricionalResponseSchema.parse((await pro(c).get(`${PLANTILLAS}/${t.templateId}`).expect(200)).body).data).toEqual(v2);

    // Una copia es otra plantilla, con su nombre.
    expect(await nueva(c, { fromTemplateVersionId: v2.versionId })).toMatchObject({ templateId: null, name: 'Molde · copia', description: 'De siempre', copyQuantities: true, mealCount: 1 });
  });

  it('si la plantilla cambió por otro lado, 409; archivada, 422, y su preparación espera', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const t = await plantilla(c, 'Compartida');
    const p = await abierta(c, t.templateId);
    const cambiada = structuredClone(p.structure);
    cambiada.dayTypes[0]!.meals.pop();
    const g = await guardada(c, p, { structure: cambiada });
    await pro(c).patch(`${PLANTILLAS}/${t.templateId}`).send({ expectedVersion: t.version, state: 'ARCHIVED' }).expect(200);
    expect((await revisada(c, g)).issues).toEqual([{ code: 'TEMPLATE_ARCHIVED', path: 'templateId' }]);
    expect((await publicar(c, g).expect(422)).body.error.code).toBe('TEMPLATE_ARCHIVED');
    await pro(c).patch(`${PLANTILLAS}/${t.templateId}`).send({ expectedVersion: 'v2', state: 'ACTIVE' }).expect(200);
    await pro(c).post(`${PLANTILLAS}/${t.templateId}/versions`, claveDeIdempotencia()).send({ expectedVersion: 'v3', structure: estructura(c.pollo, c.arroz) }).expect(201);
    expect((await publicar(c, g).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
  });

  it('es de quien la hizo: otro profesional de Nutrición, 404; quien entrena o una persona, 403', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const t = await plantilla(c, 'Mía');
    const p = await abierta(c, t.templateId);
    const otro = await circuitoListoParaPlanificar(app, etiqueta());
    await pro(otro).get(`${EN_CURSO}/${p.draftId}`).expect(404);
    await guardar(otro, p, { structure: p.structure }).expect(404);
    await publicar(otro, p).expect(404);
    await pro(otro).post(`${EN_CURSO}/${p.draftId}/discard`, claveDeIdempotencia()).send({ expectedVersion: p.version }).expect(404);
    await pro(otro).put(`${PLANTILLAS}/${t.templateId}/draft`).send({}).expect(404);
    await pro(otro).post(EN_CURSO, claveDeIdempotencia()).send({ fromTemplateVersionId: t.versionId }).expect(404);
    expect((await pro(otro).get(EN_CURSO).expect(200)).body.data).toEqual([]);
    const entrena = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    for (const token of [entrena.pro.token, c.ase.token]) await conSesion(app, token).get(EN_CURSO).expect(403);
  });
});

describe('DL-266 · escrituras a la vez (la base las ordena; nunca un 500)', () => {
  /** Una transacción retiene la fila hasta que la base dice que los pedidos la esperan (`pg_stat_activity`). Sin pausas. */
  async function conLaFila<T>(tabla: 'preparacion' | 'plantilla', id: string, esperan: number, pedidos: () => Promise<T>[]): Promise<T[]> {
    let enviados: Promise<T[]> | undefined;
    await prisma.$transaction(
      async (tx) => {
        if (tabla === 'preparacion') await tx.$queryRaw`SELECT 1 FROM "preparacion_de_plantilla_nutricional" WHERE "id" = ${id}::uuid FOR UPDATE`;
        else await tx.$queryRaw`SELECT 1 FROM "plantilla_de_plan_nutricional" WHERE "id" = ${id}::uuid FOR UPDATE`;
        enviados = Promise.all(pedidos());
        await esperarQueEsperen(prisma, esperan, { que: `${esperan} pedidos esperando la ${tabla}` });
      },
      { timeout: 40_000, maxWait: 10_000 },
    );
    return enviados as Promise<T[]>;
  }
  const uno = (codigo: string) => [codigo, '409 VERSION_CONFLICT', '409 VERSION_CONFLICT', '409 VERSION_CONFLICT'];

  it('de cuatro autoguardados queda uno; de cuatro «Guardar», una sola plantilla; dos «Editar» dan la misma preparación', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const p = await nueva(c);
    const guardados = await conLaFila('preparacion', p.draftId, 4, () => [1, 2, 3, 4].map((i) => guardar(c, p, { structure: estructura(c.arroz, c.pollo), name: `A la vez ${i}` }).then((r) => r)));
    expect(resumenDeRespuestas(guardados)).toEqual(uno('200'));
    const publicaciones = await conLaFila('preparacion', p.draftId, 4, () => [1, 2, 3, 4].map(() => publicar(c, { ...p, version: 'v2' }).then((r) => r)));
    expect(resumenDeRespuestas(publicaciones)).toEqual(uno('201'));
    const plantillas = await prisma.plantillaDePlanNutricional.findMany({ where: { profesionalId: c.pro.id }, include: { versiones: true } });
    expect(plantillas.map((x) => x.versiones.length)).toEqual([1]);
    const aperturas = await conLaFila('plantilla', plantillas[0]!.id, 2, () => [1, 2].map(() => pro(c).put(`${PLANTILLAS}/${plantillas[0]!.id}/draft`).send({}).then((r) => r)));
    expect(aperturas.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(new Set(aperturas.map((r) => leida(r.body).draftId)).size).toBe(1);
  });
});
