/**
 * DL-229 (decisión de Dirección del 2026-12-07) · la sesión de la APK se renueva sola mientras se usa
 * (API-ACC-02-RENOVACION), contra PostgreSQL real:
 * - el inicio de sesión de la APK que declara `session-renewal-1` trae el primer secreto, y la sesión queda renovable; la
 *   APK anterior y el website no reciben nada nuevo (12 h y la cookie de reanudación, como siempre);
 * - cada renovación rota el secreto (con el siguiente que propone el teléfono), da un token nuevo de la MISMA sesión y
 *   corre la ventana de inactividad a 7 días;
 * - repetir el mismo par es idempotente (la respuesta se perdió); un secreto ya reemplazado con otro siguiente es una
 *   copia: se revoca la sesión entera;
 * - vence a los 7 días sin uso y al tope absoluto desde el inicio de sesión; cerrar la sesión o revocarlas todas la
 *   termina;
 * - cada renovación se audita.
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_RENOVACION_DE_SESION, IniciarSesionResponseSchema, MeResponseSchema, RenovarSesionResponseSchema, TOPE_ABSOLUTO_DE_LA_SESION_RENOVABLE_MS, VENTANA_DE_RENOVACIONES_SIMULTANEAS_MS } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import request from 'supertest';
import { appDePrueba, conSesion, correoSintetico, registrarOk, simultaneos } from './soporte-api';

const prisma = new PrismaClient();
let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba();
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const HORA = 3_600_000;
const DIA = 24 * HORA;
const huella = (secreto: string) => createHash('sha256').update(secreto).digest('hex');
const secreto = () => randomBytes(32).toString('base64url');

/** El inicio de sesión de la APK, con la capacidad de renovar o sin ella (la APK anterior). */
function loginDeLaApk(correo: string, conRenovacion = true) {
  const req = request(app.getHttpServer()).post('/api/v1/auth/sessions').set('X-BE-Surface', 'APK');
  if (conRenovacion) req.set('X-BE-Capabilities', CAPACIDAD_RENOVACION_DE_SESION);
  return req.send({ method: 'LOCAL', identifier: correo, credential: 'clave-sintetica-de-prueba-01' });
}

const renovar = (actual: string, siguiente: string, superficie: string | null = 'APK') => {
  const req = request(app.getHttpServer()).post('/api/v1/auth/sessions/renew');
  if (superficie) req.set('X-BE-Surface', superficie);
  return req.send({ secret: actual, nextSecret: siguiente });
};

async function entrarConLaApk(etiqueta: string) {
  const correo = correoSintetico(etiqueta);
  const identidadId = await registrarOk(app, correo, 'APK');
  const res = await loginDeLaApk(correo).expect(201);
  const sesion = IniciarSesionResponseSchema.parse(res.body).data.session;
  if (!sesion.renewal) throw new Error('el inicio de sesión de la APK no trajo el secreto de renovación');
  return { correo, identidadId, sesion, secreto: sesion.renewal.secret };
}

/** Una sesión renovable armada en la base, con su inicio y su primer secreto en el pasado, para probar los plazos. */
async function sesionRenovableArmada(etiqueta: string, o: { inicio: Date; expiraEn: Date; registro: Date; accesoHasta: Date; renovableHasta: Date }) {
  const identidadId = await registrarOk(app, correoSintetico(etiqueta), 'APK');
  const control = await prisma.controlDeSesion.findUniqueOrThrow({ where: { identidadId } });
  const sesion = await prisma.sesion.create({ data: { identidadId, superficie: 'APK', momentoDeOcurrencia: o.inicio, expiraEn: o.expiraEn, versionDeControl: control.version } });
  const s = secreto();
  await prisma.renovacionDeSesion.create({ data: { sesionId: sesion.id, huella: huella(s), momentoDeRegistro: o.registro, accesoHasta: o.accesoHasta, renovableHasta: o.renovableHasta } });
  return { identidadId, sesionId: sesion.id, secreto: s };
}

const hace = (ms: number) => new Date(Date.now() - ms);
const dentroDe = (ms: number) => new Date(Date.now() + ms);
const auditoriasDe = (sesionId: string) => prisma.registroDeAuditoria.findMany({ where: { operacion: 'API-ACC-02-RENOVACION', recursoId: sesionId }, orderBy: { momentoDeRegistro: 'asc' } });

