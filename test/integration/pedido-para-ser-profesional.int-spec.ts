/**
 * DL-210 (pedido de Dirección del 2026-12-02): el pedido para ser profesional, de punta a punta. Elián creó una cuenta nueva
 * y no tuvo cómo pedir, dentro de BE, que Administración la acepte como profesional.
 * - La cuenta pide (API-SPR-01) y ve su estado (API-SPR-02); Administración ve el pendiente con el correo (API-SPR-03) y lo
 *   incorpora desde el pedido (API-SPR-04) con la misma lógica de API-ADM-14: los mismos hechos, y el pedido HABILITADO en
 *   la misma transacción. La cuenta ve su espacio profesional con la misma sesión.
 * - Corregir un pedido lo reemplaza, contra el que se vio; no habilitarlo (API-SPR-05) deja el motivo para la cuenta, que
 *   vuelve a pedir.
 * - Una cuenta profesional no pide (409); una sesión común o sin segundo factor no lista ni resuelve.
 * - La base lo garantiza aunque el código se equivoque: solo se agrega, un pedido abierto por cuenta y cada resolución
 *   coherente.
 */
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { evaluarIncorporacionDesdePedido, type IncorporarDesdePedidoRequest } from '@be/domain';
import type { Response } from 'supertest';
import { AdministracionService } from '../../apps/api/src/administracion/administracion.service';
import type { ActorAdministrativo } from '../../apps/api/src/administracion/sesion-administrativa.guard';
import { appDePrueba, claveDeIdempotencia, conSesion, correoSintetico, registrarOk, tokenDe } from './soporte-api';
import { adm, administradorListo, primerFactor, type Administrador } from './soporte-administracion';
import { esperarQueEsperen } from './soporte-concurrencia';

const prisma = new PrismaClient();
let app: INestApplication;
let a: Administrador;

