/**
 * PF-09 · plantillas de plan de comidas del profesional (API-TPN-01..05 y API-NUT-07 con `fromTemplateVersionId`; DL-108).
 * El mismo molde que las de entrenamiento; lo propio de nutrición: las cantidades no se copian por defecto (D-2) y la
 * estructura se valida con los elementos del catálogo disponibles para el profesional.
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_RECETAS_EN_PLANTILLAS, ListaDePlantillasNutricionalesResponseSchema, PlanResponseSchema, PlantillaNutricionalResponseSchema, estructuraNutricionalComoEntrada, type VersionDePlan } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, claveDeIdempotencia, conSesion, resumenDeRespuestas, simultaneos } from './soporte-api';
import { circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';
import { conLaApk } from './soporte-por-serie';
import { RECETAS, alimentosUsda, crearReceta, cuerpoDeReceta, estructuraConRecetas } from './soporte-recetas';
import { activar, alimentoSinCompartir, circuitoListoParaPlanificar, crearBorrador, estructura, type Circuito } from './soporte-nutricion';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = () => `tpn-${++contador}-${randomUUID().slice(0, 4)}`;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const RUTA = '/api/v1/nutrition/plan-templates';
/** La estructura de prueba con una nota en un ítem, para ver qué se copia y qué no. */
function estructuraConNota(c: Circuito): Record<string, unknown> {
  const e = estructura(c.arroz, c.pollo) as { dayTypes: { meals: { options: { items: Record<string, unknown>[] }[] }[] }[] };
  e.dayTypes[0]!.meals[0]!.options[0]!.items[0]!.note = 'Cocinar con poca sal.';
  return e;
}
const crear = (c: Circuito, cuerpo: Record<string, unknown>) => conSesion(app, c.pro.token).post(RUTA, claveDeIdempotencia()).send(cuerpo);
const cantidadesDe = (s: unknown) => JSON.stringify(s).match(/"quantity":(\{[^}]*\}|null)/g) ?? [];