describe('DL-229 · quién recibe la renovación', () => {
  it('la APK que la declara recibe el primer secreto y una sesión renovable; en la base queda solo la huella', async () => {
    const apk = await entrarConLaApk('renovar-alta');
    expect(apk.sesion.renewable).toBe(true);
    expect(apk.secreto).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // El primer token dura 12 h, como siempre; la ventana para renovar, 7 días.
    expect(Date.parse(apk.sesion.expiresAt) - Date.now()).toBeGreaterThan(12 * HORA - 60_000);
    expect(Date.parse(apk.sesion.expiresAt) - Date.now()).toBeLessThanOrEqual(12 * HORA);
    expect(Date.parse(apk.sesion.renewal!.renewableUntil) - Date.now()).toBeGreaterThan(7 * DIA - 60_000);
    const filas = await prisma.renovacionDeSesion.findMany({ where: { sesionId: apk.sesion.id } });
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ huella: huella(apk.secreto), predecesoraId: null });
    expect(filas[0]!.accesoHasta.toISOString()).toBe(apk.sesion.expiresAt);
    expect(JSON.stringify(filas)).not.toContain(apk.secreto);
  });

  it('la APK anterior (sin la capacidad) y el website no reciben nada nuevo: la misma forma, 12 h y sin cadena', async () => {
    const correo = correoSintetico('renovar-apk-anterior');
    await registrarOk(app, correo, 'APK');
    const vieja = await loginDeLaApk(correo, false).expect(201);
    // La forma exacta de antes: la APK anterior la valida con un objeto estricto.
    expect(Object.keys(vieja.body.data.session).sort()).toEqual(['accessToken', 'expiresAt', 'id', 'renewable', 'tokenType']);
    expect(vieja.body.data.session.renewable).toBe(false);
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: vieja.body.data.session.id } })).toBe(0);
    // El website, aunque declarara la capacidad, sigue con su cookie de reanudación (DL-147).
    const web = await request(app.getHttpServer())
      .post('/api/v1/auth/sessions')
      .set('X-BE-Surface', 'WEB')
      .set('X-BE-Capabilities', CAPACIDAD_RENOVACION_DE_SESION)
      .send({ method: 'LOCAL', identifier: correo, credential: 'clave-sintetica-de-prueba-01' })
      .expect(201);
    expect(web.body.data.session.renewal).toBeUndefined();
    expect(web.body.data.session.renewable).toBe(false);
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: web.body.data.session.id } })).toBe(0);
    expect(await prisma.reanudacionDeSesion.count({ where: { sesionId: web.body.data.session.id } })).toBe(1);
  });
});

