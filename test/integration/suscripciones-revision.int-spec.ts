/**
 * DL-206 (WP-SUSCRIPCIONES) · la revisión adversaria del 30/11 por la API real contra PostgreSQL: TEST-SUS-INT-13 a 23,
 * cada hallazgo con su prueba.
 * - **A1 y B8:** la notificación tiene cupo por red, exige `data.id` y no audita uno por uno los rechazos sin firma.
 * - **M1:** con credenciales de Mercado Pago, el pago simulado no existe.
 * - **M2:** una pendiente ya pagada no se reemplaza ni se descarta: BE le pregunta antes al proveedor.
 * - **M3 (SUS-D22):** la reemplazada que se pagó igual queda para revisar y BE le vuelve a pedir la baja.
 * - **M4 y B5:** la baja vale solo si el proveedor la confirma; un 4xx no es una caída.
 * - **M5:** una notificación fallida no se pierde: el reintento del proveedor y el arranque la retoman.
 * - **SUS-D23:** una cuenta de Mercado Pago que no se confirma como de prueba no cobra.
 * - **B6, B7, SUS-D21, B3, B4 y B2.**
 * Mercado Pago es uno falso local (`soporte-mercado-pago.ts`): ninguna prueba llama al real.
 */
import type { INestApplication } from '@nestjs/common';
import { MiSuscripcionResponseSchema, ResumenComercialResponseSchema, TarifaVigenteResponseSchema, type TarifaApi } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { encabezadoDeFirma } from '../../apps/api/src/suscripciones/firma';
import { NotificacionesDePagosService } from '../../apps/api/src/suscripciones/notificaciones.service';
import { ProveedoresDePagos } from '../../apps/api/src/suscripciones/proveedores.service';
import { adm, administradorListo } from './soporte-administracion';
import { appDePrueba, claveDeIdempotencia, conSesion, entornoDePrueba } from './soporte-api';
import { mercadoPagoFalso } from './soporte-mercado-pago';
import { prepararProfesional } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = (nombre: string): string => `susr-${nombre}-${++contador}-${randomUUID().slice(0, 4)}`;
const SECRETO = 'secreto-sintetico-de-las-notificaciones';
const COMPRADOR = 'comprador@example.invalid';
const NOTIFICACIONES = '/api/v1/payments/mercadopago/notifications';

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

const plan = (t: TarifaApi, extra: Record<string, unknown> = {}) => ({ tariffVersionId: t.tariffVersionId, scopes: ['ENTRENAMIENTO'], people: 10, period: 'MONTHLY', ...extra });
const idDelPago = (url: string) => new URL(url, 'http://localhost').searchParams.get('id') as string;
const baja = (token: string, en = app) => conSesion(en, token).post('/api/v1/me/subscription/cancellation').send({});
const estadoEnBE = async (id: string) => (await prisma.suscripcionProfesional.findUniqueOrThrow({ where: { id } })).estado;

/** El comprador pagó en el proveedor simulado y BE todavía no se enteró. */
async function pagarPorFuera(id: string): Promise<void> {
  const s = await prisma.suscripcionSimulada.findUniqueOrThrow({ where: { id } });
  await prisma.suscripcionSimulada.update({ where: { id }, data: { estado: 'authorized' } });
  await prisma.cobroSimulado.create({ data: { id: `simc${randomUUID().replace(/-/g, '')}`, suscripcionId: id, monto: s.monto, estado: 'approved' } });
}

/** Una notificación firmada, como la mandaría Mercado Pago. */
function notificar(en: INestApplication, recurso: string, id = `n-${randomUUID()}`, tipo = 'subscription_preapproval') {
  const requestId = `r-${randomUUID().slice(0, 8)}`;
  return request(en.getHttpServer())
    .post(`${NOTIFICACIONES}?data.id=${recurso}&type=${tipo}`)
    .set('x-request-id', requestId)
    .set('x-signature', encabezadoDeFirma({ dataId: recurso, requestId, ts: '1704908010', secreto: SECRETO }))
    .send({ id, type: tipo, action: 'updated', data: { id: recurso } });
}

