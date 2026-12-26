/**
 * DL-262 · Las claves de conexión (API-CNX-01 a 04): un asistente entra al catálogo y a las plantillas de quien la creó. Lo que se
 * prueba: hasta dónde llega, que no se guarda ni se vuelve a mostrar, quién la crea y con qué entrada, todo lo que la deja sin
 * efecto, el tope aunque se creen a la vez, y lo que la base no deja pasar.
 */
import type { INestApplication } from '@nestjs/common';
import { ClaveDeConexionCreadaResponseSchema, ClavesDeConexionResponseSchema, IniciarSesionResponseSchema, MAXIMO_DE_CLAVES_DE_CONEXION, puedeConUnaConexion } from '@be/domain';
import { OPERACIONES } from '../../packages/domain/src/openapi';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { huellaDelSecreto } from '../../apps/api/src/sesion/secretos-de-sesion';
import { TokensService } from '../../apps/api/src/sesion/tokens.service';
import { appDePrueba, claveDeIdempotencia, conSesion, resumenDeRespuestas, simultaneos, transicionPorServicio } from './soporte-api';
import { circuitoListoParaPlanificar, estructura, type Circuito } from './soporte-nutricion';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const CLAVES = '/api/v1/me/connection-keys';
const ENTRAR = '/api/v1/auth/connection-sessions';

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const circuito = (): Promise<Circuito> => circuitoListoParaPlanificar(app, `cnx-${++contador}-${randomUUID().slice(0, 4)}`);
const crear = async (token: string, canSave = false, name = 'Claude en mi notebook') =>
  ClaveDeConexionCreadaResponseSchema.parse((await conSesion(app, token).post(CLAVES).send({ name, canSave }).expect(201)).body).data;
const entrar = (key: string) => request(app.getHttpServer()).post(ENTRAR).send({ key });
const entrarOk = async (key: string) => IniciarSesionResponseSchema.parse((await entrar(key).expect(201)).body).data.session;
const lista = async (token: string) => ClavesDeConexionResponseSchema.parse((await conSesion(app, token).get(CLAVES).expect(200)).body).data;

describe('API-CNX · hasta dónde llega', () => {
  it('TEST-CNX-010: con la clave se entra una hora, se lee el catálogo y las plantillas, y se guarda solo si lo permite', async () => {
    const c = await circuito();
    const lee = await crear(c.pro.token);
    const guarda = await crear(c.pro.token, true, '  Claude, con permiso  ');
    expect(guarda.key.name).toBe('Claude, con permiso');
    const sesion = await entrarOk(lee.secret);
    const minutos = (new Date(sesion.expiresAt).getTime() - Date.now()) / 60_000;
    expect(minutos).toBeGreaterThan(58);
    expect(minutos).toBeLessThanOrEqual(60);

    const conLee = conSesion(app, sesion.accessToken);
    const conGuarda = conSesion(app, (await entrarOk(guarda.secret)).accessToken);
    await conLee.get('/api/v1/nutrition/plan-templates').expect(200);
    await conLee.get('/api/v1/nutrition/plan-templates?limit=5').expect(200);
    await conLee.post('/api/v1/nutrition/catalog-items/search').send({ q: 'arroz', limit: 5 }).expect(200);
    const plantilla = { name: 'Desde el asistente', structure: estructura(c.arroz, c.pollo) };
    expect((await conLee.post('/api/v1/nutrition/plan-templates', claveDeIdempotencia()).send(plantilla).expect(403)).body.error.code).toBe('ACTION_FORBIDDEN');
    const creada = (await conGuarda.post('/api/v1/nutrition/plan-templates', claveDeIdempotencia()).send(plantilla).expect(201)).body.data;
    // Es del profesional, no de la clave: la ve con su sesión de siempre.
    await conSesion(app, c.pro.token).get(`/api/v1/nutrition/plan-templates/${creada.templateId}`).expect(200);
    await conGuarda.get(`/api/v1/nutrition/plan-templates/${creada.templateId}`).expect(200);
  });

  it('TEST-CNX-011: ninguna otra operación con sesión de BE pasa: 403 en todas, y no crea, no lista ni quita claves', async () => {
    const c = await circuito();
    const { secret, key } = await crear(c.pro.token, true);
    const { accessToken } = await entrarOk(secret);
    const conSesionDeBe = OPERACIONES.filter((o) => o.autenticacion.startsWith('SESSION') && !o.ruta.startsWith('/admin'));
    const deAfuera = conSesionDeBe.filter((o) => !puedeConUnaConexion(o.metodo.toUpperCase(), o.ruta.replace(/\{\w+\}/g, randomUUID()), true));
    expect(deAfuera.length).toBeGreaterThan(200);
    const pasaron: string[] = [];
    for (const o of deAfuera) {
      // Salir de su propia sesión sí puede; se prueba al final.
      if (o.id === 'API-ACC-03') continue;
      const pedido = request(app.getHttpServer())[o.metodo](`/api/v1${o.ruta.replace(/\{\w+\}/g, c.ase.id)}`);
      const r = await pedido.set('Authorization', `Bearer ${accessToken}`).set('X-BE-Surface', 'WEB').set('Idempotency-Key', claveDeIdempotencia()).timeout(5000).send(o.metodo === 'get' ? undefined : {}).catch((e: Error) => ({ status: 0, body: { error: { code: e.message } } }));
      // El cierre de la cuenta mira la sesión por su lado, y la rechaza antes: 401.
      const esperado = o.id === 'API-ACC-P1-03' ? '401 SESSION_INVALID' : '403 ACTION_FORBIDDEN';
      const respuesta = `${r.status} ${r.body?.error?.code ?? ''}`;
      if (respuesta !== esperado) pasaron.push(`${o.id}: ${respuesta}`);
    }
    expect(pasaron).toEqual([]);
    expect((await prisma.identidad.findUniqueOrThrow({ where: { id: c.pro.id } })).estadoOperativoDeCuenta).toBe('OPERATIVA');
    expect((await lista(c.pro.token)).map((k) => k.keyId)).toEqual([key.keyId]);
    await conSesion(app, accessToken).delete('/api/v1/auth/sessions/current').expect(204);
    await conSesion(app, accessToken).get('/api/v1/nutrition/plan-templates').expect(401);
    await conSesion(app, c.pro.token).get('/api/v1/me').expect(200);
  }, 120_000);
});