describe('API-TPN · plantillas de comidas propias', () => {
  it('guarda sin cantidades por defecto y con ellas si se pide; conserva la nota; cuenta comidas; nombres del catálogo en el detalle', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const r = await crear(c, { name: 'Semana tipo', description: 'Cuatro comidas', structure: estructuraConNota(c) }).expect(201);
    const t = PlantillaNutricionalResponseSchema.parse(r.body).data;
    expect(t).toMatchObject({ name: 'Semana tipo', state: 'ACTIVE', copiedQuantities: false, versionNumber: 1, version: 'v1', origin: null });
    expect(t.mealCount).toBeGreaterThan(0);
    expect(cantidadesDe(t.structure).every((q) => q === '"quantity":null')).toBe(true);
    expect(JSON.stringify(t.structure)).toContain('Cocinar con poca sal.');
    expect(JSON.stringify(r.body)).not.toContain(c.ase.id);
    expect(Object.values(t.items).map((i) => i.name).sort()).toEqual(['Arroz blanco', 'Pechuga de pollo']);

    const con = PlantillaNutricionalResponseSchema.parse((await crear(c, { name: 'Con cantidades', structure: estructuraConNota(c), copyQuantities: true }).expect(201)).body).data;
    expect(con.copiedQuantities).toBe(true);
    expect(cantidadesDe(con.structure).some((q) => q !== '"quantity":null')).toBe(true);

    const lista = ListaDePlantillasNutricionalesResponseSchema.parse((await conSesion(app, c.pro.token).get(RUTA).expect(200)).body);
    expect(lista.data.map((p) => p.name)).toEqual(['Con cantidades', 'Semana tipo']);
  });

  it('lo ajeno es 404 neutral; un asesorado o un entrenador, 403; nombre repetido 409; elemento ajeno 422', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const t = PlantillaNutricionalResponseSchema.parse((await crear(c, { name: 'Mía', structure: estructura(c.arroz, c.pollo) }).expect(201)).body).data;
    const otro = await circuitoListoParaPlanificar(app, etiqueta());
    await conSesion(app, otro.pro.token).get(`${RUTA}/${t.templateId}`).expect(404);
    await conSesion(app, otro.pro.token).patch(`${RUTA}/${t.templateId}`).send({ expectedVersion: 'v1', state: 'ARCHIVED' }).expect(404);
    await conSesion(app, c.ase.token).get(RUTA).expect(403);
    const entrenador = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    await conSesion(app, entrenador.pro.token).get(RUTA).expect(403);
    expect((await crear(c, { name: 'MÍA', structure: estructura(c.arroz, c.pollo) }).expect(409)).body.error.code).toBe('TEMPLATE_NAME_TAKEN');
    // Un alimento cargado a mano por otro profesional que no se compartió (DL-180, NUA-D05) no está disponible para este: la
    // plantilla no se guarda.
    const ajeno = (await alimentoSinCompartir(prisma, otro.pro.id, `Quinoa ajena ${randomUUID().slice(0, 6)}`)).catalogItemId;
    expect((await crear(c, { name: 'Ajeno', structure: estructura(ajeno, c.pollo) }).expect(422)).body.error.code).toBe('VALIDATION_FAILED');
  });

  it('aplicar: el borrador nace con origen (que el titular no ve), la plantilla no ata al plan; archivada y fuentes excluyentes', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const t = PlantillaNutricionalResponseSchema.parse((await crear(c, { name: 'Molde', structure: estructuraConNota(c), copyQuantities: true }).expect(201)).body).data;
    const planes = `/api/v1/advisees/${c.ase.id}/nutrition/plans`;
    const creado = await conSesion(app, c.pro.token).post(planes, claveDeIdempotencia()).send({ objectiveVersionId: c.objectiveVersionId, fromTemplateVersionId: t.versionId }).expect(201);
    const plan = PlanResponseSchema.parse(creado.body).data;
    expect(plan.state).toBe('DRAFT');
    expect(plan.templateOrigin).toEqual({ templateId: t.templateId, templateVersionId: t.versionId });
    expect(plan.dayTypes.length).toBeGreaterThan(0);
    expect(JSON.stringify(plan)).toContain('Cocinar con poca sal.');
    await activar(app, c.pro, plan.planId, plan.version).expect(200);
    const comoTitular = (await conSesion(app, c.ase.token).get(`/api/v1/nutrition/plans/${plan.planId}`).expect(200)).body.data as Record<string, unknown>;
    expect('templateOrigin' in comoTitular).toBe(false);
    const comoProfesional = (await conSesion(app, c.pro.token).get(`/api/v1/nutrition/plans/${plan.planId}`).expect(200)).body.data as Record<string, unknown>;
    expect(comoProfesional.templateOrigin).toEqual({ templateId: t.templateId, templateVersionId: t.versionId });
    // Una versión nueva de la plantilla no toca el plan; archivada no se aplica; dos fuentes son 422.
    await conSesion(app, c.pro.token).post(`${RUTA}/${t.templateId}/versions`, claveDeIdempotencia()).send({ expectedVersion: 'v1', structure: estructura(c.arroz, c.pollo) }).expect(201);
    expect(((await conSesion(app, c.pro.token).get(`/api/v1/nutrition/plans/${plan.planId}`).expect(200)).body.data as { templateOrigin: unknown }).templateOrigin).toEqual({ templateId: t.templateId, templateVersionId: t.versionId });
    await conSesion(app, c.pro.token).patch(`${RUTA}/${t.templateId}`).send({ expectedVersion: 'v2', state: 'ARCHIVED' }).expect(200);
    const b = await crearBorrador(app, c);
    expect(b.planId).toBeTruthy();
    const d = await circuitoListoParaPlanificar(app, etiqueta(), c.pro);
    expect((await conSesion(app, c.pro.token).post(`/api/v1/advisees/${d.ase.id}/nutrition/plans`, claveDeIdempotencia()).send({ objectiveVersionId: d.objectiveVersionId, fromTemplateVersionId: t.versionId }).expect(422)).body.error.code).toBe('TEMPLATE_ARCHIVED');
    expect((await conSesion(app, c.pro.token).post(`/api/v1/advisees/${d.ase.id}/nutrition/plans`, claveDeIdempotencia()).send({ objectiveVersionId: d.objectiveVersionId, fromTemplateVersionId: t.versionId, initialStructure: estructura(c.arroz, c.pollo) }).expect(422)).body.error.code).toBe('VALIDATION_FAILED');
    await conSesion(app, c.pro.token).post(`/api/v1/advisees/${d.ase.id}/nutrition/plans`, claveDeIdempotencia()).send({ objectiveVersionId: d.objectiveVersionId, fromTemplateVersionId: randomUUID() }).expect(404);
  });
});