/** Una app con Mercado Pago (el falso local), en modo prueba con el comprador de prueba. */
async function conMercadoPago(token = 'TEST-token-sintetico-de-integracion-0000') {
  const falso = await mercadoPagoFalso();
  const en = await appDePrueba({
    pagos: { proveedor: 'MERCADO_PAGO', modo: 'TEST', mercadoPago: { accessToken: token, apiUrl: falso.url, compradorDePrueba: COMPRADOR }, secretoDeNotificaciones: SECRETO, urlDelWebsite: 'https://web.example.invalid', presupuestoMs: 2000 },
  });
  return {
    falso,
    en,
    cerrar: async () => {
      await en.close();
      await falso.cerrar();
    },
  };
}

describe('DL-206 · la revisión adversaria de las suscripciones', () => {
  it('TEST-SUS-INT-13: A1 y B8: la notificación tiene cupo por red; sin data.id, 400; ningún rechazo sin firma se audita', async () => {
    const conCupo = await appDePrueba({ limites: { ...entornoDePrueba().limites, notificacionesDePagos: { maximo: 3, ventanaMs: 60_000 } } });
    try {
      const servidor = conCupo.getHttpServer();
      const auditadasAntes = await prisma.registroDeAuditoria.count({ where: { operacion: 'API-SUS-06' } });
      // Sin data.id no hay qué verificar: 400, aunque la firma esté calculada sin él.
      const sinId = await request(servidor)
        .post(`${NOTIFICACIONES}?type=subscription_preapproval`)
        .set('x-request-id', 'r')
        .set('x-signature', encabezadoDeFirma({ dataId: null, requestId: 'r', ts: '1', secreto: SECRETO }))
        .send({ type: 'subscription_preapproval', data: { id: 'x' } })
        .expect(400);
      expect(sinId.body.error.details.issues).toEqual([{ code: 'NOTIFICATION_DATA_ID_REQUIRED', path: 'data.id' }]);
      await request(servidor).post(`${NOTIFICACIONES}?data.id=1`).send({}).expect(401);
      await request(servidor).post(`${NOTIFICACIONES}?data.id=1`).send({}).expect(401);
      // El cuarto de la misma red, en la misma ventana: 429, antes de mirar nada.
      const r = await request(servidor).post(`${NOTIFICACIONES}?data.id=1`).send({}).expect(429);
      expect(r.body.error.code).toBe('RATE_LIMITED');
      expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-SUS-06' } })).toBe(auditadasAntes);
      expect(conCupo.get(NotificacionesDePagosService).rechazosSinAutenticar()).toMatchObject({ SIN_DATA_ID: 1, SIN_FIRMA: 2 });
    } finally {
      await conCupo.close();
    }
  });

  it('TEST-SUS-INT-14: M1: con credenciales de Mercado Pago, el pago simulado no existe, aunque haya simuladas de antes', async () => {
    const pro = await prepararProfesional(app, etiqueta('m1'), ['ENTRENAMIENTO']);
    const s = (await suscribirse(pro.token, plan(await tarifa(pro.token))).expect(201)).body.data;
    const id = idDelPago(s.paymentUrl);
    const mp = await conMercadoPago();
    try {
      await request(mp.en.getHttpServer()).get(`/api/v1/payments/simulated/checkouts/${id}`).expect(404);
      await request(mp.en.getHttpServer()).post(`/api/v1/payments/simulated/checkouts/${id}/decision`).send({ decision: 'APPROVE' }).expect(404);
      expect((await prisma.suscripcionSimulada.findUniqueOrThrow({ where: { id } })).estado).toBe('pending');
    } finally {
      await mp.cerrar();
    }
    // Donde el simulado es el proveedor, sigue.
    await request(app.getHttpServer()).get(`/api/v1/payments/simulated/checkouts/${id}`).expect(200);
  });

  it('TEST-SUS-INT-15: M2: una pendiente ya pagada en el proveedor no se reemplaza ni se descarta: BE pregunta antes y queda activa', async () => {
    // Elegir otro plan con la primera ya pagada allá: 409 y la primera, activa con su cobro.
    const pro = await prepararProfesional(app, etiqueta('m2-reemplazo'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, plan(t)).expect(201)).body.data;
    await pagarPorFuera(idDelPago(s.paymentUrl));
    const otra = await suscribirse(pro.token, plan(t, { people: 20 })).expect(409);
    expect(otra.body.error.code).toBe('SUBSCRIPTION_ALREADY_ACTIVE');
    expect(await estadoEnBE(s.subscriptionId)).toBe('ACTIVA');
    expect(await prisma.suscripcionProfesional.count({ where: { profesionalId: pro.id } })).toBe(1);
    expect(await prisma.cobroDeSuscripcion.count({ where: { suscripcionId: s.subscriptionId, estado: 'APROBADO' } })).toBe(1);
    // Descartar el pago con la pendiente ya pagada allá: 409, activa, y en el simulado sigue autorizada.
    const pro2 = await prepararProfesional(app, etiqueta('m2-descarte'), ['ENTRENAMIENTO']);
    const s2 = (await suscribirse(pro2.token, plan(t)).expect(201)).body.data;
    await pagarPorFuera(idDelPago(s2.paymentUrl));
    const descarte = await baja(pro2.token).expect(409);
    expect(descarte.body.error.code).toBe('SUBSCRIPTION_ALREADY_ACTIVE');
    expect(await estadoEnBE(s2.subscriptionId)).toBe('ACTIVA');
    expect((await prisma.suscripcionSimulada.findUniqueOrThrow({ where: { id: idDelPago(s2.paymentUrl) } })).estado).toBe('authorized');
  });

  it('TEST-SUS-INT-16: M3: la reemplazada que se pagó igual queda para revisar, BE le vuelve a pedir la baja y Administración la ve', async () => {
    const a = await administradorListo(app, prisma, etiqueta('m3-adm'));
    const pro = await prepararProfesional(app, etiqueta('m3'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    const primera = (await suscribirse(pro.token, plan(t)).expect(201)).body.data;
    await suscribirse(pro.token, plan(t, { people: 20 })).expect(201);
    const id = idDelPago(primera.paymentUrl);
    expect((await prisma.suscripcionSimulada.findUniqueOrThrow({ where: { id } })).estado).toBe('cancelled');
    // La baja no había llegado y el comprador pagó igual: allá está autorizada, con su cobro.
    await pagarPorFuera(id);
    expect((await notificar(app, id).expect(200)).body.data.status).toBe('RECEIVED');
    await app.get(NotificacionesDePagosService).esperarPendientes();
    const fila = await prisma.suscripcionProfesional.findUniqueOrThrow({ where: { id: primera.subscriptionId } });
    // No revive: sigue dada de baja, marcada, y el proveedor confirmó la baja que BE le volvió a pedir.
    expect(fila.estado).toBe('CANCELADA');
    expect(fila.activaEnElProveedorDesde).not.toBeNull();
    expect(fila.bajaConfirmadaEnElProveedor).not.toBeNull();
    expect((await prisma.suscripcionSimulada.findUniqueOrThrow({ where: { id } })).estado).toBe('cancelled');
    const ev = await prisma.notificacionDePagos.findFirstOrThrow({ where: { idDelRecurso: id }, orderBy: { momentoDeRecepcion: 'desc' } });
    expect(ev).toMatchObject({ estado: 'PROCESADA', motivo: 'ACTIVA_TRAS_LA_BAJA_CANCELADA_ALLA' });
    // Administración: con el filtro, en la lista; y en el resumen.
    const lista = (await adm(app, a.token).post('/admin/subscriptions/query').send({ professionalIds: [pro.id], toReview: true }).expect(200)).body.data;
    expect(lista.map((x: { subscriptionId: string }) => x.subscriptionId)).toEqual([primera.subscriptionId]);
    expect(lista[0].providerMismatch).toEqual({ since: fila.activaEnElProveedorDesde!.toISOString(), cancellationConfirmedAt: fila.bajaConfirmadaEnElProveedor!.toISOString() });
    const resumen = ResumenComercialResponseSchema.parse((await adm(app, a.token).get('/admin/commercial-summary').expect(200)).body).data;
    expect(resumen.totals.toReview).toBeGreaterThanOrEqual(1);
    // La misma noticia otra vez no cambia la marca.
    await notificar(app, id).expect(200);
    await app.get(NotificacionesDePagosService).esperarPendientes();
    expect((await prisma.suscripcionProfesional.findUniqueOrThrow({ where: { id: primera.subscriptionId } })).activaEnElProveedorDesde).toEqual(fila.activaEnElProveedorDesde);
  });

  it('TEST-SUS-INT-17: M4 y B5: la baja vale solo si Mercado Pago la confirma; un 4xx no es una caída', async () => {
    const mp = await conMercadoPago();
    try {
      const pro = await prepararProfesional(mp.en, etiqueta('m4'), ['ENTRENAMIENTO']);
      const t = await tarifa(pro.token, mp.en);
      const s = (await suscribirse(pro.token, plan(t), claveDeIdempotencia(), mp.en).expect(201)).body.data;
      const alla = mp.falso.pedidos.find((p) => p.metodo === 'POST' && p.ruta === '/preapproval' && p.creado)!.creado as string;
      mp.falso.autorizar(alla);
      expect((await conSesion(mp.en, pro.token).post('/api/v1/me/subscription/sync').send({}).expect(200)).body.data.state).toBe('ACTIVE');
      // Responde 200 sin cancelarla (y la consulta tampoco la ve cancelada): no se da por hecha.
      mp.falso.bajas('IGNORAR');
      expect((await baja(pro.token, mp.en).expect(503)).body.error.code).toBe('DEPENDENCY_UNAVAILABLE');
      expect(await estadoEnBE(s.subscriptionId)).toBe('ACTIVA');
      // Un 4xx con la suscripción activa allá: no es una caída; sigue activa.
      mp.falso.bajas('RECHAZAR');
      expect((await baja(pro.token, mp.en).expect(503)).body.error.code).toBe('PAYMENT_PROVIDER_REJECTED');
      expect(await estadoEnBE(s.subscriptionId)).toBe('ACTIVA');
      // Un 4xx con la suscripción ya cancelada allá: BE consulta y la baja vale.
      mp.falso.bajas('RECHAZAR_Y_CANCELAR');
      expect((await baja(pro.token, mp.en).expect(200)).body.data.state).toBe('CANCELLED');
      // El alta con un 4xx (el token no vale): PAYMENT_PROVIDER_REJECTED, sin nada en BE.
      mp.falso.rechazarAltas(401);
      const otro = await prepararProfesional(mp.en, etiqueta('m4-alta'), ['ENTRENAMIENTO']);
      expect((await suscribirse(otro.token, plan(t), claveDeIdempotencia(), mp.en).expect(503)).body.error.code).toBe('PAYMENT_PROVIDER_REJECTED');
      expect(await prisma.suscripcionProfesional.count({ where: { profesionalId: otro.id } })).toBe(0);
    } finally {
      await mp.cerrar();
    }
  });

  it('TEST-SUS-INT-18: M5: una notificación que agotó sus intentos no se pierde: el reintento del proveedor y el arranque la retoman', async () => {
    const t = await tarifa((await prepararProfesional(app, etiqueta('m5-t'), ['ENTRENAMIENTO'])).token);
    const nueva = async (nombre: string) => {
      const pro = await prepararProfesional(app, etiqueta(nombre), ['ENTRENAMIENTO']);
      const s = (await suscribirse(pro.token, plan(t)).expect(201)).body.data;
      const id = idDelPago(s.paymentUrl);
      await pagarPorFuera(id);
      return { s, id };
    };
    const fallida = async (id: string, clave: string) =>
      prisma.notificacionDePagos.create({ data: { proveedor: 'SIMULADO', clave: `id:${clave}`, tema: 'subscription_preapproval', accion: 'updated', idDelRecurso: id, estado: 'FALLIDA', intentos: 4, motivo: 'PROVEEDOR_NO_DISPONIBLE:prueba', cuerpo: {} } });
    // Mercado Pago la reintenta: DUPLICATE, pero se vuelve a encolar y se procesa.
    const uno = await nueva('m5-reintento');
    const clave = `n-${randomUUID()}`;
    const ev = await fallida(uno.id, clave);
    expect((await notificar(app, uno.id, clave).expect(200)).body.data.status).toBe('DUPLICATE');
    await app.get(NotificacionesDePagosService).esperarPendientes();
    expect(await prisma.notificacionDePagos.findUniqueOrThrow({ where: { id: ev.id } })).toMatchObject({ estado: 'PROCESADA', intentos: 5, suscripcionId: uno.s.subscriptionId });
    expect(await estadoEnBE(uno.s.subscriptionId)).toBe('ACTIVA');
    // Al arrancar se retoman las fallidas, aunque hayan agotado sus reintentos automáticos.
    const dos = await nueva('m5-arranque');
    const ev2 = await fallida(dos.id, `n-${randomUUID()}`);
    await app.get(NotificacionesDePagosService).onApplicationBootstrap();
    await app.get(NotificacionesDePagosService).esperarPendientes();
    expect((await prisma.notificacionDePagos.findUniqueOrThrow({ where: { id: ev2.id } })).estado).toBe('PROCESADA');
    expect(await estadoEnBE(dos.s.subscriptionId)).toBe('ACTIVA');
  });

  it('TEST-SUS-INT-19: SUS-D23: una cuenta de Mercado Pago que no se confirma como de prueba no cobra; nunca dice «modo prueba»', async () => {
    const mp = await conMercadoPago('APP_USR-token-sintetico-de-integracion-0000');
    try {
      mp.falso.cuentaDePrueba(false);
      const pro = await prepararProfesional(mp.en, etiqueta('d23'), ['ENTRENAMIENTO']);
      expect((await conSesion(mp.en, pro.token).get('/api/v1/subscription-tariff').expect(503)).body.error.code).toBe('PAYMENTS_NOT_AVAILABLE');
      await conSesion(mp.en, pro.token).get('/api/v1/me/subscription').expect(503);
      const vigente = await prisma.tarifaDeSuscripcion.findFirstOrThrow({ where: { sucesora: { is: null } } });
      const alta = await suscribirse(pro.token, { tariffVersionId: vigente.id, scopes: ['ENTRENAMIENTO'], people: 10, period: 'MONTHLY' }, claveDeIdempotencia(), mp.en).expect(503);
      expect(alta.body.error.code).toBe('PAYMENTS_NOT_AVAILABLE');
      expect(mp.falso.pedidos.filter((p) => p.ruta === '/preapproval')).toEqual([]);
      const a = await administradorListo(mp.en, prisma, etiqueta('d23-adm'));
      expect(ResumenComercialResponseSchema.parse((await adm(mp.en, a.token).get('/admin/commercial-summary').expect(200)).body).payments).toBeNull();
      // Con la etiqueta de usuario de prueba, y pasado el rato, cobra en modo prueba.
      mp.falso.cuentaDePrueba(true);
      mp.en.get(ProveedoresDePagos).ahora = () => Date.now() + 120_000;
      const ok = TarifaVigenteResponseSchema.parse((await conSesion(mp.en, pro.token).get('/api/v1/subscription-tariff').expect(200)).body);
      expect(ok.payments).toEqual({ mode: 'TEST', provider: 'MERCADO_PAGO' });
      expect(mp.falso.pedidos.filter((p) => p.ruta === '/users/me').length).toBeGreaterThanOrEqual(2);
    } finally {
      await mp.cerrar();
    }
  });

  it('TEST-SUS-INT-20: B6 y B7: sin pagos, Comercial dice null (no «prueba»); alta, sincronización y baja tienen cupo por profesional', async () => {
    const sinPagos = await appDePrueba({ pagos: { proveedor: 'NO_DISPONIBLE', modo: 'TEST', mercadoPago: null, secretoDeNotificaciones: null, urlDelWebsite: null, presupuestoMs: 1000 } });
    try {
      const a = await administradorListo(sinPagos, prisma, etiqueta('b6'));
      expect(ResumenComercialResponseSchema.parse((await adm(sinPagos, a.token).get('/admin/commercial-summary').expect(200)).body).payments).toBeNull();
    } finally {
      await sinPagos.close();
    }
    const conCupo = await appDePrueba({ limites: { ...entornoDePrueba().limites, suscripcion: { maximo: 2, ventanaMs: 60_000 } } });
    try {
      const pro = await prepararProfesional(conCupo, etiqueta('b7'), ['ENTRENAMIENTO']);
      await conSesion(conCupo, pro.token).post('/api/v1/me/subscription/sync').send({}).expect(404);
      await conSesion(conCupo, pro.token).post('/api/v1/me/subscription/sync').send({}).expect(404);
      expect((await conSesion(conCupo, pro.token).post('/api/v1/me/subscription/sync').send({}).expect(429)).body.error.code).toBe('RATE_LIMITED');
      // El cupo es por operación: la baja tiene el suyo.
      await baja(pro.token, conCupo).expect(404);
    } finally {
      await conCupo.close();
    }
  });

  it('TEST-SUS-INT-21: SUS-D21 y B3: la baja de un prepago no corta lo pagado; descartar una pendiente no es una baja del mes', async () => {
    const a = await administradorListo(app, prisma, etiqueta('d21-adm'));
    const resumen = async () => ResumenComercialResponseSchema.parse((await adm(app, a.token).get('/admin/commercial-summary').expect(200)).body).data;
    const pro = await prepararProfesional(app, etiqueta('d21'), ['ENTRENAMIENTO']);
    const t = await tarifa(pro.token);
    const s = (await suscribirse(pro.token, plan(t, { period: 'YEARLY' })).expect(201)).body.data;
    await request(app.getHttpServer()).post(`/api/v1/payments/simulated/checkouts/${idDelPago(s.paymentUrl)}/decision`).send({ decision: 'APPROVE' }).expect(200);
    const antes = await resumen();
    const hecha = (await baja(pro.token).expect(200)).body.data;
    expect(hecha.state).toBe('CANCELLED');
    expect(new Date(hecha.paidUntil).getTime()).toBeGreaterThan(Date.now() + 360 * 24 * 60 * 60 * 1000);
    const mia = MiSuscripcionResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/subscription').expect(200)).body).data;
    expect(mia.freeTier.current).toBe(false);
    expect(mia.subscription?.paidUntil).toBe(hecha.paidUntil);
    const detalle = (await adm(app, a.token).get(`/admin/subscriptions/${s.subscriptionId}`).expect(200)).body.data;
    expect(detalle.subscription.paidUntil).toBe(hecha.paidUntil);
    const despues = await resumen();
    expect(despues.totals.cancelledThisMonth).toBe(antes.totals.cancelledThisMonth + 1);
    // B3: descartar una pendiente no suma una baja.
    const otro = await prepararProfesional(app, etiqueta('d21-descarte'), ['ENTRENAMIENTO']);
    await suscribirse(otro.token, plan(t)).expect(201);
    await baja(otro.token).expect(200);
    expect((await resumen()).totals.cancelledThisMonth).toBe(despues.totals.cancelledThisMonth);
  });

  it('TEST-SUS-INT-22: B4: el pack y el prepago no pasan del mensual, ni por la API ni en la base', async () => {
    const a = await administradorListo(app, prisma, etiqueta('b4'));
    const vigente = (await adm(app, a.token).get('/admin/subscription-tariffs').expect(200)).body.data.current;
    const caro = { ...vigente.pricesPerPerson, ENTRENAMIENTO: { ...vigente.pricesPerPerson.ENTRENAMIENTO, pack: vigente.pricesPerPerson.ENTRENAMIENTO.monthly + 1 } };
    const r = await adm(app, a.token)
      .post('/admin/subscription-tariffs')
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ pricesPerPerson: caro, blockSize: vigente.blockSize, freeTierLimit: vigente.freeTierLimit, packAndPrepaidRule: vigente.packAndPrepaidRule, expectedTariffVersionId: vigente.tariffVersionId, rationale: 'Prueba sintética' })
      .expect(422);
    expect(r.body.error.details.issues).toEqual([{ code: 'PACK_ABOVE_MONTHLY', path: 'ENTRENAMIENTO.pack' }]);
    const fila = await prisma.tarifaDeSuscripcion.findUniqueOrThrow({ where: { id: vigente.tariffVersionId } });
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.tarifaDeSuscripcion.create({
          data: {
            version: fila.version + 1,
            nutricionMensual: 4000, nutricionPack: 3500, nutricionPrepago: 4500,
            entrenamientoMensual: 4000, entrenamientoPack: 3500, entrenamientoPrepago: 3000,
            antropometriaMensual: 3000, antropometriaPack: 3000, antropometriaPrepago: 2000,
            tamanoDelBloque: 10, topeGratuito: 3, reglaPackYPrepago: 'EL_MENOR', predecesoraId: fila.id, actorServicio: 'PRUEBA', procedencia: {},
          },
        });
        throw new Error('la base aceptó un prepago mayor que el mensual');
      }),
    ).rejects.toThrow(/tarifa_de_suscripcion_descuentos/);
  });

  it('TEST-SUS-INT-23: B2: el simulado, como Mercado Pago con X-Idempotency-Key: la misma alta devuelve la misma suscripción', async () => {
    const simulado = app.get(ProveedoresDePagos).simulado!;
    const referencia = randomUUID();
    const pedido = { referencia, claveDeIdempotencia: referencia, motivo: 'BE · prueba sintética', monto: 1000, mesesPorCobro: 1, correoDelPagador: null, urlDeRetorno: null };
    const [a, b] = await Promise.all([simulado.crearSuscripcion(pedido), simulado.crearSuscripcion(pedido)]);
    expect(b.id).toBe(a.id);
    expect((await simulado.crearSuscripcion(pedido)).id).toBe(a.id);
    expect(await prisma.suscripcionSimulada.count({ where: { referencia } })).toBe(1);
  });
});
