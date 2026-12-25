/**
 * DL-251 · Las favoritas del profesional (API-FAV-01 a 06): la estrella de una receta o de una plantilla, propia o de BE, que
 * hasta acá recordaba el navegador. Lo que se prueba: que se guarda por cuenta y vuelve en orden, que marcar y quitar es
 * idempotente, que lo ajeno y lo inexistente responden igual, que lo retirado conserva su estrella, el tope exacto aunque se
 * marque a la vez, y la tabla de permisos (05 §12; DL-057).
 */
import type { INestApplication } from '@nestjs/common';
import { FavoritasDeEntrenamientoResponseSchema, FavoritasDeNutricionResponseSchema, MAXIMO_DE_FAVORITAS } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { administradorListo, adm } from './soporte-administracion';
import { appDePrueba, claveDeIdempotencia, conSesion, resumenDeRespuestas, simultaneos } from './soporte-api';
import { circuitoListoParaPlanificarEntrenamiento, estructuraDeEntrenamiento, type CircuitoParaPlanificar } from './soporte-entrenamiento';
import { circuitoListoParaPlanificar, estructura, type Circuito } from './soporte-nutricion';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = () => `fav-${++contador}-${randomUUID().slice(0, 4)}`;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const NUT = '/api/v1/nutrition/favorites';
const ENT = '/api/v1/training/favorites';
type Token = { pro: { token: string } };
const poner = (c: Token, ruta: string, state = 'MARKED') => conSesion(app, c.pro.token).patch(ruta).send({ state });
const deNutricion = async (c: Token) => FavoritasDeNutricionResponseSchema.parse((await conSesion(app, c.pro.token).get(NUT).expect(200)).body).data;
const deEntrenamiento = async (c: Token) => FavoritasDeEntrenamientoResponseSchema.parse((await conSesion(app, c.pro.token).get(ENT).expect(200)).body).data;

/** La versión 1 de una receta, con lo mínimo: a la marca le alcanza con saber de quién es, pero ninguna nace sin ella (DL-119). */
const versionDe = (recetaId: string, autorId: string | null) => ({ recetaId, numero: 1, nombre: 'De la prueba', porciones: 1, pasos: [], ingredientes: [{}], metodoDeCalculo: 'SUM_SOURCE_PER_100G_V1' as const, resultado: {}, autorId, procedencia: {} });
const recetaDe = (profesionalId: string): Promise<string> =>
  prisma.$transaction(async (tx) => {
    const { id } = await tx.receta.create({ data: { profesionalId }, select: { id: true } });
    await tx.versionDeReceta.create({ data: versionDe(id, profesionalId) });
    return id;
  });
const recetaDelRecetario = (): Promise<string> =>
  prisma.$transaction(async (tx) => {
    const { id } = await tx.receta.create({ data: { profesionalId: null }, select: { id: true } });
    await tx.recetaDelRecetario.create({ data: { recetaId: id, claveDeSemilla: `fav-${randomUUID()}`, procedencia: { prueba: true } } });
    await tx.versionDeReceta.create({ data: versionDe(id, null) });
    return id;
  });
const plantillaDeComidas = async (c: Circuito, name: string): Promise<{ id: string; version: string }> => {
  const { data } = (await conSesion(app, c.pro.token).post('/api/v1/nutrition/plan-templates', claveDeIdempotencia()).send({ name, structure: estructura(c.arroz, c.pollo) }).expect(201)).body;
  return { id: data.templateId, version: data.version };
};
const plantillaDeEntrenamiento = async (c: CircuitoParaPlanificar, name: string): Promise<{ id: string; version: string }> => {
  const { data } = (await conSesion(app, c.pro.token).post('/api/v1/training/plan-templates', claveDeIdempotencia()).send({ name, structure: estructuraDeEntrenamiento() }).expect(201)).body;
  return { id: data.templateId, version: data.version };
};
/** Una Plantilla de BE solo de esta prueba, dada de alta por Administración (DL-212), para poder retirarla sin tocar las demás. */
async function plantillaDeBe(token: string): Promise<string> {
  const sentadilla = { wger: '615', name: 'Sentadilla trasera con barra', sets: 3, repetitions: 8, oneRepMaxShare: 70, restSeconds: 120, warmUpSets: 2 };
  const progression = { model: 'LINEAR', loadStep: 2.5, repStep: null, repRange: null, waves: null, deload: null };
  const content = {
    name: `Favorita de la prueba ${randomUUID().slice(0, 6)}`,
    description: 'Una plantilla de la prueba.',
    split: 'FULL_BODY',
    daysPerWeek: 2,
    suggestedDays: 'lun · jue',
    intensity: 'PERCENT_RM',
    phases: [{ name: 'Base', purpose: 'Probar la estrella.', weeks: 3, progression, sessions: [{ label: 'A', exercises: [sentadilla] }] }],
  };
  return (await adm(app, token).post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content }).expect(201)).body.data.key;
}

