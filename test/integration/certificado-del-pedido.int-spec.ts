/**
 * DL-218 (decisión de Dirección del 2026-12-03, a ratificar): el certificado opcional del pedido para ser profesional, de
 * punta a punta (TEST-CTA-INT-01 a 04).
 * - La cuenta sube un PDF o una foto (API-SPR-06 y API-MED-02): el PDF se guarda tal cual si de verdad lo es; la foto pasa
 *   a WebP sin metadatos. El pedido lo cita (API-SPR-01).
 * - Lo ven quien lo subió (API-MED-03) y Administración al revisar el pedido (API-SPR-07), con la lectura registrada. Otro
 *   profesional u otra persona: 404.
 * - Reemplazarlo o quitarlo mientras el pedido espera lo suprime; el pedido reemplazado lo sigue citando (su historia).
 * - La exportación lo incluye; una supresión resuelta lo borra.
 * - Uno que ningún pedido cita se suprime a las 24 horas; cerrar la cuenta suprime todos los suyos (TEST-CTA-INT-05).
 * - Revisión de código de #365: el pedido barre los vencidos antes de validar el suyo (TEST-CTA-INT-06), y después del
 *   cierre, o con el cierre en curso, ninguna subida deja un certificado disponible (TEST-CTA-INT-07 y 08).
 */
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import sharp from 'sharp';
import { appDePrueba, claveDeIdempotencia, conSesion, correoSintetico, cuerpoDeCierre, registrarOk, tokenDe } from './soporte-api';
import { ISSUE_DEL_CERTIFICADO } from '@be/domain';
import { bloquearCertificados } from '../../apps/api/src/medios/cerrojos-de-la-cuenta';
import { PLAZO_DEL_CERTIFICADO_SIN_PEDIDO } from '../../apps/api/src/medios/medios.service';
import { adm, administradorListo, type Administrador } from './soporte-administracion';
import { esperarQueEsperen, pidDeLaTransaccion } from './soporte-concurrencia';
import { leerContenido, subirBytes } from './soporte-recetas';

const prisma = new PrismaClient();
let app: INestApplication;
let a: Administrador;

beforeAll(async () => {
  app = await appDePrueba();
  a = await administradorListo(app, prisma, `cta-${randomUUID().slice(0, 6)}`);
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const PEDIDO = {
  professionalName: 'Lic. Certificado Sintético',
  profileType: 'HEALTH_PROFESSIONAL',
  license: { number: 'MN 000218', jurisdiction: 'Ciudad Autónoma de Buenos Aires' },
  scopes: ['NUTRICION'],
  comment: null,
  replacesRequestId: null,
};
const PDF = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n', 'latin1');
const OTRO_PDF = Buffer.from('%PDF-1.4\n% título sintético\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF', 'latin1');
const foto = () => sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 30, g: 90, b: 160 } } }).png().toBuffer();

async function cuentaNueva(e: string): Promise<{ id: string; correo: string; token: string }> {
  const correo = correoSintetico(`cta-${e}`);
  const id = await registrarOk(app, correo, 'WEB');
  return { id, correo, token: await tokenDe(app, correo, 'WEB') };
}
const intencion = (token: string, cuerpo: Record<string, unknown>) => conSesion(app, token).post('/api/v1/me/professional-access-request/certificate/upload-intents', claveDeIdempotencia()).send(cuerpo);
/** API-SPR-06 y API-MED-02: el certificado subido, su medio. */
async function subirCertificado(token: string, bytes: Buffer, tipo: string): Promise<{ mediaId: string; contentType: string; width: number | null }> {
  const i = await intencion(token, { contentType: tipo, byteSize: bytes.length }).expect(201);
  const r = await subirBytes(app, i.body.data.uploadPath as string, bytes, tipo).expect(200);
  return r.body.data;
}
const pedir = (token: string, cuerpo: Record<string, unknown>) => conSesion(app, token).post('/api/v1/me/professional-access-requests', claveDeIdempotencia()).send({ ...PEDIDO, ...cuerpo });
const miPedido = async (token: string) => (await conSesion(app, token).get('/api/v1/me/professional-access-request').expect(200)).body.data;
const accesoAdministrativo = (pedidoId: string) => adm(app, a.token).post(`/admin/professional-access-requests/${pedidoId}/certificate/access`).send({});
const verComoDuenio = (token: string, mediaId: string) => conSesion(app, token).get(`/api/v1/media/${mediaId}/access`);
const FUNDAMENTO = 'Matrícula MN 000218 verificada en el registro público sintético el 2026-12-03.';

