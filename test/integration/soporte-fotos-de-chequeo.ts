/**
 * DL-235 · lo que las pruebas necesitan para trabajar con fotos de chequeo reales: subir una foto sintética (un rectángulo
 * de un color, generado acá: ninguna foto de una persona real), guardar un chequeo y compartirlas con un profesional
 * (API-CMP-02, con la capacidad de la APK nueva).
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_FOTOS_DE_CHEQUEO, ChequeoGuardadoResponseSchema, LoQueSePuedeCompartirResponseSchema, type PoseDeChequeo } from '@be/domain';
import sharp from 'sharp';
import { conSesion } from './soporte-api';
import { subirBytes } from './soporte-recetas';
import type { Parte } from './soporte-vinculo';

export const CAPACIDAD_DE_FOTOS = { 'X-BE-Capabilities': CAPACIDAD_FOTOS_DE_CHEQUEO };

/** Una foto sintética: un rectángulo de un color, vertical, en JPEG. */
export const fotoSintetica = (r: number, g: number, b: number): Promise<Buffer> => sharp({ create: { width: 600, height: 900, channels: 3, background: { r, g, b } } }).jpeg({ quality: 85 }).toBuffer();

export async function subirFotoDeChequeo(app: INestApplication, parte: Parte, bytes: Buffer): Promise<string> {
  const intencion = await conSesion(app, parte.token)
    .post('/api/v1/me/media/upload-intents')
    .send({ purpose: 'CHECK_IN_PHOTO', contentType: 'image/jpeg', byteSize: bytes.length, provenance: 'PERSON_PROVIDED', authorship: null })
    .expect(201);
  const subida = await subirBytes(app, intencion.body.data.uploadPath as string, bytes, 'image/jpeg').expect(200);
  return subida.body.data.mediaId as string;
}

/** Un chequeo con una foto por pose, en esa fecha. */
export async function guardarChequeo(app: INestApplication, parte: Parte, takenOn: string, poses: readonly PoseDeChequeo[]) {
  const photos = [];
  for (const [i, pose] of poses.entries()) photos.push({ pose, mediaId: await subirFotoDeChequeo(app, parte, await fotoSintetica(40 + i * 60, 120, 200 - i * 50)) });
  const r = await conSesion(app, parte.token).post('/api/v1/me/check-in-photos').send({ takenOn, photos }).expect(201);
  return ChequeoGuardadoResponseSchema.parse(r.body).data.checkIn;
}

/** La persona le comparte sus fotos de chequeo a un profesional, con su permiso propio. */
export async function compartirFotos(app: INestApplication, ase: Parte, pro: Parte): Promise<void> {
  const p = LoQueSePuedeCompartirResponseSchema.parse((await conSesion(app, ase.token).get('/api/v1/me/sharing-proposal').set(CAPACIDAD_DE_FOTOS).expect(200)).body).data;
  const cosa = p.items.find((i) => i.key === `CHECK_IN_PHOTOS:${pro.id}`)!;
  await conSesion(app, ase.token)
    .post('/api/v1/me/sharing-choices')
    .set(CAPACIDAD_DE_FOTOS)
    .send({ relationshipId: null, expectedVersion: p.version, acceptedTextIds: [cosa.textId], choices: [cosa.key] })
    .expect(200);
}
