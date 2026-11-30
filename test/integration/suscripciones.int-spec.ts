/**
 * DL-206 (WP-SUSCRIPCIONES) · las suscripciones por la API real contra PostgreSQL: TEST-SUS-INT-01 a 12.
 *
 * - **La tarifa y el plan gratuito** (API-SUS-01 y 02): la semilla es la del dominio; solo para profesionales.
 * - **Suscribirse con el simulado** (API-SUS-03, 07 y 08): BE cotiza, el enlace lleva al pago simulado, aprobar la deja
 *   activa con su cobro, y la idempotencia no duplica nada.
 * - **La baja de un paso** (API-SUS-05) y **reemplazar una pendiente**.
 * - **La notificación** (API-SUS-06): sin firma, 401 y nada guardado; firmada, una sola vez; sin el secreto, 503.
 * - **Mercado Pago** contra un Mercado Pago falso local (ninguna prueba llama al real).
 * - **Administración** (API-SUS-09 a 15): el resumen, la lista, el detalle, cancelar con fundamento, la tarifa versionada
 *   y las cuentas; sin datos de salud.
 * - **La base** no deja reescribir la tarifa ni revivir una baja.
 * Las cuentas las prueba el dominio (`packages/domain/src/suscripciones.test.ts`).
 */
import type { INestApplication } from '@nestjs/common';
import {
  MiSuscripcionResponseSchema,
  PagoSimuladoResponseSchema,
  ResumenComercialResponseSchema,
  SuscripcionResponseSchema,
  TARIFA_DE_LA_SEMILLA,
  TarifasResponseSchema,
  TarifaVigenteResponseSchema,
  type TarifaApi,
} from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { encabezadoDeFirma } from '../../apps/api/src/suscripciones/firma';
import { NotificacionesDePagosService } from '../../apps/api/src/suscripciones/notificaciones.service';
import { adm, administradorListo } from './soporte-administracion';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { prepararAsesorado, prepararProfesional } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = (nombre: string): string => `sus-${nombre}-${++contador}-${randomUUID().slice(0, 4)}`;
const SECRETO = 'secreto-sintetico-de-las-notificaciones';

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

async function tarifa(token: string, en = app): Promise<TarifaApi> {
  return TarifaVigenteResponseSchema.parse((await conSesion(en, token).get('/api/v1/subscription-tariff').expect(200)).body).data.tariff;
}

function suscribirse(token: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia(), en = app) {
  return conSesion(en, token).post('/api/v1/me/subscription', clave).send(cuerpo);
}

const idDelPago = (url: string) => new URL(url, 'http://localhost').searchParams.get('id') as string;

