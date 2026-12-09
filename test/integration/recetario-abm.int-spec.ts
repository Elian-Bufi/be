/**
 * El ABM del Recetario de BE en Administración (pedido de Dirección del 2026-12-01; API-RCT-06 a 12) contra PostgreSQL real.
 * - TEST-RCT-ABM-01 · el alta: la validación y el cálculo de una receta propia, lo cargado a mano no entra, idempotente.
 * - TEST-RCT-ABM-02 · la foto: la intención de Administración, los bytes por API-MED-02 y la asociación contra la versión.
 * - TEST-RCT-ABM-03 · modificar emite una versión: no reescribe el plan activado, la opción del borrador ni la copia.
 * - TEST-RCT-ABM-04 · la baja y la vuelta: dada de baja no se ofrece (lista, búsqueda, copiar), y lo que ya la usa la sigue
 *   mostrando; sin borrar nada.
 * - TEST-RCT-ABM-05 · la autorización, la lista para Administración y la base que sostiene las reglas.
 * - TEST-RCT-ABM-06 · el comando de fotos en lote: en seco, escribe, idempotente, no pisa otra foto sin --reemplazar.
 */
import type { INestApplication } from '@nestjs/common';
import { CalculoDeRecetaResponseSchema, ListaDelRecetarioAdministradoResponseSchema, RecetaDelRecetarioAdministradaResponseSchema } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { cargarFotosDelRecetario } from '../../apps/api/src/nutricion/fotos-del-recetario';
import { leerSemillaDelRecetario, sembrarRecetario } from '../../apps/api/src/nutricion/semilla-del-recetario';
import { PrismaService } from '../../apps/api/src/prisma/prisma.service';
import { adm, administradorListo, type Administrador } from './soporte-administracion';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { activar, circuitoListoParaPlanificar, crearBorrador, patchConSesion } from './soporte-nutricion';
import { alimentosUsda, cuerpoDeReceta, estructuraConRecetas, leerContenido, RECETAS, subirBytes, subirImagen, type AlimentoDelCatalogo } from './soporte-recetas';
import { RAIZ } from './soporte';
import { prepararProfesional, type Parte } from './soporte-vinculo';

let app: INestApplication;
let prisma: PrismaService;
const base = new PrismaClient();
let administradora: Administrador;
let pro: Parte;
let alimentos: Map<string, AlimentoDelCatalogo>;

beforeAll(async () => {
  app = await appDePrueba();
  prisma = app.get(PrismaService);
  administradora = await administradorListo(app, base, `abm-${randomUUID().slice(0, 6)}`, 'Administración del recetario');
  pro = await prepararProfesional(app, `abm-pro-${randomUUID().slice(0, 6)}`, ['NUTRICION']);
  alimentos = await alimentosUsda(app, pro);
});
afterAll(async () => {
  await app?.close();
  await base.$disconnect();
});

const sintetica = (ancho: number, alto: number, color: { r: number; g: number; b: number }) => sharp({ create: { width: ancho, height: alto, channels: 3, background: color } }).png().toBuffer();
const nombreUnico = (n: string) => `${n} ${randomUUID().slice(0, 8)}`;

/** Una escritura de Administración con su clave (una nueva por omisión). */
function escribir(ruta: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia(), token = administradora.token) {
  return adm(app, token).post(ruta).set('Idempotency-Key', clave).send(cuerpo);
}

async function crearDelRecetario(nombre: string, receta = RECETAS[0]!) {
  const r = await escribir('/admin/recipe-book', { ...cuerpoDeReceta(receta, alimentos), name: nombre }).expect(201);
  RecetaDelRecetarioAdministradaResponseSchema.parse(r.body);
  return r.body.data as { recipeId: string; version: string; recipeVersionId: string; versionNumber: number; name: string; calculation: unknown };
}

/** La foto por el flujo de la consola: la intención (API-RCT-11), los bytes (API-MED-02) y la asociación (API-RCT-09). */
async function cargarFoto(recipeId: string, version: string, bytes: Buffer) {
  const intencion = (await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: bytes.length, provenance: 'AI_GENERATED', authorship: 'Administración de BE' }).expect(201)).body.data;
  const subida = (await subirBytes(app, intencion.uploadPath as string, bytes, 'image/png').expect(200)).body.data;
  const asociada = await escribir(`/admin/recipe-book/${recipeId}/image`, { mediaId: subida.mediaId, expectedVersion: version }).expect(200);
  return { mediaId: subida.mediaId as string, receta: asociada.body.data };
}

const delRecetarioParaElProfesional = async (q: string) =>
  (await conSesion(app, pro.token).get(`/api/v1/nutrition/recipe-book?q=${encodeURIComponent(q)}&limit=50`).expect(200)).body.data as { recipeId: string; name: string; recipeVersionId: string; image: { mediaId: string } | null }[];