describe('API-CNX · crear y quitar', () => {
  it('TEST-CNX-012: la clave se ve una vez; la base guarda la huella, y la lista dice cuándo se usó', async () => {
    const c = await circuito();
    const { key, secret } = await crear(c.pro.token);
    expect(key).toMatchObject({ name: 'Claude en mi notebook', canSave: false, state: 'ACTIVE', lastUsedAt: null, ending: secret.slice(-4) });
    const fila = await prisma.claveDeConexion.findUniqueOrThrow({ where: { id: key.keyId } });
    expect(fila.huella).toBe(huellaDelSecreto(secret));
    expect(JSON.stringify(fila)).not.toContain(secret.slice(12));
    expect(JSON.stringify(await prisma.registroDeAuditoria.findMany({ where: { actorId: c.pro.id } }))).not.toContain(secret.slice(12));
    await entrarOk(secret);
    const [despues] = await lista(c.pro.token);
    expect(despues!.lastUsedAt).not.toBeNull();
    // Lo que se descarga con «Tus datos» la nombra, sin la huella.
    const exportacion = (await conSesion(app, c.pro.token).post('/api/v1/me/exports').send({ scope: { domains: ['NUTRITION'], period: null } }).expect(201)).body.data.exportId as string;
    const ruta = (await conSesion(app, c.pro.token).get(`/api/v1/me/exports/${exportacion}`).expect(200)).body.data.download.path as string;
    const { clavesDeConexion } = JSON.parse((await request(app.getHttpServer()).get(`/api/v1${ruta}`).expect(200)).text) as { clavesDeConexion: Record<string, unknown>[] };
    expect(clavesDeConexion).toHaveLength(1);
    expect(clavesDeConexion[0]).toMatchObject({ id: key.keyId, nombre: 'Claude en mi notebook' });
    expect(clavesDeConexion[0]).not.toHaveProperty('huella');
  });

  it('TEST-CNX-013: solo un profesional (403), con una entrada reciente (403), con sesión (401) y con la forma del contrato (400)', async () => {
    const c = await circuito();
    expect((await conSesion(app, c.ase.token).post(CLAVES).send({ name: 'Claude', canSave: false }).expect(403)).body.error.code).toBe('ACTION_FORBIDDEN');
    await request(app.getHttpServer()).post(CLAVES).send({ name: 'Claude', canSave: false }).expect(401);
    await request(app.getHttpServer()).get(CLAVES).expect(401);
    for (const cuerpo of [{}, { name: 'Claude' }, { name: ' ', canSave: true }, { name: 'Claude', canSave: false, extra: 1 }]) await conSesion(app, c.pro.token).post(CLAVES).send(cuerpo).expect(400);
    const control = await prisma.controlDeSesion.findUniqueOrThrow({ where: { identidadId: c.pro.id } });
    const vieja = await prisma.sesion.create({ data: { identidadId: c.pro.id, momentoDeOcurrencia: new Date(Date.now() - 11 * 60_000), expiraEn: new Date(Date.now() + 3600_000), versionDeControl: control.version } });
    const tokenViejo = app.get(TokensService).firmar({ sub: c.pro.id, sid: vieja.id, tv: control.version }, vieja.expiraEn);
    await conSesion(app, tokenViejo).get(CLAVES).expect(200);
    expect((await conSesion(app, tokenViejo).post(CLAVES).send({ name: 'Claude', canSave: false }).expect(403)).body.error.code).toBe('STEP_UP_REQUIRED');
    expect(await lista(c.pro.token)).toEqual([]);
  });

  it('TEST-CNX-014: hay cinco como máximo, también si se crean a la vez; quitar una deja lugar', async () => {
    const c = await circuito();
    for (let i = 1; i < MAXIMO_DE_CLAVES_DE_CONEXION; i++) await crear(c.pro.token, false, `Clave ${i}`);
    const r = await simultaneos(4, () => conSesion(app, c.pro.token).post(CLAVES).send({ name: 'La quinta', canSave: false }));
    expect(r.map((x) => x.status).sort()).toEqual([201, 422, 422, 422]);
    expect(r.find((x) => x.status === 422)!.body.error.details.issues[0].code).toBe('TOO_MANY_CONNECTION_KEYS');
    process.stdout.write(`${JSON.stringify({ prueba: 'TEST-CNX-014', respuestas: resumenDeRespuestas(r) })}\n`);
    const [ultima] = await lista(c.pro.token);
    await conSesion(app, c.pro.token).delete(`${CLAVES}/${ultima!.keyId}`).expect(200);
    await crear(c.pro.token, false, 'Otra');
    expect(await lista(c.pro.token)).toHaveLength(MAXIMO_DE_CLAVES_DE_CONEXION);
  });

  it('TEST-CNX-015: quitarla corta la sesión abierta y la próxima entrada; repetirlo no cambia nada, y una ajena responde 404', async () => {
    const [c, otro] = [await circuito(), await circuito()];
    const { key, secret } = await crear(c.pro.token);
    const segunda = await crear(c.pro.token, false, 'La otra');
    const abierta = conSesion(app, (await entrarOk(secret)).accessToken);
    const deLaOtra = conSesion(app, (await entrarOk(segunda.secret)).accessToken);
    await abierta.get('/api/v1/nutrition/plan-templates').expect(200);
    for (const id of [key.keyId, randomUUID(), 'x']) await conSesion(app, otro.pro.token).delete(`${CLAVES}/${id}`).expect(404);
    const quedan = ClavesDeConexionResponseSchema.parse((await conSesion(app, c.pro.token).delete(`${CLAVES}/${key.keyId}`).expect(200)).body).data;
    expect(quedan.map((k) => k.keyId)).toEqual([segunda.key.keyId]);
    expect((await abierta.get('/api/v1/nutrition/plan-templates').expect(401)).body.error.code).toBe('SESSION_REVOKED');
    expect((await entrar(secret).expect(401)).body.error.code).toBe('INVALID_CREDENTIALS');
    await deLaOtra.get('/api/v1/nutrition/plan-templates').expect(200);
    await conSesion(app, c.pro.token).delete(`${CLAVES}/${key.keyId}`).expect(200);
    await conSesion(app, c.pro.token).get('/api/v1/me').expect(200);
  });
});