describe('API-FAV · Nutrición', () => {
  it('TEST-FAV-001: las recetas (propias y del Recetario de BE) y las plantillas vuelven con la última marcada primero; quitar y volver a marcar no duplica', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    expect(await deNutricion(c)).toEqual({ recipeIds: [], mealTemplateIds: [] });
    const propia = await recetaDe(c.pro.id);
    const deBe = await recetaDelRecetario();
    const plantilla = await plantillaDeComidas(c, 'Semana tipo');
    expect((await poner(c, `${NUT}/recipes/${propia}`).expect(200)).body).toEqual({ data: { id: propia, state: 'MARKED' } });
    await poner(c, `${NUT}/recipes/${deBe}`).expect(200);
    await poner(c, `${NUT}/meal-templates/${plantilla.id}`).expect(200);
    expect(await deNutricion(c)).toEqual({ recipeIds: [deBe, propia], mealTemplateIds: [plantilla.id] });
    // Marcar lo marcado no la mueve ni deja otro hecho; con mayúsculas es la misma receta.
    expect((await poner(c, `${NUT}/recipes/${propia.toUpperCase()}`).expect(200)).body.data.id).toBe(propia);
    expect((await deNutricion(c)).recipeIds).toEqual([deBe, propia]);
    // Quitar, dos veces; y volver a marcarla la pone primera, en la misma fila.
    expect((await poner(c, `${NUT}/recipes/${propia}`, 'REMOVED').expect(200)).body).toEqual({ data: { id: propia, state: 'REMOVED' } });
    await poner(c, `${NUT}/recipes/${propia}`, 'REMOVED').expect(200);
    expect((await deNutricion(c)).recipeIds).toEqual([deBe]);
    await poner(c, `${NUT}/recipes/${propia}`).expect(200);
    expect((await deNutricion(c)).recipeIds).toEqual([propia, deBe]);
    expect(await prisma.recetaFavorita.count({ where: { profesionalId: c.pro.id } })).toBe(2);
    const hechos = await prisma.eventoDeNutricion.findMany({ where: { actorId: c.pro.id, recursoTipo: { in: ['RecetaFavorita', 'PlantillaNutricionalFavorita'] } }, orderBy: { momentoDeRegistro: 'asc' }, select: { tipo: true, estadoPrevio: true, estadoPosterior: true, asesoradoId: true } });
    expect(hechos).toEqual([
      { tipo: 'RecetaFavoritaMarcada', estadoPrevio: null, estadoPosterior: 'ACTIVO', asesoradoId: null },
      { tipo: 'RecetaFavoritaMarcada', estadoPrevio: null, estadoPosterior: 'ACTIVO', asesoradoId: null },
      { tipo: 'PlantillaNutricionalFavoritaMarcada', estadoPrevio: null, estadoPosterior: 'ACTIVO', asesoradoId: null },
      { tipo: 'RecetaFavoritaQuitada', estadoPrevio: 'ACTIVO', estadoPosterior: 'QUITADO', asesoradoId: null },
      { tipo: 'RecetaFavoritaMarcada', estadoPrevio: 'QUITADO', estadoPosterior: 'ACTIVO', asesoradoId: null },
    ]);
  });

  it('TEST-FAV-002: lo ajeno, lo inexistente y lo que no es un identificador son el mismo 404, y nada queda marcado; quitarlo responde 200; cada cuenta ve las suyas', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const otro = await circuitoListoParaPlanificar(app, etiqueta());
    const ajenas = [`${NUT}/recipes/${await recetaDe(otro.pro.id)}`, `${NUT}/meal-templates/${(await plantillaDeComidas(otro, 'De otro')).id}`];
    const cuerpos = new Set<string>();
    for (const ruta of [...ajenas, `${NUT}/recipes/${randomUUID()}`, `${NUT}/recipes/no-es-uno`, `${NUT}/meal-templates/${randomUUID()}`, `${NUT}/meal-templates/no-es-uno`]) {
      const r = await poner(c, ruta).expect(404);
      cuerpos.add(JSON.stringify(r.body));
      await poner(c, ruta, 'REMOVED').expect(200);
    }
    expect(cuerpos.size).toBe(1);
    expect(await deNutricion(c)).toEqual({ recipeIds: [], mealTemplateIds: [] });
    // El intento sobre lo ajeno queda auditado, sin decirlo en la respuesta.
    expect(await prisma.registroDeAuditoria.count({ where: { actorId: c.pro.id, operacion: { in: ['API-FAV-02', 'API-FAV-03'] }, resultado: 'RECHAZO' } })).toBe(6);
    await poner(otro, ajenas[0]!).expect(200);
    expect((await deNutricion(otro)).recipeIds).toHaveLength(1);
    expect((await deNutricion(c)).recipeIds).toEqual([]);
  });

  it('TEST-FAV-003: una plantilla archivada conserva su estrella, y se puede quitar', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const t = await plantillaDeComidas(c, 'La que se archiva');
    await poner(c, `${NUT}/meal-templates/${t.id}`).expect(200);
    await conSesion(app, c.pro.token).patch(`/api/v1/nutrition/plan-templates/${t.id}`).send({ expectedVersion: t.version, state: 'ARCHIVED' }).expect(200);
    expect((await deNutricion(c)).mealTemplateIds).toEqual([t.id]);
    await poner(c, `${NUT}/meal-templates/${t.id}`, 'REMOVED').expect(200);
    expect((await deNutricion(c)).mealTemplateIds).toEqual([]);
  });

  it('TEST-FAV-004: hasta 500 recetas favoritas; la siguiente es 422 TOO_MANY_FAVORITES, exacto aunque se marquen a la vez, y quitar una deja lugar', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const ids = Array.from({ length: MAXIMO_DE_FAVORITAS + 3 }, () => randomUUID());
    await prisma.$transaction([
      prisma.receta.createMany({ data: ids.map((id) => ({ id, profesionalId: c.pro.id })) }),
      prisma.versionDeReceta.createMany({ data: ids.map((id) => versionDe(id, c.pro.id)) }),
    ]);
    // Queda lugar para dos, y se marcan cinco a la vez.
    await prisma.recetaFavorita.createMany({ data: ids.slice(0, MAXIMO_DE_FAVORITAS - 2).map((recetaId) => ({ profesionalId: c.pro.id, recetaId })) });
    const respuestas = await simultaneos(5, (i) => poner(c, `${NUT}/recipes/${ids[MAXIMO_DE_FAVORITAS - 2 + i]}`));
    expect(resumenDeRespuestas(respuestas)).toEqual(['200', '200', '422 TOO_MANY_FAVORITES', '422 TOO_MANY_FAVORITES', '422 TOO_MANY_FAVORITES']);
    expect((await deNutricion(c)).recipeIds).toHaveLength(MAXIMO_DE_FAVORITAS);
    // En el tope, volver a marcar una marcada sigue siendo 200, y las plantillas tienen su propia cuenta.
    await poner(c, `${NUT}/recipes/${ids[0]}`).expect(200);
    await poner(c, `${NUT}/meal-templates/${(await plantillaDeComidas(c, 'Otra cuenta')).id}`).expect(200);
    const rechazada = ids[MAXIMO_DE_FAVORITAS - 2 + respuestas.findIndex((r) => r.status === 422)]!;
    await poner(c, `${NUT}/recipes/${ids[0]}`, 'REMOVED').expect(200);
    await poner(c, `${NUT}/recipes/${rechazada}`).expect(200);
    expect((await deNutricion(c)).recipeIds[0]).toBe(rechazada);
  });

  it('TEST-FAV-005: la misma receta marcada varias veces a la vez deja una fila y un hecho', async () => {
    const c = await circuitoListoParaPlanificar(app, etiqueta());
    const id = await recetaDe(c.pro.id);
    expect(resumenDeRespuestas(await simultaneos(6, () => poner(c, `${NUT}/recipes/${id}`)))).toEqual(Array(6).fill('200'));
    expect(await prisma.recetaFavorita.count({ where: { profesionalId: c.pro.id } })).toBe(1);
    expect(resumenDeRespuestas(await simultaneos(6, () => poner(c, `${NUT}/recipes/${id}`, 'REMOVED')))).toEqual(Array(6).fill('200'));
    expect(await prisma.eventoDeNutricion.groupBy({ by: ['tipo'], where: { actorId: c.pro.id, recursoTipo: 'RecetaFavorita' }, _count: true, orderBy: { tipo: 'asc' } })).toEqual([
      { tipo: 'RecetaFavoritaMarcada', _count: 1 },
      { tipo: 'RecetaFavoritaQuitada', _count: 1 },
    ]);
  });
});

