/**
 * DL-265 · «Hice otra actividad» (API-ACT-01 a 05), por la API real y contra PostgreSQL:
 * - la persona la anota, la corrige, la quita y la vuelve a poner; cada cambio es una versión y nada se pisa;
 * - la ve solo quien la acompaña en Entrenamiento, desde que empezó ese vínculo; a los demás, el 404 de lo inexistente;
 * - lo ajeno no se toca ni se delata, y viaja en la descarga de los datos.
 */
import type { INestApplication } from '@nestjs/common';
import { ActividadesDeLaPersonaResponseSchema, ActividadQuitadaResponseSchema, MiActividadResponseSchema, MisActividadesResponseSchema, sumarDiasCiviles } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { armarExportacion } from '../../apps/api/src/derechos/exportacion';
import { fechaLocalEn } from '../../apps/api/src/nutricion/zona';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { finalizar, pausar, prepararAsesorado, prepararProfesional, versionDeVinculo, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const hoy = fechaLocalEn(new Date());
const hace = (n: number) => sumarDiasCiviles(hoy, -n);
const UNA = { date: hoy, kind: 'RUN', name: null, minutes: 45, effort: 6, note: 'Por la costanera.' };
const RUTA = '/api/v1/me/other-activities';

const mias = async (p: Parte) => MisActividadesResponseSchema.parse((await conSesion(app, p.token).get(RUTA).expect(200)).body).data;
const anotar = async (p: Parte, x: object = {}) => MiActividadResponseSchema.parse((await conSesion(app, p.token).post(RUTA).send({ ...UNA, ...x }).expect(201)).body).data;
const corregir = (p: Parte, id: string, x: object) => conSesion(app, p.token).put(`${RUTA}/${id}`).send({ ...UNA, ...x });
const quitar = (p: Parte, id: string, expectedVersion: string) => conSesion(app, p.token).post(`${RUTA}/${id}/removal`).send({ expectedVersion });
const pedir = (pro: Parte, id: string, desde = hace(60), hasta = hoy) => conSesion(app, pro.token).get(`/api/v1/advisees/${id}/other-activities?periodStart=${desde}&periodEnd=${hasta}`);
const suyas = async (pro: Parte, ase: Parte) => ActividadesDeLaPersonaResponseSchema.parse((await pedir(pro, ase.id).expect(200)).body).data;

async function equipo() {
  const e = `act-${++contador}`;
  const ase = await prepararAsesorado(app, e, { a3: true });
  const ent = await prepararProfesional(app, `ent-${e}`, ['ENTRENAMIENTO']);
  const nut = await prepararProfesional(app, `nut-${e}`, ['NUTRICION']);
  const vEnt = await vinculoCompleto(app, ent, ase, 'ENTRENAMIENTO');
  await vinculoCompleto(app, nut, ase, 'NUTRICION');
  return { ase, ent, nut, vEnt };
}

test('DL-265 · anotarla, corregirla, quitarla y volver a ponerla: cada cambio es una versión', async () => {
  const { ase, ent } = await equipo();
  expect(await mias(ase)).toMatchObject({ today: hoy, activities: [], professionals: [{ identityId: ent.id }] });

  const clave = claveDeIdempotencia();
  const yo = conSesion(app, ase.token);
  const una = MiActividadResponseSchema.parse((await yo.post(RUTA, clave).send(UNA).expect(201)).body).data;
  const repetida = MiActividadResponseSchema.parse((await yo.post(RUTA, clave).send(UNA).expect(201)).body).data;
  expect(repetida.activityId).toBe(una.activityId);
  expect(una).toMatchObject({ ...UNA, version: 'v1', corrected: false });
  const escalada = await anotar(ase, { date: hace(2), kind: 'OTHER', name: 'Escalada', effort: null, note: null });
  expect((await mias(ase)).activities.map((a) => a.activityId)).toEqual([una.activityId, escalada.activityId]);

  // Guardar lo mismo no agrega nada; un cambio, sí; con una versión vieja, no se pisa.
  expect((await corregir(ase, una.activityId, { expectedVersion: 'v1' }).expect(200)).body.data.version).toBe('v1');
  expect((await corregir(ase, una.activityId, { date: hace(1), minutes: 50, expectedVersion: 'v1' }).expect(200)).body.data).toMatchObject({ version: 'v2', minutes: 50, corrected: true });
  await corregir(ase, una.activityId, { minutes: 55, expectedVersion: 'v1' }).expect(409);
  // La mudó a ayer: no queda también en el día de antes. Quien la entrena empezó hoy, así que ayer no lo ve.
  expect((await mias(ase)).activities.map((a) => [a.date, a.minutes])).toEqual([[hace(1), 50], [hace(2), 45]]);
  expect((await suyas(ent, ase)).activities).toEqual([]);

  expect(ActividadQuitadaResponseSchema.parse((await quitar(ase, una.activityId, 'v2').expect(200)).body).data).toEqual({ activityId: una.activityId, version: 'v3' });
  expect((await mias(ase)).activities.map((a) => a.activityId)).toEqual([escalada.activityId]);
  expect((await suyas(ent, ase)).activities).toEqual([]);
  // Quitarla dos veces es lo mismo; volver a ponerla es otra versión.
  expect((await quitar(ase, una.activityId, 'v3').expect(200)).body.data.version).toBe('v3');
  expect((await corregir(ase, una.activityId, { expectedVersion: 'v3' }).expect(200)).body.data.version).toBe('v4');
  expect((await mias(ase)).activities).toHaveLength(2);
  expect((await suyas(ent, ase)).activities.map((a) => [a.date, a.minutes, a.corrected])).toEqual([[hoy, 45, true]]);
  expect(await prisma.otraActividad.count({ where: { actividadId: una.activityId } })).toBe(4);
});

test('DL-265 · dos correcciones a la vez con la misma versión: entra una sola', async () => {
  const { ase } = await equipo();
  const { activityId } = await anotar(ase);
  const r = await Promise.all([50, 55, 60].map((minutes) => corregir(ase, activityId, { minutes, expectedVersion: 'v1' })));
  expect(r.map((x) => x.status).sort()).toEqual([200, 409, 409]);
  expect(await prisma.otraActividad.count({ where: { actividadId: activityId } })).toBe(2);
});

test('DL-265 · la ve solo quien la acompaña en Entrenamiento, desde que empezó el vínculo', async () => {
  const { ase, ent, nut, vEnt } = await equipo();
  await anotar(ase);
  await anotar(ase, { date: hace(5), kind: 'SWIM' });
  const delEntrenador = await suyas(ent, ase);
  // El vínculo empezó hoy: lo de hace cinco días, no.
  expect(delEntrenador.visibleFrom).toBe(hoy);
  expect(delEntrenador.activities.map((a) => a.kind)).toEqual(['RUN']);
  expect(JSON.stringify(delEntrenador)).not.toContain('version');

  await pedir(nut, ase.id).expect(404);
  const ajeno = await prepararProfesional(app, `aje-act-${contador}`, ['ENTRENAMIENTO']);
  await pedir(ajeno, ase.id).expect(404);
  await pedir(ent, 'no-es-un-id').expect(404);
  await pedir(ent, ase.id, hoy, hace(1)).expect(400);
  await pedir(ent, ase.id, sumarDiasCiviles(hoy, -366), hoy).expect(400);
  await pedir(ent, ase.id, '2026-02-31', hoy).expect(400);

  await pausar(app, ent.token, vEnt.vinculoId, await versionDeVinculo(app, ent.token, vEnt.vinculoId)).expect(200);
  await pedir(ent, ase.id).expect(404);
  expect((await mias(ase)).professionals).toEqual([]);
  await finalizar(app, ase.token, vEnt.vinculoId, await versionDeVinculo(app, ase.token, vEnt.vinculoId)).expect(200);
  await pedir(ent, ase.id).expect(404);
  // Terminado el vínculo, lo suyo sigue siendo suyo.
  expect((await mias(ase)).activities).toHaveLength(2);
});

test('DL-265 · la de otra persona no se toca ni se delata, y sin el permiso general no se anota', async () => {
  const { ase } = await equipo();
  const { activityId } = await anotar(ase);
  const otra = await prepararAsesorado(app, `otra-act-${contador}`, { a3: true });
  await corregir(otra, activityId, { minutes: 10, expectedVersion: 'v1' }).expect(404);
  await quitar(otra, activityId, 'v1').expect(404);
  expect((await mias(ase)).activities[0]).toMatchObject({ minutes: 45, version: 'v1' });
  const sinA3 = await prepararAsesorado(app, `sin-a3-act-${contador}`);
  await conSesion(app, sinA3.token).get(RUTA).expect(403);
  await conSesion(app, sinA3.token).post(RUTA).send(UNA).expect(403);
});

test('DL-265 · el día: ni el futuro ni más de 30 días atrás', async () => {
  const { ase } = await equipo();
  const yo = conSesion(app, ase.token);
  await yo.post(RUTA).send({ ...UNA, date: hace(-1) }).expect(400);
  await yo.post(RUTA).send({ ...UNA, date: hace(31) }).expect(400);
  await anotar(ase, { date: hace(30) });
});

test('DL-265 · la base: no se cambia ni se borra, cuida sus topes, y viaja en la descarga de los datos', async () => {
  const { ase } = await equipo();
  const { activityId } = await anotar(ase);
  await quitar(ase, activityId, 'v1').expect(200);
  const archivo = await prisma.$transaction((tx) => armarExportacion(tx, ase.id, [], new Date()));
  expect(archivo.otrasActividades).toEqual([expect.objectContaining({ clase: 'CORRER', minutos: 45, estado: 'ANOTADA' }), expect.objectContaining({ version: 2, estado: 'QUITADA' })]);
  const fila = await prisma.otraActividad.findFirstOrThrow({ where: { actividadId: activityId } });
  await expect(prisma.otraActividad.update({ where: { id: fila.id }, data: { minutos: 10 } })).rejects.toThrow();
  await expect(prisma.otraActividad.delete({ where: { id: fila.id } })).rejects.toThrow();
  const { id: _id, momentoDeRegistro: _m, ...base } = fila;
  for (const mal of [{ minutos: 0 }, { esfuerzo: 11 }, { clase: 'OTRA' as const, nombre: null }, { nombre: 'Trotar' }]) {
    await expect(prisma.otraActividad.create({ data: { ...base, procedencia: {}, version: 9, ...mal } })).rejects.toThrow();
  }
});