describe('API-CNX · lo que la deja sin efecto', () => {
  it('TEST-CNX-016: una inexistente, una quitada, una vencida y la de una cuenta suspendida responden exactamente igual', async () => {
    const [c, suspendido] = [await circuito(), await circuito()];
    const vencida = `be_conexion_${'v'.repeat(39)}${randomUUID().slice(0, 4)}`;
    await prisma.claveDeConexion.create({
      data: { identidadId: c.pro.id, nombre: 'Vencida', huella: huellaDelSecreto(vencida), terminacion: vencida.slice(-4), alcance: 'CONSULTA', momentoDeRegistro: new Date(Date.now() - 100 * 86_400_000), venceEn: new Date(Date.now() - 1000) },
    });
    expect((await lista(c.pro.token))[0]).toMatchObject({ name: 'Vencida', state: 'EXPIRED' });
    const quitada = await crear(c.pro.token);
    await conSesion(app, c.pro.token).delete(`${CLAVES}/${quitada.key.keyId}`).expect(200);
    const deSuspendido = await crear(suspendido.pro.token);
    const abierta = conSesion(app, (await entrarOk(deSuspendido.secret)).accessToken);
    await transicionPorServicio(app, suspendido.pro.id, 'SuspenderCuenta');
    await abierta.get('/api/v1/nutrition/plan-templates').expect(401);
    const cuerpos = new Set<string>();
    for (const k of [`be_conexion_${'n'.repeat(43)}`, 'cualquier cosa', quitada.secret, vencida, deSuspendido.secret]) {
      const { error } = (await entrar(k).expect(401)).body;
      cuerpos.add(`${error.code}|${error.message}|${JSON.stringify(error.details ?? null)}`);
    }
    expect(cuerpos.size).toBe(1);
    await entrar('').expect(400);
  });

  it('TEST-CNX-017: cerrar todas las sesiones también quita las claves', async () => {
    const c = await circuito();
    const { secret } = await crear(c.pro.token);
    const abierta = conSesion(app, (await entrarOk(secret)).accessToken);
    await conSesion(app, c.pro.token).delete('/api/v1/auth/sessions').expect(204);
    await abierta.get('/api/v1/nutrition/plan-templates').expect(401);
    await entrar(secret).expect(401);
    expect(await prisma.claveDeConexion.count({ where: { identidadId: c.pro.id, momentoDeRevocacion: null } })).toBe(0);
  });

  it('TEST-CNX-018: la base no deja cambiarla, revivirla ni borrarla, ni usar una quitada o ajena para abrir una sesión', async () => {
    const [c, otro] = [await circuito(), await circuito()];
    const { key } = await crear(c.pro.token);
    const donde = { where: { id: key.keyId } };
    await expect(prisma.claveDeConexion.update({ ...donde, data: { alcance: 'CONSULTA_Y_GUARDA' } })).rejects.toThrow(/solo se registra que se quitó/);
    await expect(prisma.claveDeConexion.update({ ...donde, data: { venceEn: new Date(Date.now() + 1e12) } })).rejects.toThrow(/solo se registra que se quitó/);
    await expect(prisma.claveDeConexion.delete(donde)).rejects.toThrow(/no se elimina/);
    const sesionDe = async (identidadId: string, clase: 'PERSONAL' | 'CONEXION') => (await prisma.sesion.create({ data: { identidadId, clase, momentoDeOcurrencia: new Date(), expiraEn: new Date(Date.now() + 3600_000), versionDeControl: 0 } })).id;
    for (const sesionId of [await sesionDe(otro.pro.id, 'CONEXION'), await sesionDe(c.pro.id, 'PERSONAL')]) {
      await expect(prisma.sesionDeConexion.create({ data: { sesionId, claveId: key.keyId } })).rejects.toThrow(/no abre esa sesión/);
    }
    // Una sesión de conexión sin su clave tampoco entra a ningún lado.
    const suelta = await prisma.sesion.create({ data: { identidadId: c.pro.id, clase: 'CONEXION', momentoDeOcurrencia: new Date(), expiraEn: new Date(Date.now() + 3600_000), versionDeControl: 0 } });
    await conSesion(app, app.get(TokensService).firmar({ sub: c.pro.id, sid: suelta.id, tv: 0 }, suelta.expiraEn)).get('/api/v1/nutrition/plan-templates').expect(401);
    await prisma.claveDeConexion.update({ ...donde, data: { momentoDeRevocacion: new Date() } });
    await expect(prisma.claveDeConexion.update({ ...donde, data: { momentoDeRevocacion: null } })).rejects.toThrow(/solo se registra que se quitó/);
    await expect(prisma.sesionDeConexion.create({ data: { sesionId: await sesionDe(c.pro.id, 'CONEXION'), claveId: key.keyId } })).rejects.toThrow(/no abre esa sesión/);
  });
});