describe('El ABM del Recetario de BE en Administración', () => {
  it('TEST-RCT-ABM-01 · el alta calcula como una receta propia, rechaza lo cargado a mano y es idempotente', async () => {
    const nombre = nombreUnico('Pollo al horno de Administración');
    const cuerpo = { ...cuerpoDeReceta(RECETAS[0]!, alimentos), name: nombre };
    const clave = claveDeIdempotencia();
    const creada = (await escribir('/admin/recipe-book', cuerpo, clave).expect(201)).body.data;
    expect(creada).toMatchObject({ name: nombre, versionNumber: 1, origin: 'BE_RECIPE_BOOK', availability: 'AVAILABLE', source: 'ADMINISTRATION', seedKey: null, availabilityHistory: [], image: null });
    expect(creada.versions).toHaveLength(1);
    // El mismo cálculo que una receta propia con el mismo cuerpo (API-REC-07) y que el de Administración sin guardar (API-RCT-12).
    const delProfesional = (await conSesion(app, pro.token).post('/api/v1/nutrition/recipe-calculations').send({ servings: cuerpo.servings, ingredients: cuerpo.ingredients }).expect(200)).body.data;
    expect(creada.calculation).toEqual(delProfesional);
    const sinGuardar = await adm(app, administradora.token).post('/admin/recipe-book/calculations').send({ servings: cuerpo.servings, ingredients: cuerpo.ingredients }).expect(200);
    CalculoDeRecetaResponseSchema.parse(sinGuardar.body);
    expect(sinGuardar.body.data).toEqual(delProfesional);
    // Con la misma clave, la misma receta; sin clave, 400.
    expect((await escribir('/admin/recipe-book', cuerpo, clave).expect(201)).body.data.recipeId).toBe(creada.recipeId);
    await adm(app, administradora.token).post('/admin/recipe-book').send(cuerpo).expect(400);
    // En la base: del recetario, sin profesional, con su administradora y sin propuesta ni semilla.
    const fila = await prisma.recetaDelRecetario.findUniqueOrThrow({ where: { recetaId: creada.recipeId }, include: { receta: { include: { versiones: true } } } });
    expect(fila).toMatchObject({ administradorId: administradora.id, propuestaId: null, claveDeSemilla: null });
    expect(fila.receta.profesionalId).toBeNull();
    expect(fila.receta.versiones.map((v) => v.autorId)).toEqual([administradora.id]);
    // Un profesional la ve en el recetario y en la búsqueda.
    expect((await delRecetarioParaElProfesional(nombre)).map((r) => r.recipeId)).toEqual([creada.recipeId]);
    // Una versión del catálogo que no existe: 422 con la ruta; un alimento cargado a mano por un profesional: no entra.
    const conInexistente = { ...cuerpo, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemVersionId: randomUUID() }] };
    expect((await escribir('/admin/recipe-book', conInexistente).expect(422)).body.error).toMatchObject({ code: 'CATALOG_REFERENCE_INVALID', details: { issues: [{ path: 'ingredients[0].catalogItemVersionId' }] } });
    const propio = (await conSesion(app, pro.token).post('/api/v1/nutrition/catalog-items').send({ name: nombreUnico('Salsa casera'), itemType: 'FOOD', composition: { referenceAmount: '100g', energyKcal: 90, proteinG: 2, carbohydrateG: 10, fatG: 4 } }).expect(201)).body.data;
    const conPropio = { ...cuerpo, ingredients: [{ catalogItemId: propio.catalogItemId, catalogItemVersionId: propio.versionId, quantity: { value: 30, unit: 'g' }, preparationState: 'AS_PURCHASED' }] };
    // Lo propio del profesional no es visible para Administración: es una referencia inválida, nunca un alimento del recetario.
    expect((await escribir('/admin/recipe-book', conPropio).expect(422)).body.error.code).toMatch(/^(CATALOG_REFERENCE_INVALID|VALIDATION_FAILED)$/);
    // Un cuerpo con un campo de más: 400.
    await escribir('/admin/recipe-book', { ...cuerpo, profesionalId: pro.id }).expect(400);
  });

  it('TEST-RCT-ABM-02 · la foto: intención de Administración, bytes por API-MED-02, asociación contra la versión vista', async () => {
    const creada = await crearDelRecetario(nombreUnico('Lentejas con foto'));
    const foto = await sintetica(900, 700, { r: 200, g: 120, b: 40 });
    // Un tipo no admitido o un tamaño de más: 422 antes del esquema, como API-MED-01.
    expect((await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/gif', byteSize: 10, provenance: 'AI_GENERATED', authorship: null }).expect(422)).body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect((await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: 11 * 1024 * 1024, provenance: 'AI_GENERATED', authorship: null }).expect(422)).body.error.code).toBe('FILE_SIZE_NOT_ALLOWED');
    // Con una versión que no es la vista: 409, y la receta no cambia.
    const intencion = (await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: foto.length, provenance: 'AI_GENERATED', authorship: null }).expect(201)).body.data;
    const subida = (await subirBytes(app, intencion.uploadPath, foto, 'image/png').expect(200)).body.data;
    expect(subida).toMatchObject({ purpose: 'RECIPE_REFERENCE', contentType: 'image/webp', status: 'AVAILABLE' });
    expect((await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: subida.mediaId, expectedVersion: 'v99' }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    // Un medio de un profesional (no de este administrador): 422 MEDIA_REFERENCE_INVALID.
    const delProfesional = await subirImagen(app, pro, await sintetica(800, 600, { r: 10, g: 10, b: 200 }));
    expect((await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: delProfesional.mediaId, expectedVersion: creada.version }).expect(422)).body.error.code).toBe('MEDIA_REFERENCE_INVALID');
    const conFoto = (await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: subida.mediaId, expectedVersion: creada.version }).expect(200)).body.data;
    expect(conFoto.image).toMatchObject({ mediaId: subida.mediaId, provenance: 'AI_GENERATED', paths: { thumbnail: expect.stringMatching(/^\/media\/content\//) } });
    expect(conFoto.version).not.toBe(creada.version);
    // Administración ve la miniatura por la ruta firmada; un profesional la ve en el recetario, guardable.
    expect((await leerContenido(app, conFoto.image.paths.thumbnail).expect(200)).headers['content-type']).toBe('image/webp');
    const enElRecetario = (await delRecetarioParaElProfesional(conFoto.name))[0]!;
    expect(enElRecetario.image?.mediaId).toBe(subida.mediaId);
    // Cambiarla: otra foto, contra la versión nueva; la historia de la imagen queda.
    const otra = await cargarFoto(creada.recipeId, conFoto.version, await sintetica(1000, 800, { r: 30, g: 160, b: 60 }));
    expect(otra.receta.image.mediaId).toBe(otra.mediaId);
    expect(await prisma.asociacionDeImagenDeReceta.count({ where: { recetaId: creada.recipeId } })).toBe(2);
    // La foto es de la receta, no de la versión: el número de versión no cambió.
    expect(otra.receta.versionNumber).toBe(1);
  });

  it('TEST-RCT-ABM-03 · modificar emite una versión nueva: el plan activado, la opción del borrador y la copia conservan la suya', async () => {
    const original = await crearDelRecetario(nombreUnico('Arroz con pollo del recetario'));
    const c = await circuitoListoParaPlanificar(app, `abm-plan-${randomUUID().slice(0, 6)}`, pro);
    // El profesional la copia y la usa en un plan activado y en otro borrador.
    const copia = (await conSesion(app, pro.token).post(`/api/v1/nutrition/recipe-book/${original.recipeId}/copies`, claveDeIdempotencia()).send({}).expect(201)).body.data;
    const borrador = await crearBorrador(app, c);
    const guardado = await patchConSesion(app, pro.token, `/api/v1/nutrition/plans/${borrador.planId}`)
      .send({ expectedVersion: borrador.version, changes: estructuraConRecetas([{ label: original.name, recipeVersionId: original.recipeVersionId }], c.pollo) })
      .expect(200);
    await activar(app, pro, borrador.planId, guardado.body.data.version).expect(200);
    // Modificar: nombre, descripción, porciones y pasos; con la versión vieja, 409.
    const cuerpo = { ...cuerpoDeReceta(RECETAS[0]!, alimentos, { servings: 2 }), name: `${original.name} (versión 2)`, description: 'Más rendidora', steps: ['Cocinar todo junto.'] };
    expect((await escribir(`/admin/recipe-book/${original.recipeId}/versions`, { ...cuerpo, expectedVersion: 'v99' }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    const v2 = (await escribir(`/admin/recipe-book/${original.recipeId}/versions`, { ...cuerpo, expectedVersion: original.version }).expect(200)).body.data;
    expect(v2).toMatchObject({ versionNumber: 2, name: cuerpo.name, description: 'Más rendidora', servings: 2, steps: ['Cocinar todo junto.'] });
    expect(v2.versions.map((v: { versionNumber: number }) => v.versionNumber)).toEqual([1, 2]);
    expect(v2.recipeVersionId).not.toBe(original.recipeVersionId);
    // El plan activado sigue con la versión 1, con su nombre.
    const plan = (await conSesion(app, pro.token).get(`/api/v1/nutrition/plans/${borrador.planId}`).expect(200)).body.data;
    expect(plan.dayTypes[0].meals[0].options[0].recipe).toMatchObject({ recipeVersionId: original.recipeVersionId, versionNumber: 1, name: original.name });
    // La copia del profesional no cambió.
    expect((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes/${copia.recipeId}`).expect(200)).body.data).toMatchObject({ name: original.name, versionNumber: 1, servings: copia.servings });
    // Un borrador sucesor conserva la referencia a la versión 1; el recetario ofrece la 2.
    const sucesor = await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: borrador.planId }).expect(201);
    expect(sucesor.body.data.dayTypes[0].meals[0].options[0].recipe.recipeVersionId).toBe(original.recipeVersionId);
    expect((await delRecetarioParaElProfesional(cuerpo.name))[0]?.recipeVersionId).toBe(v2.recipeVersionId);
    // Una receta propia de un profesional no se modifica por acá: el mismo 404 que una inexistente.
    await escribir(`/admin/recipe-book/${copia.recipeId}/versions`, { ...cuerpo, expectedVersion: copia.version }).expect(404);
    await escribir(`/admin/recipe-book/${randomUUID()}/versions`, { ...cuerpo, expectedVersion: 'v1' }).expect(404);
  });

  it('TEST-RCT-ABM-04 · dada de baja no se ofrece (lista, búsqueda, copiar); lo que ya la usa la sigue mostrando; vuelve sin perder nada', async () => {
    const receta = await crearDelRecetario(nombreUnico('Guiso de baja'));
    const { mediaId, receta: conFoto } = await cargarFoto(receta.recipeId, receta.version, await sintetica(800, 800, { r: 150, g: 40, b: 150 }));
    const c = await circuitoListoParaPlanificar(app, `abm-baja-${randomUUID().slice(0, 6)}`, pro);
    const copia = (await conSesion(app, pro.token).post(`/api/v1/nutrition/recipe-book/${receta.recipeId}/copies`, claveDeIdempotencia()).send({}).expect(201)).body.data;
    // Un plan activado y un borrador que la citan.
    const activado = await crearBorrador(app, c);
    const conReceta = estructuraConRecetas([{ label: receta.name, recipeVersionId: receta.recipeVersionId }], c.pollo);
    const g1 = await patchConSesion(app, pro.token, `/api/v1/nutrition/plans/${activado.planId}`).send({ expectedVersion: activado.version, changes: conReceta }).expect(200);
    await activar(app, pro, activado.planId, g1.body.data.version).expect(200);
    const sucesor = (await conSesion(app, pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: activado.planId }).expect(201)).body.data;

    // Dar de baja, con motivo y contra la versión vista.
    expect((await escribir(`/admin/recipe-book/${receta.recipeId}/availability`, { decision: 'WITHDRAW', reason: 'Repetida', expectedVersion: receta.version }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    const baja = (await escribir(`/admin/recipe-book/${receta.recipeId}/availability`, { decision: 'WITHDRAW', reason: 'Repetida', expectedVersion: conFoto.version }).expect(200)).body.data;
    expect(baja).toMatchObject({ availability: 'WITHDRAWN', availabilityHistory: [{ availability: 'WITHDRAWN', reason: 'Repetida', administratorName: 'Administración del recetario' }] });
    // Otra baja: 422; volver con un motivo: 422.
    expect((await escribir(`/admin/recipe-book/${receta.recipeId}/availability`, { decision: 'WITHDRAW', expectedVersion: baja.version }).expect(422)).body.error.code).toBe('INVALID_STATE_TRANSITION');
    await escribir(`/admin/recipe-book/${receta.recipeId}/availability`, { decision: 'RESTORE', reason: 'No va', expectedVersion: baja.version }).expect(422);

    // Para los profesionales: no está en la lista ni en la búsqueda (la «Opción de receta» del editor lee la misma lista), y no se copia.
    expect(await delRecetarioParaElProfesional(receta.name)).toEqual([]);
    const todas = [];
    for (let cursor: string | null = null, primera = true; primera || cursor; primera = false) {
      const pagina: { body: { data: { recipeId: string }[]; page: { nextCursor: string | null } } } = await conSesion(app, pro.token).get(`/api/v1/nutrition/recipe-book?limit=50${cursor ? `&cursor=${cursor}` : ''}`).expect(200);
      todas.push(...pagina.body.data.map((r) => r.recipeId));
      cursor = pagina.body.page.nextCursor;
    }
    expect(todas).not.toContain(receta.recipeId);
    await conSesion(app, pro.token).post(`/api/v1/nutrition/recipe-book/${receta.recipeId}/copies`).send({}).expect(404);

    // Lo que ya la usa la sigue mostrando: el plan activado, el borrador (que se puede seguir guardando), la copia, el detalle,
    // lo que ve la persona y la foto.
    const plan = (await conSesion(app, pro.token).get(`/api/v1/nutrition/plans/${activado.planId}`).expect(200)).body.data;
    expect(plan.dayTypes[0].meals[0].options[0].recipe).toMatchObject({ recipeVersionId: receta.recipeVersionId, name: receta.name });
    await patchConSesion(app, pro.token, `/api/v1/nutrition/plans/${sucesor.planId}`).send({ expectedVersion: sucesor.version, changes: conReceta }).expect(200);
    expect((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes/${copia.recipeId}`).expect(200)).body.data).toMatchObject({ name: receta.name, origin: 'OWN', image: { mediaId } });
    expect((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes/${receta.recipeId}`).expect(200)).body.data.name).toBe(receta.name);
    const hoy = (await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/today/options').expect(200)).body.data;
    expect(hoy.meals[0].options[0]).toMatchObject({ recipe: { name: receta.name }, image: { mediaId } });
    await conSesion(app, c.ase.token).get(`/api/v1/media/${mediaId}/access`).expect(200);

    // Administración la ve entre las dadas de baja, y no entre las disponibles.
    const dadas = (await adm(app, administradora.token).post('/admin/recipe-book/query').send({ availability: 'WITHDRAWN', q: receta.name }).expect(200)).body.data;
    expect(dadas.map((r: { recipeId: string }) => r.recipeId)).toEqual([receta.recipeId]);
    expect((await adm(app, administradora.token).post('/admin/recipe-book/query').send({ q: receta.name }).expect(200)).body.data).toEqual([]);
    // Dada de baja se puede corregir igual.
    const corregida = (await escribir(`/admin/recipe-book/${receta.recipeId}/versions`, { ...cuerpoDeReceta(RECETAS[1]!, alimentos), name: receta.name, expectedVersion: baja.version }).expect(200)).body.data;
    expect(corregida).toMatchObject({ availability: 'WITHDRAWN', versionNumber: 2 });

    // Volver a darla de alta: vuelve a ofrecerse, con su foto y su versión vigente; la historia queda.
    const vuelta = (await escribir(`/admin/recipe-book/${receta.recipeId}/availability`, { decision: 'RESTORE', expectedVersion: corregida.version }).expect(200)).body.data;
    expect(vuelta.availability).toBe('AVAILABLE');
    expect(vuelta.availabilityHistory.map((h: { availability: string }) => h.availability)).toEqual(['WITHDRAWN', 'AVAILABLE']);
    const deNuevo = await delRecetarioParaElProfesional(receta.name);
    expect(deNuevo.map((r) => [r.recipeId, r.recipeVersionId, r.image?.mediaId])).toEqual([[receta.recipeId, corregida.recipeVersionId, mediaId]]);
    await conSesion(app, pro.token).post(`/api/v1/nutrition/recipe-book/${receta.recipeId}/copies`).send({}).expect(201);
    // Nada se borró: la receta, sus dos versiones, sus fotos y las dos filas de la disponibilidad.
    expect(await prisma.versionDeReceta.count({ where: { recetaId: receta.recipeId } })).toBe(2);
    expect(await prisma.disponibilidadDeRecetaDelRecetario.count({ where: { recetaId: receta.recipeId } })).toBe(2);
  });

  it('TEST-RCT-ABM-05 · solo Administración con el segundo factor; la lista con la semilla; la base sostiene las reglas', async () => {
    // Un profesional no administra; sin sesión, 401.
    await adm(app, pro.token).post('/admin/recipe-book/query').send({}).expect(403);
    await adm(app).post('/admin/recipe-book/query').send({}).expect(401);
    await adm(app, pro.token).post('/admin/recipe-book').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeReceta(RECETAS[0]!, alimentos)).expect(403);
    // La lista: la semilla con su código y de dónde salió; un filtro o un cursor que no se entienden, 400.
    await sembrarRecetario(base, leerSemillaDelRecetario(RAIZ).slice(0, 3), { prueba: 'TEST-RCT-ABM-05' });
    const lista = (await adm(app, administradora.token).post('/admin/recipe-book/query').send({ q: 'avena cocida', limit: 5 }).expect(200)).body;
    ListaDelRecetarioAdministradoResponseSchema.parse(lista);
    expect(lista.data.find((r: { seedKey: string | null }) => r.seedKey === 'R001')).toMatchObject({ source: 'SEED', availability: 'AVAILABLE', name: 'Avena cocida con banana y canela' });
    await adm(app, administradora.token).post('/admin/recipe-book/query').send({ availability: 'BORRADA' }).expect(400);
    await adm(app, administradora.token).post('/admin/recipe-book/query').send({ cursor: '%%%' }).expect(400);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-RCT-06', actorId: administradora.id } })).toBeGreaterThan(0);

    // La base: la disponibilidad alterna, la decide un administrador vigente y no se reescribe.
    const receta = await crearDelRecetario(nombreUnico('Receta de las reglas'));
    const rechazada = (sql: string, motivo: RegExp) => expect(base.$executeRawUnsafe(sql)).rejects.toThrow(motivo);
    await rechazada(`INSERT INTO disponibilidad_de_receta_del_recetario (receta_id, numero, estado, administrador_id, procedencia) VALUES ('${receta.recipeId}', 1, 'DISPONIBLE', '${administradora.id}', '{}')`, /alterna/);
    await rechazada(`INSERT INTO disponibilidad_de_receta_del_recetario (receta_id, numero, estado, administrador_id, procedencia) VALUES ('${receta.recipeId}', 2, 'DADA_DE_BAJA', '${administradora.id}', '{}')`, /sigue al anterior/);
    await rechazada(`INSERT INTO disponibilidad_de_receta_del_recetario (receta_id, numero, estado, administrador_id, procedencia) VALUES ('${receta.recipeId}', 1, 'DADA_DE_BAJA', '${pro.id}', '{}')`, /rol vigente/);
    await rechazada(`INSERT INTO disponibilidad_de_receta_del_recetario (receta_id, numero, estado, motivo, administrador_id, procedencia) VALUES ('${receta.recipeId}', 1, 'DADA_DE_BAJA', '   ', '${administradora.id}', '{}')`, /coherente/);
    await escribir(`/admin/recipe-book/${receta.recipeId}/availability`, { decision: 'WITHDRAW', expectedVersion: receta.version }).expect(200);
    await rechazada(`UPDATE disponibilidad_de_receta_del_recetario SET motivo = 'otro' WHERE receta_id = '${receta.recipeId}'`, /append-only/);
    await rechazada(`DELETE FROM disponibilidad_de_receta_del_recetario WHERE receta_id = '${receta.recipeId}'`, /append-only/);
    // Una receta del recetario con propuesta y sin administrador, o con todo a la vez, sigue sin entrar.
    await rechazada(`UPDATE receta_del_recetario SET clave_de_semilla = 'X' WHERE receta_id = '${receta.recipeId}'`, /append-only/);
  });

  it('TEST-RCT-ABM-06 · el comando de fotos en lote: en seco, escribe, es idempotente y no pisa otra foto sin --reemplazar', async () => {
    // Recetas sembradas propias de esta prueba, con códigos libres de R900 a R999 (la semilla editorial llega a R151): las
    // 150 de la semilla quedan sin foto, como las espera TEST-REC-014.
    const usados = new Set((await prisma.recetaDelRecetario.findMany({ where: { claveDeSemilla: { startsWith: 'R9' } }, select: { claveDeSemilla: true } })).map((r) => r.claveDeSemilla));
    const libres = Array.from({ length: 100 }, (_, i) => `R${900 + i}`).filter((c) => !usados.has(c));
    const [uno, dos, sinReceta] = libres.slice(0, 3) as [string, string, string];
    const modelo = leerSemillaDelRecetario(RAIZ)[1]!;
    await sembrarRecetario(base, [uno, dos].map((codigo) => ({ ...modelo, codigo, nombre: `${modelo.nombre} (${codigo}, prueba de fotos)` })), { prueba: 'TEST-RCT-ABM-06' });
    const carpeta = mkdtempSync(join(tmpdir(), 'fotos-recetario-'));
    try {
      writeFileSync(join(carpeta, `${uno}-tostadas.png`), await sintetica(700, 500, { r: 220, g: 200, b: 30 }));
      writeFileSync(join(carpeta, `${dos.toLowerCase()}-yogur.jpg`), await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 240, g: 240, b: 250 } } }).jpeg().toBuffer());
      writeFileSync(join(carpeta, `${sinReceta}-no-existe.webp`), await sharp({ create: { width: 300, height: 300, channels: 3, background: { r: 1, g: 2, b: 3 } } }).webp().toBuffer());
      writeFileSync(join(carpeta, 'notas.txt'), 'no es una foto');
      const opciones = { carpeta, administrador: administradora.correo, procedencia: 'generada-por-ia' as const, autoria: null, reemplazar: false, corrida: { prueba: 'TEST-RCT-ABM-06' } };
      const recetaDe = async (codigo: string) => (await prisma.recetaDelRecetario.findUniqueOrThrow({ where: { claveDeSemilla: codigo } })).recetaId;
      const ids = [await recetaDe(uno), await recetaDe(dos)];
      // En seco: dice qué haría y no toca la base.
      const enSeco = await cargarFotosDelRecetario(base, { ...opciones, escribir: false });
      expect(enSeco).toMatchObject({ cargadas: [], seCargarian: [uno, dos], yaEstaban: [], sinReceta: [sinReceta], ignorados: ['notas.txt'], repetidos: [], conProblemas: [] });
      expect(await prisma.asociacionDeImagenDeReceta.count({ where: { recetaId: { in: ids } } })).toBe(0);
      // Escribe: cada foto en WebP, a nombre de la administradora, asociada a su receta.
      const escrito = await cargarFotosDelRecetario(base, { ...opciones, escribir: true });
      expect(escrito).toMatchObject({ cargadas: [uno, dos], yaEstaban: [], conProblemas: [] });
      const lista = (await adm(app, administradora.token).post('/admin/recipe-book/query').send({ q: `${uno}, prueba de fotos` }).expect(200)).body.data;
      expect(lista).toHaveLength(1);
      expect(lista[0]).toMatchObject({ seedKey: uno, source: 'SEED', image: { provenance: 'AI_GENERATED', paths: { thumbnail: expect.stringMatching(/^\/media\/content\//) } } });
      const medio = await prisma.medio.findUniqueOrThrow({ where: { id: lista[0].image.mediaId } });
      expect(medio).toMatchObject({ propietarioId: administradora.id, finalidad: 'RECETA_REFERENCIA', estado: 'DISPONIBLE', tipoProcesado: 'image/webp' });
      expect(await prisma.varianteGuardadaDeMedio.count({ where: { medioId: medio.id } })).toBe(1);
      // Un profesional la ve en el recetario, con su foto.
      expect((await delRecetarioParaElProfesional(`${uno}, prueba de fotos`))[0]?.image?.mediaId).toBe(medio.id);
      // Otra corrida no cambia nada.
      const otraVez = await cargarFotosDelRecetario(base, { ...opciones, escribir: true });
      expect(otraVez).toMatchObject({ cargadas: [], yaEstaban: [uno, dos] });
      expect(await prisma.asociacionDeImagenDeReceta.count({ where: { recetaId: { in: ids } } })).toBe(2);
      // Otra foto para la primera: sin --reemplazar se deja; con --reemplazar, se cambia.
      writeFileSync(join(carpeta, `${uno}-tostadas.png`), await sintetica(720, 540, { r: 20, g: 90, b: 200 }));
      expect((await cargarFotosDelRecetario(base, { ...opciones, escribir: true })).conOtraFoto).toEqual([uno]);
      expect((await cargarFotosDelRecetario(base, { ...opciones, escribir: true, reemplazar: true })).cargadas).toEqual([uno]);
      // Dos archivos para el mismo código: no se carga ninguno.
      writeFileSync(join(carpeta, `${dos}-otra.png`), await sintetica(500, 500, { r: 90, g: 90, b: 90 }));
      expect((await cargarFotosDelRecetario(base, { ...opciones, escribir: false })).repetidos).toEqual([dos]);
      // Un correo que no es de una cuenta administradora vigente: no hace nada.
      await expect(cargarFotosDelRecetario(base, { ...opciones, escribir: true, administrador: pro.correo })).rejects.toThrow(/administradora vigente/);
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  });

  it('TEST-RCT-ABM-07 (DL-212) · el nombre no se repite entre las disponibles: al dar de alta, al renombrar y al volver; «Todas»', async () => {
    const nombre = nombreUnico('Guiso de lentejas de la casa');
    const primera = await crearDelRecetario(nombre);
    const cuerpo = cuerpoDeReceta(RECETAS[0]!, alimentos);
    // El alta con el mismo nombre (otras mayúsculas, tildes y espacios): 422 con la ruta.
    const repetida = await escribir('/admin/recipe-book', { ...cuerpo, name: `  ${nombre.toUpperCase().replace('E', 'É')}  ` }).expect(422);
    expect(repetida.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_RECIPE_BOOK', path: 'name' }]);
    // Renombrar otra a ese nombre: 422; con su propio nombre, una versión más (no compite consigo misma).
    const segunda = await crearDelRecetario(nombreUnico('Guiso de garbanzos'));
    expect((await escribir(`/admin/recipe-book/${segunda.recipeId}/versions`, { ...cuerpo, name: nombre.toLowerCase(), expectedVersion: segunda.version }).expect(422)).body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_RECIPE_BOOK', path: 'name' }]);
    await escribir(`/admin/recipe-book/${primera.recipeId}/versions`, { ...cuerpo, name: nombre, description: 'Con más comino', expectedVersion: primera.version }).expect(200);
    // Dada de baja, el nombre queda libre; volver con el nombre tomado por otra: 422, y con el nombre libre, vuelve.
    const actual = (await adm(app, administradora.token).post('/admin/recipe-book/query').send({ q: nombre }).expect(200)).body.data[0];
    const baja = (await escribir(`/admin/recipe-book/${primera.recipeId}/availability`, { decision: 'WITHDRAW', expectedVersion: actual.version }).expect(200)).body.data;
    const tocaya = await crearDelRecetario(nombre);
    expect((await escribir(`/admin/recipe-book/${primera.recipeId}/availability`, { decision: 'RESTORE', expectedVersion: baja.version }).expect(422)).body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_RECIPE_BOOK', path: 'name' }]);
    // «Todas»: las dos, la disponible y la dada de baja.
    const todas = ListaDelRecetarioAdministradoResponseSchema.parse((await adm(app, administradora.token).post('/admin/recipe-book/query').send({ q: nombre, availability: 'ALL' }).expect(200)).body).data;
    expect(todas.map((r) => [r.recipeId, r.availability]).sort()).toEqual([[primera.recipeId, 'WITHDRAWN'], [tocaya.recipeId, 'AVAILABLE']].sort());
    const deLaTocaya = todas.find((r) => r.recipeId === tocaya.recipeId)!;
    await escribir(`/admin/recipe-book/${tocaya.recipeId}/availability`, { decision: 'WITHDRAW', expectedVersion: deLaTocaya.version }).expect(200);
    expect((await escribir(`/admin/recipe-book/${primera.recipeId}/availability`, { decision: 'RESTORE', expectedVersion: baja.version }).expect(200)).body.data.availability).toBe('AVAILABLE');
    // Dos altas a la vez con el mismo nombre: el cerrojo de los nombres deja pasar una.
    const simultanea = nombreUnico('Tarta de acelga');
    const r = await Promise.all([0, 1].map(() => escribir('/admin/recipe-book', { ...cuerpo, name: simultanea })));
    expect(r.map((x) => x.status).sort()).toEqual([201, 422]);
  });

  it('TEST-RCT-ABM-08 (DL-212) · quitar la foto (API-RCT-13): una fila más en su historia, el medio sigue; quién escribió cada versión', async () => {
    const creada = await crearDelRecetario(nombreUnico('Ensalada con foto'));
    const { mediaId, receta } = await cargarFoto(creada.recipeId, creada.version, await sintetica(800, 600, { r: 30, g: 160, b: 60 }));
    expect(receta.image.mediaId).toBe(mediaId);
    // Una copia de un profesional conserva la foto que tenía.
    const copia = (await conSesion(app, pro.token).post(`/api/v1/nutrition/recipe-book/${creada.recipeId}/copies`).send({}).expect(201)).body.data;
    // Con la versión vieja: 409. Con la vista: sin foto, una fila RETIRAR y una versión más del recurso.
    expect((await escribir(`/admin/recipe-book/${creada.recipeId}/image/removal`, { expectedVersion: creada.version }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    const sinFoto = RecetaDelRecetarioAdministradaResponseSchema.parse((await escribir(`/admin/recipe-book/${creada.recipeId}/image/removal`, { expectedVersion: receta.version }).expect(200)).body).data;
    expect(sinFoto.image).toBeNull();
    expect(sinFoto.version).not.toBe(receta.version);
    expect(sinFoto.imageHistory.map((h) => [h.change, h.author, h.authorName])).toEqual([
      ['ADDED', 'ADMINISTRATION', 'Administración del recetario'],
      ['REMOVED', 'ADMINISTRATION', 'Administración del recetario'],
    ]);
    // Sin foto, quitarla otra vez no agrega nada.
    const igual = (await escribir(`/admin/recipe-book/${creada.recipeId}/image/removal`, { expectedVersion: sinFoto.version }).expect(200)).body.data;
    expect(igual.version).toBe(sinFoto.version);
    expect(await prisma.asociacionDeImagenDeReceta.count({ where: { recetaId: creada.recipeId } })).toBe(2);
    // El medio no se borró, y la copia sigue con la foto.
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: mediaId } })).estado).toBe('DISPONIBLE');
    expect((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipes/${copia.recipeId}`).expect(200)).body.data.image?.mediaId).toBe(mediaId);
    // Cada versión dice quién la escribió: Administración con su nombre.
    expect(sinFoto.versions.map((v) => [v.versionNumber, v.author, v.authorName])).toEqual([[1, 'ADMINISTRATION', 'Administración del recetario']]);
    // Las de la semilla, BE.
    const semilla = (await adm(app, administradora.token).post('/admin/recipe-book/query').send({ limit: 50 }).expect(200)).body.data as { source: string; versions: { author: string; authorName: string | null }[] }[];
    const deLaSemilla = semilla.find((r) => r.source === 'SEED');
    if (deLaSemilla) expect(deLaSemilla.versions[0]).toMatchObject({ author: 'BE', authorName: null });
    // Un profesional no la quita: 403.
    await escribir(`/admin/recipe-book/${creada.recipeId}/image/removal`, { expectedVersion: sinFoto.version }, claveDeIdempotencia(), pro.token).expect(403);
  });
});

describe('DL-238 · el tipo de comida desde Administración', () => {
  it('el alta y la versión nueva guardan el tipo que marcó Administración, y el profesional lo filtra', async () => {
    const nombre = nombreUnico('Licuado de Administración');
    const alta = (await escribir('/admin/recipe-book', { ...cuerpoDeReceta(RECETAS[0]!, alimentos), name: nombre, mealTypes: ['DRINK', 'BREAKFAST_OR_SNACK_MEAL'] }).expect(201)).body.data;
    expect(alta.mealTypes).toEqual(['BREAKFAST_OR_SNACK_MEAL', 'DRINK']);
    const bebidas = (await conSesion(app, pro.token).get(`/api/v1/nutrition/recipe-book?mealType=DRINK&q=${encodeURIComponent(nombre)}`).expect(200)).body.data as { name: string }[];
    expect(bebidas.map((r) => r.name)).toEqual([nombre]);
    const versionada = (await escribir(`/admin/recipe-book/${alta.recipeId}/versions`, { ...cuerpoDeReceta(RECETAS[0]!, alimentos), name: nombre, expectedVersion: alta.version, mealTypes: ['SNACK'] }).expect(200)).body.data;
    expect(versionada.mealTypes).toEqual(['SNACK']);
    expect((await conSesion(app, pro.token).get(`/api/v1/nutrition/recipe-book?mealType=DRINK&q=${encodeURIComponent(nombre)}`).expect(200)).body.data).toEqual([]);
  });
});