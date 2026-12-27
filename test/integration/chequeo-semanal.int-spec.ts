/**
 * DL-261 · el chequeo semanal (API-CHS-01 a 04), por la API real y contra PostgreSQL:
 * - lo enciende y lo lee solo quien hoy acompaña a la persona en Nutrición o en Entrenamiento; si no, el 404 de lo inexistente;
 * - dos profesionales, una sola respuesta: les llega a los dos, y cada uno ve lo suyo sin enterarse del otro;
 * - corregir agrega una versión; una semana sin responder es `null`; apagarlo no borra nada;
 * - terminado o en pausa el vínculo, ni le llega ni la lee.
 */
import type { INestApplication } from '@nestjs/common';
import { ChequeoDeLaPersonaResponseSchema, diaIsoDeLaSemana, MiChequeoResponseSchema, sumarDiasCiviles, type DiaDelChequeo } from '@be/domain';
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
const dia = (n: number): DiaDelChequeo => diaIsoDeLaSemana(sumarDiasCiviles(hoy, n));
const fecha = (n: number) => new Date(`${sumarDiasCiviles(hoy, n)}T00:00:00.000Z`);
const LO_QUE_CONTO = { hunger: 'HIGH', energy: 'LOW', rest: 'MEDIUM', hardest: 'WEEKEND', message: 'Tuve un casamiento.' } as const;

function chs(token: string) {
  const s = conSesion(app, token);
  return {
    leer: (id: string) => s.get(`/api/v1/advisees/${id}/weekly-check-in`),
    poner: (id: string, cuerpo: unknown, clave?: string) => s.put(`/api/v1/advisees/${id}/weekly-check-in`, clave).send(cuerpo as object),
    mio: () => s.get('/api/v1/me/weekly-check-in'),
    responder: (cuerpo: unknown, clave?: string) => s.post('/api/v1/me/weekly-check-in/answers', clave).send(cuerpo as object),
  };
}
const suyo = async (pro: Parte, ase: Parte) => ChequeoDeLaPersonaResponseSchema.parse((await chs(pro.token).leer(ase.id).expect(200)).body).data;
const mio = async (ase: Parte) => MiChequeoResponseSchema.parse((await chs(ase.token).mio().expect(200)).body).data;
const encender = (pro: Parte, ase: Parte, weekday: DiaDelChequeo) => chs(pro.token).poner(ase.id, { status: 'ON', weekday }).expect(200);
/** El `desde` de un chequeo, hacia atrás: en la prueba no se puede esperar semanas. */
const desdeHace = (pro: Parte, ase: Parte, dias: number) => prisma.chequeoSemanal.update({ where: { profesionalId_asesoradoId: { profesionalId: pro.id, asesoradoId: ase.id } }, data: { desde: fecha(-dias) } });

async function equipo() {
  const e = `chs-${++contador}`;
  const ase = await prepararAsesorado(app, e, { a3: true });
  const nut = await prepararProfesional(app, `nut-${e}`, ['NUTRICION']);
  const ent = await prepararProfesional(app, `ent-${e}`, ['ENTRENAMIENTO']);
  const vNut = await vinculoCompleto(app, nut, ase, 'NUTRICION');
  const vEnt = await vinculoCompleto(app, ent, ase, 'ENTRENAMIENTO');
  return { ase, nut, ent, vNut, vEnt };
}

