/**
 * DL-235 (ratificada por Dirección el 2026-12-10; la función, aprobada el 2026-12-07) · las fotos de chequeo, contra PostgreSQL real.
 * - **Apagada** (`BE_FOTOS_DE_CHEQUEO` sin valor): nada nuevo se ve (FCH, la finalidad nueva y el permiso en CMP).
 * - **El permiso va aparte:** una cosa propia en API-CMP-01, por profesional, nunca preseleccionada (tampoco al aceptar el
 *   vínculo), y solo a un cliente que declara `check-in-photos-1`.
 * - **Un profesional sin el permiso no recibe nada** (404, con la denegación registrada); con el permiso, compara y cada
 *   lectura queda en la auditoría.
 * - **Retirar corta en el acto**; **borrar borra el archivo** (los bytes, la miniatura) y la foto queda «retirada».
 * - **La ruta firmada vence** a los 15 minutos; **los avisos no llevan fotos** (ni una novedad nueva).
 * - **Cerrar la cuenta** borra las fotos y retira el permiso.
 * Fotos sintéticas: rectángulos de un color, generados acá. Ninguna foto de una persona real.
 */
import type { INestApplication } from '@nestjs/common';
import {
  CAPACIDAD_FOTOS_DE_CHEQUEO,
  LIMITES_DE_FOTOS_DE_CHEQUEO,
  ChequeoGuardadoResponseSchema,
  ChequeosDeLaPersonaResponseSchema,
  FotosParaElProfesionalResponseSchema,
  LoQueSePuedeCompartirResponseSchema,
  MisFotosDeChequeoResponseSchema,
  VERSION_VIGENTE,
  type PoseDeChequeo,
} from '@be/domain';
import { PrismaClient, type Prisma } from '@prisma/client';
import sharp from 'sharp';
import { suprimirMediosSueltos } from '../../apps/api/src/fotos-de-chequeo/persistencia';
import { ALMACEN_DE_MEDIOS, type AlmacenDeMedios } from '../../apps/api/src/medios/almacen-de-medios';
import { RutasFirmadas } from '../../apps/api/src/medios/rutas-firmadas';
import { PrismaService } from '../../apps/api/src/prisma/prisma.service';
import { appDePrueba, claveDeIdempotencia, conSesion, cuerpoDeCierre } from './soporte-api';
import { leerContenido, subirBytes } from './soporte-recetas';
import { esperarQueEsperen, pidDeLaTransaccion } from './soporte-concurrencia';
import { finalizar, pausar, prepararAsesorado, prepararProfesional, versionDeVinculo, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba({ fotosDeChequeo: { activas: true, profesionales: null } });
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const CAPACIDAD = { 'X-BE-Capabilities': CAPACIDAD_FOTOS_DE_CHEQUEO };

/** Una foto sintética: un rectángulo de un color, vertical, en JPEG con EXIF de cámara (el servidor lo saca). */
const foto = (r: number, g: number, b: number) =>
  sharp({ create: { width: 600, height: 900, channels: 3, background: { r, g, b } } })
    .jpeg({ quality: 85 })
    .withExif({ IFD0: { Make: 'CamaraSintetica' } })
    .toBuffer();

async function subirFotoDeChequeo(en: INestApplication, parte: Parte, bytes: Buffer): Promise<string> {
  const intencion = await conSesion(en, parte.token)
    .post('/api/v1/me/media/upload-intents')
    .send({ purpose: 'CHECK_IN_PHOTO', contentType: 'image/jpeg', byteSize: bytes.length, provenance: 'PERSON_PROVIDED', authorship: null })
    .expect(201);
  const subida = await subirBytes(en, intencion.body.data.uploadPath as string, bytes, 'image/jpeg').expect(200);
  expect(subida.body.data).toMatchObject({ purpose: 'CHECK_IN_PHOTO', status: 'AVAILABLE', contentType: 'image/webp' });
  return subida.body.data.mediaId as string;
}

const hoy = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const haceDias = (n: number): string => new Date(Date.parse(`${hoy()}T12:00:00.000Z`) - n * 86_400_000).toISOString().slice(0, 10);

async function chequeo(parte: Parte, takenOn: string, poses: readonly PoseDeChequeo[]) {
  const photos = [];
  for (const [i, pose] of poses.entries()) photos.push({ pose, mediaId: await subirFotoDeChequeo(app, parte, await foto(40 + i * 60, 120, 200 - i * 50)) });
  const r = await conSesion(app, parte.token).post('/api/v1/me/check-in-photos').send({ takenOn, photos }).expect(201);
  return ChequeoGuardadoResponseSchema.parse(r.body).data.checkIn;
}

const propuesta = async (parte: Parte, conCapacidad = true, relationshipId?: string) => {
  const ruta = `/api/v1/me/sharing-proposal${relationshipId ? `?relationshipId=${relationshipId}` : ''}`;
  const pedido = conSesion(app, parte.token).get(ruta);
  return LoQueSePuedeCompartirResponseSchema.parse((await (conCapacidad ? pedido.set(CAPACIDAD) : pedido).expect(200)).body).data;
};

async function compartirFotos(ase: Parte, pro: Parte) {
  const p = await propuesta(ase);
  const cosa = p.items.find((i) => i.key === `CHECK_IN_PHOTOS:${pro.id}`);
  expect(cosa).toMatchObject({ kind: 'CHECK_IN_PHOTOS', offered: true, preselected: false });
  await conSesion(app, ase.token)
    .post('/api/v1/me/sharing-choices')
    .set(CAPACIDAD)
    .send({ relationshipId: null, expectedVersion: p.version, acceptedTextIds: [cosa!.textId], choices: [cosa!.key] })
    .expect(200);
}

const retirarFotos = (ase: Parte, pro: Parte) => conSesion(app, ase.token).post('/api/v1/me/sharing-choices/withdrawal').send({ key: `CHECK_IN_PHOTOS:${pro.id}` });
const deLaPersona = (pro: Parte, ase: Parte) => conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/check-in-photos`);
const paraMirar = (pro: Parte, ase: Parte, ids: readonly string[]) => conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/check-in-photos/access?photoIds=${ids.join(',')}`);
const borrarFoto = (ase: Parte, chequeoId: string, fotoId: string) => conSesion(app, ase.token).delete(`/api/v1/me/check-in-photos/${chequeoId}/photos/${fotoId}`).set('Idempotency-Key', claveDeIdempotencia());
/** API-FCH-07: la foto que mira el profesional, con su sesión (revisión del PR 381: la ruta no es al portador). */
const verFoto = (pro: Parte | null, ruta: string) => (pro ? leerContenido(app, ruta).set('Authorization', `Bearer ${pro.token}`) : leerContenido(app, ruta));
const borrarChequeo = (ase: Parte, chequeoId: string) => conSesion(app, ase.token).delete(`/api/v1/me/check-in-photos/${chequeoId}`).set('Idempotency-Key', claveDeIdempotencia());