describe('DL-258 · una plantilla de comidas guarda la receta de cada opción', () => {
  const deLaBase = async (versionId: string) =>
    (await prisma.versionDePlantillaDePlanNutricional.findUniqueOrThrow({ where: { id: versionId } })).estructura as unknown as { dayTypes: { meals: { options: Record<string, unknown>[] }[] }[] };
  async function conReceta() {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const receta = (await crearReceta(app, c.pro, cuerpoDeReceta(RECETAS[2]!, await alimentosUsda(app, c.pro))).expect(201)).body.data as { recipeId: string; recipeVersionId: string };
    return { c, receta, web: conLaApk(app, c.pro.token, CAPACIDAD_RECETAS_EN_PLANTILLAS), deReceta: estructuraConRecetas([{ label: 'Lentejas', recipeVersionId: receta.recipeVersionId }], c.pollo) };
  }

  it('se guarda la cita, sale con sus alimentos y su nombre, y al aplicarla la opción sigue siendo esa receta', async () => {
    const { c, receta, web, deReceta } = await conReceta();
    const t = PlantillaNutricionalResponseSchema.parse((await web.post(RUTA).send({ name: 'Con receta', structure: deReceta }).expect(201)).body).data;
    const opcion = t.structure.dayTypes[0]!.meals[0]!.options[0]!;
    expect(opcion.recipeVersionId).toBe(receta.recipeVersionId);
    expect(opcion.items.length).toBeGreaterThan(1);
    expect(opcion.items.every((i) => (i.quantity?.value ?? 0) > 0 && t.items[i.catalogItemId]?.available)).toBe(true);
    // La cena a mano, sin sus cantidades, como siempre.
    expect(t.structure.dayTypes[0]!.meals[1]!.options[0]!.items[0]!.quantity).toBeNull();
    expect(t.recipes).toEqual({ [receta.recipeVersionId]: { recipeId: receta.recipeId, recipeVersionId: receta.recipeVersionId, versionNumber: 1, name: RECETAS[2]!.name, servings: Number(RECETAS[2]!.servings), origin: 'OWN' } });
    // En la base queda la cita sola: la porción es de la receta.
    expect((await deLaBase(t.versionId)).dayTypes[0]!.meals[0]!.options[0]).toEqual({ label: 'Lentejas', items: [], recipeVersionId: receta.recipeVersionId });
    // Un cliente anterior, con su esquema estricto, recibe los mismos alimentos sin el campo nuevo.
    const antes = (await conSesion(app, c.pro.token).get(`${RUTA}/${t.templateId}`).expect(200)).body.data;
    expect('recipes' in antes).toBe(false);
    expect(antes.structure).toEqual(t.structure);
    // Al aplicarla, el plan la arma como cualquier opción de receta, y se puede activar.
    const creado = await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, fromTemplateVersionId: t.versionId }).expect(201);
    const enElPlan = creado.body.data.dayTypes[0].meals[0].options[0];
    expect(enElPlan.recipe).toMatchObject({ recipeId: receta.recipeId, origin: 'OWN', adapted: false });
    expect(enElPlan.items.map((i: { catalogItemId: string; quantity: unknown }) => [i.catalogItemId, i.quantity])).toEqual(opcion.items.map((i) => [i.catalogItemId, i.quantity]));
  });

  it('ida y vuelta: desde un plan activo la receta viaja; adaptada, solo si se copian las cantidades', async () => {
    const { c, receta, web, deReceta } = await conReceta();
    const borrador = (await crearBorrador(app, c)) as { planId: string; version: string };
    const editar = (expectedVersion: string, changes: unknown) => conSesion(app, c.pro.token).patch(`/api/v1/nutrition/plans/${borrador.planId}`).send({ expectedVersion, changes });
    const armado = (await editar(borrador.version, deReceta).expect(200)).body.data as VersionDePlan;
    const adaptada = estructuraNutricionalComoEntrada(armado);
    expect(adaptada.dayTypes[0]!.meals[0]!.options[0]!.recipeVersionId).toBe(receta.recipeVersionId);
    adaptada.dayTypes[0]!.meals[0]!.options[0]!.items[0]!.quantity = { value: 33, unit: 'g' };
    adaptada.dayTypes[0]!.meals[1]!.options[0]!.items[0]!.quantity = { value: 160, unit: 'g' };
    const guardado = (await editar(armado.version, adaptada).expect(200)).body.data as VersionDePlan;
    await activar(app, c.pro, guardado.planId, guardado.version).expect(200);
    const activo = (await conSesion(app, c.pro.token).get(`/api/v1/nutrition/plans/${guardado.planId}`).expect(200)).body.data as VersionDePlan;
    const structure = estructuraNutricionalComoEntrada(activo);
    const con = PlantillaNutricionalResponseSchema.parse((await web.post(RUTA).send({ name: 'Adaptada', structure, copyQuantities: true }).expect(201)).body).data;
    expect(con.structure.dayTypes[0]!.meals[0]!.options[0]).toMatchObject({ recipeVersionId: receta.recipeVersionId, items: expect.arrayContaining([expect.objectContaining({ quantity: { value: 33, unit: 'g' } })]) });
    const sin = PlantillaNutricionalResponseSchema.parse((await web.post(RUTA).send({ name: 'De la receta', structure }).expect(201)).body).data;
    expect(JSON.stringify(sin.structure)).not.toContain('"value":33');
    expect((await deLaBase(sin.versionId)).dayTypes[0]!.meals[0]!.options[0]!.items).toEqual([]);
    // Lo que se leyó se puede volver a guardar tal cual, y queda igual.
    const otra = PlantillaNutricionalResponseSchema.parse((await web.post(`${RUTA}/${sin.templateId}/versions`).send({ expectedVersion: sin.version, structure: sin.structure, copyQuantities: true }).expect(201)).body).data;
    expect(otra.structure).toEqual(sin.structure);
    expect((await deLaBase(otra.versionId)).dayTypes[0]!.meals[0]!.options[0]!.items).toEqual([]);
  });

  it('la receta de otro profesional o una inexistente no se guarda', async () => {
    const { web, c } = await conReceta();
    const ajena = (await conReceta()).receta;
    for (const recipeVersionId of [ajena.recipeVersionId, randomUUID()]) {
      const r = await web.post(RUTA).send({ name: 'Ajena', structure: estructuraConRecetas([{ label: 'X', recipeVersionId }], c.pollo) }).expect(422);
      expect(r.body.error.details.issues).toEqual([{ code: 'RECIPE_REFERENCE_INVALID', path: 'dayTypes[0].meals[0].options[0].recipeVersionId' }]);
    }
  });
});