test('DL-261 · encenderlo, responderlo una vez y que le llegue a los dos, cada uno sin saber del otro', async () => {
  const { ase, nut, ent } = await equipo();
  expect(await suyo(nut, ase)).toEqual({ status: 'OFF', weekday: null, nextDate: null, weeks: [] });
  expect(await mio(ase)).toEqual({ current: null, history: [] });

  await encender(nut, ase, dia(0));
  // El del entrenador es dentro de dos días: igual le vale lo de hoy.
  await encender(ent, ase, dia(2));
  expect(await suyo(nut, ase)).toEqual({ status: 'ON', weekday: dia(0), nextDate: hoy, weeks: [{ date: hoy, answer: null }] });

  const antes = await mio(ase);
  expect(antes.current?.date).toBe(hoy);
  expect(antes.current?.professionals.map((p) => p.identityId).sort()).toEqual([nut.id, ent.id].sort());
  expect(antes.current?.answer).toBeNull();

  const clave = claveDeIdempotencia();
  const primera = await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO }, clave).expect(201);
  await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO }, clave).expect(201);
  expect(MiChequeoResponseSchema.parse(primera.body).data.current?.answer).toMatchObject({ ...LO_QUE_CONTO, corrected: false });

  const deNut = await suyo(nut, ase);
  expect(deNut.weeks).toEqual([{ date: hoy, answer: expect.objectContaining({ ...LO_QUE_CONTO, corrected: false }) }]);
  expect(deNut.nextDate).toBe(sumarDiasCiviles(hoy, 7));
  const deEnt = await suyo(ent, ase);
  expect(deEnt.weeks.map((w) => w.date)).toEqual([sumarDiasCiviles(hoy, 2)]);
  expect(deEnt.nextDate).toBe(sumarDiasCiviles(hoy, 9));
  expect(JSON.stringify(deEnt)).not.toContain(nut.id);

  // Corregir: una versión nueva para los dos, y la anterior queda.
  const corregida = MiChequeoResponseSchema.parse((await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO, energy: 'HIGH', message: null }).expect(201)).body).data;
  expect(corregida.current?.answer).toMatchObject({ energy: 'HIGH', message: null, corrected: true });
  expect(corregida.history).toEqual([]);
  expect((await suyo(ent, ase)).weeks[0]?.answer).toMatchObject({ energy: 'HIGH', corrected: true });
  expect(await prisma.respuestaDeChequeoSemanal.count({ where: { chequeo: { asesoradoId: ase.id } } })).toBe(4);
  expect(await prisma.eventoDeFormulario.count({ where: { asesoradoId: ase.id, tipo: { in: ['RespuestaDeChequeoRegistrada', 'RespuestaDeChequeoCorregida'] } } })).toBe(4);
});

test('DL-261 · dos envíos a la vez dejan una respuesta y una corrección, nunca dos de la misma versión', async () => {
  const { ase, nut } = await equipo();
  await encender(nut, ase, dia(0));
  const r = await Promise.all([1, 2, 3].map(() => chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO })));
  expect(r.map((x) => x.status)).toEqual([201, 201, 201]);
  const filas = await prisma.respuestaDeChequeoSemanal.findMany({ where: { chequeo: { asesoradoId: ase.id } }, orderBy: { version: 'asc' } });
  expect(filas.map((f) => f.version)).toEqual([1, 2, 3]);
});

test('DL-261 · una semana sin responder queda sin dato; apagarlo no borra y volver a encenderlo empieza de nuevo', async () => {
  const { ase, nut } = await equipo();
  await encender(nut, ase, dia(0));
  await desdeHace(nut, ase, 14);
  await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO }).expect(201);
  expect((await suyo(nut, ase)).weeks.map((w) => [w.date, w.answer !== null])).toEqual([[sumarDiasCiviles(hoy, -14), false], [sumarDiasCiviles(hoy, -7), false], [hoy, true]]);

  const apagado = ChequeoDeLaPersonaResponseSchema.parse((await chs(nut.token).poner(ase.id, { status: 'OFF' }).expect(200)).body).data;
  expect(apagado).toMatchObject({ status: 'OFF', weekday: dia(0), nextDate: null });
  expect(apagado.weeks.map((w) => w.date)).toEqual([hoy]);
  // La persona ya no lo ve para responder, y lo suyo sigue siendo suyo.
  const suya = await mio(ase);
  expect(suya.current).toBeNull();
  expect(suya.history.map((h) => h.date)).toEqual([hoy]);
  await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO }).expect(409);

  await chs(nut.token).poner(ase.id, { status: 'OFF' }).expect(200);
  await encender(nut, ase, dia(0));
  const tipos = (await prisma.eventoDeFormulario.findMany({ where: { asesoradoId: ase.id, recursoTipo: 'ChequeoSemanal' }, orderBy: { momentoDeOcurrencia: 'asc' } })).map((e) => e.tipo);
  expect(tipos).toEqual(['ChequeoSemanalEncendido', 'ChequeoSemanalApagado', 'ChequeoSemanalEncendido']);
});