describe('DL-218 · el certificado del pedido para ser profesional', () => {
  it('TEST-CTA-INT-01 · un PDF tal cual: lo ve quien lo subió y Administración (registrado); otro profesional u otra persona, 404', async () => {
    const c = await cuentaNueva('pdf');
    const medio = await subirCertificado(c.token, PDF, 'application/pdf');
    expect(medio).toMatchObject({ purpose: 'PROFESSIONAL_CERTIFICATE', status: 'AVAILABLE', contentType: 'application/pdf', byteSize: PDF.length, width: null, height: null, provenance: 'PERSON_PROVIDED', authorship: null });
    const r = await pedir(c.token, { certificateMediaId: medio.mediaId }).expect(201);
    expect(r.body.data.certificate).toMatchObject({ mediaId: medio.mediaId, contentType: 'application/pdf', byteSize: PDF.length, deleted: false });
    const pedidoId = r.body.data.requestId as string;
    expect((await miPedido(c.token)).request.certificate).toMatchObject({ mediaId: medio.mediaId, deleted: false });

    // Quien lo subió lo ve: el mismo PDF, byte por byte, con su tipo y para abrir en el navegador.
    const propio = await verComoDuenio(c.token, medio.mediaId).expect(200);
    const leido = await leerContenido(app, propio.body.data.path as string).expect(200);
    expect(leido.headers['content-type']).toMatch(/^application\/pdf/);
    expect(leido.headers['content-disposition']).toMatch(/^inline/);
    expect(Buffer.compare(leido.body as Buffer, PDF)).toBe(0);

    // Administración lo ve en la lista y lo abre; la lectura queda registrada con la cuenta y el medio.
    const lista = (await adm(app, a.token).post('/admin/professional-access-requests/query').send({ limit: 50 }).expect(200)).body.data as { requestId: string; certificate: unknown }[];
    expect(lista.find((p) => p.requestId === pedidoId)?.certificate).toMatchObject({ mediaId: medio.mediaId, contentType: 'application/pdf' });
    const acceso = await accesoAdministrativo(pedidoId).expect(200);
    expect(acceso.body.data.mediaId).toBe(medio.mediaId);
    expect(Buffer.compare((await leerContenido(app, acceso.body.data.path as string).expect(200)).body as Buffer, PDF)).toBe(0);
    const lecturas = await prisma.registroDeAuditoria.findMany({ where: { operacion: 'API-SPR-07', resultado: 'EXITO', recursoId: medio.mediaId } });
    expect(lecturas).toHaveLength(1);
    expect(lecturas[0]).toMatchObject({ actorId: a.id, sujetoId: c.id, recursoTipo: 'CertificadoProfesional' });

    // Otra persona y otro profesional (uno incorporado desde su pedido): el mismo 404 que lo inexistente.
    const otra = await cuentaNueva('otra');
    await verComoDuenio(otra.token, medio.mediaId).expect(404);
    const pro = await cuentaNueva('pro');
    const suPedido = (await pedir(pro.token, {}).expect(201)).body.data.requestId as string;
    await adm(app, a.token).post(`/admin/professional-access-requests/${suPedido}/incorporation`).set('Idempotency-Key', claveDeIdempotencia())
      .send({ professionalName: PEDIDO.professionalName, profileType: PEDIDO.profileType, license: PEDIDO.license, scopes: PEDIDO.scopes, rationale: FUNDAMENTO })
      .expect(201);
    expect((await conSesion(app, pro.token).get('/api/v1/me').expect(200)).body.data.actorCapabilities).toEqual(['PROFESSIONAL_WORKSPACE']);
    await verComoDuenio(pro.token, medio.mediaId).expect(404);
    // Un pedido sin certificado, o uno que no existe: 404 (y queda registrado).
    await accesoAdministrativo(suPedido).expect(404);
    await accesoAdministrativo(randomUUID()).expect(404);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-SPR-07', resultado: 'RECHAZO', actorId: a.id } })).toBeGreaterThanOrEqual(2);
    // Una sesión común no abre la ruta de Administración.
    await adm(app, c.token).post(`/admin/professional-access-requests/${pedidoId}/certificate/access`).send({}).expect(403);
    // El profesional ve sus áreas con su situación (Cuenta, «Como profesional»).
    expect((await miPedido(pro.token)).areas).toEqual([{ scope: 'NUTRICION', situation: 'CAN_OPERATE' }]);
    expect((await miPedido(c.token)).areas).toEqual([]);
  });

  it('TEST-CTA-INT-02 · una foto pasa a WebP; reemplazar o quitar el certificado lo suprime; el pedido viejo lo cita en su historia', async () => {
    const c = await cuentaNueva('foto');
    const png = await subirCertificado(c.token, await foto(), 'image/png');
    expect(png).toMatchObject({ contentType: 'image/webp', width: 640 });
    const primero = (await pedir(c.token, { certificateMediaId: png.mediaId }).expect(201)).body.data.requestId as string;

    // Reemplazarlo: el pedido corregido lleva el PDF nuevo; la foto se suprime (los bytes) y el pedido viejo la sigue citando.
    const pdf = await subirCertificado(c.token, OTRO_PDF, 'application/pdf');
    const segundo = (await pedir(c.token, { replacesRequestId: primero, certificateMediaId: pdf.mediaId }).expect(201)).body.data.requestId as string;
    expect(await prisma.medio.findUniqueOrThrow({ where: { id: png.mediaId } })).toMatchObject({ estado: 'SUPRIMIDO', motivoDeSupresion: 'REEMPLAZADO_POR_LA_CUENTA' });
    expect(await prisma.contenidoDeMedio.findUnique({ where: { medioId: png.mediaId } })).toBeNull();
    expect((await prisma.pedidoParaSerProfesional.findUniqueOrThrow({ where: { id: primero } })).certificadoMedioId).toBe(png.mediaId);
    expect(await prisma.registroDeSupresion.count({ where: { sujetoId: c.id, categoria: 'CertificadoProfesional' } })).toBe(1);
    await verComoDuenio(c.token, png.mediaId).expect(404);
    expect((await miPedido(c.token)).request).toMatchObject({ requestId: segundo, certificate: { mediaId: pdf.mediaId, contentType: 'application/pdf', deleted: false } });
    // Citar el suprimido otra vez: 422.
    expect((await pedir(c.token, { replacesRequestId: segundo, certificateMediaId: png.mediaId }).expect(422)).body.error.details.issues).toEqual([{ code: 'CERTIFICATE_INVALID', path: 'certificateMediaId' }]);

    // Quitarlo: el pedido corregido va sin certificado y el PDF se suprime.
    const tercero = (await pedir(c.token, { replacesRequestId: segundo, certificateMediaId: null }).expect(201)).body.data.requestId as string;
    expect(await prisma.medio.findUniqueOrThrow({ where: { id: pdf.mediaId } })).toMatchObject({ estado: 'SUPRIMIDO', motivoDeSupresion: 'QUITADO_POR_LA_CUENTA' });
    expect((await miPedido(c.token)).request).toMatchObject({ requestId: tercero, certificate: null });

    // Un certificado que cita un pedido ya resuelto no se suprime al dejar de usarlo: queda en la historia de ese pedido.
    const otro = await subirCertificado(c.token, PDF, 'application/pdf');
    const cuarto = (await pedir(c.token, { replacesRequestId: tercero, certificateMediaId: otro.mediaId }).expect(201)).body.data.requestId as string;
    await adm(app, a.token).post(`/admin/professional-access-requests/${cuarto}/rejection`).set('Idempotency-Key', claveDeIdempotencia()).send({ reason: 'Falta la jurisdicción.' }).expect(200);
    const quinto = (await pedir(c.token, { certificateMediaId: otro.mediaId }).expect(201)).body.data.requestId as string;
    await pedir(c.token, { replacesRequestId: quinto, certificateMediaId: null }).expect(201);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: otro.mediaId } })).estado).toBe('DISPONIBLE');
    await accesoAdministrativo(cuarto).expect(200);
  });

  it('TEST-CTA-INT-03 · las reglas: tipo, tamaño, PDF de verdad, certificado propio; una cuenta profesional no sube', async () => {
    const c = await cuentaNueva('reglas');
    expect((await intencion(c.token, { contentType: 'image/gif', byteSize: 1000 }).expect(422)).body.error.code).toBe('FILE_TYPE_NOT_ALLOWED');
    expect((await intencion(c.token, { contentType: 'application/pdf', byteSize: 10 * 1024 * 1024 + 1 }).expect(422)).body.error.code).toBe('FILE_SIZE_NOT_ALLOWED');
    await intencion(c.token, { contentType: 'application/pdf', byteSize: 100, extra: 1 }).expect(400);
    // El certificado tiene su intención: API-MED-01 no lo acepta.
    await conSesion(app, c.token).post('/api/v1/me/media/upload-intents', claveDeIdempotencia()).send({ purpose: 'PROFESSIONAL_CERTIFICATE', contentType: 'image/png', byteSize: 100, provenance: 'PERSON_PROVIDED', authorship: null }).expect(400);
    // Un PDF que no lo es (otro contenido con el tipo cambiado): 422, y el medio sigue pendiente.
    const falso = Buffer.from('Hola: esto no es un PDF, aunque lo diga.');
    const i = await intencion(c.token, { contentType: 'application/pdf', byteSize: falso.length }).expect(201);
    expect((await subirBytes(app, i.body.data.uploadPath as string, falso, 'application/pdf').expect(422)).body.error.code).toBe('FILE_CONTENT_INVALID');
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: i.body.data.mediaId as string } })).estado).toBe('PENDIENTE');
    // Declarado PDF, subido como imagen: 422.
    await subirBytes(app, i.body.data.uploadPath as string, await foto(), 'image/png').expect(422);
    // El certificado de otra cuenta, o uno pendiente: 422.
    const otra = await cuentaNueva('reglas-otra');
    const ajeno = await subirCertificado(otra.token, PDF, 'application/pdf');
    expect((await pedir(c.token, { certificateMediaId: ajeno.mediaId }).expect(422)).body.error.details.issues).toEqual([{ code: 'CERTIFICATE_INVALID', path: 'certificateMediaId' }]);
    await pedir(c.token, { certificateMediaId: i.body.data.mediaId }).expect(422);
    // Un PDF solo puede ser un certificado, aunque el código se equivocara (la base).
    await expect(
      prisma.$executeRaw`INSERT INTO "medio" ("propietario_id", "finalidad", "procedencia_de_imagen", "tipo_declarado", "bytes_declarados", "procedencia")
                         VALUES (${c.id}::uuid, 'EVIDENCIA_DE_INGESTA', 'APORTADA_POR_LA_PERSONA', 'application/pdf', 10, '{}'::jsonb)`,
    ).rejects.toThrow(/medio_certificado_coherente/);
    // Y un pedido no cita el certificado de otra cuenta, aunque el código se equivocara.
    await expect(
      prisma.$executeRaw`INSERT INTO "pedido_para_ser_profesional" ("identidad_id", "nombre_profesional", "tipo", "matricula_numero", "matricula_jurisdiccion", "alcances", "procedencia", "momento_de_ocurrencia", "certificado_medio_id")
                         VALUES (${c.id}::uuid, 'Lic. X', 'SANITARIO', 'MN 1', 'CABA', ARRAY['NUTRICION']::"Alcance"[], '{}'::jsonb, now(), ${ajeno.mediaId}::uuid)`,
    ).rejects.toThrow(/certificado de un pedido/);
    // Una cuenta que ya es profesional no sube un certificado: 409.
    const pro = await cuentaNueva('reglas-pro');
    const suPedido = (await pedir(pro.token, {}).expect(201)).body.data.requestId as string;
    await adm(app, a.token).post(`/admin/professional-access-requests/${suPedido}/incorporation`).set('Idempotency-Key', claveDeIdempotencia())
      .send({ professionalName: PEDIDO.professionalName, profileType: PEDIDO.profileType, license: PEDIDO.license, scopes: PEDIDO.scopes, rationale: FUNDAMENTO })
      .expect(201);
    expect((await intencion(pro.token, { contentType: 'application/pdf', byteSize: 100 }).expect(409)).body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('TEST-CTA-INT-04 · la exportación lo incluye y una supresión resuelta lo borra', async () => {
    const c = await cuentaNueva('derechos');
    const medio = await subirCertificado(c.token, PDF, 'application/pdf');
    const pedidoId = (await pedir(c.token, { certificateMediaId: medio.mediaId }).expect(201)).body.data.requestId as string;

    // La exportación: el pedido con su certificado (los datos, como los de sus fotos) y el medio entre los suyos.
    const exportacion = (await conSesion(app, c.token).post('/api/v1/me/exports').send({ scope: { domains: ['NUTRITION'], period: null } }).expect(201)).body.data.exportId as string;
    const ruta = (await conSesion(app, c.token).get(`/api/v1/me/exports/${exportacion}`).expect(200)).body.data.download.path as string;
    const archivo = JSON.parse((await request(app.getHttpServer()).get(`/api/v1${ruta}`).expect(200)).text);
    const suyo = (archivo.pedidosParaSerProfesional as { pedido: { id: string }; certificado: { medio: string; tipo: string; estado: string } | null }[]).find((p) => p.pedido.id === pedidoId);
    expect(suyo?.certificado).toMatchObject({ medio: medio.mediaId, tipo: 'application/pdf', estado: 'DISPONIBLE' });
    expect((archivo.medios as { id: string; finalidad: string }[]).some((m) => m.id === medio.mediaId && m.finalidad === 'CERTIFICADO_PROFESIONAL')).toBe(true);

    // La supresión: la persona la pide y Administración la resuelve; el certificado se borra (queda el registro).
    const supresion = (await conSesion(app, c.token).post('/api/v1/me/data-rights-requests').send({ type: 'SUPPRESSION', scope: {} }).expect(201)).body.data.requestId as string;
    await adm(app, a.token)
      .post(`/admin/data-rights-requests/${supresion}/resolution`)
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ outcome: 'RESOLVED', response: 'Suprimimos tus datos.', rationale: 'Identidad confirmada por el canal de ayuda (sintético).' })
      .expect(200);
    expect(await prisma.medio.findUniqueOrThrow({ where: { id: medio.mediaId } })).toMatchObject({ estado: 'SUPRIMIDO', motivoDeSupresion: 'SUPRESION_DEL_TITULAR' });
    expect(await prisma.contenidoDeMedio.findUnique({ where: { medioId: medio.mediaId } })).toBeNull();
    await verComoDuenio(c.token, medio.mediaId).expect(404);
    await accesoAdministrativo(pedidoId).expect(404);
    expect((await miPedido(c.token)).request.certificate).toMatchObject({ mediaId: medio.mediaId, contentType: null, deleted: true });
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'SUPRESION', recursoId: medio.mediaId, actorId: a.id } })).toBe(1);
  });

  it('TEST-CTA-INT-05 · un certificado que ningún pedido cita se suprime a las 24 horas; cerrar la cuenta suprime los suyos', async () => {
    // El plazo (acortado a nada para no esperar un día): uno nunca citado se suprime al pedir otra subida.
    const c = await cuentaNueva('plazo');
    const plazo = PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms;
    const viejo = await subirCertificado(c.token, PDF, 'application/pdf');
    let nuevo = { mediaId: '' };
    try {
      PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms = 0;
      nuevo = await subirCertificado(c.token, OTRO_PDF, 'application/pdf');
      expect(await prisma.medio.findUniqueOrThrow({ where: { id: viejo.mediaId } })).toMatchObject({ estado: 'SUPRIMIDO', motivoDeSupresion: 'SIN_PEDIDO_EN_PLAZO' });
      expect(await prisma.contenidoDeMedio.findUnique({ where: { medioId: viejo.mediaId } })).toBeNull();
      expect((await prisma.medio.findUniqueOrThrow({ where: { id: nuevo.mediaId } })).estado).toBe('DISPONIBLE');
    } finally {
      PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms = plazo;
    }
    // Uno citado por un pedido no vence nunca, por más que pase el plazo. Se cita dentro del plazo: el pedido barre antes
    // de validar, y uno ya vencido no se acepta (TEST-CTA-INT-06).
    await pedir(c.token, { certificateMediaId: nuevo.mediaId }).expect(201);
    try {
      PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms = 0;
      await subirCertificado(c.token, PDF, 'application/pdf');
      expect((await prisma.medio.findUniqueOrThrow({ where: { id: nuevo.mediaId } })).estado).toBe('DISPONIBLE');
    } finally {
      PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms = plazo;
    }
    // Con el plazo de verdad, uno de recién no se toca.
    const reciente = await subirCertificado(c.token, OTRO_PDF, 'application/pdf');
    await subirCertificado(c.token, PDF, 'application/pdf');
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: reciente.mediaId } })).estado).toBe('DISPONIBLE');

    // El cierre: el citado y el suelto se suprimen con la cuenta (queda el registro de cada uno).
    const suelto = await subirCertificado(c.token, OTRO_PDF, 'application/pdf');
    await conSesion(app, c.token).post('/api/v1/me/account-closure-requests', claveDeIdempotencia()).send(cuerpoDeCierre()).expect(201);
    for (const id of [nuevo.mediaId, suelto.mediaId]) {
      expect(await prisma.medio.findUniqueOrThrow({ where: { id } })).toMatchObject({ estado: 'SUPRIMIDO', motivoDeSupresion: 'CIERRE_DE_CUENTA' });
      expect(await prisma.contenidoDeMedio.findUnique({ where: { medioId: id } })).toBeNull();
    }
  });

  it('TEST-CTA-INT-06 · el pedido barre antes de validar: un certificado vencido que nadie barrió todavía no se acepta', async () => {
    // Revisión de código de #365: antes, API-SPR-01 validaba el certificado y recién después barría los vencidos.
    const c = await cuentaNueva('vencido');
    const medio = await subirCertificado(c.token, PDF, 'application/pdf');
    const plazo = PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms;
    try {
      // Pasó el plazo (acortado a nada para no esperar un día) y la tarea programada todavía no corrió.
      PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms = 0;
      const r = await pedir(c.token, { certificateMediaId: medio.mediaId }).expect(422);
      expect(r.body.error.details.issues).toEqual([{ code: ISSUE_DEL_CERTIFICADO.INVALIDO, path: 'certificateMediaId' }]);
    } finally {
      PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms = plazo;
    }
    // Sin pedido creado: la cuenta sigue sin pedido y puede mandarlo con otro certificado.
    expect((await miPedido(c.token)).request).toBeNull();
    const otro = await subirCertificado(c.token, OTRO_PDF, 'application/pdf');
    await pedir(c.token, { certificateMediaId: otro.mediaId }).expect(201);
  });

  it('TEST-CTA-INT-07 · después del cierre, la subida de un certificado es 404 y el medio no queda disponible', async () => {
    // Revisión de código de #365: la ruta firmada sigue vigente después del cierre; la subida mira la cuenta con el cerrojo
    // de los certificados tomado y la rechaza, como la foto de perfil.
    const c = await cuentaNueva('cerrada');
    const i = await intencion(c.token, { contentType: 'application/pdf', byteSize: PDF.length }).expect(201);
    await conSesion(app, c.token).post('/api/v1/me/account-closure-requests', claveDeIdempotencia()).send(cuerpoDeCierre()).expect(201);
    await subirBytes(app, i.body.data.uploadPath as string, PDF, 'application/pdf').expect(404);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: i.body.data.mediaId as string } })).estado).toBe('PENDIENTE');
    expect(await prisma.contenidoDeMedio.findUnique({ where: { medioId: i.body.data.mediaId as string } })).toBeNull();
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-MED-02', resultado: 'RECHAZO', motivo: 'CUENTA_CERRADA', recursoId: i.body.data.mediaId as string } })).toBe(1);
  });

  it('TEST-CTA-INT-08 · una subida que llega con el cierre en curso espera al cierre y se rechaza: nunca queda disponible', async () => {
    // El orden lo pone la base, sin pausas: la prueba retiene el cerrojo de los certificados de la cuenta; el cierre queda
    // esperándolo (ya pasó a CERRADA, sin confirmar) y después la subida, detrás. Al soltarlo, el cierre termina primero y
    // la subida encuentra la cuenta cerrada. Sin el cerrojo en la subida, guardaba el certificado mientras el cierre esperaba.
    const c = await cuentaNueva('en-cierre');
    const i = await intencion(c.token, { contentType: 'application/pdf', byteSize: PDF.length }).expect(201);
    const mediaId = i.body.data.mediaId as string;
    let cierre: request.Response | undefined;
    let subida: request.Response | undefined;
    let enCurso: Promise<unknown>[] = [];
    await prisma.$transaction(
      async (tx) => {
        await bloquearCertificados(tx, c.id);
        const pid = await pidDeLaTransaccion(tx);
        const pCierre = conSesion(app, c.token)
          .post('/api/v1/me/account-closure-requests', claveDeIdempotencia())
          .send(cuerpoDeCierre())
          .then((r) => (cierre = r));
        await esperarQueEsperen(prisma, 1, { bloqueadoPor: pid, yaPaso: () => cierre !== undefined, que: 'el cierre, esperando el cerrojo de los certificados' });
        const pSubida = subirBytes(app, i.body.data.uploadPath as string, PDF, 'application/pdf').then((r) => (subida = r));
        await esperarQueEsperen(prisma, 2, { bloqueadoPor: pid, yaPaso: () => subida !== undefined, que: 'el cierre y la subida, esperando el cerrojo' });
        enCurso = [pCierre, pSubida];
      },
      { timeout: 40_000, maxWait: 10_000 },
    );
    await Promise.all(enCurso);
    expect(cierre?.status).toBe(201);
    expect(subida?.status).toBe(404);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: mediaId } })).estado).toBe('PENDIENTE');
    expect(await prisma.contenidoDeMedio.findUnique({ where: { medioId: mediaId } })).toBeNull();
  });
});