describe('DL-229 · la rotación', () => {
  it('renovar rota el secreto: un token nuevo de la misma sesión, 12 h más, y la ventana corrida a 7 días; se audita', async () => {
    const apk = await entrarConLaApk('renovar-rotacion');
    const s2 = secreto();
    const res = await renovar(apk.secreto, s2).expect(200);
    const renovada = RenovarSesionResponseSchema.parse(res.body).data;
    expect(renovada.session.id).toBe(apk.sesion.id);
    expect(renovada.actor.identityId).toBe(apk.identidadId);
    // El token es de la misma sesión y vence cuando dice la respuesta. Dentro del mismo segundo del inicio puede salir
    // igual al primero (mismos datos, misma hora en segundos): no es un error, es el mismo acceso.
    const reclamos = JSON.parse(Buffer.from(renovada.session.accessToken.split('.')[1]!, 'base64url').toString('utf8')) as { sid: string; exp: number };
    expect(reclamos.sid).toBe(apk.sesion.id);
    expect(reclamos.exp).toBe(Math.floor(Date.parse(renovada.session.expiresAt) / 1000));
    expect(Date.parse(renovada.session.expiresAt)).toBeGreaterThanOrEqual(Date.parse(apk.sesion.expiresAt));
    expect(Date.parse(renovada.session.renewableUntil) - Date.now()).toBeGreaterThan(7 * DIA - 60_000);
    // El token nuevo autentica, es de la misma sesión, y /me dice hasta cuándo vale.
    const me = MeResponseSchema.parse((await conSesion(app, renovada.session.accessToken).get('/api/v1/me').expect(200)).body);
    expect(me.data.session).toEqual({ id: apk.sesion.id, expiresAt: renovada.session.expiresAt });
    // El siguiente reemplaza al presentado; y la cadena sigue rotando con él.
    const cadena = await prisma.renovacionDeSesion.findMany({ where: { sesionId: apk.sesion.id } });
    expect(cadena).toHaveLength(2);
    const primera = cadena.find((r) => r.predecesoraId === null)!;
    expect(cadena.find((r) => r.predecesoraId === primera.id)?.huella).toBe(huella(s2));
    await renovar(s2, secreto()).expect(200);
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: apk.sesion.id } })).toBe(3);
    expect((await auditoriasDe(apk.sesion.id)).map((a) => [a.resultado, a.motivo])).toEqual([
      ['EXITO', null],
      ['EXITO', null],
    ]);
  });

  it('el mismo par otra vez (la respuesta se perdió) vale sin rotar de nuevo, también a la vez; nada se bifurca', async () => {
    const apk = await entrarConLaApk('renovar-reintento');
    const s2 = secreto();
    const primera = RenovarSesionResponseSchema.parse((await renovar(apk.secreto, s2).expect(200)).body).data;
    const reintento = RenovarSesionResponseSchema.parse((await renovar(apk.secreto, s2).expect(200)).body).data;
    expect(reintento.session.id).toBe(apk.sesion.id);
    expect(reintento.session.expiresAt).toBe(primera.session.expiresAt);
    expect(reintento.session.renewableUntil).toBe(primera.session.renewableUntil);
    await conSesion(app, reintento.session.accessToken).get('/api/v1/me').expect(200);
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: apk.sesion.id } })).toBe(2);
    // Cuatro pedidos simultáneos con el mismo par nuevo: todos responden, rota una sola vez.
    const s3 = secreto();
    const a_la_vez = await simultaneos(4, () => renovar(s2, s3));
    expect(a_la_vez.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: apk.sesion.id } })).toBe(3);
    expect((await prisma.sesion.findUniqueOrThrow({ where: { id: apk.sesion.id } })).estado).toBe('ACTIVA');
    expect((await auditoriasDe(apk.sesion.id)).filter((a) => a.motivo === 'REINTENTO').length).toBeGreaterThanOrEqual(1);
  });

  it('revisión del PR 378: el reintento 13 h después de la renovación perdida da un token que vale, sin una fila nueva', async () => {
    // Renovó hace 13 h (S1 → S2), la respuesta se perdió y la app volvió ahora: el acceso de esa renovación ya venció.
    const armada = await sesionRenovableArmada('renovar-reintento-tarde', { inicio: hace(20 * HORA), expiraEn: hace(8 * HORA), registro: hace(20 * HORA), accesoHasta: hace(8 * HORA), renovableHasta: dentroDe(5 * DIA) });
    const primera = await prisma.renovacionDeSesion.findUniqueOrThrow({ where: { huella: huella(armada.secreto) } });
    const s2 = secreto();
    await prisma.renovacionDeSesion.create({ data: { sesionId: armada.sesionId, predecesoraId: primera.id, huella: huella(s2), momentoDeRegistro: hace(13 * HORA), accesoHasta: hace(HORA), renovableHasta: dentroDe(7 * DIA - 13 * HORA) } });
    const antes = Date.now();
    const reintento = RenovarSesionResponseSchema.parse((await renovar(armada.secreto, s2).expect(200)).body).data;
    // Un token de 12 h desde ahora, la misma ventana de la renovación perdida, y la cadena igual.
    expect(Date.parse(reintento.session.expiresAt)).toBeGreaterThanOrEqual(antes + 12 * HORA - 1000);
    expect(reintento.session.renewableUntil).toBe((await prisma.renovacionDeSesion.findUniqueOrThrow({ where: { huella: huella(s2) } })).renovableHasta.toISOString());
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: armada.sesionId } })).toBe(2);
    // El guard lo acepta, y /me dice hasta cuándo vale.
    const me = MeResponseSchema.parse((await conSesion(app, reintento.session.accessToken).get('/api/v1/me').expect(200)).body);
    expect(me.data.session.expiresAt).toBe(reintento.session.expiresAt);
    // Y la cadena sigue rotando desde S2.
    await renovar(s2, secreto()).expect(200);
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: armada.sesionId } })).toBe(3);
    expect((await auditoriasDe(armada.sesionId)).map((a) => [a.resultado, a.motivo])).toEqual([
      ['EXITO', 'REINTENTO'],
      ['EXITO', null],
    ]);
  });
});