test('DL-261 · quien no la acompaña no se entera: antropometría sola, otro profesional, en pausa y terminado', async () => {
  const { ase, nut, ent, vNut, vEnt } = await equipo();
  const ant = await prepararProfesional(app, `ant-chs-${contador}`, ['ANTROPOMETRIA']);
  await vinculoCompleto(app, ant, ase, 'ANTROPOMETRIA');
  const ajeno = await prepararProfesional(app, `aje-chs-${contador}`, ['NUTRICION']);
  for (const p of [ant, ajeno]) {
    await chs(p.token).leer(ase.id).expect(404);
    await chs(p.token).poner(ase.id, { status: 'ON', weekday: 1 }).expect(404);
  }
  await chs(nut.token).leer('no-es-un-id').expect(404);

  await encender(nut, ase, dia(0));
  await encender(ent, ase, dia(0));
  await pausar(app, nut.token, vNut.vinculoId, await versionDeVinculo(app, nut.token, vNut.vinculoId)).expect(200);
  expect((await mio(ase)).current?.professionals.map((p) => p.identityId)).toEqual([ent.id]);
  await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO }).expect(201);
  await chs(nut.token).leer(ase.id).expect(404);
  expect(await prisma.respuestaDeChequeoSemanal.count({ where: { chequeo: { profesionalId: nut.id } } })).toBe(0);

  await finalizar(app, ase.token, vEnt.vinculoId, await versionDeVinculo(app, ase.token, vEnt.vinculoId)).expect(200);
  await chs(ent.token).leer(ase.id).expect(404);
  expect((await mio(ase)).current).toBeNull();
});

test('DL-261 · lo que no se acepta: otra fecha, un valor de más, un mensaje vacío o larguísimo, sin A3 y un día que no existe', async () => {
  const { ase, nut } = await equipo();
  await encender(nut, ase, dia(0));
  const yo = chs(ase.token);
  await yo.responder({ date: sumarDiasCiviles(hoy, -1), ...LO_QUE_CONTO }).expect(409);
  await yo.responder({ date: hoy, ...LO_QUE_CONTO, score: 8 }).expect(400);
  await yo.responder({ date: hoy, ...LO_QUE_CONTO, message: '   ' }).expect(400);
  await yo.responder({ date: hoy, ...LO_QUE_CONTO, message: 'a'.repeat(501) }).expect(400);
  await chs(nut.token).poner(ase.id, { status: 'ON', weekday: 8 }).expect(400);
  const sinA3 = await prepararAsesorado(app, `sin-a3-chs-${contador}`);
  await chs(sinA3.token).mio().expect(403);
  await chs(sinA3.token).responder({ date: hoy, ...LO_QUE_CONTO }).expect(403);
});

test('DL-261 · la base: una respuesta no se cambia ni se borra', async () => {
  const { ase, nut } = await equipo();
  await encender(nut, ase, dia(0));
  await chs(ase.token).responder({ date: hoy, ...LO_QUE_CONTO }).expect(201);
  // Y viaja en la descarga de sus datos.
  const archivo = await prisma.$transaction((tx) => armarExportacion(tx, ase.id, [], new Date()));
  expect(archivo.chequeosSemanales).toEqual([{ respuesta: expect.objectContaining({ hambre: 'ALTO', mensaje: LO_QUE_CONTO.message }), profesional: expect.objectContaining({ identidad: nut.id }) }]);
  const fila = await prisma.respuestaDeChequeoSemanal.findFirstOrThrow({ where: { chequeo: { asesoradoId: ase.id } } });
  await expect(prisma.respuestaDeChequeoSemanal.update({ where: { id: fila.id }, data: { mensaje: 'otra cosa' } })).rejects.toThrow();
  await expect(prisma.respuestaDeChequeoSemanal.delete({ where: { id: fila.id } })).rejects.toThrow();
});
