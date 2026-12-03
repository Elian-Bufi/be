/**
 * TEST-RELOJ-01 · el reloj de Node atrasado respecto del de la base no rompe ningún UPDATE (auditoría de fechas, 1/12/2026).
 *
 * Varios UPDATE escribían el extremo «de después» de un CHECK de orden entre dos instantes con el reloj de Node
 * (`new Date()` o `ctx.momentoDeRecepcion`), mientras el extremo «de antes» lo había escrito la base (`CURRENT_TIMESTAMP` o
 * `momentoDeLaBase`). Con Node unos milisegundos atrás, la base rechazaba el UPDATE y la API respondía 500. El principio
 * (`prisma/concurrencia.ts`): lo que se escribe contra algo que escribió la base lleva la hora de la base.
 *
 * Cada caso corre con `Date` atrasado 5 s (`soporte-reloj-atrasado.ts`), mucho más que lo que tarda un pedido, así que sin
 * el arreglo falla siempre y no solo a veces:
 * - cerrar la cuenta: la propuesta pendiente del profesional se retira (`resuelta_en >= cargada_en`) y las autorizaciones de
 *   hábitos y de lo de otras áreas se retiran con una hora que no queda antes de la versión que retiran;
 * - API-NOV-03 y API-NOV-04: reemplazar, mover de cuenta y retirar una suscripción push (`momento_de_baja >= momento_de_alta`).
 */
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { appDePrueba, conSesion, cuerpoDeCierre } from './soporte-api';
import { circuitoV2, fri, RESPUESTAS_V2 } from './soporte-formularios-v2';
import { conElRelojAtrasado } from './soporte-reloj-atrasado';
import { prepararAsesorado, prepararProfesional, vinculoCompleto } from './soporte-vinculo';

const ATRASO_MS = 5_000;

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

