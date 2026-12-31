/**
 * DL-272 por la API real, contra PostgreSQL: los gimnasios, sus máquinas con código y la página pública que abre quien escanea.
 * La imagen se cura sobre un ejercicio del catálogo base de wger que ninguna otra prueba lee. Solo datos sintéticos.
 */
import type { INestApplication } from '@nestjs/common';
import { CodigoDeMaquinaSchema, MaquinaPublicaResponseSchema, MaquinasDelGimnasioResponseSchema, MaquinasResponseSchema, TOPES_DE_LAS_MAQUINAS } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { incorporarAdministrador } from '../../apps/api/src/administracion/incorporacion';
import { curarImagen } from '../../apps/api/src/entrenamiento/curaduria';
import { AlmacenDeMediosEnPostgres } from '../../apps/api/src/medios/almacen-de-medios';
import { appDePrueba, claveDeIdempotencia, conSesion, correoSintetico, entornoDePrueba, registrarOk, simultaneos } from './soporte-api';
import { bytesDe, IMAGENES_DEL_PAQUETE } from './soporte-por-serie';
import { prepararAsesorado, prepararProfesional, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let duenio: Parte;
let otro: Parte;
/** Tres del catálogo de todos (el de wger, DL-141). */
let deTodos: { id: string; nombre: string }[];

const publico = () => request(app.getHttpServer());
const crear = async (p: Parte, name: string): Promise<string> => (await conSesion(app, p.token).post('/api/v1/gyms').send({ name }).expect(201)).body.data.gymId as string;
const sumar = async (p: Parte, gymId: string, machines: unknown[]) => MaquinasResponseSchema.parse((await conSesion(app, p.token).post(`/api/v1/gyms/${gymId}/machines`).send({ machines }).expect(201)).body).data;
const verGimnasio = async (p: Parte, gymId: string) => MaquinasDelGimnasioResponseSchema.parse((await conSesion(app, p.token).get(`/api/v1/gyms/${gymId}`).expect(200)).body).data;

beforeAll(async () => {
  app = await appDePrueba();
  duenio = await prepararProfesional(app, 'maq-1', ['ENTRENAMIENTO']);
  otro = await prepararProfesional(app, 'maq-2', ['ENTRENAMIENTO']);
  deTodos = await prisma.$queryRaw<{ id: string; nombre: string }[]>`
    SELECT e."id"::text AS "id", v."nombre" FROM "ejercicio_de_catalogo" e
      JOIN "version_de_ejercicio" v ON v."ejercicio_id" = e."id" AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")
     WHERE e."procedencia" = 'CONTROLLED_IMPORT' AND v."disponibilidad" = 'DISPONIBLE'
       AND NOT EXISTS (SELECT 1 FROM "asociacion_de_imagen_de_ejercicio" a WHERE a."ejercicio_id" = e."id")
     ORDER BY v."nombre" DESC LIMIT 3`;
  expect(deTodos).toHaveLength(3);
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

describe('DL-272 · quien administra el gimnasio', () => {
  it('crea el gimnasio, suma varias máquinas de una vez y cada una sale con un código propio, en el orden en que se mandaron', async () => {
    const gymId = await crear(duenio, '  Club del Sur  ');
    const nuevas = await sumar(duenio, gymId, [
      { name: 'Prensa inclinada', spot: '12', exerciseIds: [deTodos[1]!.id, deTodos[0]!.id] },
      { name: 'Aductores', spot: null, exerciseIds: [deTodos[2]!.id] },
    ]);
    expect(nuevas.map((m) => [m.name, m.spot, m.state, m.exercises.map((e) => e.name)])).toEqual([
      ['Prensa inclinada', '12', 'ACTIVE', [deTodos[1]!.nombre, deTodos[0]!.nombre]],
      ['Aductores', null, 'ACTIVE', [deTodos[2]!.nombre]],
    ]);
    expect(new Set(nuevas.map((m) => m.code)).size).toBe(2);
    for (const m of nuevas) expect(CodigoDeMaquinaSchema.safeParse(m.code).success).toBe(true);
    const visto = await verGimnasio(duenio, gymId);
    expect([visto.name, visto.machines, visto.items.length]).toEqual(['Club del Sur', 2, 2]);
    expect(visto.items[0]!.openings).toEqual({ last7Days: 0, last30Days: 0, total: 0 });
  });

  it('repetir el pedido con la misma clave no suma las máquinas dos veces', async () => {
    const gymId = await crear(duenio, 'Repetido');
    const clave = claveDeIdempotencia();
    const cuerpo = { machines: [{ name: 'Remo', spot: null, exerciseIds: [deTodos[0]!.id] }] };
    const una = await conSesion(app, duenio.token).post(`/api/v1/gyms/${gymId}/machines`, clave).send(cuerpo).expect(201);
    const dos = await conSesion(app, duenio.token).post(`/api/v1/gyms/${gymId}/machines`, clave).send(cuerpo).expect(201);
    expect(dos.body).toEqual(una.body);
    expect((await verGimnasio(duenio, gymId)).items).toHaveLength(1);
  });

  it('lo ajeno no existe: ni leerlo, ni cambiarlo, ni verlo en la lista; tampoco una máquina propia por otro gimnasio', async () => {
    const mio = await crear(duenio, 'Mío');
    const suyo = await crear(otro, 'De otro');
    const [maquina] = await sumar(duenio, mio, [{ name: 'Polea', spot: null, exerciseIds: [deTodos[0]!.id] }]);
    const s = conSesion(app, otro.token);
    const cuerpo = { name: 'Robada', spot: null, exerciseIds: [deTodos[0]!.id], state: 'ACTIVE' };
    await s.get(`/api/v1/gyms/${mio}`).expect(404);
    await s.patch(`/api/v1/gyms/${mio}`).send({ name: 'Otro' }).expect(404);
    await s.post(`/api/v1/gyms/${mio}/machines`).send({ machines: [{ name: 'x', spot: null, exerciseIds: [deTodos[0]!.id] }] }).expect(404);
    await s.patch(`/api/v1/gyms/${mio}/machines/${maquina!.machineId}`).send(cuerpo).expect(404);
    await s.patch(`/api/v1/gyms/${suyo}/machines/${maquina!.machineId}`).send(cuerpo).expect(404);
    expect((await s.get('/api/v1/gyms').expect(200)).body.data.map((g: { gymId: string }) => g.gymId)).toEqual([suyo]);
    expect((await verGimnasio(duenio, mio)).items[0]!.name).toBe('Polea');
  });

  it('solo un profesional de Entrenamiento: ni un asesorado ni uno de Nutrición', async () => {
    const ase = await prepararAsesorado(app, 'maq');
    const nutri = await prepararProfesional(app, 'maq-nut', ['NUTRICION']);
    for (const p of [ase, nutri]) {
      await conSesion(app, p.token).get('/api/v1/gyms').expect(403);
      await conSesion(app, p.token).post('/api/v1/gyms').send({ name: 'No' }).expect(403);
    }
  });

  it('una máquina muestra solo ejercicios del catálogo de todos: con uno propio no se suma ninguna, y la base tampoco lo deja', async () => {
    const gymId = await crear(duenio, 'Con propios');
    const propio = (await conSesion(app, duenio.token).post('/api/v1/training/exercises').send({ name: `Propio sintético ${randomUUID().slice(0, 6)}`, muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } }).expect(201)).body.data.exerciseId as string;
    const r = await conSesion(app, duenio.token)
      .post(`/api/v1/gyms/${gymId}/machines`)
      .send({ machines: [{ name: 'Bien', spot: null, exerciseIds: [deTodos[0]!.id] }, { name: 'Mal', spot: null, exerciseIds: [deTodos[1]!.id, propio] }] })
      .expect(422);
    expect(r.body.error.code).toBe('EXERCISE_REFERENCE_INVALID');
    expect(JSON.stringify(r.body)).toContain('machines.1.exerciseIds.1');
    expect((await verGimnasio(duenio, gymId)).items).toEqual([]);
    const [m] = await sumar(duenio, gymId, [{ name: 'Una', spot: null, exerciseIds: [deTodos[0]!.id] }]);
    await expect(prisma.ejercicioDeMaquina.create({ data: { maquinaId: m!.machineId, ejercicioId: propio, orden: 5 } })).rejects.toThrow(/catálogo de todos/);
  });

  it('corregirla no cambia su código; retirarla cierra su página y volver a ponerla la abre', async () => {
    const gymId = await crear(duenio, 'Cambios');
    const [m] = await sumar(duenio, gymId, [{ name: 'Prensa', spot: '1', exerciseIds: [deTodos[0]!.id] }]);
    const ruta = `/api/v1/gyms/${gymId}/machines/${m!.machineId}`;
    const como = { name: 'Prensa a 45°', spot: '2', exerciseIds: [deTodos[2]!.id, deTodos[0]!.id] };
    const s = conSesion(app, duenio.token);
    const cambiada = (await s.patch(ruta).send(como).expect(200)).body.data;
    expect(cambiada).toMatchObject({ code: m!.code, name: 'Prensa a 45°', spot: '2', exercises: [{ exerciseId: deTodos[2]!.id }, { exerciseId: deTodos[0]!.id }] });
    await s.patch(ruta).send({ state: 'RETIRED' }).expect(200);
    // Quien tenía la ventana abierta de antes corrige el nombre: no la vuelve a poner en uso ni pisa lo demás.
    expect((await s.patch(ruta).send({ name: 'Prensa grande' }).expect(200)).body.data).toMatchObject({ state: 'RETIRED', name: 'Prensa grande', spot: '2', exercises: [{ exerciseId: deTodos[2]!.id }, { exerciseId: deTodos[0]!.id }] });
    await publico().get(`/api/v1/machines/${m!.code}`).expect(404);
    await publico().post(`/api/v1/machines/${m!.code}/openings`).expect(404);
    expect((await verGimnasio(duenio, gymId)).machines).toBe(0);
    await s.patch(ruta).send({ state: 'ACTIVE' }).expect(200);
    await publico().get(`/api/v1/machines/${m!.code}`).expect(200);
    // El código ya puede estar impreso: la base no lo deja cambiar, ni borrar la máquina.
    await expect(prisma.maquinaDeGimnasio.update({ where: { id: m!.machineId }, data: { codigo: '23456789' } })).rejects.toThrow(/no cambia/);
    await expect(prisma.$executeRaw`DELETE FROM "maquina_de_gimnasio" WHERE "id" = ${m!.machineId}::uuid`).rejects.toThrow(/no se borran|foreign key/);
  });

  it('el tope de gimnasios se respeta aunque las altas lleguen juntas, y un nombre que no se puede leer es un 400', async () => {
    const lleno = await prepararProfesional(app, 'maq-tope', ['ENTRENAMIENTO']);
    const s = conSesion(app, lleno.token);
    for (const name of ['\u200b', 'Gim\u0000nasio', 'Gimnasio \ud83c']) await s.post('/api/v1/gyms').send({ name }).expect(400);
    for (let i = 1; i < TOPES_DE_LAS_MAQUINAS.gimnasios; i += 1) await crear(lleno, `G${i}`);
    const r = await simultaneos(4, () => conSesion(app, lleno.token).post('/api/v1/gyms').send({ name: 'Uno más' }));
    expect(r.map((x) => x.status).sort()).toEqual([201, 422, 422, 422]);
    expect((await s.get('/api/v1/gyms').expect(200)).body.data).toHaveLength(TOPES_DE_LAS_MAQUINAS.gimnasios);
  });

  it('el tope de máquinas se respeta aunque dos pedidos lleguen a la vez', async () => {
    const gymId = await crear(duenio, 'Lleno');
    const de = (n: number) => ({ machines: Array.from({ length: n }, (_, i) => ({ name: `M${i}`, spot: null, exerciseIds: [deTodos[0]!.id] })) });
    const veces = Math.floor(TOPES_DE_LAS_MAQUINAS.porGimnasio / TOPES_DE_LAS_MAQUINAS.deUnaVez);
    for (let i = 0; i < veces; i += 1) await sumar(duenio, gymId, de(TOPES_DE_LAS_MAQUINAS.deUnaVez).machines);
    const faltan = TOPES_DE_LAS_MAQUINAS.porGimnasio - veces * TOPES_DE_LAS_MAQUINAS.deUnaVez;
    const r = await simultaneos(2, () => conSesion(app, duenio.token).post(`/api/v1/gyms/${gymId}/machines`).send(de(faltan)));
    expect(r.map((x) => x.status).sort()).toEqual([201, 422]);
    expect((await verGimnasio(duenio, gymId)).items).toHaveLength(TOPES_DE_LAS_MAQUINAS.porGimnasio);
  });
});

describe('DL-272 · quien escanea', () => {
  it('sin cuenta ve la máquina, sus ejercicios y la foto de BE; no ve quién la administra ni cuántas veces se abrió', async () => {
    const correo = correoSintetico('cur-maq');
    await registrarOk(app, correo, 'WEB');
    await incorporarAdministrador(prisma, { correo, nombre: 'Curadora de máquinas', fundamento: 'Prueba sintética', operador: 'Prueba de integración', appEnv: 'test' });
    const imagen = IMAGENES_DEL_PAQUETE[0]!;
    await curarImagen(
      prisma,
      new AlmacenDeMediosEnPostgres(),
      { exerciseId: deTodos[0]!.id, bytes: bytesDe(imagen), contentType: 'image/png', provenance: 'AI_GENERATED', authorship: 'Generada para BE', altText: 'Una persona en la máquina', license: { kind: 'NO_EXTERNAL_LICENSE', usage: 'Uso en BE' }, technicalReview: 'PENDING_PROFESSIONAL_REVIEW' },
      { operador: 'Prueba de integración', fundamento: 'Prueba sintética', escribir: true, curador: correo },
    );
    const gymId = await crear(duenio, 'Abierto');
    const [m] = await sumar(duenio, gymId, [{ name: 'Prensa', spot: '7', exerciseIds: [deTodos[0]!.id, deTodos[1]!.id] }]);
    const r = await publico().get(`/api/v1/machines/${m!.code}`).expect(200);
    const d = MaquinaPublicaResponseSchema.parse(r.body).data;
    expect(d).toMatchObject({ code: m!.code, name: 'Prensa', spot: '7', gym: { name: 'Abierto' } });
    expect(d.exercises.map((e) => e.name)).toEqual([deTodos[0]!.nombre, deTodos[1]!.nombre]);
    expect(d.exercises[1]!.image).toBeNull();
    expect(d.exercises[0]!.image).toMatchObject({ altText: 'Una persona en la máquina', authorship: 'Generada para BE' });
    // Las dos rutas de la foto abren sin sesión.
    for (const ruta of [d.exercises[0]!.image!.thumbnail, d.exercises[0]!.image!.large]) {
      const foto = await publico().get(ruta.startsWith('/api/') ? ruta : `/api/v1${ruta}`).expect(200);
      expect(foto.headers['content-type']).toMatch(/^image\//);
    }
    const texto = JSON.stringify(r.body);
    for (const no of [duenio.id, duenio.correo, gymId, m!.machineId, 'openings', 'Profesional sintético']) expect(texto).not.toContain(no);
  });

  it('un código que no existe y uno mal escrito responden lo mismo', async () => {
    const a = await publico().get('/api/v1/machines/23456789').expect(404);
    const b = await publico().get('/api/v1/machines/nada').expect(404);
    expect([a.body.error.code, a.body.error.message]).toEqual([b.body.error.code, b.body.error.message]);
  });

  it('cada apertura suma uno, también si llegan juntas; se cuentan por día y no se guarda nada de quien abrió', async () => {
    const gymId = await crear(duenio, 'Contado');
    const [m, quieta] = await sumar(duenio, gymId, ['Una', 'Otra'].map((name) => ({ name, spot: null, exerciseIds: [deTodos[0]!.id] })));
    const auditoriaAntes = await prisma.registroDeAuditoria.count();
    const r = await simultaneos(12, () => publico().post(`/api/v1/machines/${m!.code}/openings`));
    expect(r.map((x) => x.status)).toEqual(Array(12).fill(204));
    expect(await prisma.registroDeAuditoria.count()).toBe(auditoriaAntes);
    const hace = (dias: number) => prisma.$executeRaw`INSERT INTO "apertura_de_maquina" VALUES (${m!.machineId}::uuid, (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date - ${dias}::int, 5)`;
    for (const dias of [6, 7, 29, 30]) await hace(dias);
    const visto = await verGimnasio(duenio, gymId);
    const de = (id: string) => visto.items.find((x) => x.machineId === id)!.openings;
    expect(de(m!.machineId)).toEqual({ last7Days: 17, last30Days: 27, total: 32 });
    expect(de(quieta!.machineId)).toEqual({ last7Days: 0, last30Days: 0, total: 0 });
    const columnas = await prisma.$queryRaw<{ c: string }[]>`SELECT column_name AS "c" FROM information_schema.columns WHERE table_name = 'apertura_de_maquina' ORDER BY 1`;
    expect(columnas.map((x) => x.c)).toEqual(['cantidad', 'dia', 'maquina_id']);
  });
});

it('DL-272 · recorrer códigos y llenar la cuenta tienen límite', async () => {
  const corta = await appDePrueba({ limites: { ...entornoDePrueba().limites, maquina: { maximo: 3, ventanaMs: 60_000 }, aperturaDeMaquina: { maximo: 1, ventanaMs: 60_000 } } });
  try {
    const p = request(corta.getHttpServer());
    await p.post('/api/v1/machines/23456789/openings').expect(404);
    await p.post('/api/v1/machines/23456789/openings').expect(429);
    await p.get('/api/v1/machines/23456789').expect(404);
    await p.get('/api/v1/machines/23456789').expect(429);
  } finally {
    await corta.close();
  }
});