describe('DL-229 · la detección de reuso', () => {
  it('un secreto ya reemplazado es una copia: se revoca la sesión entera, con su cadena y sus tokens', async () => {
    const apk = await entrarConLaApk('renovar-reuso');
    const s2 = secreto();
    const s3 = secreto();
    const renovada = RenovarSesionResponseSchema.parse((await renovar(apk.secreto, s2).expect(200)).body).data;
    await renovar(s2, s3).expect(200);
    // Alguien con una copia del primer secreto intenta renovar (la cadena ya siguió).
    const copia = await renovar(apk.secreto, secreto()).expect(401);
    expect(copia.body.error.code).toBe('SESSION_INVALID');
    const sesion = await prisma.sesion.findUniqueOrThrow({ where: { id: apk.sesion.id } });
    expect(sesion).toMatchObject({ estado: 'REVOCADA', motivoDeRevocacion: 'RENOVACION_REUTILIZADA' });
    // La familia entera deja de valer: el secreto vigente, el token nuevo y el del inicio.
    expect((await renovar(s3, secreto()).expect(401)).body.error.code).toBe('SESSION_INVALID');
    expect((await conSesion(app, renovada.session.accessToken).get('/api/v1/me').expect(401)).body.error.code).toBe('SESSION_REVOKED');
    expect((await conSesion(app, apk.sesion.accessToken).get('/api/v1/me').expect(401)).body.error.code).toBe('SESSION_REVOKED');
    expect((await auditoriasDe(apk.sesion.id)).map((a) => [a.resultado, a.motivo])).toEqual([
      ['EXITO', null],
      ['EXITO', null],
      ['RECHAZO', 'RENOVACION_REUTILIZADA'],
      ['RECHAZO', 'SESION_NO_ACTIVA'],
    ]);
  });

  it('pasada la ventana de los pedidos simultáneos, el secreto reemplazado con otro siguiente también es una copia', async () => {
    // La rotación S1 → S2 fue hace un minuto y la cadena no siguió.
    const armada = await sesionRenovableArmada('renovar-copia-tardia', { inicio: hace(HORA), expiraEn: dentroDe(11 * HORA), registro: hace(HORA), accesoHasta: dentroDe(11 * HORA), renovableHasta: dentroDe(6 * DIA) });
    const primera = await prisma.renovacionDeSesion.findUniqueOrThrow({ where: { huella: huella(armada.secreto) } });
    await prisma.renovacionDeSesion.create({ data: { sesionId: armada.sesionId, predecesoraId: primera.id, huella: huella(secreto()), momentoDeRegistro: hace(VENTANA_DE_RENOVACIONES_SIMULTANEAS_MS + 50_000), accesoHasta: dentroDe(11 * HORA), renovableHasta: dentroDe(7 * DIA - 60_000) } });
    expect((await renovar(armada.secreto, secreto()).expect(401)).body.error.code).toBe('SESSION_INVALID');
    expect((await prisma.sesion.findUniqueOrThrow({ where: { id: armada.sesionId } })).motivoDeRevocacion).toBe('RENOVACION_REUTILIZADA');
  });

  it('revisión del PR 378: el cupo es por secreto (30 cada 15 minutos), no por la red que comparten muchas personas', async () => {
    const copiado = secreto();
    for (let i = 0; i < 30; i++) expect((await renovar(copiado, secreto())).status).toBe(401);
    expect((await renovar(copiado, secreto()).expect(429)).body.error.code).toBe('RATE_LIMITED');
    // Desde la misma red, otra persona renueva sin problema.
    const apk = await entrarConLaApk('renovar-cupo-por-secreto');
    await renovar(apk.secreto, secreto()).expect(200);
  });

  it('revisión del PR 378: dos renovaciones a la vez del mismo teléfono, con siguientes distintos, no revocan: una rota y la otra recibe un conflicto', async () => {
    const apk = await entrarConLaApk('renovar-simultaneas');
    const siguientes = [secreto(), secreto()];
    let i = 0;
    const respuestas = await simultaneos(2, () => renovar(apk.secreto, siguientes[i++]!));
    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(respuestas.find((r) => r.status === 409)!.body.error.code).toBe('RESOURCE_CONFLICT');
    expect((await prisma.sesion.findUniqueOrThrow({ where: { id: apk.sesion.id } })).estado).toBe('ACTIVA');
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: apk.sesion.id } })).toBe(2);
    expect((await auditoriasDe(apk.sesion.id)).map((a) => [a.resultado, a.motivo]).sort()).toEqual([
      ['EXITO', null],
      ['RECHAZO', 'RENOVACION_SIMULTANEA'],
    ]);
    // El que ganó sigue: la cadena rota desde su siguiente.
    const ganador = await prisma.renovacionDeSesion.findFirstOrThrow({ where: { sesionId: apk.sesion.id, NOT: { predecesoraId: null } } });
    const siguienteGanador = siguientes.find((s) => huella(s) === ganador.huella)!;
    await renovar(siguienteGanador, secreto()).expect(200);
  });

  it('una cadena que ya siguió: repetir un par viejo también es una copia', async () => {
    const apk = await entrarConLaApk('renovar-par-viejo');
    const s2 = secreto();
    await renovar(apk.secreto, s2).expect(200);
    await renovar(s2, secreto()).expect(200);
    expect((await renovar(apk.secreto, s2).expect(401)).body.error.code).toBe('SESSION_INVALID');
    expect((await prisma.sesion.findUniqueOrThrow({ where: { id: apk.sesion.id } })).motivoDeRevocacion).toBe('RENOVACION_REUTILIZADA');
  });
});