describe('DL-206 · las suscripciones', () => {
  it('TEST-SUS-INT-01: la tarifa es la de la semilla del dominio; una persona no tiene suscripción (403); sin plan, el gratuito', async () => {
    const pro = await prepararProfesional(app, etiqueta('tarifa'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    // La semilla es la versión 1, igual a la del dominio. La vigente es la última versión (otra prueba puede fijar otra).
    const semilla = await prisma.tarifaDeSuscripcion.findUniqueOrThrow({ where: { version: 1 } });
    const S = TARIFA_DE_LA_SEMILLA;
    expect(semilla).toMatchObject({
      nutricionMensual: S.precios.NUTRICION.mensual, nutricionPack: S.precios.NUTRICION.pack, nutricionPrepago: S.precios.NUTRICION.prepago,
      entrenamientoMensual: S.precios.ENTRENAMIENTO.mensual, entrenamientoPack: S.precios.ENTRENAMIENTO.pack, entrenamientoPrepago: S.precios.ENTRENAMIENTO.prepago,
      antropometriaMensual: S.precios.ANTROPOMETRIA.mensual, antropometriaPack: S.precios.ANTROPOMETRIA.pack, antropometriaPrepago: S.precios.ANTROPOMETRIA.prepago,
      tamanoDelBloque: S.tamanoDelBloque, topeGratuito: S.topeGratuito, reglaPackYPrepago: 'EL_MENOR', actorServicio: 'SEMILLA_DE_LA_TARIFA_DL_206', predecesoraId: null,
    });
    const ultima = await prisma.tarifaDeSuscripcion.findFirstOrThrow({ orderBy: { version: 'desc' } });
    expect(t).toMatchObject({ tariffVersionId: ultima.id, version: ultima.version });
    const mia = MiSuscripcionResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/subscription').expect(200)).body);
    expect(mia.data.subscription).toBeNull();
    expect(mia.data.freeTier).toMatchObject({ current: true, peopleAbove: 0 });
    expect(mia.payments).toEqual({ mode: 'TEST', provider: 'SIMULATED' });
    const persona = await prepararAsesorado(app, etiqueta('persona'));
    const r = await conSesion(app, persona.token).get('/api/v1/me/subscription').expect(403);
    expect(r.body.error.code).toBe('ACTION_FORBIDDEN');
    await conSesion(app, pro.token).get('/api/v1/subscription-tariff?x=1').expect(400);
  });

  it('TEST-SUS-INT-02: suscribirse con el simulado: BE cotiza, el enlace es el del pago simulado y la misma clave no duplica nada', async () => {
    const pro = await prepararProfesional(app, etiqueta('alta'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    const cuerpo = { tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 10, period: 'MONTHLY' };
    const clave = claveDeIdempotencia();
    const r = SuscripcionResponseSchema.parse((await suscribirse(pro.token, cuerpo, clave).expect(201)).body).data;
    expect(r).toMatchObject({ state: 'PENDING', provider: 'SIMULATED', people: 10, period: 'MONTHLY', monthsPerCharge: 1, amountPerPeriod: 10 * t.pricesPerPerson.ENTRENAMIENTO.monthly, fullPack: false });
    expect(r.breakdown).toEqual([{ scope: 'ENTRENAMIENTO', modality: 'MONTHLY', pricePerPerson: t.pricesPerPerson.ENTRENAMIENTO.monthly, subtotalPerMonth: 10 * t.pricesPerPerson.ENTRENAMIENTO.monthly }]);
    expect(r.paymentUrl).toMatch(/^http:\/\/localhost:3100\/pago-de-prueba\?id=sim[0-9a-f]{32}$/);
    // La misma clave: la misma respuesta, sin otra suscripción en BE ni en el simulado.
    const otra = await suscribirse(pro.token, cuerpo, clave).expect(201);
    expect(otra.body.data.subscriptionId).toBe(r.subscriptionId);
    expect(await prisma.suscripcionProfesional.count({ where: { profesionalId: pro.id } })).toBe(1);
    expect(await prisma.suscripcionSimulada.count({ where: { referencia: r.subscriptionId } })).toBe(1);
    // La misma clave con otro pedido: 409.
    await suscribirse(pro.token, { ...cuerpo, people: 20 }, clave).expect(409);
    // De a bloques; y una tarifa que no es la vigente, 409.
    const fuera = await suscribirse(pro.token, { ...cuerpo, people: 15 }).expect(422);
    expect(fuera.body.error.details.issues).toEqual([{ code: 'PERSONAS_FUERA_DEL_BLOQUE', path: 'people' }]);
    const vieja = await suscribirse(pro.token, { ...cuerpo, tariffVersionId: randomUUID() }).expect(409);
    expect(vieja.body.error.code).toBe('VERSION_CONFLICT');
    // El monto no lo manda el cliente.
    await suscribirse(pro.token, { ...cuerpo, amountPerPeriod: 1 }).expect(400);
  });

  it('TEST-SUS-INT-03: el pago simulado: rechazar deja un cobro rechazado y la pendiente; aprobar la activa con su cobro', async () => {
    const pro = await prepararProfesional(app, etiqueta('pago'), ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    expect(s.fullPack).toBe(true);
    const id = idDelPago(s.paymentUrl);
    const servidor = app.getHttpServer();
    const visto = PagoSimuladoResponseSchema.parse((await request(servidor).get(`/api/v1/payments/simulated/checkouts/${id}`).expect(200)).body).data;
    expect(visto).toMatchObject({ state: 'PENDING', amount: s.amountPerPeriod, monthsPerCharge: 1, reason: 'BE · Pack completo · 10 personas · Mensual' });
    const rechazado = (await request(servidor).post(`/api/v1/payments/simulated/checkouts/${id}/decision`).send({ decision: 'REJECT' }).expect(200)).body.data;
    expect(rechazado.state).toBe('REJECTED');
    const aprobado = (await request(servidor).post(`/api/v1/payments/simulated/checkouts/${id}/decision`).send({ decision: 'APPROVE' }).expect(200)).body.data;
    expect(aprobado.state).toBe('APPROVED');
    // BE ya procesó lo que avisó el simulado: activa, con los dos cobros, y fuera del plan gratuito.
    const mia = MiSuscripcionResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/subscription').expect(200)).body).data;
    expect(mia.subscription).toMatchObject({ state: 'ACTIVE', version: 2 });
    expect(mia.subscription?.activatedAt).not.toBeNull();
    expect(mia.subscription?.nextChargeAt).not.toBeNull();
    expect(mia.payments.map((p) => p.state).sort()).toEqual(['APPROVED', 'REJECTED']);
    expect(mia.freeTier.current).toBe(false);
    // Aprobar otra vez no cobra de nuevo.
    await request(servidor).post(`/api/v1/payments/simulated/checkouts/${id}/decision`).send({ decision: 'APPROVE' }).expect(200);
    expect(await prisma.cobroDeSuscripcion.count({ where: { suscripcionId: s.subscriptionId } })).toBe(2);
    // Con una activa, otra alta es 409; sincronizar no cambia nada.
    const otra = await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['NUTRICION'], people: 10, period: 'MONTHLY' }).expect(409);
    expect(otra.body.error.code).toBe('SUBSCRIPTION_ALREADY_ACTIVE');
    const sinc = await conSesion(app, pro.token).post('/api/v1/me/subscription/sync').send({}).expect(200);
    expect(sinc.body.data).toMatchObject({ state: 'ACTIVE', version: 2 });
    // Un id que no existe o mal formado: el mismo 404.
    await request(servidor).get(`/api/v1/payments/simulated/checkouts/sim${'0'.repeat(32)}`).expect(404);
    await request(servidor).get('/api/v1/payments/simulated/checkouts/cualquiera').expect(404);
  });

  it('TEST-SUS-INT-04: el botón de baja: un paso, sin motivos; repetirlo no cambia nada; el simulado ya no se puede aprobar', async () => {
    const pro = await prepararProfesional(app, etiqueta('baja'), ['NUTRICION']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['NUTRICION'], people: 20, period: 'QUARTERLY' }).expect(201)).body.data;
    expect(s).toMatchObject({ monthsPerCharge: 3, amountPerPeriod: 20 * t.pricesPerPerson.NUTRICION.prepaid * 3 });
    await request(app.getHttpServer()).post(`/api/v1/payments/simulated/checkouts/${idDelPago(s.paymentUrl)}/decision`).send({ decision: 'APPROVE' }).expect(200);
    const baja = (await conSesion(app, pro.token).post('/api/v1/me/subscription/cancellation').send({}).expect(200)).body.data;
    expect(baja).toMatchObject({ state: 'CANCELLED', cancelledBy: 'PROFESSIONAL', nextChargeAt: null });
    const otraVez = (await conSesion(app, pro.token).post('/api/v1/me/subscription/cancellation').send({}).expect(200)).body.data;
    expect(otraVez.version).toBe(baja.version);
    expect((await prisma.suscripcionSimulada.findFirstOrThrow({ where: { referencia: s.subscriptionId } })).estado).toBe('cancelled');
    await request(app.getHttpServer()).post(`/api/v1/payments/simulated/checkouts/${idDelPago(s.paymentUrl)}/decision`).send({ decision: 'APPROVE' }).expect(422);
    // De vuelta en el plan gratuito; con un motivo de más, 400 (la baja no pide nada).
    expect((await conSesion(app, pro.token).get('/api/v1/me/subscription').expect(200)).body.data.freeTier.current).toBe(true);
    await conSesion(app, pro.token).post('/api/v1/me/subscription/cancellation').send({ reason: 'x' }).expect(400);
  });

  it('TEST-SUS-INT-05: elegir otro plan antes de pagar reemplaza la pendiente; queda una sola vigente', async () => {
    const pro = await prepararProfesional(app, etiqueta('reemplazo'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    const primera = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    const segunda = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 20, period: 'MONTHLY' }).expect(201)).body.data;
    const filas = await prisma.suscripcionProfesional.findMany({ where: { profesionalId: pro.id }, orderBy: { momentoDeRegistro: 'asc' } });
    expect(filas.map((f) => [f.id, f.estado])).toEqual([
      [primera.subscriptionId, 'CANCELADA'],
      [segunda.subscriptionId, 'PENDIENTE'],
    ]);
    expect(filas[0]!.motivoDeCancelacion).toBe('Reemplazada por otro plan antes de pagar.');
    expect((await prisma.suscripcionSimulada.findFirstOrThrow({ where: { referencia: primera.subscriptionId } })).estado).toBe('cancelled');
  });

  it('TEST-SUS-INT-06: la notificación: sin firma o con otra, 401 y nada guardado; firmada, una sola vez y BE vuelve a consultar', async () => {
    const pro = await prepararProfesional(app, etiqueta('webhook'), ['NUTRICION']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['NUTRICION'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    const preapproval = idDelPago(s.paymentUrl);
    // Lo autoriza el simulado «por fuera», como si el comprador hubiera pagado en Mercado Pago: BE no se entera todavía.
    await prisma.suscripcionSimulada.update({ where: { id: preapproval }, data: { estado: 'authorized' } });
    const servidor = app.getHttpServer();
    const ruta = `/api/v1/payments/mercadopago/notifications?data.id=${preapproval}&type=subscription_preapproval`;
    const cuerpo = { id: `n-${randomUUID()}`, type: 'subscription_preapproval', action: 'updated', data: { id: preapproval }, live_mode: false };
    const antes = await prisma.notificacionDePagos.count();
    await request(servidor).post(ruta).send(cuerpo).expect(401);
    await request(servidor).post(ruta).set('x-request-id', 'r1').set('x-signature', encabezadoDeFirma({ dataId: preapproval, requestId: 'r1', ts: '1', secreto: 'otra-clave-sintetica-de-prueba' })).send(cuerpo).expect(401);
    expect(await prisma.notificacionDePagos.count()).toBe(antes);
    const firmada = () => request(servidor).post(ruta).set('x-request-id', 'r2').set('x-signature', encabezadoDeFirma({ dataId: preapproval, requestId: 'r2', ts: '1704908010', secreto: SECRETO })).send(cuerpo);
    expect((await firmada().expect(200)).body.data.status).toBe('RECEIVED');
    expect((await firmada().expect(200)).body.data.status).toBe('DUPLICATE');
    await app.get(NotificacionesDePagosService).esperarPendientes();
    const ev = await prisma.notificacionDePagos.findFirstOrThrow({ where: { clave: `id:${cuerpo.id}` } });
    expect(ev).toMatchObject({ estado: 'PROCESADA', suscripcionId: s.subscriptionId, motivo: 'ESTADO_ACTIVA' });
    expect((await prisma.suscripcionProfesional.findUniqueOrThrow({ where: { id: s.subscriptionId } })).estado).toBe('ACTIVA');
    // Un tópico que no es de suscripciones se guarda sin efecto.
    const otro = await request(servidor)
      .post('/api/v1/payments/mercadopago/notifications?data.id=123&type=payment')
      .set('x-request-id', 'r3')
      .set('x-signature', encabezadoDeFirma({ dataId: '123', requestId: 'r3', ts: '2', secreto: SECRETO }))
      .send({ id: `n-${randomUUID()}`, type: 'payment', action: 'payment.created', data: { id: '123' } })
      .expect(200);
    expect(otro.body.data.status).toBe('IGNORED');
  });

  it('TEST-SUS-INT-07: sin el secreto de las notificaciones, 503 y nada guardado', async () => {
    const sinSecreto = await appDePrueba({ pagos: { proveedor: 'SIMULADO', modo: 'TEST', mercadoPago: null, secretoDeNotificaciones: null, urlDelWebsite: null, presupuestoMs: 1000 } });
    try {
      const r = await request(sinSecreto.getHttpServer()).post('/api/v1/payments/mercadopago/notifications?data.id=1&type=subscription_preapproval').send({ type: 'subscription_preapproval' }).expect(503);
      expect(r.body.error.code).toBe('PAYMENTS_NOT_AVAILABLE');
    } finally {
      await sinSecreto.close();
    }
  });

  it('TEST-SUS-INT-08: con Mercado Pago (uno falso local): el alta con el comprador de prueba y la firma que la activa', async () => {
    const falso = await mercadoPagoFalso();
    const conMp = await appDePrueba({
      pagos: { proveedor: 'MERCADO_PAGO', modo: 'TEST', mercadoPago: { accessToken: 'TEST-token-sintetico-de-integracion-0000', apiUrl: falso.url, compradorDePrueba: 'comprador@example.invalid' }, secretoDeNotificaciones: SECRETO, urlDelWebsite: 'https://web.example.invalid', presupuestoMs: 2000 },
    });
    try {
      const pro = await prepararProfesional(conMp, etiqueta('mp'), ['ENTRENAMIENTO']);
      const t = await tarifa(pro.token, conMp);
      const s = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 10, period: 'SEMIANNUAL' }, claveDeIdempotencia(), conMp).expect(201)).body.data;
      expect(s).toMatchObject({ provider: 'MERCADO_PAGO', paymentUrl: expect.stringMatching(/^https:\/\/www\.mercadopago\.com\.ar\/subscriptions\/checkout\?preapproval_id=/) });
      const alta = falso.pedidos.find((p) => p.metodo === 'POST' && p.ruta === '/preapproval')!;
      expect(alta.autorizacion).toBe('Bearer TEST-token-sintetico-de-integracion-0000');
      expect(alta.cuerpo).toMatchObject({ external_reference: s.subscriptionId, payer_email: 'comprador@example.invalid', status: 'pending', back_url: 'https://web.example.invalid/pro/subscription?volver=1' });
      expect(alta.cuerpo.auto_recurring).toEqual({ frequency: 6, frequency_type: 'months', transaction_amount: 10 * t.pricesPerPerson.ENTRENAMIENTO.prepaid * 6, currency_id: 'ARS' });
      const id = alta.creado as string;
      falso.autorizar(id);
      await request(conMp.getHttpServer())
        .post(`/api/v1/payments/mercadopago/notifications?data.id=${id}&type=subscription_preapproval`)
        .set('x-request-id', 'mp-1')
        .set('x-signature', encabezadoDeFirma({ dataId: id, requestId: 'mp-1', ts: '1704908010', secreto: SECRETO }))
        .send({ id: Number(String(Date.now()).slice(-9)), type: 'subscription_preapproval', action: 'updated', data: { id } })
        .expect(200);
      await conMp.get(NotificacionesDePagosService).esperarPendientes();
      const mia = (await conSesion(conMp, pro.token).get('/api/v1/me/subscription').expect(200)).body.data;
      expect(mia.subscription.state).toBe('ACTIVE');
      expect(mia.payments.map((p: { state: string; amount: number }) => [p.state, p.amount])).toEqual([['APPROVED', 10 * t.pricesPerPerson.ENTRENAMIENTO.prepaid * 6]]);
      // Mercado Pago caído: 503, sin nada creado en BE.
      falso.caer();
      const otro = await prepararProfesional(conMp, etiqueta('mp-caido'), ['ENTRENAMIENTO']);
      const r = await suscribirse(otro.token, { tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 10, period: 'MONTHLY' }, claveDeIdempotencia(), conMp).expect(503);
      expect(r.body.error.code).toBe('DEPENDENCY_UNAVAILABLE');
      expect(await prisma.suscripcionProfesional.count({ where: { profesionalId: otro.id } })).toBe(0);
      expect(JSON.stringify(r.body)).not.toContain('TEST-token');
    } finally {
      await conMp.close();
      await falso.cerrar();
    }
  });

  it('TEST-SUS-INT-09: Administración: el resumen, la lista, el detalle y las cuentas, sin datos de salud; una sesión común, 403', async () => {
    const a = await administradorListo(app, prisma, etiqueta('adm'));
    const pro = await prepararProfesional(app, etiqueta('adm-pro'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 30, period: 'MONTHLY' }).expect(201)).body.data;
    await request(app.getHttpServer()).post(`/api/v1/payments/simulated/checkouts/${idDelPago(s.paymentUrl)}/decision`).send({ decision: 'APPROVE' }).expect(200);
    const resumen = ResumenComercialResponseSchema.parse((await adm(app, a.token).get('/admin/commercial-summary').expect(200)).body).data;
    expect(resumen.totals.active).toBeGreaterThanOrEqual(1);
    expect(resumen.people.byScope.ENTRENAMIENTO).toBeGreaterThanOrEqual(30);
    expect(resumen.payments.approvedThisMonth.count).toBeGreaterThanOrEqual(1);
    expect(resumen.freeTier.limit).toBeGreaterThanOrEqual(0);
    const lista = (await adm(app, a.token).post('/admin/subscriptions/query').send({ professionalIds: [pro.id] }).expect(200)).body;
    expect(lista.data.map((x: { subscriptionId: string }) => x.subscriptionId)).toEqual([s.subscriptionId]);
    expect(lista.data[0]).toMatchObject({ state: 'ACTIVE', professional: { professionalId: pro.id }, lastPayment: { state: 'APPROVED' } });
    const porTexto = (await adm(app, a.token).post('/admin/subscriptions/query').send({ text: pro.correo.slice(0, 20), state: 'ACTIVE', scope: 'ENTRENAMIENTO' }).expect(200)).body;
    expect(porTexto.data.some((x: { subscriptionId: string }) => x.subscriptionId === s.subscriptionId)).toBe(true);
    const detalle = (await adm(app, a.token).get(`/admin/subscriptions/${s.subscriptionId}`).expect(200)).body.data;
    expect(detalle.events.map((e: { topic: string; state: string }) => [e.topic, e.state]).sort()).toEqual([
      ['subscription_authorized_payment', 'PROCESSED'],
      ['subscription_preapproval', 'PROCESSED'],
    ]);
    expect(detalle.activePeople).toBe(0);
    // Nada de salud: ninguna clave de la respuesta nombra planes, registros ni mediciones.
    expect(JSON.stringify(detalle)).not.toMatch(/plan(Id|es)?"|meal|measurement|ingesta|training/i);
    await adm(app, a.token).get(`/admin/subscriptions/${randomUUID()}`).expect(404);
    const cuentas = (await adm(app, a.token).get('/admin/accounts-summary').expect(200)).body.data;
    expect(cuentas.roles.map((r: { role: string }) => r.role)).toEqual(['PROFESSIONAL', 'PERSON', 'ADMINISTRATION']);
    expect(cuentas.roles[2].total).toBeGreaterThanOrEqual(1);
    // Una sesión común no obtiene nada.
    await conSesion(app, pro.token).get('/api/v1/admin/commercial-summary').expect(403);
  });

  it('TEST-SUS-INT-10: Administración cancela con fundamento interno y la versión que vio; el profesional ve quién, no por qué', async () => {
    const a = await administradorListo(app, prisma, etiqueta('adm-baja'));
    const pro = await prepararProfesional(app, etiqueta('adm-baja-pro'), ['NUTRICION']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, { tariffVersionId: t.tariffVersionId, scopes: ['NUTRICION'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    const ruta = `/admin/subscriptions/${s.subscriptionId}/cancellation`;
    const sinFundamento = await adm(app, a.token).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, rationale: '  ' }).expect(422);
    expect(sinFundamento.body.error.code).toBe('RATIONALE_REQUIRED');
    await adm(app, a.token).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 7, rationale: 'Prueba sintética' }).expect(409);
    const hecha = (await adm(app, a.token).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, rationale: 'Pedido del profesional por teléfono (sintético).' }).expect(200)).body.data;
    expect(hecha.cancellation).toMatchObject({ by: 'ADMINISTRATION', rationale: 'Pedido del profesional por teléfono (sintético).' });
    expect(hecha.cancellation.administratorName).toBeTruthy();
    const mia = (await conSesion(app, pro.token).get('/api/v1/me/subscription').expect(200)).body;
    expect(mia.data.subscription).toMatchObject({ state: 'CANCELLED', cancelledBy: 'ADMINISTRATION' });
    expect(JSON.stringify(mia)).not.toContain('teléfono');
    await adm(app, a.token).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 2, rationale: 'Otra vez' }).expect(422);
  });

  it('TEST-SUS-INT-11: la tarifa se versiona: la nueva rige para lo nuevo y lo suscripto sigue con su monto', async () => {
    const a = await administradorListo(app, prisma, etiqueta('adm-tarifa'));
    const pro = await prepararProfesional(app, etiqueta('tarifa-vieja'), ['ANTROPOMETRIA']);
    const vigente = TarifasResponseSchema.parse((await adm(app, a.token).get('/admin/subscription-tariffs').expect(200)).body).data.current;
    const antes = (await suscribirse(pro.token, { tariffVersionId: vigente.tariffVersionId, scopes: ['ANTROPOMETRIA'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    const nueva = { ...vigente.pricesPerPerson, ANTROPOMETRIA: { ...vigente.pricesPerPerson.ANTROPOMETRIA, monthly: vigente.pricesPerPerson.ANTROPOMETRIA.monthly + 500 } };
    const pedido = { pricesPerPerson: nueva, blockSize: vigente.blockSize, freeTierLimit: vigente.freeTierLimit, packAndPrepaidRule: vigente.packAndPrepaidRule, expectedTariffVersionId: vigente.tariffVersionId, rationale: 'Ajuste sintético de la prueba' };
    const misma = await adm(app, a.token).post('/admin/subscription-tariffs').set('Idempotency-Key', claveDeIdempotencia()).send({ ...pedido, pricesPerPerson: vigente.pricesPerPerson }).expect(422);
    expect(misma.body.error.details.issues).toEqual([{ code: 'SAME_TARIFF', path: '(body)' }]);
    const fijada = TarifasResponseSchema.parse((await adm(app, a.token).post('/admin/subscription-tariffs').set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect(201)).body).data;
    expect(fijada.current.version).toBe(vigente.version + 1);
    expect(fijada.current.setBy.kind).toBe('ADMINISTRATION');
    expect(fijada.history.find((h) => h.tariffVersionId === vigente.tariffVersionId)?.validUntil).not.toBeNull();
    // Otra consola con la versión vieja: 409.
    await adm(app, a.token).post('/admin/subscription-tariffs').set('Idempotency-Key', claveDeIdempotencia()).send({ ...pedido, pricesPerPerson: vigente.pricesPerPerson }).expect(409);
    // La suscripción de antes sigue con su monto; una nueva cotiza con la nueva, y con la vieja, 409.
    expect((await conSesion(app, pro.token).get('/api/v1/me/subscription').expect(200)).body.data.subscription.amountPerPeriod).toBe(antes.amountPerPeriod);
    const otro = await prepararProfesional(app, etiqueta('tarifa-nueva'), ['ANTROPOMETRIA']);
    await suscribirse(otro.token, { tariffVersionId: vigente.tariffVersionId, scopes: ['ANTROPOMETRIA'], people: 10, period: 'MONTHLY' }).expect(409);
    const despues = (await suscribirse(otro.token, { tariffVersionId: fijada.current.tariffVersionId, scopes: ['ANTROPOMETRIA'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    expect(despues.amountPerPeriod).toBe(antes.amountPerPeriod + 10 * 500);
  });

  it('TEST-SUS-INT-12: la base no deja reescribir la tarifa, revivir una baja ni repetir áreas', async () => {
    const t = await prisma.tarifaDeSuscripcion.findUniqueOrThrow({ where: { version: 1 } });
    await expect(prisma.tarifaDeSuscripcion.update({ where: { id: t.id }, data: { nutricionMensual: 1 } })).rejects.toThrow();
    await expect(prisma.tarifaDeSuscripcion.delete({ where: { id: t.id } })).rejects.toThrow();
    const pro = await prepararProfesional(app, etiqueta('base'), ['NUTRICION']);
    const vigente = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, { tariffVersionId: vigente.tariffVersionId, scopes: ['NUTRICION'], people: 10, period: 'MONTHLY' }).expect(201)).body.data;
    await conSesion(app, pro.token).post('/api/v1/me/subscription/cancellation').send({}).expect(200);
    await expect(prisma.suscripcionProfesional.update({ where: { id: s.subscriptionId }, data: { estado: 'ACTIVA', version: 3 } })).rejects.toThrow(/terminada no cambia/);
    await expect(prisma.suscripcionProfesional.delete({ where: { id: s.subscriptionId } })).rejects.toThrow();
    await expect(
      prisma.suscripcionProfesional.create({
        data: { profesionalId: pro.id, tarifaId: vigente.tariffVersionId, areas: ['NUTRICION', 'NUTRICION'], personas: 10, periodicidad: 'MENSUAL', mesesPorCobro: 1, montoPorPeriodo: 1, desglose: [], proveedor: 'SIMULADO', idDelProveedor: `x-${randomUUID()}`, procedencia: {} },
      }),
    ).rejects.toThrow(/no se repiten/);
  });
});

/** Un Mercado Pago falso local: responde `POST/GET/PUT /preapproval` y los cobros, con datos sintéticos. */
async function mercadoPagoFalso() {
  const pedidos: { metodo: string; ruta: string; autorizacion: string | undefined; cuerpo: Record<string, any>; creado?: string }[] = [];
  const suscripciones = new Map<string, Record<string, unknown>>();
  const cobros = new Map<string, Record<string, unknown>[]>();
  let caido = false;
  const leer = (req: IncomingMessage) => new Promise<string>((ok) => {
    let t = '';
    req.on('data', (c) => (t += c));
    req.on('end', () => ok(t));
  });
  const servidor: Server = createServer(async (req, res) => {
    const texto = await leer(req);
    const cuerpo = texto ? JSON.parse(texto) : {};
    const url = new URL(req.url ?? '/', 'http://x');
    const registro = { metodo: req.method ?? '', ruta: url.pathname, autorizacion: req.headers.authorization, cuerpo } as (typeof pedidos)[number];
    pedidos.push(registro);
    const responder = (status: number, json: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(json));
    };
    if (caido) return responder(500, { message: 'internal' });
    if (req.method === 'POST' && url.pathname === '/preapproval') {
      const id = randomUUID().replace(/-/g, '');
      const s = { ...cuerpo, id, init_point: `https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=${id}` };
      suscripciones.set(id, s);
      registro.creado = id;
      return responder(201, s);
    }
    const m = /^\/preapproval\/([0-9a-f]+)$/.exec(url.pathname);
    if (m) {
      const s = suscripciones.get(m[1]!);
      if (!s) return responder(404, { message: 'not found' });
      if (req.method === 'PUT') Object.assign(s, cuerpo);
      return responder(200, s);
    }
    if (url.pathname === '/authorized_payments/search') return responder(200, { paging: { total: 0 }, results: cobros.get(url.searchParams.get('preapproval_id') ?? '') ?? [] });
    return responder(404, { message: 'not found' });
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const puerto = (servidor.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${puerto}`,
    pedidos,
    autorizar(id: string) {
      const s = suscripciones.get(id)!;
      s.status = 'authorized';
      s.next_payment_date = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
      cobros.set(id, [{ id: Number(String(Date.now()).slice(-10)), preapproval_id: id, transaction_amount: (s.auto_recurring as { transaction_amount: number }).transaction_amount, status: 'processed', payment: { status: 'approved' }, debit_date: new Date().toISOString() }]);
    },
    caer() {
      caido = true;
    },
    cerrar: () => new Promise<void>((ok) => servidor.close(() => ok())),
  };
}
