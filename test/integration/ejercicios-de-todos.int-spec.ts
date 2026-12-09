/**
 * DL-207 (pedido de Dirección del 2026-12-01) · el catálogo de ejercicios de todos desde Administración, por la API real
 * contra PostgreSQL: TEST-CEJ-01 a 08.
 *
 * - **El alta** (API-CEJ-03): con nombres alternativos, clasificación y zonas; la ven los profesionales y las personas en sus
 *   buscadores, como lo de wger, y Administración la encuentra por un nombre alternativo sin tildes.
 * - **Los cambios** (API-CEJ-04): el nombre es una versión nueva, la clasificación la siguiente, las zonas una asignación
 *   nueva y los nombres alternativos se reemplazan; la versión vieja da 409; lo igual no agrega nada.
 * - **La baja y el alta de nuevo** (API-CEJ-05): dado de baja deja de aparecer en «Agregar ejercicios» (API-TRN-13 y su
 *   búsqueda) y en el buscador de la persona, pero el plan activado que lo usa lo sigue mostrando con el nombre de su
 *   instantánea, también después de renombrarlo (REG-06-112).
 * - **La imagen** (API-CEJ-06 y 07): la sube y la asocia la cuenta administradora, con su licencia; se retira sin borrar el medio.
 *   La lista y el detalle traen la ruta firmada que la descarga (2/12: la miniatura de cada fila y la imagen al editar).
 * - **La autorización**: solo una sesión administrativa con el segundo factor; lo que cargó a mano un profesional no existe
 *   acá (404). Y la base: nada se reescribe ni se borra.
 */