/** Una persona con A3, un profesional de Antropometría con su vínculo y su B2, y un chequeo de dos fechas. */
async function escenario(etiqueta: string) {
  const pro = await prepararProfesional(app, `fch-${etiqueta}`, ['ANTROPOMETRIA']);
  const ase = await prepararAsesorado(app, `fch-${etiqueta}`, { a3: true });
  const { vinculoId } = await vinculoCompleto(app, pro, ase, 'ANTROPOMETRIA');
  const antes = await chequeo(ase, haceDias(28), ['FRONT', 'SIDE']);
  const despues = await chequeo(ase, hoy(), ['FRONT', 'SIDE', 'BACK']);
  return { pro, ase, vinculoId, antes, despues };
}

describe('DL-235 · las fotos de chequeo', () => {
  it('apagada: la familia FCH es 404, la finalidad nueva no existe y el permiso no se lista (nada nuevo se ve)', async () => {
    const apagada = await appDePrueba();
    try {
      const pro = await prepararProfesional(apagada, 'fch-apagada', ['ANTROPOMETRIA']);
      const ase = await prepararAsesorado(apagada, 'fch-apagada', { a3: true });
      await vinculoCompleto(apagada, pro, ase, 'ANTROPOMETRIA');
      expect((await conSesion(apagada, ase.token).get('/api/v1/me/check-in-photos').expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
      await conSesion(apagada, ase.token).post('/api/v1/me/check-in-photos').send({ takenOn: hoy(), photos: [] }).expect(404);
      await conSesion(apagada, pro.token).get(`/api/v1/advisees/${ase.id}/check-in-photos`).expect(404);
      const intencion = await conSesion(apagada, ase.token)
        .post('/api/v1/me/media/upload-intents')
        .send({ purpose: 'CHECK_IN_PHOTO', contentType: 'image/jpeg', byteSize: 1000, provenance: 'PERSON_PROVIDED', authorship: null })
        .expect(400);
      expect(intencion.body.error.details.issues).toEqual([{ code: 'INVALID_VALUE', path: 'purpose' }]);
      const p = LoQueSePuedeCompartirResponseSchema.parse((await conSesion(apagada, ase.token).get('/api/v1/me/sharing-proposal').set(CAPACIDAD).expect(200)).body).data;
      expect(p.items.some((i) => i.kind === 'CHECK_IN_PHOTOS')).toBe(false);
      // La misma versión con la capacidad y sin ella: la APK vieja y la nueva ven lo mismo.
      const sin = LoQueSePuedeCompartirResponseSchema.parse((await conSesion(apagada, ase.token).get('/api/v1/me/sharing-proposal').expect(200)).body).data;
      expect(sin.version).toBe(p.version);
    } finally {
      await apagada.close();
    }
  });

  it('el permiso de las fotos va aparte, por profesional, y NUNCA viene marcado: ni en la pantalla al aceptar ni en «Aceptar y compartir»', async () => {
    const pro = await prepararProfesional(app, 'fch-aparte', ['ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'fch-aparte', { a3: true });
    const { vinculoId } = await vinculoCompleto(app, pro, ase, 'ANTROPOMETRIA');
    // Sin la capacidad (la APK anterior): no se lista.
    expect((await propuesta(ase, false)).items.some((i) => i.kind === 'CHECK_IN_PHOTOS')).toBe(false);
    // Con la capacidad: una cosa propia, con su texto propio (pendiente de validación jurídica), ofrecida y sin marcar.
    for (const p of [await propuesta(ase), await propuesta(ase, true, vinculoId)]) {
      const fotos = p.items.filter((i) => i.kind === 'CHECK_IN_PHOTOS');
      expect(fotos.map((i) => [i.key, i.offered, i.preselected, i.given])).toEqual([[`CHECK_IN_PHOTOS:${pro.id}`, true, false, false]]);
      const texto = p.texts.find((t) => t.id === fotos[0]!.textId)!;
      expect(texto).toMatchObject({ kind: 'CHECK_IN_PHOTOS', id: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.id, textHash: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.hash, approval: 'PENDING_APPROVAL' });
    }
    // «Aceptar y compartir» con todo lo que viene marcado no da las fotos.
    const p = await propuesta(ase, true, vinculoId);
    const marcadas = p.items.filter((i) => i.offered && i.preselected);
    if (marcadas.length > 0) {
      await conSesion(app, ase.token)
        .post('/api/v1/me/sharing-choices')
        .set(CAPACIDAD)
        .send({ relationshipId: vinculoId, expectedVersion: p.version, acceptedTextIds: [...new Set(marcadas.map((i) => i.textId))], choices: marcadas.map((i) => i.key) })
        .expect(200);
    }
    expect(await prisma.autorizacionDeFotosDeChequeo.count({ where: { asesoradoId: ase.id } })).toBe(0);
    await chequeo(ase, hoy(), ['FRONT']);
    await deLaPersona(pro, ase).expect(404);
    // Sin su texto aceptado no se da; con su texto, sí.
    const ahora = await propuesta(ase);
    const cosa = ahora.items.find((i) => i.kind === 'CHECK_IN_PHOTOS')!;
    await conSesion(app, ase.token).post('/api/v1/me/sharing-choices').set(CAPACIDAD).send({ relationshipId: null, expectedVersion: ahora.version, acceptedTextIds: [], choices: [cosa.key] }).expect(422);
    await compartirFotos(ase, pro);
    const [permiso] = await prisma.autorizacionDeFotosDeChequeo.findMany({ where: { asesoradoId: ase.id } });
    expect(permiso).toMatchObject({ profesionalId: pro.id, version: 1, estado: 'ACTIVA', versionDeTextoId: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.id, hashDelTexto: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.hash });
    // El permiso es de solo agregar: la base no deja cambiarlo ni borrarlo.
    await expect(prisma.autorizacionDeFotosDeChequeo.update({ where: { id: permiso!.id }, data: { estado: 'RETIRADA' } })).rejects.toThrow();
    await expect(prisma.autorizacionDeFotosDeChequeo.delete({ where: { id: permiso!.id } })).rejects.toThrow();
  });

  it('la persona guarda chequeos por fecha, una foto por pose, y los ve con rutas firmadas privadas (WebP sin metadatos, sin caché); la lectura queda auditada', async () => {
    const ase = await prepararAsesorado(app, 'fch-propio', { a3: true });
    const otra = await prepararAsesorado(app, 'fch-otra', { a3: true });
    const guardado = await chequeo(ase, haceDias(3), ['BACK', 'FRONT', 'SIDE']);
    expect(guardado.photos.map((f) => f.pose)).toEqual(['FRONT', 'SIDE', 'BACK']);
    const mio = MisFotosDeChequeoResponseSchema.parse((await conSesion(app, ase.token).get('/api/v1/me/check-in-photos').expect(200)).body).data;
    expect(mio.checkIns.map((c) => [c.checkInId, c.takenOn])).toEqual([[guardado.checkInId, haceDias(3)]]);
    expect(mio.sharedWith).toEqual([]);
    const miniatura = await leerContenido(app, mio.checkIns[0]!.photos[0]!.thumbnail).expect(200);
    expect(miniatura.headers['cache-control']).not.toMatch(/public|max-age/);
    const m = await sharp(miniatura.body as Buffer).metadata();
    expect([m.format, m.exif]).toEqual(['webp', undefined]);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-FCH-01', actorId: ase.id, motivo: 'RUTAS_FIRMADAS' } })).toBe(1);
    // La foto la ve su titular por API-MED-03; nadie más.
    await conSesion(app, ase.token).get(`/api/v1/media/${guardado.photos[0]!.mediaId}/access`).expect(200);
    await conSesion(app, otra.token).get(`/api/v1/media/${guardado.photos[0]!.mediaId}/access`).expect(404);
    // Lo que pide un chequeo: una pose una sola vez, una fecha de hoy hacia atrás y fotos propias sin usar.
    const suelta = await subirFotoDeChequeo(app, ase, await foto(10, 10, 10));
    const ajena = await subirFotoDeChequeo(app, otra, await foto(20, 20, 20));
    const guardar = (cuerpo: object) => conSesion(app, ase.token).post('/api/v1/me/check-in-photos').send(cuerpo);
    expect((await guardar({ takenOn: hoy(), photos: [{ pose: 'FRONT', mediaId: suelta }, { pose: 'FRONT', mediaId: suelta }] }).expect(422)).body.error.details.issues).toEqual([
      { code: 'CHECK_IN_POSE_REPEATED', path: 'photos[1].pose' },
      { code: 'MEDIA_REFERENCE_REPEATED', path: 'photos[1].mediaId' },
    ]);
    expect((await guardar({ takenOn: '2099-01-01', photos: [{ pose: 'FRONT', mediaId: suelta }] }).expect(422)).body.error.details.issues).toEqual([{ code: 'CHECK_IN_DATE_IN_THE_FUTURE', path: 'takenOn' }]);
    expect((await guardar({ takenOn: hoy(), photos: [{ pose: 'FRONT', mediaId: ajena }] }).expect(422)).body.error.details.issues).toEqual([{ code: 'MEDIA_REFERENCE_INVALID', path: 'photos[0].mediaId' }]);
    expect((await guardar({ takenOn: hoy(), photos: [{ pose: 'FRONT', mediaId: guardado.photos[0]!.mediaId }] }).expect(422)).body.error.details.issues).toEqual([{ code: 'MEDIA_REFERENCE_INVALID', path: 'photos[0].mediaId' }]);
    // Sin el A3, no las ve ni sube otra.
    const sinA3 = await prepararAsesorado(app, 'fch-sin-a3');
    await conSesion(app, sinA3.token).get('/api/v1/me/check-in-photos').expect(403);
    await conSesion(app, sinA3.token).post('/api/v1/me/media/upload-intents').send({ purpose: 'CHECK_IN_PHOTO', contentType: 'image/jpeg', byteSize: 1000, provenance: 'PERSON_PROVIDED', authorship: null }).expect(403);
  });

  it('un profesional sin el permiso no recibe nada: ni la lista ni una foto, y la denegación queda registrada; uno sin vínculo, tampoco', async () => {
    const { pro, ase, despues, vinculoId } = await escenario('sin-permiso');
    const ajeno = await prepararProfesional(app, 'fch-ajeno', ['ANTROPOMETRIA']);
    expect((await deLaPersona(pro, ase).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    await paraMirar(pro, ase, [despues.photos[0]!.photoId]).expect(404);
    await conSesion(app, pro.token).get(`/api/v1/media/${despues.photos[0]!.mediaId}/access`).expect(404);
    const denegada = await prisma.decisionDeAcceso.findFirst({ where: { operacion: 'API-FCH-05', actorId: pro.id, sujetoId: ase.id, resultado: 'DENEGADA' } });
    expect(denegada?.dimensionesDesfavorables).toEqual(['CONSENTIMIENTO']);
    // Con el permiso dado a `pro`, un profesional sin vínculo sigue sin nada.
    await compartirFotos(ase, pro);
    await conSesion(app, ajeno.token).get(`/api/v1/advisees/${ase.id}/check-in-photos`).expect(404);
    await conSesion(app, ajeno.token).get(`/api/v1/advisees/${ase.id}/check-in-photos/access?photoIds=${despues.photos[0]!.photoId}`).expect(404);
    // En pausa, el que tiene el permiso tampoco (el PDP de siempre).
    await pausar(app, ase.token, vinculoId, await versionDeVinculo(app, ase.token, vinculoId)).expect(200);
    await deLaPersona(pro, ase).expect(404);
  });

  it('con el permiso, el profesional compara: las fechas y las poses, y las fotos que mira con rutas firmadas; cada lectura queda auditada', async () => {
    const { pro, ase, antes, despues } = await escenario('compara');
    await compartirFotos(ase, pro);
    const lista = ChequeosDeLaPersonaResponseSchema.parse((await deLaPersona(pro, ase).expect(200)).body).data;
    expect(lista.checkIns.map((c) => [c.checkInId, c.photos.map((f) => f.pose)])).toEqual([
      [antes.checkInId, ['FRONT', 'SIDE']],
      [despues.checkInId, ['FRONT', 'SIDE', 'BACK']],
    ]);
    const ids = [antes.photos[0]!.photoId, despues.photos[0]!.photoId];
    const vistas = FotosParaElProfesionalResponseSchema.parse((await paraMirar(pro, ase, ids).expect(200)).body).data;
    expect(vistas.photos.map((f) => [f.photoId, f.status])).toEqual(ids.map((id) => [id, 'AVAILABLE']));
    const primera = vistas.photos[0]!;
    if (primera.status !== 'AVAILABLE') throw new Error('disponible');
    const bytes = await verFoto(pro, primera.image).expect(200);
    expect(bytes.headers['cache-control']).toBe('no-store');
    expect(bytes.headers['content-type']).toBe('image/webp');
    // Revisión del PR 381: la ruta no es al portador. Sin sesión, 401; con la de otro profesional, el 404 de lo inexistente.
    await verFoto(null, primera.image).expect(401);
    const otro = await prepararProfesional(app, 'fch-compara-otro', ['ANTROPOMETRIA']);
    await verFoto(otro, primera.image).expect(404);
    // Opaca: no lleva en claro ni la foto ni el medio.
    expect(primera.image).not.toContain(primera.photoId);
    expect(primera.image).not.toContain(antes.photos[0]!.mediaId);
    // Cada entrega queda en la auditoría.
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-FCH-07', resultado: 'EXITO', actorId: pro.id, sujetoId: ase.id, recursoTipo: 'FotoDeChequeo', recursoId: primera.photoId } })).toBe(1);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-FCH-06', actorId: pro.id, sujetoId: ase.id, recursoTipo: 'FotoDeChequeo' } })).toBe(2);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-FCH-05', actorId: pro.id, sujetoId: ase.id, resultado: 'EXITO' } })).toBe(1);
    // La persona sabe con quién las comparte.
    const mio = MisFotosDeChequeoResponseSchema.parse((await conSesion(app, ase.token).get('/api/v1/me/check-in-photos').expect(200)).body).data;
    expect(mio.sharedWith.map((s) => s.professional.identityId)).toEqual([pro.id]);
  });

  it('retirar el permiso corta en el acto: la lista y las fotos pasan a 404, y vuelve a ofrecerse sin marcar', async () => {
    const { pro, ase, despues } = await escenario('retiro');
    await compartirFotos(ase, pro);
    await deLaPersona(pro, ase).expect(200);
    const r = await retirarFotos(ase, pro).expect(200);
    expect(r.body.data).toMatchObject({ key: `CHECK_IN_PHOTOS:${pro.id}`, withdrawn: true });
    await deLaPersona(pro, ase).expect(404);
    await paraMirar(pro, ase, [despues.photos[0]!.photoId]).expect(404);
    // Retirar dos veces no escribe dos veces.
    expect((await retirarFotos(ase, pro).expect(200)).body.data.withdrawn).toBe(false);
    expect((await prisma.autorizacionDeFotosDeChequeo.findMany({ where: { asesoradoId: ase.id }, orderBy: { version: 'asc' } })).map((f) => f.estado)).toEqual(['ACTIVA', 'RETIRADA']);
    const cosa = (await propuesta(ase)).items.find((i) => i.kind === 'CHECK_IN_PHOTOS')!;
    expect([cosa.given, cosa.offered, cosa.preselected]).toEqual([false, true, false]);
  });

  it('borrar una foto borra el archivo de verdad (y su miniatura); su ruta deja de servir y queda como «foto retirada»; borrar el chequeo, todas', async () => {
    const { pro, ase, despues } = await escenario('borrar');
    await compartirFotos(ase, pro);
    const [frente, perfil, espalda] = despues.photos;
    const ruta = FotosParaElProfesionalResponseSchema.parse((await paraMirar(pro, ase, [frente!.photoId]).expect(200)).body).data.photos[0]!;
    if (ruta.status !== 'AVAILABLE') throw new Error('disponible');
    const borrada = await borrarFoto(ase, despues.checkInId, frente!.photoId).expect(200);
    expect(borrada.body.data).toMatchObject({ photoId: frente!.photoId, checkInDeleted: false });
    const medio = await prisma.medio.findUniqueOrThrow({ where: { id: frente!.mediaId } });
    expect([medio.estado, medio.motivoDeSupresion]).toEqual(['SUPRIMIDO', 'PEDIDO_DEL_TITULAR']);
    expect(await prisma.contenidoDeMedio.count({ where: { medioId: frente!.mediaId } })).toBe(0);
    expect(await prisma.varianteGuardadaDeMedio.count({ where: { medioId: frente!.mediaId } })).toBe(0);
    await verFoto(pro, ruta.image).expect(404);
    await verFoto(pro, ruta.thumbnail).expect(404);
    // La revisión que la citó: «foto retirada», sin ningún dato; las demás, disponibles.
    const ahora = FotosParaElProfesionalResponseSchema.parse((await paraMirar(pro, ase, [frente!.photoId, perfil!.photoId]).expect(200)).body).data.photos;
    expect(ahora.map((f) => [f.photoId, f.status])).toEqual([
      [frente!.photoId, 'WITHDRAWN'],
      [perfil!.photoId, 'AVAILABLE'],
    ]);
    expect(Object.keys(ahora[0]!).sort()).toEqual(['photoId', 'status']);
    // La fila de la foto queda, con su momento: no se elimina.
    await expect(prisma.fotoDeChequeo.delete({ where: { id: frente!.photoId } })).rejects.toThrow();
    // Borrar dos veces responde lo mismo.
    expect((await borrarFoto(ase, despues.checkInId, frente!.photoId).expect(200)).body.data.photoId).toBe(frente!.photoId);
    // El chequeo entero: las dos que quedaban, y deja de listarse.
    const chequeoBorrado = await borrarChequeo(ase, despues.checkInId).expect(200);
    expect(chequeoBorrado.body.data.deletedPhotos).toBe(2);
    for (const f of [perfil!, espalda!]) expect(await prisma.contenidoDeMedio.count({ where: { medioId: f.mediaId } })).toBe(0);
    expect((await borrarChequeo(ase, despues.checkInId).expect(200)).body.data.deletedPhotos).toBe(0);
    const mio = MisFotosDeChequeoResponseSchema.parse((await conSesion(app, ase.token).get('/api/v1/me/check-in-photos').expect(200)).body).data;
    expect(mio.checkIns.some((c) => c.checkInId === despues.checkInId)).toBe(false);
    expect(await prisma.registroDeSupresion.count({ where: { sujetoId: ase.id, categoria: 'FotoDeChequeo' } })).toBe(3);
    // Un chequeo ajeno: el mismo 404 que uno inexistente.
    const otra = await prepararAsesorado(app, 'fch-borrar-otra', { a3: true });
    await borrarChequeo(otra, despues.checkInId).expect(404);
  });

  it('la ruta firmada de una foto vence a los 15 minutos', async () => {
    const { pro, ase, despues } = await escenario('vence');
    await compartirFotos(ase, pro);
    const f = FotosParaElProfesionalResponseSchema.parse((await paraMirar(pro, ase, [despues.photos[0]!.photoId]).expect(200)).body).data.photos[0]!;
    if (f.status !== 'AVAILABLE') throw new Error('disponible');
    await verFoto(pro, f.image).expect(200);
    const rutas = app.get(RutasFirmadas);
    const antes = rutas.ahora;
    try {
      rutas.ahora = () => Date.now() + 14 * 60 * 1000;
      await verFoto(pro, f.image).expect(200);
      rutas.ahora = () => Date.now() + 16 * 60 * 1000;
      await verFoto(pro, f.image).expect(404);
      await verFoto(pro, f.thumbnail).expect(404);
    } finally {
      rutas.ahora = antes;
    }
  });

  it('los avisos no llevan fotos: subir, guardar, compartir, mirar, retirar y borrar no publican ninguna novedad', async () => {
    const pro = await prepararProfesional(app, 'fch-avisos', ['ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'fch-avisos', { a3: true });
    await vinculoCompleto(app, pro, ase, 'ANTROPOMETRIA');
    const novedades = () => prisma.novedad.count({ where: { destinatarioId: { in: [pro.id, ase.id] } } });
    const antes = await novedades();
    const c = await chequeo(ase, hoy(), ['FRONT', 'SIDE']);
    await compartirFotos(ase, pro);
    await deLaPersona(pro, ase).expect(200);
    await paraMirar(pro, ase, c.photos.map((f) => f.photoId)).expect(200);
    await borrarFoto(ase, c.checkInId, c.photos[0]!.photoId).expect(200);
    await retirarFotos(ase, pro).expect(200);
    await borrarChequeo(ase, c.checkInId).expect(200);
    expect(await novedades()).toBe(antes);
    expect(await prisma.novedad.count({ where: { OR: [{ referenciaTipo: { contains: 'Foto' } }, { referenciaId: { in: [c.checkInId, ...c.photos.map((f) => f.photoId)] } }] } })).toBe(0);
  });

  it('cerrar la cuenta borra las fotos de verdad y retira el permiso', async () => {
    const { pro, ase, antes, despues } = await escenario('cierre');
    await compartirFotos(ase, pro);
    const suelta = await subirFotoDeChequeo(app, ase, await foto(5, 5, 5));
    await conSesion(app, ase.token).post('/api/v1/me/account-closure-requests').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeCierre()).expect(201);
    for (const f of [...antes.photos, ...despues.photos]) {
      expect((await prisma.medio.findUniqueOrThrow({ where: { id: f.mediaId } })).motivoDeSupresion).toBe('CIERRE_DE_CUENTA');
      expect(await prisma.contenidoDeMedio.count({ where: { medioId: f.mediaId } })).toBe(0);
    }
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: suelta } })).estado).toBe('SUPRIMIDO');
    expect((await prisma.autorizacionDeFotosDeChequeo.findMany({ where: { asesoradoId: ase.id }, orderBy: { version: 'asc' } })).map((f) => f.estado)).toEqual(['ACTIVA', 'RETIRADA']);
    expect(await prisma.chequeoCorporal.count({ where: { asesoradoId: ase.id, momentoDeSupresion: null } })).toBe(0);
  });

  it('revisión del PR 381 · dejar de compartir corta en el acto también las rutas ya dadas: el retiro y la pausa, aunque la ruta no venció', async () => {
    const { pro, ase, vinculoId, despues } = await escenario('corta-rutas');
    await compartirFotos(ase, pro);
    const f = FotosParaElProfesionalResponseSchema.parse((await paraMirar(pro, ase, [despues.photos[0]!.photoId]).expect(200)).body).data.photos[0]!;
    if (f.status !== 'AVAILABLE') throw new Error('disponible');
    await verFoto(pro, f.image).expect(200);
    await retirarFotos(ase, pro).expect(200);
    await verFoto(pro, f.image).expect(404);
    await verFoto(pro, f.thumbnail).expect(404);
    // Denegada por el permiso de las fotos (dimensión del consentimiento); el PDP de las otras áreas deja sus propias filas.
    const denegadas = await prisma.decisionDeAcceso.findMany({ where: { operacion: 'API-FCH-07', actorId: pro.id, sujetoId: ase.id, resultado: 'DENEGADA' } });
    expect(denegadas.some((d) => JSON.stringify(d.dimensionesDesfavorables) === JSON.stringify(['CONSENTIMIENTO']))).toBe(true);
    // Con el permiso de nuevo, una ruta nueva sirve; en pausa, deja de servir (el PDP).
    await compartirFotos(ase, pro);
    const g = FotosParaElProfesionalResponseSchema.parse((await paraMirar(pro, ase, [despues.photos[0]!.photoId]).expect(200)).body).data.photos[0]!;
    if (g.status !== 'AVAILABLE') throw new Error('disponible');
    await verFoto(pro, g.image).expect(200);
    await pausar(app, ase.token, vinculoId, await versionDeVinculo(app, ase.token, vinculoId)).expect(200);
    await verFoto(pro, g.image).expect(404);
  });

  it('revisión del PR 381 · el permiso no sobrevive al fin del vínculo: terminar lo retira, y con una invitación nueva no ve nada sin un permiso nuevo', async () => {
    const { pro, ase, vinculoId } = await escenario('fin-del-vinculo');
    await compartirFotos(ase, pro);
    await deLaPersona(pro, ase).expect(200);
    await finalizar(app, ase.token, vinculoId, await versionDeVinculo(app, ase.token, vinculoId)).expect(200);
    const versiones = await prisma.autorizacionDeFotosDeChequeo.findMany({ where: { asesoradoId: ase.id, profesionalId: pro.id }, orderBy: { version: 'asc' } });
    expect(versiones.map((v) => v.estado)).toEqual(['ACTIVA', 'RETIRADA']);
    expect((versiones[1]!.procedencia as { operacion?: string }).operacion).toBe('API-REL-09');
    // La invitación nueva, aceptada y con su B2: sin un permiso nuevo, nada.
    await vinculoCompleto(app, pro, ase, 'ANTROPOMETRIA');
    await deLaPersona(pro, ase).expect(404);
    const cosa = (await propuesta(ase)).items.find((i) => i.key === `CHECK_IN_PHOTOS:${pro.id}`)!;
    expect([cosa.given, cosa.offered, cosa.preselected]).toEqual([false, true, false]);
  });

  it('revisión del PR 381 · el barrido de las fotos sueltas no borra una que un chequeo acaba de tomar (espera al cerrojo y vuelve a mirar)', async () => {
    const { ase, despues } = await escenario('barrido');
    const medioId = await subirFotoDeChequeo(app, ase, await foto(9, 9, 9));
    const procedencia = (await prisma.chequeoCorporal.findUniqueOrThrow({ where: { id: despues.checkInId } })).procedencia as Prisma.InputJsonValue;
    const almacen = app.get<AlmacenDeMedios>(ALMACEN_DE_MEDIOS);
    const base = app.get(PrismaService);
    let barrido: Promise<number> | undefined;
    let termino = false;
    // Lo que hace API-FCH-02: toma el medio, crea el chequeo y la foto; el barrido llega mientras tanto y queda esperando.
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "medio" WHERE "id" = ${medioId}::uuid FOR NO KEY UPDATE`;
        const chequeo = await tx.chequeoCorporal.create({ data: { asesoradoId: ase.id, fecha: new Date(`${haceDias(2)}T00:00:00.000Z`), procedencia } });
        await tx.fotoDeChequeo.create({ data: { chequeoId: chequeo.id, pose: 'FRENTE', medioId } });
        const pid = await pidDeLaTransaccion(tx);
        barrido = base
          .$transaction((t) => suprimirMediosSueltos(t, almacen, { propietarioId: ase.id, antesDe: null }, { motivo: 'SIN_CHEQUEO_EN_PLAZO', fundamento: 'prueba del barrido', ejecutor: 'prueba' }, new Date()))
          .finally(() => {
            termino = true;
          });
        await esperarQueEsperen(prisma, 1, { bloqueadoPor: pid, yaPaso: () => termino, que: 'el barrido esperando el medio' });
        expect(termino).toBe(false);
      },
      { timeout: 40_000, maxWait: 10_000 },
    );
    expect(await (barrido as Promise<number>)).toBe(0);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: medioId } })).estado).toBe('DISPONIBLE');
    expect(await prisma.contenidoDeMedio.count({ where: { medioId } })).toBeGreaterThan(0);
  });

  it('revisión del PR 381 · el tope corta del lado de los más viejos: el profesional ve los más nuevos y la persona los ve todos', async () => {
    const { pro, ase, despues } = await escenario('tope');
    await compartirFotos(ase, pro);
    const tope = LIMITES_DE_FOTOS_DE_CHEQUEO.chequeosPorLectura;
    // Chequeos viejos sintéticos (más que el tope), con la foto del de hoy no repetida: alcanza con filas sin bytes nuevos.
    const procedencia = (await prisma.chequeoCorporal.findUniqueOrThrow({ where: { id: despues.checkInId } })).procedencia as Prisma.InputJsonValue;
    for (let i = 0; i < tope; i++) {
      const medioId = await subirFotoDeChequeo(app, ase, await foto(i % 250, 30, 30));
      const c = await prisma.chequeoCorporal.create({ data: { asesoradoId: ase.id, fecha: new Date(`${haceDias(200 + i)}T00:00:00.000Z`), procedencia } });
      await prisma.fotoDeChequeo.create({ data: { chequeoId: c.id, pose: 'FRENTE', medioId } });
    }
    const lista = ChequeosDeLaPersonaResponseSchema.parse((await deLaPersona(pro, ase).expect(200)).body).data.checkIns;
    expect(lista).toHaveLength(tope);
    // El de hoy (el más nuevo) está, y es el último (de la fecha más vieja a la más nueva).
    expect(lista[lista.length - 1]!.checkInId).toBe(despues.checkInId);
    const mio = MisFotosDeChequeoResponseSchema.parse((await conSesion(app, ase.token).get('/api/v1/me/check-in-photos').expect(200)).body).data.checkIns;
    expect(mio.length).toBe(tope + 2);
  }, 240_000);

  it('revisión del PR 381 · terminar dos áreas a la vez (una la persona, otra el profesional) retira el permiso: la segunda espera y cuenta con lo que confirmó la primera', async () => {
    const pro = await prepararProfesional(app, 'fch-carrera', ['NUTRICION', 'ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'fch-carrera', { a3: true });
    const { vinculoId: nutricion } = await vinculoCompleto(app, pro, ase, 'NUTRICION');
    const { vinculoId: entrenamiento } = await vinculoCompleto(app, pro, ase, 'ENTRENAMIENTO');
    await compartirFotos(ase, pro);
    const [vN, vE] = [await versionDeVinculo(app, ase.token, nutricion), await versionDeVinculo(app, ase.token, entrenamiento)];
    let terminados = 0;
    let respuestas: Promise<unknown[]> | undefined;
    // Las dos llegan con el cerrojo de las fotos tomado por la prueba: quedan esperando las dos (sin el cerrojo antes de
    // contar, ninguna esperaba y las dos contaban un componente vivo).
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fotos-de-chequeo|${ase.id}`}, 0))`;
        const pid = await pidDeLaTransaccion(tx);
        respuestas = Promise.all([finalizar(app, ase.token, nutricion, vN).then((r) => r), finalizar(app, pro.token, entrenamiento, vE).then((r) => r)]).finally(() => {
          terminados = 2;
        });
        await esperarQueEsperen(prisma, 2, { bloqueadoPor: pid, yaPaso: () => terminados === 2, que: 'los dos fines esperando el cerrojo de las fotos' });
        expect(terminados).toBe(0);
      },
      { timeout: 40_000, maxWait: 10_000 },
    );
    const [rN, rE] = (await (respuestas as Promise<{ status: number }[]>)) as { status: number }[];
    expect([rN!.status, rE!.status]).toEqual([200, 200]);
    expect((await prisma.autorizacionDeFotosDeChequeo.findMany({ where: { asesoradoId: ase.id, profesionalId: pro.id }, orderBy: { version: 'asc' } })).map((v) => v.estado)).toEqual(['ACTIVA', 'RETIRADA']);
  });
});