beforeAll(async () => {
  app = await appDePrueba();
  a = await administradorListo(app, prisma, `spr-${randomUUID().slice(0, 6)}`);
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const PEDIDO = {
  professionalName: 'Lic. Pedido Sintético',
  profileType: 'HEALTH_PROFESSIONAL',
  license: { number: 'MN 000210', jurisdiction: 'Ciudad Autónoma de Buenos Aires' },
  scopes: ['NUTRICION', 'ANTROPOMETRIA'],
  comment: 'Trabajo en un consultorio sintético.',
  replacesRequestId: null,
};
const FUNDAMENTO = 'Matrícula MN 000210 verificada en el registro público sintético el 2026-12-02.';

/** Una cuenta nueva, como la de «Sumate al piloto»: registrada y con su sesión. */
async function cuentaNueva(e: string): Promise<{ id: string; correo: string; token: string }> {
  const correo = correoSintetico(`spr-${e}`);
  const id = await registrarOk(app, correo, 'WEB');
  return { id, correo, token: await tokenDe(app, correo, 'WEB') };
}
const pedir = (token: string, cuerpo: Record<string, unknown> = PEDIDO, clave = claveDeIdempotencia()) => conSesion(app, token).post('/api/v1/me/professional-access-requests', clave).send(cuerpo);
const miPedido = async (token: string) => (await conSesion(app, token).get('/api/v1/me/professional-access-request').expect(200)).body.data;
const pendientes = async (token = a.token) => (await adm(app, token).post('/admin/professional-access-requests/query').send({ limit: 50 }).expect(200)).body.data as { requestId: string; account: { identityId: string; email: string | null } }[];
const revisado = (cambios: Record<string, unknown> = {}) => ({ professionalName: PEDIDO.professionalName, profileType: PEDIDO.profileType, license: PEDIDO.license, scopes: PEDIDO.scopes, rationale: FUNDAMENTO, ...cambios });
const incorporar = (pedidoId: string, cuerpo: Record<string, unknown> = revisado(), token = a.token, clave = claveDeIdempotencia()) =>
  adm(app, token).post(`/admin/professional-access-requests/${pedidoId}/incorporation`).set('Idempotency-Key', clave).send(cuerpo);
const noHabilitar = (pedidoId: string, reason: string, token = a.token) => adm(app, token).post(`/admin/professional-access-requests/${pedidoId}/rejection`).set('Idempotency-Key', claveDeIdempotencia()).send({ reason });

describe('DL-210 · el pedido para ser profesional', () => {
  it('pedir, verlo pendiente, incorporar desde el pedido y quedar profesional con la misma sesión', async () => {
    const c = await cuentaNueva('feliz');
    // Antes de pedir: no es profesional y no tiene pedido; tampoco el espacio profesional.
    expect(await miPedido(c.token)).toEqual({ isProfessional: false, request: null, areas: [] });
    expect((await conSesion(app, c.token).get('/api/v1/me').expect(200)).body.data.actorCapabilities).toEqual([]);

    const r = await pedir(c.token, { ...PEDIDO, professionalName: '  Lic.  Pedido   Sintético ' }).expect(201);
    expect(r.body.data).toMatchObject({
      professionalName: 'Lic. Pedido Sintético',
      profileType: 'HEALTH_PROFESSIONAL',
      license: { number: 'MN 000210', jurisdiction: 'Ciudad Autónoma de Buenos Aires' },
      scopes: ['NUTRICION', 'ANTROPOMETRIA'],
      comment: 'Trabajo en un consultorio sintético.',
      state: 'PENDING',
      resolvedAt: null,
      reason: null,
    });
    const pedidoId = r.body.data.requestId as string;
    expect((await miPedido(c.token)).request).toEqual(r.body.data);

    // Administración lo ve, con el correo de la cuenta (la cuenta no lo ve en su pedido).
    const enLaLista = (await pendientes()).find((p) => p.requestId === pedidoId);
    expect(enLaLista).toMatchObject({ requestId: pedidoId, state: 'PENDING', account: { identityId: c.id, email: c.correo, accountState: 'OPERATIVA' } });
    expect(JSON.stringify(r.body)).not.toContain(c.correo);

    // Incorporar desde el pedido: Administración corrige el nombre y deja una sola área.
    const clave = claveDeIdempotencia();
    const ficha = await incorporar(pedidoId, revisado({ professionalName: 'Lic. Pedido Revisado', scopes: ['NUTRICION'] }), a.token, clave).expect(201);
    expect(ficha.body.data.professional).toMatchObject({ professionalId: c.id, displayName: 'Lic. Pedido Revisado', email: c.correo, license: { number: 'MN 000210', jurisdiction: 'Ciudad Autónoma de Buenos Aires' } });
    expect((ficha.body.data.scopes as { scope: string; situation: string }[]).find((s) => s.scope === 'NUTRICION')?.situation).toBe('CAN_OPERATE');
    // Los mismos hechos de M-02 que API-ADM-14, del administrador y con el fundamento.
    const hechos = await prisma.eventoDeVerificacion.findMany({ where: { identidadId: c.id }, orderBy: { secuencia: 'asc' } });
    expect(hechos.map((h) => h.tipo)).toEqual(['PerfilProfesionalCreado', 'AlcancePresentado', 'AlcanceVerificado', 'HabilitacionConcedida']);
    expect(hechos.every((h) => h.tipoDeActor === 'ADMINISTRADOR' && h.administradorId === a.id && h.fundamento === FUNDAMENTO)).toBe(true);
    // El pedido, HABILITADO en la misma transacción, por el administrador; la misma clave devuelve lo mismo.
    expect(await prisma.resolucionDePedidoParaSerProfesional.findUniqueOrThrow({ where: { pedidoId } })).toMatchObject({ tipo: 'HABILITADO', actorId: a.id, motivo: null });
    expect((await incorporar(pedidoId, revisado({ professionalName: 'Lic. Pedido Revisado', scopes: ['NUTRICION'] }), a.token, clave).expect(201)).body).toEqual(ficha.body);
    // La auditoría, sin el fundamento ni la matrícula ni el comentario.
    const auditoria = await prisma.registroDeAuditoria.findMany({ where: { sujetoId: c.id, operacion: { in: ['API-SPR-01', 'API-SPR-04'] } } });
    expect(auditoria.map((x) => `${x.operacion}:${x.resultado}`).sort()).toEqual(['API-SPR-01:EXITO', 'API-SPR-04:EXITO']);
    expect(JSON.stringify(auditoria)).not.toMatch(/MN 000210|registro público|consultorio/);

    // La cuenta ve que quedó habilitada y su espacio profesional, con la misma sesión: no hace falta volver a entrar.
    expect(await miPedido(c.token)).toMatchObject({ isProfessional: true, request: { requestId: pedidoId, state: 'ENABLED', reason: null } });
    expect((await conSesion(app, c.token).get('/api/v1/me').expect(200)).body.data.actorCapabilities).toEqual(['PROFESSIONAL_WORKSPACE']);
    // Ya no espera, y una cuenta profesional no vuelve a pedir: 409.
    expect((await pendientes()).some((p) => p.requestId === pedidoId)).toBe(false);
    const otra = await pedir(c.token).expect(409);
    expect(otra.body.error).toMatchObject({ code: 'INVALID_STATE_TRANSITION', details: { issues: [{ code: 'ALREADY_PROFESSIONAL', path: '(account)' }] } });
    // Y el pedido resuelto no se resuelve de nuevo.
    await incorporar(pedidoId).expect(409);
    await noHabilitar(pedidoId, 'Ya no corresponde.').expect(409);
  });

  it('corregir el pedido lo reemplaza; no habilitarlo deja el motivo; la cuenta vuelve a pedir', async () => {
    const c = await cuentaNueva('rechazo');
    const primero = (await pedir(c.token, { ...PEDIDO, license: null, profileType: 'NON_HEALTH_PROFESSIONAL', scopes: ['ENTRENAMIENTO'] }).expect(201)).body.data.requestId as string;
    // Otro pedido sin decir cuál corrige: hay uno abierto, 409. Con uno que no es el abierto, también.
    expect((await pedir(c.token).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    await pedir(c.token, { ...PEDIDO, replacesRequestId: randomUUID() }).expect(409);
    // Corregirlo: el anterior queda REEMPLAZADO por la propia cuenta, y el nuevo, abierto.
    const segundo = (await pedir(c.token, { ...PEDIDO, replacesRequestId: primero }).expect(201)).body.data.requestId as string;
    expect(await prisma.resolucionDePedidoParaSerProfesional.findUniqueOrThrow({ where: { pedidoId: primero } })).toMatchObject({ tipo: 'REEMPLAZADO', actorId: c.id });
    expect((await miPedido(c.token)).request).toMatchObject({ requestId: segundo, state: 'PENDING', profileType: 'HEALTH_PROFESSIONAL' });
    // Administración ve solo el corregido; el reemplazado ya no se incorpora.
    const lista = await pendientes();
    expect(lista.some((p) => p.requestId === segundo)).toBe(true);
    expect(lista.some((p) => p.requestId === primero)).toBe(false);
    await incorporar(primero).expect(409);

    // No habilitar: sin motivo, 422; con él, la cuenta lo lee.
    expect((await noHabilitar(segundo, '   ').expect(422)).body.error.details.issues).toEqual([{ code: 'REASON_REQUIRED', path: 'reason' }]);
    const rechazado = await noHabilitar(segundo, '  No encontramos la matrícula en el registro de la Ciudad. ').expect(200);
    expect(rechazado.body.data).toMatchObject({ requestId: segundo, state: 'NOT_ENABLED', reason: 'No encontramos la matrícula en el registro de la Ciudad.', account: { identityId: c.id, email: c.correo } });
    expect(await miPedido(c.token)).toMatchObject({ isProfessional: false, request: { requestId: segundo, state: 'NOT_ENABLED', reason: 'No encontramos la matrícula en el registro de la Ciudad.' } });
    expect((await pendientes()).some((p) => p.requestId === segundo)).toBe(false);
    // El motivo no queda en la auditoría.
    expect(JSON.stringify(await prisma.registroDeAuditoria.findMany({ where: { operacion: 'API-SPR-05', sujetoId: c.id } }))).not.toContain('registro de la Ciudad');

    // Volver a pedir: sin pedido abierto, `replacesRequestId` en null (con el rechazado, 409).
    await pedir(c.token, { ...PEDIDO, replacesRequestId: segundo }).expect(409);
    const tercero = (await pedir(c.token, { ...PEDIDO, license: { number: 'MP 000210', jurisdiction: 'Provincia de Buenos Aires' } }).expect(201)).body.data.requestId as string;
    expect((await miPedido(c.token)).request).toMatchObject({ requestId: tercero, state: 'PENDING', license: { number: 'MP 000210', jurisdiction: 'Provincia de Buenos Aires' } });
    expect(await prisma.pedidoParaSerProfesional.count({ where: { identidadId: c.id } })).toBe(3);
  });

  it('lo que se pide tiene las reglas de la incorporación; una sesión común o sin segundo factor no lista ni resuelve', async () => {
    const c = await cuentaNueva('reglas');
    const issues = async (cambios: Record<string, unknown>) => (await pedir(c.token, { ...PEDIDO, ...cambios }).expect(422)).body.error.details.issues;
    expect(await issues({ license: null })).toEqual([{ code: 'LICENSE_REQUIRED', path: 'license' }]);
    expect(await issues({ profileType: 'NON_HEALTH_PROFESSIONAL' })).toEqual([{ code: 'LICENSE_NOT_APPLICABLE', path: 'license' }]);
    expect(await issues({ scopes: [] })).toEqual([{ code: 'SCOPES_REQUIRED', path: 'scopes' }]);
    expect(await issues({ professionalName: ' ' })).toEqual([{ code: 'DISPLAY_NAME_REQUIRED', path: 'professionalName' }]);
    expect(await issues({ comment: 'x'.repeat(1001) })).toEqual([{ code: 'COMMENT_TOO_LONG', path: 'comment' }]);
    await pedir(c.token, { ...PEDIDO, extra: 1 }).expect(400);
    await conSesion(app, c.token).get('/api/v1/me/professional-access-request?x=1').expect(400);
    expect(await prisma.pedidoParaSerProfesional.count({ where: { identidadId: c.id } })).toBe(0);
    const pedidoId = (await pedir(c.token).expect(201)).body.data.requestId as string;

    // Una sesión común (la de la propia cuenta, u otra) no lista ni resuelve; una administrativa sin el segundo factor, tampoco.
    const otra = await cuentaNueva('comun');
    for (const token of [c.token, otra.token]) {
      await adm(app, token).post('/admin/professional-access-requests/query').send({}).expect(403);
      await incorporar(pedidoId, revisado(), token).expect(403);
      await noHabilitar(pedidoId, 'No.', token).expect(403);
    }
    const sinSegundoFactor = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
    expect((await adm(app, sinSegundoFactor).post('/admin/professional-access-requests/query').send({}).expect(403)).body.error.code).toBe('MFA_REQUIRED');
    expect((await incorporar(pedidoId, revisado(), sinSegundoFactor).expect(403)).body.error.code).toBe('MFA_REQUIRED');
    expect((await noHabilitar(pedidoId, 'No.', sinSegundoFactor).expect(403)).body.error.code).toBe('MFA_REQUIRED');
    await adm(app).post('/admin/professional-access-requests/query').send({}).expect(401);
    // Nada cambió: sigue abierto.
    expect(await prisma.resolucionDePedidoParaSerProfesional.count({ where: { pedidoId } })).toBe(0);
    // Lo revisado también tiene las reglas, y un pedido que no existe es 404.
    expect((await incorporar(pedidoId, revisado({ rationale: ' ' })).expect(422)).body.error.details.issues).toEqual([{ code: 'RATIONALE_REQUIRED', path: 'rationale' }]);
    await incorporar(randomUUID()).expect(404);
    await noHabilitar('no-es-un-id', 'No.').expect(404);
  });

  it('incorporar directamente por el correo (API-ADM-14) también resuelve el pedido abierto', async () => {
    const c = await cuentaNueva('directo');
    const pedidoId = (await pedir(c.token).expect(201)).body.data.requestId as string;
    await adm(app, a.token)
      .post('/admin/professionals')
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ email: c.correo, ...revisado() })
      .expect(201);
    expect(await prisma.resolucionDePedidoParaSerProfesional.findUniqueOrThrow({ where: { pedidoId } })).toMatchObject({ tipo: 'HABILITADO', actorId: a.id });
    expect(await miPedido(c.token)).toMatchObject({ isProfessional: true, request: { requestId: pedidoId, state: 'ENABLED' } });
    expect((await pendientes()).some((p) => p.requestId === pedidoId)).toBe(false);
  });

  it('SPR-D6: en test, una cuenta con un correo que no es sintético se incorpora desde su pedido (el caso de Elián); por el correo, no', async () => {
    // Como la cuenta que creó Elián en test: un correo de verdad (acá, uno del dominio reservado example.com).
    const correo = `persona-real-${randomUUID().slice(0, 8)}@example.com`;
    const id = await registrarOk(app, correo, 'WEB');
    const token = await tokenDe(app, correo, 'WEB');
    const pedidoId = (await pedir(token).expect(201)).body.data.requestId as string;
    // API-ADM-14 por el correo sigue exigiendo, en test, una cuenta sintética.
    const directo = await adm(app, a.token).post('/admin/professionals').set('Idempotency-Key', claveDeIdempotencia()).send({ email: correo, ...revisado() }).expect(422);
    expect(directo.body.error.details.issues).toEqual([{ code: 'SYNTHETIC_ACCOUNT_REQUIRED', path: 'email' }]);
    // Desde su propio pedido, con la verificación de Administración, sí.
    const ficha = await incorporar(pedidoId).expect(201);
    expect(ficha.body.data.professional).toMatchObject({ professionalId: id, email: correo });
    expect(await miPedido(token)).toMatchObject({ isProfessional: true, request: { requestId: pedidoId, state: 'ENABLED' } });
    expect((await conSesion(app, token).get('/api/v1/me').expect(200)).body.data.actorCapabilities).toEqual(['PROFESSIONAL_WORKSPACE']);
  });

  it('una incorporación al mismo tiempo que un pedido y que otra incorporación: 409 y 422, nunca un 500', async () => {
    const c = await cuentaNueva('carrera');
    const servicio = app.get(AdministracionService);
    const evaluada = evaluarIncorporacionDesdePedido(revisado() as IncorporarDesdePedidoRequest);
    if (!evaluada.ok) throw new Error('lo revisado no pasa la regla de la incorporación');
    const actor = { identidadId: a.id } as ActorAdministrativo;
    const procedencia = { fuente: 'PROPIA', casoDeUso: 'UC-ADM-05', operacion: 'API-ADM-14', superficie: 'WEB', requestId: null } as const;
    let terminados = 0;
    const contar = (r: Response): Response => {
      terminados += 1;
      return r;
    };
    let enCurso: Promise<[Response, Response]> | null = null;
    // Esta transacción toma la cuenta, deja que el pedido (API-SPR-01) y la incorporación por el correo (API-ADM-14) queden
    // esperándola y recién entonces la incorpora con la misma lógica. Los dos siguen después, con el perfil ya confirmado.
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "identidad" WHERE "id" = ${c.id}::uuid FOR NO KEY UPDATE`;
        enCurso = Promise.all([
          pedir(c.token).then(contar),
          adm(app, a.token).post('/admin/professionals').set('Idempotency-Key', claveDeIdempotencia()).send({ email: c.correo, ...revisado() }).then(contar),
        ]);
        await esperarQueEsperen(prisma, 2, { yaPaso: () => terminados > 0, que: 'el pedido y la incorporación por el correo esperando la cuenta' });
        expect(terminados).toBe(0);
        await servicio.incorporarCuenta(tx, actor, c.id, evaluada, procedencia);
      },
      { timeout: 40_000, maxWait: 10_000 },
    );
    const [pedido, directo] = await (enCurso as unknown as Promise<[Response, Response]>);
    // Antes, las dos leían «no es profesional» con la foto de antes del cerrojo y la base las frenaba: 500.
    expect(pedido.status).toBe(409);
    expect(pedido.body.error).toMatchObject({ code: 'INVALID_STATE_TRANSITION', details: { issues: [{ code: 'ALREADY_PROFESSIONAL', path: '(account)' }] } });
    expect(directo.status).toBe(422);
    expect(directo.body.error.details.issues).toEqual([{ code: 'ALREADY_PROFESSIONAL', path: 'email' }]);
    expect(await prisma.pedidoParaSerProfesional.count({ where: { identidadId: c.id } })).toBe(0);
    expect(await prisma.perfilProfesional.count({ where: { identidadId: c.id } })).toBe(1);
  });

  it('la base: solo se agrega, un pedido abierto por cuenta y cada resolución coherente con su pedido', async () => {
    const c = await cuentaNueva('base');
    const pedidoId = (await pedir(c.token).expect(201)).body.data.requestId as string;
    await expect(prisma.$executeRaw`UPDATE "pedido_para_ser_profesional" SET "nombre_profesional" = 'Otro' WHERE "id" = ${pedidoId}::uuid`).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRaw`DELETE FROM "pedido_para_ser_profesional" WHERE "id" = ${pedidoId}::uuid`).rejects.toThrow(/append-only/);
    const procedencia = { fuente: 'PROPIA' };
    const otroPedido = (extra: Record<string, unknown> = {}) =>
      prisma.pedidoParaSerProfesional.create({ data: { identidadId: c.id, nombreProfesional: 'Lic. Otra', tipo: 'NO_SANITARIO', alcances: ['NUTRICION'], procedencia, momentoDeOcurrencia: new Date(), ...extra } });
    // Un segundo pedido abierto, no.
    await expect(otroPedido()).rejects.toThrow(/un solo pedido para ser profesional abierto/);
    // La forma: un no sanitario sin matrícula, sin áreas repetidas.
    const resolver = (tipo: 'HABILITADO' | 'NO_HABILITADO' | 'REEMPLAZADO', actorId: string, motivo: string | null, momento = new Date()) =>
      prisma.resolucionDePedidoParaSerProfesional.create({ data: { pedidoId, tipo, actorId, motivo, procedencia, momentoDeOcurrencia: momento } });
    // HABILITADO sin el perfil creado, no; NO_HABILITADO sin motivo, no; de alguien que no es administrador, no; REEMPLAZADO de otro, no.
    await expect(resolver('HABILITADO', a.id, null)).rejects.toThrow(/perfil profesional ya creado/);
    await expect(resolver('NO_HABILITADO', a.id, null)).rejects.toThrow(/motivo_segun_tipo/);
    await expect(resolver('NO_HABILITADO', c.id, 'No.')).rejects.toThrow(/administrador con su rol vigente/);
    await expect(resolver('REEMPLAZADO', a.id, null)).rejects.toThrow(/solo la cuenta que lo pidió/);
    // Antes de pedirse, no.
    await expect(resolver('NO_HABILITADO', a.id, 'No.', new Date(Date.now() - 24 * 60 * 60 * 1000))).rejects.toThrow(/después de pedirse/);
    await resolver('NO_HABILITADO', a.id, 'No encontramos la matrícula.');
    await expect(resolver('NO_HABILITADO', a.id, 'Otra vez.')).rejects.toThrow();
    await expect(prisma.$executeRaw`UPDATE "resolucion_de_pedido_para_ser_profesional" SET "motivo" = 'Otro' WHERE "pedido_id" = ${pedidoId}::uuid`).rejects.toThrow(/append-only/);
    // Resuelto, se vuelve a pedir; no con un instante anterior a la resolución, ni repitiendo un área, ni con la matrícula de un no sanitario.
    await expect(otroPedido({ momentoDeOcurrencia: new Date(Date.now() - 60 * 60 * 1000) })).rejects.toThrow(/después de la última resolución/);
    await expect(otroPedido({ alcances: ['NUTRICION', 'NUTRICION'] })).rejects.toThrow(/no repite un área/);
    await expect(otroPedido({ matriculaNumero: 'MN 1', matriculaJurisdiccion: 'CABA' })).rejects.toThrow(/matricula_segun_tipo/);
    await otroPedido();
  });
});