describe('DL-229 · la ventana de inactividad y el tope absoluto', () => {
  it('después de 7 días sin uso vence: SESSION_EXPIRED, sin revocar ni rotar', async () => {
    const armada = await sesionRenovableArmada('renovar-inactiva', { inicio: hace(10 * DIA), expiraEn: hace(10 * DIA - 12 * HORA), registro: hace(8 * DIA), accesoHasta: hace(8 * DIA - 12 * HORA), renovableHasta: hace(DIA) });
    const res = await renovar(armada.secreto, secreto()).expect(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
    expect(await prisma.renovacionDeSesion.count({ where: { sesionId: armada.sesionId } })).toBe(1);
    expect((await prisma.sesion.findUniqueOrThrow({ where: { id: armada.sesionId } })).estado).toBe('ACTIVA');
    expect((await auditoriasDe(armada.sesionId)).map((a) => a.motivo)).toEqual(['SESION_VENCIDA_POR_INACTIVIDAD']);
  });

  it('dentro de los 7 días se renueva aunque el token haya vencido hace días, y la sesión vuelve a autenticar', async () => {
    // Entró hace 3 días: la fila de la sesión venció hace mucho; la ventana sigue abierta.
    const armada = await sesionRenovableArmada('renovar-despues', { inicio: hace(3 * DIA), expiraEn: hace(3 * DIA - 12 * HORA), registro: hace(3 * DIA), accesoHasta: hace(3 * DIA - 12 * HORA), renovableHasta: dentroDe(4 * DIA) });
    const renovada = RenovarSesionResponseSchema.parse((await renovar(armada.secreto, secreto()).expect(200)).body).data;
    expect(Date.parse(renovada.session.expiresAt) - Date.now()).toBeGreaterThan(12 * HORA - 60_000);
    // El guard la acepta con el último acceso de la cadena, aunque la fila de la sesión diga que venció.
    const me = MeResponseSchema.parse((await conSesion(app, renovada.session.accessToken).get('/api/v1/me').expect(200)).body);
    expect(me.data.session.expiresAt).toBe(renovada.session.expiresAt);
  });

  it('al llegar al tope absoluto vence aunque la app se haya usado ayer; antes, la ventana termina con el tope y el último token dura sus 12 h', async () => {
    expect(TOPE_ABSOLUTO_DE_LA_SESION_RENOVABLE_MS).toBe(90 * DIA);
    const alTope = await sesionRenovableArmada('renovar-tope', { inicio: hace(91 * DIA), expiraEn: hace(91 * DIA - 12 * HORA), registro: hace(DIA), accesoHasta: hace(DIA - 12 * HORA), renovableHasta: dentroDe(6 * DIA) });
    expect((await renovar(alTope.secreto, secreto()).expect(401)).body.error.code).toBe('SESSION_EXPIRED');
    expect((await auditoriasDe(alTope.sesionId)).map((a) => a.motivo)).toEqual(['SESION_VENCIDA_POR_TOPE']);
    // Le quedan 3 horas: la ventana termina con el tope, y el token nuevo dura sus 12 h (un entrenamiento no se corta).
    const inicio = new Date(Date.now() - (90 * DIA - 3 * HORA));
    const cerca = await sesionRenovableArmada('renovar-cerca-del-tope', { inicio, expiraEn: new Date(inicio.getTime() + 12 * HORA), registro: hace(DIA), accesoHasta: hace(DIA - 12 * HORA), renovableHasta: dentroDe(6 * DIA) });
    const antes = Date.now();
    const renovada = RenovarSesionResponseSchema.parse((await renovar(cerca.secreto, secreto()).expect(200)).body).data;
    const tope = inicio.getTime() + 90 * DIA;
    expect(Date.parse(renovada.session.renewableUntil)).toBe(tope);
    expect(Date.parse(renovada.session.expiresAt)).toBeGreaterThanOrEqual(antes + 12 * HORA);
    expect(Date.parse(renovada.session.expiresAt)).toBeGreaterThan(tope);
  });
});

describe('DL-229 · cerrar la sesión, la superficie y la forma', () => {
  it('cerrar la sesión (API-ACC-03) o revocarlas todas (API-ACC-04) deja el secreto sin uso', async () => {
    const una = await entrarConLaApk('renovar-cerrar');
    await conSesion(app, una.sesion.accessToken).delete('/api/v1/auth/sessions/current').expect(204);
    expect((await renovar(una.secreto, secreto()).expect(401)).body.error.code).toBe('SESSION_INVALID');
    const otra = await entrarConLaApk('renovar-revocar');
    await conSesion(app, otra.sesion.accessToken).delete('/api/v1/auth/sessions').expect(204);
    expect((await renovar(otra.secreto, secreto()).expect(401)).body.error.code).toBe('SESSION_INVALID');
    expect((await auditoriasDe(otra.sesion.id)).map((a) => a.motivo)).toEqual(['SESION_NO_ACTIVA']);
  });

  it('solo la APK renueva; un secreto desconocido o con otra forma no dice nada; el siguiente tiene que ser nuevo', async () => {
    const apk = await entrarConLaApk('renovar-superficie');
    expect((await renovar(apk.secreto, secreto(), 'WEB').expect(401)).body.error.code).toBe('AUTHENTICATION_REQUIRED');
    expect((await renovar(apk.secreto, secreto(), null).expect(401)).body.error.code).toBe('AUTHENTICATION_REQUIRED');
    expect((await renovar(secreto(), secreto()).expect(401)).body.error.code).toBe('SESSION_INVALID');
    await renovar('no-es-un-secreto', secreto()).expect(400);
    await renovar(apk.secreto, apk.secreto).expect(400);
    await request(app.getHttpServer()).post('/api/v1/auth/sessions/renew').set('X-BE-Surface', 'APK').send({ secret: apk.secreto, nextSecret: secreto(), extra: 1 }).expect(400);
    // Nada de eso tocó la sesión: el secreto sigue sirviendo.
    await renovar(apk.secreto, secreto()).expect(200);
  });

  it('renovar no es volver a autenticarse: el inicio de la sesión no cambia (lo sensible sigue pidiendo una sesión reciente)', async () => {
    const apk = await entrarConLaApk('renovar-step-up');
    const antes = await prisma.sesion.findUniqueOrThrow({ where: { id: apk.sesion.id } });
    await renovar(apk.secreto, secreto()).expect(200);
    const despues = await prisma.sesion.findUniqueOrThrow({ where: { id: apk.sesion.id } });
    expect(despues.momentoDeOcurrencia.toISOString()).toBe(antes.momentoDeOcurrencia.toISOString());
    expect(despues.expiraEn.toISOString()).toBe(antes.expiraEn.toISOString());
  });

  it('la base sostiene la cadena: solo para una sesión activa de la APK, una sola inicial, y solo se agrega', async () => {
    const apk = await entrarConLaApk('renovar-base');
    const fila = await prisma.renovacionDeSesion.findFirstOrThrow({ where: { sesionId: apk.sesion.id } });
    const ahora = new Date();
    await expect(prisma.renovacionDeSesion.create({ data: { sesionId: apk.sesion.id, huella: huella('otra'), momentoDeRegistro: ahora, accesoHasta: dentroDe(HORA), renovableHasta: dentroDe(DIA) } })).rejects.toThrow(/una sola renovación inicial/);
    await expect(prisma.renovacionDeSesion.update({ where: { id: fila.id }, data: { renovableHasta: dentroDe(30 * DIA) } })).rejects.toThrow(/append-only/);
    const correo = correoSintetico('renovar-base-web');
    await registrarOk(app, correo, 'WEB');
    const web = await request(app.getHttpServer()).post('/api/v1/auth/sessions').set('X-BE-Surface', 'WEB').send({ method: 'LOCAL', identifier: correo, credential: 'clave-sintetica-de-prueba-01' }).expect(201);
    await expect(prisma.renovacionDeSesion.create({ data: { sesionId: web.body.data.session.id, huella: huella('web'), momentoDeRegistro: ahora, accesoHasta: dentroDe(HORA), renovableHasta: dentroDe(DIA) } })).rejects.toThrow(/solo una sesión activa y común de la APK/);
  });
});