import type { INestApplication } from '@nestjs/common';
import { EjercicioDeAdministracionResponseSchema, ListaDeEjerciciosDeTodosResponseSchema, type EjercicioDeAdministracion } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { adm, administradorListo, type Administrador } from './soporte-administracion';
import { activarPlanDeEntrenamiento, circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';
import { FOTOS, leerContenido, subirBytes } from './soporte-recetas';

const prisma = new PrismaClient();
let app: INestApplication;
let a: Administrador;
let contador = 0;
const unico = (nombre: string): string => `${nombre} ${++contador}-${randomUUID().slice(0, 6)}`;

beforeAll(async () => {
  app = await appDePrueba();
  a = await administradorListo(app, prisma, `cej-${randomUUID().slice(0, 6)}`);
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const admin = () => adm(app, a.token);

async function crear(cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()): Promise<EjercicioDeAdministracion> {
  const r = await admin().post('/admin/exercises').set('Idempotency-Key', clave).send(cuerpo);
  if (r.status !== 201) throw new Error(`alta: ${r.status} ${JSON.stringify(r.body).slice(0, 600)}`);
  return EjercicioDeAdministracionResponseSchema.parse(r.body).data;
}

function cambiar(id: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) {
  return admin().post(`/admin/exercises/${id}/changes`).set('Idempotency-Key', clave).send(cuerpo);
}

function disponibilidad(id: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) {
  return admin().post(`/admin/exercises/${id}/availability`).set('Idempotency-Key', clave).send(cuerpo);
}

async function listar(cuerpo: Record<string, unknown>): Promise<EjercicioDeAdministracion[]> {
  return ListaDeEjerciciosDeTodosResponseSchema.parse((await admin().post('/admin/exercises/query').send(cuerpo).expect(200)).body).data;
}

/** Lo que encuentra un actor (un profesional o una persona) en el buscador del catálogo (API-TRN-13-BUSQUEDA). */
async function buscador(token: string, q: string): Promise<{ exerciseId: string; name: string }[]> {
  return (await conSesion(app, token).post('/api/v1/training/exercises/search').send({ q, limit: 50 }).expect(200)).body.data;
}

describe('DL-207 · el catálogo de ejercicios de todos en Administración', () => {
  it('TEST-CEJ-01: el alta, con nombres alternativos, clasificación y zonas, la ven los profesionales y Administración la encuentra', async () => {
    const nombre = unico('Remo en máquina Hammer');
    const e = await crear({
      name: nombre,
      alternativeNames: [{ name: `Hammer row ${contador}`, language: 'EN' }, { name: `Remo sentado ${contador}`, language: 'ES', region: 'AR' }],
      classification: { muscleGroup: 'BACK', equipment: ['MACHINE'], movementPattern: 'PULL', joints: 'MULTI' },
      muscleZones: [{ zoneId: 'biceps', role: 'SECONDARY' }, { zoneId: 'dorsal', role: 'PRIMARY' }],
    });
    expect(e).toMatchObject({ name: nombre, available: true, origin: 'ADMINISTRATION', version: 'v5', image: null });
    expect(e.muscleZones).toEqual([{ zoneId: 'dorsal', role: 'PRIMARY' }, { zoneId: 'biceps', role: 'SECONDARY' }]);
    expect(e.classification).toEqual({ muscleGroup: 'BACK', equipment: ['MACHINE'], movementPattern: 'PULL', joints: 'MULTI' });
    expect(e.alternativeNames.map((n) => [n.name, n.language, n.region, n.origin])).toEqual([
      [`Hammer row ${contador}`, 'EN', null, 'BE'],
      [`Remo sentado ${contador}`, 'ES', 'AR', 'BE'],
    ]);
    // Es de BE, sin profesional que lo cargue; la procedencia dice que lo cargó Administración y quién.
    const fila = await prisma.ejercicioDeCatalogo.findUniqueOrThrow({ where: { id: e.exerciseId }, include: { versiones: true } });
    expect(fila.procedencia).toBe('CONTROLLED_IMPORT');
    expect(fila.creadoPorId).toBeNull();
    expect(fila.versiones[0]!.procedencia).toMatchObject({ carga: 'CURADURIA_BE', via: 'ADMINISTRACION', administradorId: a.id, operacion: 'API-CEJ-03' });
    // El detalle es lo mismo, más la ruta para ver la imagen (sin imagen, ninguna).
    // DL-212: el detalle suma la historia (el alta, la clasificación, las zonas y los nombres, con quién).
    const detalle = EjercicioDeAdministracionResponseSchema.parse((await admin().get(`/admin/exercises/${e.exerciseId}`).expect(200)).body).data;
    expect(detalle).toEqual({ ...e, imagePath: null, history: expect.any(Array) });
    expect(detalle.history!.map((h) => h.change).sort()).toEqual(['ALTERNATIVE_NAME_ADDED', 'ALTERNATIVE_NAME_ADDED', 'CLASSIFIED', 'CREATED', 'ZONES']);
    const { nombreVisible } = await prisma.rolAdministrativo.findFirstOrThrow({ where: { identidadId: a.id }, orderBy: { momentoDeRegistro: 'desc' } });
    expect(detalle.history!.every((h) => h.actor === 'ADMINISTRATION' && h.administratorName === nombreVisible)).toBe(true);
    // Administración lo encuentra por un nombre alternativo, sin tildes ni mayúsculas.
    expect((await listar({ q: `remo SENTADO ${contador}` })).map((x) => x.exerciseId)).toContain(e.exerciseId);
    // Un profesional de Entrenamiento y la persona con un plan lo encuentran en sus buscadores, con sus zonas.
    const c = await circuitoListoParaPlanificarEntrenamiento(app, `cej-alta-${randomUUID().slice(0, 6)}`);
    const delPro = (await buscador(c.pro.token, nombre)).find((x) => x.exerciseId === e.exerciseId);
    expect(delPro).toMatchObject({ name: nombre, provenance: 'CONTROLLED_IMPORT', externalSource: null, muscleZones: e.muscleZones, origin: { loadedBy: null } });
    const conClasificacion = (await conSesion(app, c.pro.token).post('/api/v1/training/exercises/search').send({ q: nombre, withClassification: true }).expect(200)).body.data[0];
    expect(conClasificacion).toMatchObject({ exerciseId: e.exerciseId, loadedByProfessional: false, classification: e.classification });
    const legado = (await conSesion(app, c.pro.token).get(`/api/v1/training/exercises?q=${encodeURIComponent(nombre)}`).expect(200)).body.data as { exerciseId: string }[];
    expect(legado.map((x) => x.exerciseId)).toContain(e.exerciseId);
  });

  it('TEST-CEJ-02: lo que no se puede: nombre repetido, zonas inválidas, nombres alternativos repetidos, la clave reusada y sin segundo factor', async () => {
    const nombre = unico('Press Arnold');
    const clave = claveDeIdempotencia();
    const e = await crear({ name: nombre }, clave);
    // La misma clave con lo mismo responde lo mismo; con otra cosa, 409.
    expect((await admin().post('/admin/exercises').set('Idempotency-Key', clave).send({ name: nombre }).expect(201)).body.data.exerciseId).toBe(e.exerciseId);
    await admin().post('/admin/exercises').set('Idempotency-Key', clave).send({ name: `${nombre} bis` }).expect(409);
    // El mismo nombre, con otras mayúsculas y tildes: 422 con la ruta.
    const repetido = await admin().post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: `  ${nombre.toUpperCase().replace('A', 'Á')} ` }).expect(422);
    expect(repetido.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    const zonas = await admin()
      .post('/admin/exercises')
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ name: unico('Con zonas malas'), muscleZones: [{ zoneId: 'nuca', role: 'PRIMARY' }, { zoneId: 'pectoral', role: 'PRIMARY' }, { zoneId: 'pectoral', role: 'SECONDARY' }] })
      .expect(422);
    expect(zonas.body.error.details.issues.map((i: { code: string }) => i.code)).toEqual(['MUSCLE_ZONE_UNKNOWN', 'MUSCLE_ZONE_DUPLICATED']);
    const alternativos = await admin()
      .post('/admin/exercises')
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ name: 'Vuelos laterales X', alternativeNames: [{ name: 'vuelos laterales x', language: 'ES' }, { name: 'Lateral raise', language: 'EN' }, { name: 'Lateral Raise', language: 'EN' }] })
      .expect(422);
    expect(alternativos.body.error.details.issues.map((i: { code: string }) => i.code)).toEqual(['ALTERNATIVE_NAME_IS_THE_NAME', 'ALTERNATIVE_NAME_DUPLICATED']);
    await admin().post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: unico('Extra'), extra: 1 }).expect(400);
    await admin().post('/admin/exercises').send({ name: unico('Sin clave') }).expect(400);
    // Una sesión de un profesional no es administrativa: 403, y el profesional no ve nada de esto.
    const c = await circuitoListoParaPlanificarEntrenamiento(app, `cej-pro-${randomUUID().slice(0, 6)}`);
    await adm(app, c.pro.token).post('/admin/exercises/query').send({}).expect(403);
    // Lo que cargó a mano un profesional no es de todos: 404 en el detalle, en los cambios y en la baja.
    const propio = await conSesion(app, c.pro.token).post('/api/v1/training/exercises').send({ name: unico('Propio del profe'), muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } }).expect(201);
    const propioId = propio.body.data.exerciseId as string;
    await admin().get(`/admin/exercises/${propioId}`).expect(404);
    await cambiar(propioId, { expectedVersion: 'v1', name: 'Otro' }).expect(404);
    await disponibilidad(propioId, { expectedVersion: 'v1', decision: 'RETIRE' }).expect(404);
    await admin().get('/admin/exercises/no-es-un-id').expect(404);
    expect((await listar({ q: 'Propio del profe' })).map((x) => x.exerciseId)).not.toContain(propioId);
  });

  it('TEST-CEJ-03: los cambios son historia por adición, contra la versión que se vio; lo igual no agrega nada', async () => {
    const nombre = unico('Curl martillo');
    const e = await crear({ name: nombre, alternativeNames: [{ name: `Hammer curl ${contador}`, language: 'EN' }], muscleZones: [{ zoneId: 'biceps', role: 'PRIMARY' }] });
    expect(e.version).toBe('v3');
    // Sin cambios de verdad: 200 con lo mismo y sin una fila nueva.
    const igual = await cambiar(e.exerciseId, { expectedVersion: e.version, name: nombre, muscleZones: e.muscleZones, alternativeNames: [{ name: `hammer CURL ${contador}`, language: 'EN' }] }).expect(200);
    expect(igual.body.data.version).toBe('v3');
    // Todo junto: el nombre (una versión nueva), la clasificación, las zonas y los nombres alternativos.
    const nuevo = unico('Curl martillo con mancuernas');
    const r = await cambiar(e.exerciseId, {
      expectedVersion: e.version,
      name: nuevo,
      classification: { muscleGroup: 'ARMS', equipment: ['DUMBBELL'], movementPattern: 'PULL', joints: 'SINGLE' },
      muscleZones: [{ zoneId: 'biceps', role: 'PRIMARY' }, { zoneId: 'antebrazo', role: 'SECONDARY' }],
      alternativeNames: [{ name: `Curl neutro ${contador}`, language: 'ES' }],
    }).expect(200);
    const cambiado = EjercicioDeAdministracionResponseSchema.parse(r.body).data;
    expect(cambiado).toMatchObject({ name: nuevo, available: true, origin: 'ADMINISTRATION' });
    expect(cambiado.versionId).not.toBe(e.versionId);
    // Una versión, una clasificación, una asignación, un retiro y un nombre nuevo: cinco cambios más.
    expect(cambiado.version).toBe('v8');
    expect(cambiado.alternativeNames.map((n) => n.name)).toEqual([`Curl neutro ${contador}`]);
    expect(cambiado.muscleZones).toEqual([{ zoneId: 'biceps', role: 'PRIMARY' }, { zoneId: 'antebrazo', role: 'SECONDARY' }]);
    // La versión vieja ya no vale: 409, y no se escribe nada.
    const conflicto = await cambiar(e.exerciseId, { expectedVersion: e.version, name: unico('Pisado') }).expect(409);
    expect(conflicto.body.error.code).toBe('VERSION_CONFLICT');
    // La historia: dos versiones encadenadas, el nombre retirado con su motivo, las zonas de la versión nueva.
    const versiones = await prisma.versionDeEjercicio.findMany({ where: { ejercicioId: e.exerciseId }, orderBy: { momentoDeRegistro: 'asc' } });
    expect(versiones.map((v) => [v.nombre, v.disponibilidad])).toEqual([
      [nombre, 'DISPONIBLE'],
      [nuevo, 'DISPONIBLE'],
    ]);
    expect(versiones[1]!.predecesoraId).toBe(versiones[0]!.id);
    const asignaciones = await prisma.asignacionDeZonasDeEjercicio.findMany({ where: { ejercicioId: e.exerciseId }, orderBy: { numero: 'asc' } });
    expect(asignaciones.map((x) => [x.numero, x.versionDeEjercicioId, x.autorId])).toEqual([
      [1, versiones[0]!.id, null],
      [2, versiones[1]!.id, null],
    ]);
    const retiros = await prisma.retiroDeNombreAlternativoDeEjercicio.findMany({ where: { nombre: { ejercicioId: e.exerciseId } } });
    expect(retiros.map((x) => [x.motivo, x.profesionalId])).toEqual([['Lo quitó Administración', null]]);
    // Renombrar a un nombre que ya tiene otro disponible: 422.
    const otro = await crear({ name: unico('Curl concentrado') });
    const choque = await cambiar(e.exerciseId, { expectedVersion: cambiado.version, name: otro.name.toLowerCase() }).expect(422);
    expect(choque.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    // La base no deja reescribir ni borrar nada de esto.
    await expect(prisma.versionDeEjercicio.update({ where: { id: versiones[0]!.id }, data: { nombre: 'Reescrito' } })).rejects.toThrow();
    await expect(prisma.clasificacionDeEjercicio.deleteMany({ where: { ejercicioId: e.exerciseId } })).rejects.toThrow();
  });

  it('TEST-CEJ-04: dado de baja deja los buscadores, el plan activado lo sigue mostrando como estaba, y se puede volver a dar de alta', async () => {
    const nombre = unico('Sentadilla goblet');
    const e = await crear({ name: nombre, muscleZones: [{ zoneId: 'cuadriceps', role: 'PRIMARY' }] });
    // Un plan activado que lo usa.
    const c = await circuitoListoParaPlanificarEntrenamiento(app, `cej-plan-${randomUUID().slice(0, 6)}`);
    const pro = conSesion(app, c.pro.token);
    const estructura = {
      blocks: [{ label: 'Bloque 1', purpose: 'Base', sessions: [{ sessionId: 'ses-a', label: 'Sesión A', prescriptions: [{ prescriptionId: 'rx-goblet', exerciseVersionId: e.versionId, sets: [{ repetitions: { value: 10 } }], intensity: null }] }] }],
    };
    const borrador = await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId, initialStructure: estructura }).expect(201);
    const planId = borrador.body.data.planId as string;
    await activarPlanDeEntrenamiento(app, c.pro, planId, borrador.body.data.version as string).expect(200);
    const nombreEnElPlan = async (): Promise<string> => (await pro.get(`/api/v1/training/plans/${planId}/detail`).expect(200)).body.data.blocks[0].sessions[0].prescriptions[0].exerciseName;
    expect(await nombreEnElPlan()).toBe(nombre);

    // Renombrar no reescribe el plan activado (REG-06-112).
    const renombrado = EjercicioDeAdministracionResponseSchema.parse((await cambiar(e.exerciseId, { expectedVersion: e.version, name: unico('Sentadilla copa') }).expect(200)).body).data;
    expect(await nombreEnElPlan()).toBe(nombre);
    expect((await buscador(c.pro.token, renombrado.name)).map((x) => x.exerciseId)).toContain(e.exerciseId);

    // Darlo de baja: la versión vieja da 409; con la que se vio, 200.
    await disponibilidad(e.exerciseId, { expectedVersion: e.version, decision: 'RETIRE' }).expect(409);
    const claveDeLaBaja = claveDeIdempotencia();
    const baja = EjercicioDeAdministracionResponseSchema.parse((await disponibilidad(e.exerciseId, { expectedVersion: renombrado.version, decision: 'RETIRE' }, claveDeLaBaja).expect(200)).body).data;
    expect(baja).toMatchObject({ available: false, name: renombrado.name });
    // Repetir la misma baja con la misma clave responde lo mismo; otra baja, 422 (ya está dado de baja).
    expect((await disponibilidad(e.exerciseId, { expectedVersion: renombrado.version, decision: 'RETIRE' }, claveDeLaBaja).expect(200)).body.data.version).toBe(baja.version);
    expect((await disponibilidad(e.exerciseId, { expectedVersion: baja.version, decision: 'RETIRE' }).expect(422)).body.error.code).toBe('INVALID_STATE_TRANSITION');
    // Dado de baja no se cambia: primero se vuelve a dar de alta.
    expect((await cambiar(e.exerciseId, { expectedVersion: baja.version, name: unico('No va') }).expect(422)).body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Ya no aparece en «Agregar ejercicios» (API-TRN-13 y su búsqueda) ni en el buscador de la persona…
    expect((await buscador(c.pro.token, renombrado.name)).map((x) => x.exerciseId)).not.toContain(e.exerciseId);
    const legado = (await pro.get(`/api/v1/training/exercises?q=${encodeURIComponent(renombrado.name)}`).expect(200)).body.data as { exerciseId: string }[];
    expect(legado.map((x) => x.exerciseId)).not.toContain(e.exerciseId);
    expect((await buscador(c.ase.token, renombrado.name)).map((x) => x.exerciseId)).not.toContain(e.exerciseId);
    // …ni entre los disponibles de Administración, que lo ve entre los dados de baja.
    expect((await listar({ q: renombrado.name })).map((x) => x.exerciseId)).not.toContain(e.exerciseId);
    expect((await listar({ q: renombrado.name, state: 'RETIRED' })).map((x) => x.exerciseId)).toContain(e.exerciseId);
    // El plan activado lo sigue mostrando, con el nombre de su instantánea; también «Hoy» de la persona (API-TRN-14).
    expect(await nombreEnElPlan()).toBe(nombre);
    const hoy = JSON.stringify((await conSesion(app, c.ase.token).get('/api/v1/me/training/today').expect(200)).body);
    expect(hoy).toContain(`"exerciseName":"${nombre}"`);
    expect(hoy).not.toContain(renombrado.name);
    // Nada se borró: tres versiones encadenadas, la última RETIRADO con el mismo nombre.
    const versiones = await prisma.versionDeEjercicio.findMany({ where: { ejercicioId: e.exerciseId }, orderBy: { momentoDeRegistro: 'asc' } });
    expect(versiones.map((v) => v.disponibilidad)).toEqual(['DISPONIBLE', 'DISPONIBLE', 'RETIRADO']);
    expect(versiones[2]!.procedencia).toMatchObject({ cambio: 'BAJA', via: 'ADMINISTRACION', operacion: 'API-CEJ-05' });

    // Volver a darlo de alta: aparece otra vez en el buscador del profesional.
    const alta = EjercicioDeAdministracionResponseSchema.parse((await disponibilidad(e.exerciseId, { expectedVersion: baja.version, decision: 'REINSTATE' }).expect(200)).body).data;
    expect(alta.available).toBe(true);
    expect((await buscador(c.pro.token, renombrado.name)).map((x) => x.exerciseId)).toContain(e.exerciseId);
    expect(await nombreEnElPlan()).toBe(nombre);
  });

  it('TEST-CEJ-05: la lista trae lo de wger y separa disponibles de dados de baja; el cursor sigue la página', async () => {
    const primera = ListaDeEjerciciosDeTodosResponseSchema.parse((await admin().post('/admin/exercises/query').send({ limit: 5 }).expect(200)).body);
    expect(primera.data).toHaveLength(5);
    expect(primera.page.hasMore).toBe(true);
    expect(primera.data.every((x) => x.available)).toBe(true);
    const segunda = ListaDeEjerciciosDeTodosResponseSchema.parse((await admin().post('/admin/exercises/query').send({ limit: 5, cursor: primera.page.nextCursor }).expect(200)).body);
    expect(segunda.data.map((x) => x.exerciseId).some((id) => primera.data.some((p) => p.exerciseId === id))).toBe(false);
    // Lo del catálogo base de wger, con su clasificación sembrada.
    const banca = (await listar({ q: 'Press de banca plano con barra' })).find((x) => x.name === 'Press de banca plano con barra');
    expect(banca).toMatchObject({ origin: 'WGER', available: true });
    expect(banca!.classification.muscleGroup).toBe('CHEST');
    // DL-234: de la ampliación 1, uno de wger dice «De wger» y uno propio de BE, «Propio de BE» (no lo cargó Administración).
    expect((await listar({ q: 'Remo en máquina' })).find((x) => x.name === 'Remo en máquina')).toMatchObject({ origin: 'WGER', available: true });
    expect((await listar({ q: 'Estocada lateral' })).find((x) => x.name === 'Estocada lateral')).toMatchObject({ origin: 'BE', available: true, classification: { muscleGroup: 'LEGS' } });
    expect((await listar({ state: 'RETIRED', limit: 50 })).every((x) => !x.available)).toBe(true);
    await admin().post('/admin/exercises/query').send({ cursor: 'no-es-un-cursor' }).expect(400);
    await admin().post('/admin/exercises/query?x=1').send({}).expect(400);
  });

  it('TEST-CEJ-07: la imagen: se sube con la cuenta administradora, se asocia con su licencia, se ve y se retira sin borrar el medio', async () => {
    const e = await crear({ name: unico('Vuelos laterales con mancuernas') });
    const foto = FOTOS[0]!;
    const intencion = await admin()
      .post(`/admin/exercises/${e.exerciseId}/image-upload-intents`)
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ contentType: 'image/png', byteSize: foto.length, provenance: 'AI_GENERATED', authorship: 'BE, generada con IA' })
      .expect(201);
    const mediaId = intencion.body.data.mediaId as string;
    await subirBytes(app, intencion.body.data.uploadPath as string, foto, 'image/png').expect(200);
    // El medio es de la cuenta administradora, de imagen de ejercicio.
    expect(await prisma.medio.findUniqueOrThrow({ where: { id: mediaId }, select: { propietarioId: true, finalidad: true, estado: true } })).toEqual({ propietarioId: a.id, finalidad: 'REFERENCIA_DE_EJERCICIO', estado: 'DISPONIBLE' });
    const imagen = { altText: 'Una persona de pie levanta dos mancuernas a los costados hasta la altura de los hombros.', license: { kind: 'NO_EXTERNAL_LICENSE', usage: 'Uso dentro de BE' }, technicalReview: 'PENDING_PROFESSIONAL_REVIEW' };
    // Sin la licencia, 422 con su ruta; con la versión vieja, 409.
    expect((await admin().post(`/admin/exercises/${e.exerciseId}/image`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: e.version, mediaId, altText: imagen.altText, technicalReview: imagen.technicalReview }).expect(422)).body.error.details.issues).toEqual([{ code: 'LICENSE_REQUIRED', path: 'license' }]);
    await admin().post(`/admin/exercises/${e.exerciseId}/image`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 'v9', mediaId, ...imagen }).expect(409);
    const asociada = EjercicioDeAdministracionResponseSchema.parse((await admin().post(`/admin/exercises/${e.exerciseId}/image`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: e.version, mediaId, ...imagen }).expect(200)).body).data;
    expect(asociada.image).toMatchObject({ mediaId, provenance: 'AI_GENERATED', authorship: 'BE, generada con IA', altText: imagen.altText, license: imagen.license, technicalReview: 'PENDING_PROFESSIONAL_REVIEW', imageVersion: 1 });
    // La ruta firmada deja ver lo que guardó BE (recodificado en WebP desde el 2026-12-02: «RIFF», el tamaño y «WEBP»).
    const leida = await leerContenido(app, asociada.imagePath!).expect(200);
    const bytes = leida.body as Buffer;
    expect([bytes.subarray(0, 4).toString('latin1'), bytes.subarray(8, 12).toString('latin1'), leida.headers['content-type']]).toEqual(['RIFF', 'WEBP', 'image/webp']);
    expect(EjercicioDeAdministracionResponseSchema.parse((await admin().get(`/admin/exercises/${e.exerciseId}`).expect(200)).body).data.imagePath).toMatch(/^\/media\/content\//);
    // El profesional la ve en el buscador, como recurso didáctico con su licencia.
    const c = await circuitoListoParaPlanificarEntrenamiento(app, `cej-img-${randomUUID().slice(0, 6)}`);
    const delPro = (await buscador(c.pro.token, e.name)).find((x) => x.exerciseId === e.exerciseId) as unknown as { didacticResources: { resourceId: string; license: { id: string } }[] };
    expect(delPro.didacticResources).toEqual([expect.objectContaining({ resourceId: mediaId, license: { id: 'NO_EXTERNAL_LICENSE', label: 'Uso dentro de BE' } })]);
    // Un medio que no es de esta cuenta no se puede usar: 422.
    const otro = await administradorListo(app, prisma, `cej-otro-${randomUUID().slice(0, 6)}`);
    await adm(app, otro.token).post(`/admin/exercises/${e.exerciseId}/image`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: asociada.version, mediaId, ...imagen }).expect(422);
    // Retirarla: una fila más, sin imagen; el medio sigue ahí.
    const retirada = EjercicioDeAdministracionResponseSchema.parse((await admin().post(`/admin/exercises/${e.exerciseId}/image`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: asociada.version, mediaId: null }).expect(200)).body).data;
    expect(retirada).toMatchObject({ image: null, imagePath: null });
    const historia = await prisma.asociacionDeImagenDeEjercicio.findMany({ where: { ejercicioId: e.exerciseId }, orderBy: { numero: 'asc' } });
    expect(historia.map((h) => [h.numero, h.cambio, h.autorId])).toEqual([
      [1, 'ASOCIAR', a.id],
      [2, 'RETIRAR', a.id],
    ]);
    expect(historia[0]!.procedencia).toMatchObject({ carga: 'CURADURIA_BE', via: 'ADMINISTRACION', operacion: 'API-CEJ-07' });
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: mediaId } })).estado).toBe('DISPONIBLE');
  });

  it('TEST-CEJ-08 (2/12): la cuenta administradora ve la imagen de un ejercicio del catálogo, en la lista y en el detalle, por su ruta firmada', async () => {
    // El error del 2/12: al editar, la imagen quedaba como un recuadro vacío con el texto alternativo. La API la daba bien;
    // el website la ponía en un <img> con la URL de la API, que su CSP bloquea. Ahora la descarga (fetch) y la muestra como
    // data URL, y la lista trae la ruta de cada fila para su miniatura. Esto prueba la parte de la API: la ruta que recibe
    // la cuenta administradora, en la lista y en el detalle, descarga la imagen, y se puede leer desde otro origen.
    const nombre = unico('Press de pecho en el piso con mancuernas');
    const e = await crear({ name: nombre });
    const sinImagen = await crear({ name: `${nombre} sin imagen` });
    const foto = FOTOS[1]!;
    const intencion = await admin()
      .post(`/admin/exercises/${e.exerciseId}/image-upload-intents`)
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ contentType: 'image/png', byteSize: foto.length, provenance: 'AI_GENERATED', authorship: 'BE, generada con IA' })
      .expect(201);
    const mediaId = intencion.body.data.mediaId as string;
    await subirBytes(app, intencion.body.data.uploadPath as string, foto, 'image/png').expect(200);
    await admin()
      .post(`/admin/exercises/${e.exerciseId}/image`)
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ expectedVersion: e.version, mediaId, altText: `Ilustración del ejercicio «${nombre}»`, license: { kind: 'NO_EXTERNAL_LICENSE', usage: 'Uso dentro de BE' }, technicalReview: 'PENDING_PROFESSIONAL_REVIEW' })
      .expect(200);

    // La lista (API-CEJ-01): cada fila con la ruta de su imagen, o `null` si no tiene.
    const filas = await listar({ q: nombre, limit: 50 });
    const conImagen = filas.find((x) => x.exerciseId === e.exerciseId);
    expect(conImagen?.image?.mediaId).toBe(mediaId);
    expect(conImagen?.imagePath).toMatch(/^\/media\/content\/[A-Za-z0-9._-]+$/);
    expect(filas.find((x) => x.exerciseId === sinImagen.exerciseId)?.imagePath).toBeNull();
    // La descarga funciona: los bytes que guardó BE (WebP desde el 2026-12-02: «RIFF», el tamaño y «WEBP»), que el
    // website puede leer desde su origen.
    const desdeLaLista = await leerContenido(app, conImagen!.imagePath!).expect(200);
    expect(desdeLaLista.headers['content-type']).toBe('image/webp');
    expect(desdeLaLista.headers['cross-origin-resource-policy']).toBe('cross-origin');
    const bytes = desdeLaLista.body as Buffer;
    expect(bytes.length).toBeGreaterThan(0);
    expect([bytes.subarray(0, 4).toString('latin1'), bytes.subarray(8, 12).toString('latin1')]).toEqual(['RIFF', 'WEBP']);

    // El detalle (API-CEJ-02), el que abre el formulario: otra ruta firmada, los mismos bytes.
    const detalle = EjercicioDeAdministracionResponseSchema.parse((await admin().get(`/admin/exercises/${e.exerciseId}`).expect(200)).body).data;
    expect(detalle.imagePath).toMatch(/^\/media\/content\//);
    expect(((await leerContenido(app, detalle.imagePath!).expect(200)).body as Buffer).equals(bytes)).toBe(true);
    // Una ruta alterada no descarga nada: la firma es la autorización.
    await leerContenido(app, `${detalle.imagePath!.slice(0, -2)}xx`).expect(404);
  });

  it('TEST-CEJ-06: cada operación queda auditada con su resultado, sin los textos', async () => {
    const e = await crear({ name: unico('Peso muerto rumano con mancuernas') });
    await cambiar(e.exerciseId, { expectedVersion: 'v99', name: 'X' }).expect(409);
    const registros = await prisma.registroDeAuditoria.findMany({ where: { actorId: a.id, recursoId: e.exerciseId }, orderBy: { momentoDeOcurrencia: 'asc' } });
    expect(registros.map((r) => [r.operacion, r.resultado, r.motivo])).toEqual([
      ['API-CEJ-03', 'EXITO', null],
      ['API-CEJ-04', 'RECHAZO', 'VERSION_CONFLICT'],
    ]);
    expect(JSON.stringify(registros)).not.toContain('Peso muerto');
  });

  it('TEST-CEJ-09 (DL-212): volver a dar de alta con el nombre ocupado es 422; dos renombres a la vez al mismo nombre, solo uno', async () => {
    const nombre = unico('Remo con mancuerna');
    const e = await crear({ name: nombre });
    const baja = EjercicioDeAdministracionResponseSchema.parse((await disponibilidad(e.exerciseId, { expectedVersion: e.version, decision: 'RETIRE' }).expect(200)).body).data;
    // Otro disponible toma el nombre mientras el primero está dado de baja (sin tildes ni mayúsculas, es el mismo).
    const otro = await crear({ name: nombre.toUpperCase() });
    const choque = await disponibilidad(e.exerciseId, { expectedVersion: baja.version, decision: 'REINSTATE' }).expect(422);
    expect(choque.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    expect((await prisma.versionDeEjercicio.findMany({ where: { ejercicioId: e.exerciseId } })).map((v) => v.disponibilidad).sort()).toEqual(['DISPONIBLE', 'RETIRADO']);
    // Con el otro renombrado, vuelve.
    await cambiar(otro.exerciseId, { expectedVersion: otro.version, name: unico('Remo serrucho') }).expect(200);
    const vuelto = EjercicioDeAdministracionResponseSchema.parse((await disponibilidad(e.exerciseId, { expectedVersion: baja.version, decision: 'REINSTATE' }).expect(200)).body).data;
    expect(vuelto.available).toBe(true);
    // La historia, del más nuevo al más viejo: la vuelta, la baja y el alta, con quién.
    const detalle = EjercicioDeAdministracionResponseSchema.parse((await admin().get(`/admin/exercises/${e.exerciseId}`).expect(200)).body).data;
    expect(detalle.history!.map((h) => [h.change, h.actor])).toEqual([
      ['REINSTATED', 'ADMINISTRATION'],
      ['RETIRED', 'ADMINISTRATION'],
      ['CREATED', 'ADMINISTRATION'],
    ]);
    expect(detalle.history![2]!.detail).toBe(nombre);

    // Dos renombres simultáneos de dos ejercicios distintos al mismo nombre libre: el cerrojo de los nombres deja pasar uno.
    const [x, y] = [await crear({ name: unico('Fondos en banco') }), await crear({ name: unico('Fondos en máquina') })];
    const libre = unico('Fondos asistidos');
    const r = await Promise.all([cambiar(x.exerciseId, { expectedVersion: x.version, name: libre }), cambiar(y.exerciseId, { expectedVersion: y.version, name: libre })]);
    expect(r.map((z) => z.status).sort()).toEqual([200, 422]);
    expect((await listar({ q: libre })).filter((z) => z.name === libre)).toHaveLength(1);
    // Un renombre y un alta a la vez con el mismo nombre: tampoco pasan los dos.
    const otroLibre = unico('Fondos con lastre');
    const [renombre, alta] = await Promise.all([
      cambiar(x.exerciseId, { expectedVersion: r[0]!.status === 200 ? r[0]!.body.data.version : x.version, name: otroLibre }),
      admin().post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: otroLibre }),
    ]);
    expect([renombre.status, alta.status].filter((s) => s === 422)).toHaveLength(1);
  });

  it('TEST-CEJ-10 (DL-212): «Todos» trae los disponibles y los dados de baja', async () => {
    const marca = unico('Elevación de gemelos sentado');
    const disponible = await crear({ name: `${marca} A` });
    const dado = await crear({ name: `${marca} B` });
    await disponibilidad(dado.exerciseId, { expectedVersion: dado.version, decision: 'RETIRE' }).expect(200);
    const ids = async (state?: string) => (await listar({ q: marca, ...(state ? { state } : {}) })).map((z) => z.exerciseId).sort();
    expect(await ids()).toEqual([disponible.exerciseId]);
    expect(await ids('RETIRED')).toEqual([dado.exerciseId]);
    expect(await ids('ALL')).toEqual([disponible.exerciseId, dado.exerciseId].sort());
    await admin().post('/admin/exercises/query').send({ state: 'OTRO' }).expect(400);
  });
});