describe('TEST-RELOJ-01 · con el reloj de Node atrasado, lo que escribe después de la base no queda antes', () => {
  it('el helper atrasa `new Date()` y `Date.now()` y se restablece', async () => {
    const antes = Date.now();
    const sin = await conElRelojAtrasado(ATRASO_MS, async () => ({ ahora: Date.now(), nueva: new Date().getTime(), conArgumento: new Date(0).getTime(), esDate: new Date() instanceof Date }));
    expect(antes - sin.ahora).toBeGreaterThanOrEqual(ATRASO_MS - 50);
    expect(antes - sin.nueva).toBeGreaterThanOrEqual(ATRASO_MS - 50);
    expect(sin.conArgumento).toBe(0);
    expect(sin.esDate).toBe(true);
    expect(Math.abs(Date.now() - antes)).toBeLessThan(2_000);
  });

  it('cerrar la cuenta con una propuesta pendiente y con hábitos y lo de otras áreas compartidos: 201, y cada retiro queda después de lo que retira', async () => {
    const c = await circuitoV2(app, prisma, `reloj-${++contador}`);
    // Otra área para que haya algo de otras áreas que compartir, y hábitos contados para que corresponda compartirlos.
    const ent = await prepararProfesional(app, `reloj-${contador}-ent`, ['ENTRENAMIENTO']);
    await vinculoCompleto(app, ent, c.ase, 'ENTRENAMIENTO');
    await conSesion(app, c.ase.token).post('/api/v1/me/habits').send({ expectedVersion: null, answers: [{ fieldCode: 'horas_de_sueno', answer: { type: 'NUMBER', number: 7, unit: 'h' } }] }).expect(201);
    const propuesta = (await conSesion(app, c.ase.token).get('/api/v1/me/sharing-proposal').expect(200)).body.data as {
      relationshipId: string;
      version: string;
      items: { key: string; offered: boolean; preselected: boolean; textId: string }[];
      texts: { id: string }[];
    };
    const marcadas = propuesta.items.filter((i) => i.offered && i.preselected);
    expect(marcadas.some((i) => i.key.startsWith('HABITS:'))).toBe(true);
    expect(marcadas.some((i) => i.key.startsWith('SUMMARY:'))).toBe(true);
    await conSesion(app, c.ase.token)
      .post('/api/v1/me/sharing-choices')
      .send({ relationshipId: propuesta.relationshipId, expectedVersion: propuesta.version, acceptedTextIds: [...new Set(marcadas.map((i) => i.textId))], choices: marcadas.map((i) => i.key) })
      .expect(200);
    // Y una propuesta del profesional esperando, cargada con la hora de la base.
    const cargada = (await fri(app, c.pro.token).cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(201)).body.data as { proposalId: string };

    await conElRelojAtrasado(ATRASO_MS, async () => {
      await conSesion(app, c.ase.token).post('/api/v1/me/account-closure-requests').send(cuerpoDeCierre()).expect(201);
    });

    const propuestaRetirada = await prisma.propuestaDeRespuestaDeFormulario.findUniqueOrThrow({ where: { id: cargada.proposalId } });
    expect(propuestaRetirada.estado).toBe('RETIRADA');
    expect(propuestaRetirada.resueltaEn!.getTime()).toBeGreaterThanOrEqual(propuestaRetirada.cargadaEn.getTime());
    for (const tabla of ['autorizacionDeHabitos', 'autorizacionDeResumenes'] as const) {
      const versiones = await (prisma[tabla] as unknown as { findMany: (a: unknown) => Promise<{ estado: string; momentoDeOcurrencia: Date }[]> }).findMany({
        where: { asesoradoId: c.ase.id },
        orderBy: { version: 'asc' },
      });
      expect([tabla, versiones.map((v) => v.estado)]).toEqual([tabla, ['ACTIVA', 'RETIRADA']]);
      expect([tabla, versiones[1]!.momentoDeOcurrencia.getTime() >= versiones[0]!.momentoDeOcurrencia.getTime()]).toEqual([tabla, true]);
    }
  });

  it('API-NOV-03 y API-NOV-04: reemplazar, mover de cuenta y retirar una suscripción push responden 200 y 204 con la baja después del alta', async () => {
    const ase = await prepararAsesorado(app, `reloj-nov-${++contador}`);
    const otra = await prepararAsesorado(app, `reloj-nov-${contador}-otra`);
    const a = randomUUID();
    const b = randomUUID();
    const c = randomUUID();
    const registrar = (token: string, deviceId: string, expoPushToken: string) =>
      // Idempotente por semántica: sin Idempotency-Key (conSesion.put la agrega).
      request(app.getHttpServer()).put(`/api/v1/me/push-subscriptions/${deviceId}`).set('Authorization', `Bearer ${token}`).send({ expoPushToken, platform: 'ANDROID' });
    const retirar = (token: string, deviceId: string) => conSesion(app, token).delete(`/api/v1/me/push-subscriptions/${deviceId}`);

    await conElRelojAtrasado(ATRASO_MS, async () => {
      await registrar(ase.token, a, 'ExponentPushToken[reloj-token-1]').expect(200);
      await registrar(ase.token, a, 'ExponentPushToken[reloj-token-2]').expect(200); // el mismo teléfono con otro token: reemplaza la vigente
      await registrar(ase.token, b, 'ExponentPushToken[reloj-token-2]').expect(200); // el mismo token en otro teléfono: reemplaza al anterior
      await registrar(otra.token, b, 'ExponentPushToken[reloj-token-3]').expect(200); // el teléfono pasa a otra cuenta
      await retirar(otra.token, b).expect(204);
      await registrar(ase.token, c, 'ExponentPushToken[reloj-token-4]').expect(200);
      await retirar(ase.token, c).expect(204); // registrar y retirar el mismo teléfono con pocos milisegundos de diferencia
    });

    const filas = await prisma.suscripcionPush.findMany({ where: { dispositivoId: { in: [a, b, c] } } });
    expect(filas.length).toBe(5);
    expect(filas.every((f) => f.momentoDeBaja !== null && f.momentoDeBaja.getTime() >= f.momentoDeAlta.getTime())).toBe(true);
    expect(filas.map((f) => f.motivoDeBaja).sort()).toEqual(['OTRA_CUENTA', 'REEMPLAZADA', 'REEMPLAZADA', 'RETIRADA', 'RETIRADA']);
  });
});