describe('API-TPN · escrituras simultáneas (la base decide; nunca un 500)', () => {
  const N = 6;
  const repetido = (codigo: string) => Array<string>(N - 1).fill(codigo);

  it('crear con el mismo nombre, editar y versionar con la misma expectedVersion, renombrar al mismo nombre: un solo éxito y el resto 409 con su código', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const pro = conSesion(app, c.pro.token);
    const creaciones = await simultaneos(N, () => crear(c, { name: 'Simultánea', structure: estructura(c.arroz, c.pollo) }));
    expect(resumenDeRespuestas(creaciones)).toEqual(['201', ...repetido('409 TEMPLATE_NAME_TAKEN')]);
    const t = PlantillaNutricionalResponseSchema.parse(creaciones.find((r) => r.status === 201)!.body).data;

    const ediciones = await simultaneos(N, (i) => pro.patch(`${RUTA}/${t.templateId}`).send({ expectedVersion: t.version, name: `Renombrada ${i}` }));
    expect(resumenDeRespuestas(ediciones)).toEqual(['200', ...repetido('409 VERSION_CONFLICT')]);
    const editada = PlantillaNutricionalResponseSchema.parse((await pro.get(`${RUTA}/${t.templateId}`).expect(200)).body).data;
    expect(editada.version).toBe('v2');

    const versiones = await simultaneos(N, () => pro.post(`${RUTA}/${t.templateId}/versions`).send({ expectedVersion: editada.version, structure: estructura(c.arroz, c.pollo) }));
    expect(resumenDeRespuestas(versiones)).toEqual(['201', ...repetido('409 VERSION_CONFLICT')]);
    const versionada = PlantillaNutricionalResponseSchema.parse((await pro.get(`${RUTA}/${t.templateId}`).expect(200)).body).data;
    expect(versionada).toMatchObject({ version: 'v3', versionNumber: 2 });

    const otras: { templateId: string; version: string }[] = [];
    for (let i = 0; i < N; i += 1) otras.push(PlantillaNutricionalResponseSchema.parse((await crear(c, { name: `Otra ${i}`, structure: estructura(c.arroz, c.pollo) }).expect(201)).body).data);
    const renombres = await simultaneos(N, (i) => pro.patch(`${RUTA}/${otras[i]!.templateId}`).send({ expectedVersion: otras[i]!.version, name: 'Mismo nombre' }));
    expect(resumenDeRespuestas(renombres)).toEqual(['200', ...repetido('409 TEMPLATE_NAME_TAKEN')]);
  });
});