describe('API-FAV · Entrenamiento', () => {
  it('TEST-FAV-006: las plantillas propias, por su identificador, y las de BE, por su clave; lo ajeno y lo inexistente, el mismo 404', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    const otro = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    const mia = await plantillaDeEntrenamiento(c, 'Fuerza de base');
    const ajena = await plantillaDeEntrenamiento(otro, 'De otro');
    await poner(c, `${ENT}/templates/${mia.id}`).expect(200);
    expect((await poner(c, `${ENT}/base-templates/BE-TORSO-PIERNA`).expect(200)).body).toEqual({ data: { key: 'BE-TORSO-PIERNA', state: 'MARKED' } });
    await poner(c, `${ENT}/base-templates/BE-POR-GRUPO-MUSCULAR`).expect(200);
    expect(await deEntrenamiento(c)).toEqual({ templateIds: [mia.id], baseTemplateKeys: ['BE-POR-GRUPO-MUSCULAR', 'BE-TORSO-PIERNA'] });
    expect(await deEntrenamiento(otro)).toEqual({ templateIds: [], baseTemplateKeys: [] });
    const cuerpos = new Set<string>();
    for (const ruta of [`templates/${ajena.id}`, `templates/${randomUUID()}`, 'templates/no-es-uno', 'base-templates/BE-NO-EXISTE', 'base-templates/be-torso-pierna', `base-templates/${randomUUID()}`]) {
      cuerpos.add(JSON.stringify((await poner(c, `${ENT}/${ruta}`).expect(404)).body));
      await poner(c, `${ENT}/${ruta}`, 'REMOVED').expect(200);
    }
    expect(cuerpos.size).toBe(1);
    await poner(c, `${ENT}/base-templates/BE-TORSO-PIERNA`, 'REMOVED').expect(200);
    expect((await deEntrenamiento(c)).baseTemplateKeys).toEqual(['BE-POR-GRUPO-MUSCULAR']);
    expect(
      (await prisma.eventoDeEntrenamiento.findMany({ where: { actorId: c.pro.id, recursoTipo: { in: ['PlantillaDeEntrenamientoFavorita', 'PlantillaDeBeFavorita'] } }, orderBy: { momentoDeRegistro: 'asc' }, select: { tipo: true } })).map((e) => e.tipo),
    ).toEqual(['PlantillaDeEntrenamientoFavoritaMarcada', 'PlantillaDeBeFavoritaMarcada', 'PlantillaDeBeFavoritaMarcada', 'PlantillaDeBeFavoritaQuitada']);
  });

  it('TEST-FAV-007: una Plantilla de BE que Administración retira conserva la estrella de quien la tenía, y nadie más la puede marcar', async () => {
    const administradora = await administradorListo(app, prisma, `fav-${randomUUID().slice(0, 6)}`);
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    const otro = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    const clave = await plantillaDeBe(administradora.token);
    await poner(c, `${ENT}/base-templates/${clave}`).expect(200);
    await adm(app, administradora.token).post(`/admin/training-templates/${clave}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'WITHDRAW', reason: 'De la prueba' }).expect(200);
    expect((await deEntrenamiento(c)).baseTemplateKeys).toEqual([clave]);
    // Marcar lo que ya está marcado no cambia nada: 200. Para quien no la tenía, ya no existe.
    await poner(c, `${ENT}/base-templates/${clave}`).expect(200);
    await poner(otro, `${ENT}/base-templates/${clave}`).expect(404);
    await poner(c, `${ENT}/base-templates/${clave}`, 'REMOVED').expect(200);
    await poner(c, `${ENT}/base-templates/${clave}`).expect(404);
    expect((await deEntrenamiento(c)).baseTemplateKeys).toEqual([]);
  });
});

describe('API-FAV · permisos y forma', () => {
  it('TEST-FAV-008: solo un profesional del área (la persona y el de la otra área, 403), con sesión (401) y con la forma del contrato (400)', async () => {
    const nut = await circuitoListoParaPlanificar(app, etiqueta());
    const ent = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta());
    const receta = `${NUT}/recipes/${await recetaDe(nut.pro.id)}`;
    const deBe = `${ENT}/base-templates/BE-TORSO-PIERNA`;
    for (const [token, lista, marca] of [
      [nut.ase.token, NUT, receta],
      [ent.pro.token, NUT, receta],
      [ent.ase.token, ENT, deBe],
      [nut.pro.token, ENT, deBe],
    ] as const) {
      await conSesion(app, token).get(lista).expect(403);
      for (const state of ['MARKED', 'REMOVED']) await conSesion(app, token).patch(marca).send({ state }).expect(403);
    }
    for (const ruta of [NUT, ENT]) await request(app.getHttpServer()).get(ruta).expect(401);
    for (const ruta of [receta, deBe]) await request(app.getHttpServer()).patch(ruta).send({ state: 'MARKED' }).expect(401);
    await conSesion(app, nut.pro.token).get(`${NUT}?limit=5`).expect(400);
    for (const cuerpo of [{ state: 'FAVORITE' }, {}, { state: 'MARKED', extra: 1 }]) await conSesion(app, nut.pro.token).patch(receta).send(cuerpo).expect(400);
  });
});
