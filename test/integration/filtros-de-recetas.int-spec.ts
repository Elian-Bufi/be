/**
 * DL-238 · los filtros al elegir recetas, contra PostgreSQL real (API-REC-02 y API-RCT-01, con los parámetros nuevos):
 * - el tipo de comida se guarda con la receta (API-REC-01 y 04) fuera de la versión: cambiarlo no crea una versión nueva
 *   aparte de la que crea la edición, y sin tipo es «Sin indicar» (`UNSPECIFIED` en el filtro);
 * - «Contiene» y «Sin» un alimento del catálogo, desde los ingredientes de la versión vigente;
 * - la proteína y las calorías de una porción, del cálculo guardado;
 * - el orden por uso y la paginación con cursor de posición;
 * - el Recetario de BE: la semilla trae el tipo de cada receta (tipos-de-comida.json) y una copia nace con el de su origen;
 * - lo que no se entiende es 400 con la ruta del parámetro.
 */
import type { INestApplication } from '@nestjs/common';
import { DetalleDeRecetaResponseSchema, ListaDeRecetasResponseSchema, RecetaResponseSchema } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { leerSemillaDelRecetario, sembrarRecetario } from '../../apps/api/src/nutricion/semilla-del-recetario';
import { RAIZ } from './soporte';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { activar, circuitoListoParaPlanificar, crearBorrador, patchConSesion } from './soporte-nutricion';
import { alimentosUsda, crearReceta, cuerpoDeReceta, estructuraConRecetas, RECETAS, type AlimentoDelCatalogo } from './soporte-recetas';
import { prepararProfesional, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let pro: Parte;
let alimentos: Map<string, AlimentoDelCatalogo>;
const ids: Record<string, string> = {};

beforeAll(async () => {
  app = await appDePrueba();
  pro = await prepararProfesional(app, 'filtros-de-recetas', ['NUTRICION']);
  alimentos = await alimentosUsda(app, pro);
  // Tres propias: la primera de almuerzo o cena, la segunda snack y postre, la tercera sin tipo.
  const tipos = [['LUNCH_OR_DINNER'], ['DESSERT', 'SNACK'], undefined];
  for (const [n, receta] of RECETAS.slice(0, 3).entries()) {
    const cuerpo = { ...cuerpoDeReceta(receta, alimentos), name: `Filtro ${n + 1} ${receta.name}`, ...(tipos[n] ? { mealTypes: tipos[n] } : {}) };
    ids[`r${n + 1}`] = RecetaResponseSchema.parse((await crearReceta(app, pro, cuerpo).expect(201)).body).data.recipeId;
  }
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const listar = async (query: string) => ListaDeRecetasResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes?${query}`).expect(200)).body);
const nombres = (l: { data: { recipeId: string }[] }) => l.data.map((r) => Object.entries(ids).find(([, id]) => id === r.recipeId)?.[0]).filter(Boolean);

describe('DL-238 · los filtros de las recetas propias (API-REC-02)', () => {
  it('el tipo de comida: se devuelve en orden, filtra por alguno y «Sin indicar» trae las que no tienen', async () => {
    const todas = await listar('limit=50');
    expect(todas.data.find((r) => r.recipeId === ids.r2)!.mealTypes).toEqual(['SNACK', 'DESSERT']);
    expect(todas.data.find((r) => r.recipeId === ids.r3)!.mealTypes).toEqual([]);
    expect(nombres(await listar('mealType=SNACK'))).toEqual(['r2']);
    expect(new Set(nombres(await listar('mealType=LUNCH_OR_DINNER,DESSERT')))).toEqual(new Set(['r1', 'r2']));
    expect(nombres(await listar('mealType=UNSPECIFIED'))).toEqual(['r3']);
  });

  it('el nombre, por palabras en cualquier orden y sin tildes («arroz pollo» encuentra «Pollo … arroz»)', async () => {
    const s = conSesion(app, pro.token);
    const nombre = 'Pollo al horno con arroz y limón';
    const id = RecetaResponseSchema.parse((await crearReceta(app, pro, { ...cuerpoDeReceta(RECETAS[0]!, alimentos), name: nombre }).expect(201)).body).data.recipeId;
    for (const q of ['arroz pollo', 'LIMON arroz', 'pollo']) {
      const l = ListaDeRecetasResponseSchema.parse((await s.get(`/api/v1/nutrition/recipes?q=${encodeURIComponent(q)}`).expect(200)).body);
      expect(l.data.map((r) => r.recipeId)).toContain(id);
    }
    expect(ListaDeRecetasResponseSchema.parse((await s.get('/api/v1/nutrition/recipes?q=arroz%20pescado').expect(200)).body).data.map((r) => r.recipeId)).not.toContain(id);
  });
  it('«Contiene» y «Sin» un alimento, desde los ingredientes de la versión vigente', async () => {
    const r1 = DetalleDeRecetaResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes/${ids.r1}`).expect(200)).body).data;
    const propio = r1.ingredients.find((i) => !RECETAS[1]!.items.some((x) => alimentos.get(x.food_id)?.catalogItemId === i.catalogItemId))!;
    expect(nombres(await listar(`containsFood=${propio.catalogItemId}`))).toEqual(['r1']);
    expect(nombres(await listar(`withoutFood=${propio.catalogItemId}`))).not.toContain('r1');
  });

  it('la proteína y las calorías de una porción, del cálculo guardado', async () => {
    const todas = (await listar('limit=50')).data.filter((r) => Object.values(ids).includes(r.recipeId));
    const proteina = (r: (typeof todas)[number]) => Number(r.calculation.perServing.proteinG.value);
    const kcal = (r: (typeof todas)[number]) => Number(r.calculation.perServing.energyKcal.value);
    const corte = Math.max(...todas.map(proteina));
    expect(nombres(await listar(`minProteinG=${Math.floor(corte)}`))).toEqual(nombres({ data: todas.filter((r) => proteina(r) >= Math.floor(corte)) }));
    const [a, b] = [Math.min(...todas.map(kcal)), Math.max(...todas.map(kcal))];
    expect(new Set(nombres(await listar(`minKcal=${Math.floor(a)}&maxKcal=${Math.ceil(b)}`)))).toEqual(new Set(['r1', 'r2', 'r3']));
    expect(nombres(await listar(`minKcal=${Math.ceil(b) + 1}`))).toEqual([]);
  });

  it('editar con el tipo lo cambia; sin el campo, lo deja; y la paginación filtrada usa un cursor de posición', async () => {
    const r3 = DetalleDeRecetaResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes/${ids.r3}`).expect(200)).body).data;
    const cuerpo = { ...cuerpoDeReceta(RECETAS[2]!, alimentos), name: r3.name, expectedVersion: r3.version, mealTypes: ['DRINK'] };
    const editada = RecetaResponseSchema.parse((await conSesion(app, pro.token).patch(`/api/v1/nutrition/recipes/${ids.r3}`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(200)).body).data;
    expect(editada.mealTypes).toEqual(['DRINK']);
    const sinCampo = { ...cuerpoDeReceta(RECETAS[2]!, alimentos), name: r3.name, expectedVersion: editada.version };
    expect(RecetaResponseSchema.parse((await conSesion(app, pro.token).patch(`/api/v1/nutrition/recipes/${ids.r3}`).set('Idempotency-Key', claveDeIdempotencia()).send(sinCampo).expect(200)).body).data.mealTypes).toEqual(['DRINK']);
    const p1 = await listar('mealType=LUNCH_OR_DINNER,DESSERT,DRINK&limit=2&sort=use');
    expect(p1.data).toHaveLength(2);
    expect(p1.page.hasMore).toBe(true);
    const p2 = await listar(`mealType=LUNCH_OR_DINNER,DESSERT,DRINK&limit=2&sort=use&cursor=${p1.page.nextCursor}`);
    expect(new Set([...nombres(p1), ...nombres(p2)])).toEqual(new Set(['r1', 'r2', 'r3']));
  });

  it('el panel de recetas (pedido del 10/12): cada receta dice en cuántos planes está y la lista, cuántas cumplen lo pedido', async () => {
    const antes = await listar('mealType=LUNCH_OR_DINNER,DESSERT&limit=1&sort=use');
    expect(antes.data.every((r) => r.usedInPlans === 0)).toBe(true);
    // `total` cuenta todas las páginas, no solo la que llega.
    expect(antes.total).toBe(2);
    expect((await listar('limit=1')).total).toBeGreaterThanOrEqual(3);
    expect((await listar('minKcal=4999')).total).toBe(0);
    // r1 en el plan vigente de una persona: la lista lo dice (y por uso, va primero).
    const r1 = (await listar('limit=50')).data.find((r) => r.recipeId === ids.r1)!;
    const c = await circuitoListoParaPlanificar(app, 'filtros-de-recetas-uso', pro);
    const borrador = await crearBorrador(app, c);
    const conReceta = await patchConSesion(app, pro.token, `/api/v1/nutrition/plans/${borrador.planId}`)
      .send({ expectedVersion: borrador.version, changes: estructuraConRecetas([{ label: r1.name, recipeVersionId: r1.recipeVersionId }], c.pollo) })
      .expect(200);
    // Cuenta la versión vigente (la activada), no un borrador.
    expect((await listar('limit=50')).data.find((r) => r.recipeId === ids.r1)!.usedInPlans).toBe(0);
    await activar(app, pro, borrador.planId, conReceta.body.data.version).expect(200);
    const despues = await listar('mealType=LUNCH_OR_DINNER,DESSERT&limit=50&sort=use');
    expect(despues.data[0]).toMatchObject({ recipeId: ids.r1, usedInPlans: 1 });
    expect(despues.data.slice(1).every((r) => r.usedInPlans === 0)).toBe(true);
    // Sin filtros ni orden por uso, igual.
    expect((await listar('limit=50')).data.find((r) => r.recipeId === ids.r1)!.usedInPlans).toBe(1);
  });

  it('lo que no se entiende es 400 con la ruta del parámetro', async () => {
    const s = conSesion(app, pro.token);
    for (const [q, path] of [
      ['mealType=CENA', 'mealType'],
      ['containsFood=no-es-un-id', 'containsFood'],
      ['minProteinG=mucha', 'minProteinG'],
      ['minKcal=500&maxKcal=100', 'maxKcal'],
      ['sort=name', 'sort'],
    ]) {
      const r = await s.get(`/api/v1/nutrition/recipes?${q}`).expect(400);
      expect(r.body.error.details.issues).toEqual([{ code: 'INVALID_FILTER', path }]);
    }
  });
});

describe('DL-238 · el Recetario de BE (API-RCT-01)', () => {
  it('la semilla trae el tipo de cada receta; filtra por tipo y por calorías; una copia nace con el tipo de su origen', async () => {
    const semilla = leerSemillaDelRecetario(RAIZ);
    await sembrarRecetario(prisma, semilla, { prueba: 'DL-238' });
    const r003 = semilla.find((r) => r.codigo === 'R003')!;
    expect(r003.tiposDeComida).toEqual(['DESAYUNO_O_MERIENDA', 'SNACK']);
    const s = conSesion(app, pro.token);
    const snacks = ListaDeRecetasResponseSchema.parse((await s.get('/api/v1/nutrition/recipe-book?mealType=SNACK&limit=50').expect(200)).body).data;
    expect(snacks.map((r) => r.name)).toContain(r003.nombre);
    expect(snacks.every((r) => r.mealTypes.includes('SNACK'))).toBe(true);
    const deSnack = ListaDeRecetasResponseSchema.parse((await s.get('/api/v1/nutrition/recipe-book?mealType=SNACK&limit=2').expect(200)).body);
    expect(deSnack.total).toBe(snacks.length);
    expect(deSnack.data.every((r) => r.usedInPlans === 0)).toBe(true);
    expect(snacks.map((r) => r.name)).not.toContain(semilla.find((r) => r.codigo === 'R006')!.nombre);
    const delRecetario = snacks.find((r) => r.name === r003.nombre)!;
    const copia = RecetaResponseSchema.parse((await s.post(`/api/v1/nutrition/recipe-book/${delRecetario.recipeId}/copies`).send({}).expect(201)).body).data;
    expect(copia.mealTypes).toEqual(['BREAKFAST_OR_SNACK_MEAL', 'SNACK']);
    // El orden por uso y por nombre responden; «recent» no es un orden del recetario.
    await s.get('/api/v1/nutrition/recipe-book?sort=use&limit=5').expect(200);
    await s.get('/api/v1/nutrition/recipe-book?sort=recent').expect(400);
  });
});
