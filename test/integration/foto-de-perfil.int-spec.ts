/**
 * DL-219 (pedido de Dirección del 2026-12-03) · la foto de perfil, contra PostgreSQL real.
 * - **Subir:** por el flujo de los medios (API-MED-01 con PROFILE_PHOTO y API-MED-02): cuadrada, en WebP, sin metadatos.
 * - **Quién la ve:** la persona; el profesional con un vínculo activo (no en pausa ni terminado); la persona, la de su
 *   profesional. Un profesional sin vínculo y un tercero: no viene en la lista y la lectura de una es 404.
 * - **Reemplazar** suprime la anterior (bytes borrados, registro de supresiones); **quitar** también.
 * - **La exportación** dice cuál es la vigente; **el cierre de la cuenta** la suprime, y después del cierre no se sube
 *   ninguna.
 */
import type { INestApplication } from '@nestjs/common';
import { FotoDePerfilResponseSchema, FotosDePerfilResponseSchema, QuitarFotoDePerfilResponseSchema } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import request from 'supertest';
import { adm, administradorListo } from './soporte-administracion';
import { appDePrueba, claveDeIdempotencia, conSesion, cuerpoDeCierre } from './soporte-api';
import { leerContenido, subirBytes, subirImagen } from './soporte-recetas';
import { pausar, prepararAsesorado, prepararProfesional, versionDeVinculo, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba();
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

/** Una foto sintética apaisada (con EXIF de cámara): el servidor la deja cuadrada y sin metadatos. */
const foto = (color: { r: number; g: number; b: number }, ancho = 1200, alto = 900) =>
  sharp({ create: { width: ancho, height: alto, channels: 3, background: color } })
    .jpeg({ quality: 90 })
    .withExif({ IFD0: { Make: 'CamaraSintetica', Model: 'Modelo de prueba' } })
    .toBuffer();

const subirFoto = async (parte: Parte, bytes: Buffer) => (await subirImagen(app, parte, bytes, { contentType: 'image/jpeg', purpose: 'PROFILE_PHOTO', provenance: 'PERSON_PROVIDED' })).mediaId;
const varias = async (lector: Parte, ids: readonly string[]) =>
  FotosDePerfilResponseSchema.parse((await conSesion(app, lector.token).get(`/api/v1/profile-photos?identityIds=${ids.join(',')}`).expect(200)).body).data;
const una = (lector: Parte, id: string) => conSesion(app, lector.token).get(`/api/v1/identities/${id}/profile-photo`);
const quitar = (parte: Parte) => conSesion(app, parte.token).delete('/api/v1/me/profile-photo').set('Idempotency-Key', claveDeIdempotencia()).send({});

describe('API-FPF · la foto de perfil', () => {
  it('se sube por el flujo de los medios: cuadrada, en WebP, sin metadatos, con su miniatura', async () => {
    const ase = await prepararAsesorado(app, 'fpf-subir');
    const mediaId = await subirFoto(ase, await foto({ r: 200, g: 120, b: 40 }));
    const [propia] = await varias(ase, [ase.id]);
    expect(propia).toMatchObject({ identityId: ase.id, mediaId });
    const medio = await leerContenido(app, propia!.medium).expect(200);
    const m = await sharp(medio.body as Buffer).metadata();
    expect([m.format, m.width, m.height, m.exif]).toEqual(['webp', 640, 640, undefined]);
    const mini = await sharp((await leerContenido(app, propia!.thumbnail).expect(200)).body as Buffer).metadata();
    expect([mini.format, mini.width, mini.height]).toEqual(['webp', 256, 256]);
    // La de una sola: la misma foto. La propia también se lee por API-MED-03.
    expect(FotoDePerfilResponseSchema.parse((await una(ase, ase.id).expect(200)).body).data.mediaId).toBe(mediaId);
    await conSesion(app, ase.token).get(`/api/v1/media/${mediaId}/access`).expect(200);
  });

  it('la aporta la persona y no lleva autoría: otra procedencia o una autoría, 422', async () => {
    const ase = await prepararAsesorado(app, 'fpf-procedencia');
    const pedir = (cuerpo: object) => conSesion(app, ase.token).post('/api/v1/me/media/upload-intents').send({ purpose: 'PROFILE_PHOTO', contentType: 'image/jpeg', byteSize: 1000, ...cuerpo });
    expect((await pedir({ provenance: 'AI_GENERATED', authorship: null }).expect(422)).body.error.details.issues).toEqual([{ code: 'PROFILE_PHOTO_IS_PERSON_PROVIDED', path: 'provenance' }]);
    expect((await pedir({ provenance: 'PERSON_PROVIDED', authorship: 'Yo' }).expect(422)).body.error.details.issues).toEqual([{ code: 'PROFILE_PHOTO_WITHOUT_AUTHORSHIP', path: 'authorship' }]);
  });

  it('la ven el profesional con un vínculo activo y la persona la de su profesional; un profesional sin vínculo y un tercero, no (404)', async () => {
    const pro = await prepararProfesional(app, 'fpf-ver', ['NUTRICION']);
    const ajeno = await prepararProfesional(app, 'fpf-ajeno', ['NUTRICION']);
    const ase = await prepararAsesorado(app, 'fpf-ver', { a3: true });
    const tercero = await prepararAsesorado(app, 'fpf-tercero');
    const { vinculoId } = await vinculoCompleto(app, pro, ase, 'NUTRICION');
    const fotoDeLaPersona = await subirFoto(ase, await foto({ r: 30, g: 90, b: 200 }));
    const fotoDelPro = await subirFoto(pro, await foto({ r: 10, g: 160, b: 90 }));

    // El profesional vinculado ve la de la persona; la persona, la de su profesional. En una sola lectura, cada uno la suya también.
    expect((await varias(pro, [ase.id, pro.id, tercero.id])).map((f) => [f.identityId, f.mediaId])).toEqual(
      [[ase.id, fotoDeLaPersona], [pro.id, fotoDelPro]].sort((a, b) => a[0]!.localeCompare(b[0]!)),
    );
    expect((await varias(ase, [pro.id])).map((f) => f.mediaId)).toEqual([fotoDelPro]);
    const vista = FotoDePerfilResponseSchema.parse((await una(pro, ase.id).expect(200)).body).data;
    await leerContenido(app, vista.thumbnail).expect(200);
    await conSesion(app, pro.token).get(`/api/v1/media/${fotoDeLaPersona}/access`).expect(200);

    // Un profesional sin vínculo y un tercero: la lista no la trae, la de una es 404 (como sin foto) y MED-03, 404.
    expect(await varias(ajeno, [ase.id, pro.id])).toEqual([]);
    expect(await varias(tercero, [ase.id, pro.id])).toEqual([]);
    expect((await una(ajeno, ase.id).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    expect((await una(tercero, pro.id).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    await una(tercero, tercero.id).expect(404);
    await conSesion(app, ajeno.token).get(`/api/v1/media/${fotoDeLaPersona}/access`).expect(404);

    // Cada foto servida queda en la auditoría, con su dueño como sujeto.
    const auditadas = await prisma.registroDeAuditoria.findMany({ where: { operacion: 'API-FPF-01', actorId: pro.id, resultado: 'EXITO' } });
    expect(auditadas.map((a) => a.sujetoId).sort()).toEqual([ase.id, pro.id].sort());

    // En pausa ya no la ve.
    await pausar(app, ase.token, vinculoId, await versionDeVinculo(app, ase.token, vinculoId)).expect(200);
    expect(await varias(pro, [ase.id])).toEqual([]);
    await una(pro, ase.id).expect(404);
    expect(await varias(ase, [pro.id])).toEqual([]);
  });

  it('reemplazarla suprime la anterior; quitarla, también, y vuelve a no haber foto', async () => {
    const ase = await prepararAsesorado(app, 'fpf-reemplazo');
    const primera = await subirFoto(ase, await foto({ r: 250, g: 0, b: 0 }));
    const ruta = (await varias(ase, [ase.id]))[0]!.thumbnail;
    const segunda = await subirFoto(ase, await foto({ r: 0, g: 0, b: 250 }, 800, 1200));
    expect((await varias(ase, [ase.id])).map((f) => f.mediaId)).toEqual([segunda]);
    const anterior = await prisma.medio.findUniqueOrThrow({ where: { id: primera } });
    expect([anterior.estado, anterior.motivoDeSupresion]).toEqual(['SUPRIMIDO', 'REEMPLAZADA']);
    expect(await prisma.contenidoDeMedio.count({ where: { medioId: primera } })).toBe(0);
    expect(await prisma.varianteGuardadaDeMedio.count({ where: { medioId: primera } })).toBe(0);
    // La ruta de la anterior, aun firmada, ya no sirve.
    await leerContenido(app, ruta).expect(404);

    const quitada = QuitarFotoDePerfilResponseSchema.parse((await quitar(ase).expect(200)).body).data;
    expect(quitada.removedMediaId).toBe(segunda);
    expect(await varias(ase, [ase.id])).toEqual([]);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: segunda } })).motivoDeSupresion).toBe('PEDIDO_DEL_TITULAR');
    expect(await prisma.registroDeSupresion.count({ where: { sujetoId: ase.id, categoria: 'FOTO_DE_PERFIL' } })).toBe(2);
    // Quitar sin foto responde lo mismo, sin nada que suprimir.
    expect((await quitar(ase).expect(200)).body.data.removedMediaId).toBeNull();
    // La base no deja dos disponibles a la vez, aunque el código se equivoque.
    const tercera = await subirFoto(ase, await foto({ r: 0, g: 200, b: 0 }));
    const pendiente = await prisma.medio.create({
      data: { propietarioId: ase.id, finalidad: 'FOTO_DE_PERFIL', procedenciaDeImagen: 'APORTADA_POR_LA_PERSONA', tipoDeclarado: 'image/jpeg', bytesDeclarados: 10, procedencia: { fuente: 'PRUEBA' } },
    });
    const t = await prisma.medio.findUniqueOrThrow({ where: { id: tercera } });
    const guardado = {
      tipoOriginal: t.tipoOriginal, bytesOriginales: t.bytesOriginales, anchoOriginal: t.anchoOriginal, altoOriginal: t.altoOriginal, sha256Original: t.sha256Original,
      tipoProcesado: t.tipoProcesado, bytesProcesados: t.bytesProcesados, anchoProcesado: t.anchoProcesado, altoProcesado: t.altoProcesado, sha256Procesado: t.sha256Procesado,
    };
    await expect(prisma.medio.update({ where: { id: pendiente.id }, data: { estado: 'DISPONIBLE', momentoDeSubida: new Date(), ...guardado } })).rejects.toThrow(/Unique constraint failed on the fields: \(`propietario_id`\)/);
    expect((await varias(ase, [ase.id])).map((f) => f.mediaId)).toEqual([tercera]);
  });

  it('Administración ve la de un profesional, no la de una persona que no es ni pidió ser profesional; sin segundo factor, no', async () => {
    const admin = await administradorListo(app, prisma, `fpf-${randomUUID().slice(0, 6)}`);
    const pro = await prepararProfesional(app, 'fpf-admin', ['ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'fpf-admin');
    const delPro = await subirFoto(pro, await foto({ r: 90, g: 90, b: 160 }));
    await subirFoto(ase, await foto({ r: 160, g: 90, b: 90 }));
    const r = await adm(app, admin.token).get(`/admin/profile-photos?identityIds=${pro.id},${ase.id}`).expect(200);
    expect(FotosDePerfilResponseSchema.parse(r.body).data.map((f) => f.mediaId)).toEqual([delPro]);
    await adm(app).get(`/admin/profile-photos?identityIds=${pro.id}`).expect(401);
    // La sesión común no abre la de Administración.
    await conSesion(app, pro.token).get(`/api/v1/admin/profile-photos?identityIds=${pro.id}`).expect(403);
  });

  it('valida la lectura de varias: sin identidades, con una que no es un identificador o con más de 100, 400', async () => {
    const ase = await prepararAsesorado(app, 'fpf-validar');
    await conSesion(app, ase.token).get('/api/v1/profile-photos').expect(400);
    await conSesion(app, ase.token).get('/api/v1/profile-photos?identityIds=no-es-un-id').expect(400);
    const muchas = Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    await conSesion(app, ase.token).get(`/api/v1/profile-photos?identityIds=${muchas.join(',')}`).expect(400);
    await conSesion(app, ase.token).get(`/api/v1/profile-photos?identityIds=${ase.id}&otro=1`).expect(400);
    await request(app.getHttpServer()).get(`/api/v1/profile-photos?identityIds=${ase.id}`).expect(401);
  });

  it('la exportación dice cuál es la vigente; el cierre de la cuenta la suprime', async () => {
    const ase = await prepararAsesorado(app, 'fpf-exportar');
    const mediaId = await subirFoto(ase, await foto({ r: 120, g: 120, b: 120 }));
    const pedida = await conSesion(app, ase.token).post('/api/v1/me/exports').send({ scope: { domains: ['NUTRITION'], period: null } }).expect(201);
    const ruta = (await conSesion(app, ase.token).get(`/api/v1/me/exports/${pedida.body.data.exportId}`).expect(200)).body.data.download.path as string;
    const archivo = JSON.parse((await request(app.getHttpServer()).get(`/api/v1${ruta}`).expect(200)).text);
    expect(archivo.fotoDePerfil).toMatchObject({ medio: mediaId, tipo: 'image/webp', ancho: 640, alto: 640 });
    expect(archivo.medios.map((m: { id: string; finalidad: string }) => [m.id, m.finalidad])).toContainEqual([mediaId, 'FOTO_DE_PERFIL']);

    await conSesion(app, ase.token).post('/api/v1/me/account-closure-requests').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeCierre()).expect(201);
    const medio = await prisma.medio.findUniqueOrThrow({ where: { id: mediaId } });
    expect([medio.estado, medio.motivoDeSupresion]).toEqual(['SUPRIMIDO', 'CIERRE_DE_CUENTA']);
    expect(await prisma.contenidoDeMedio.count({ where: { medioId: mediaId } })).toBe(0);
  });

  it('una cuenta cerrada no sube una foto: la subida que llega después del cierre es 404 y el medio no queda disponible', async () => {
    // Revisión de código de #363: la ruta firmada sigue vigente después del cierre, pero la subida mira la cuenta con el
    // cerrojo de la foto tomado (el mismo que toma el cierre) y la rechaza.
    const ase = await prepararAsesorado(app, 'fpf-cerrada');
    const bytes = await foto({ r: 60, g: 60, b: 160 });
    const intencion = await conSesion(app, ase.token)
      .post('/api/v1/me/media/upload-intents')
      .send({ purpose: 'PROFILE_PHOTO', contentType: 'image/jpeg', byteSize: bytes.length, provenance: 'PERSON_PROVIDED', authorship: null })
      .expect(201);
    await conSesion(app, ase.token).post('/api/v1/me/account-closure-requests').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeCierre()).expect(201);
    const mediaId = intencion.body.data.mediaId as string;
    expect((await subirBytes(app, intencion.body.data.uploadPath as string, bytes, 'image/jpeg').expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: mediaId } })).estado).toBe('PENDIENTE');
    expect(await prisma.contenidoDeMedio.count({ where: { medioId: mediaId } })).toBe(0);
    // El rechazo queda en la auditoría con su motivo.
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-MED-02', resultado: 'RECHAZO', motivo: 'CUENTA_CERRADA', recursoId: mediaId } })).toBe(1);
  });
});
