/**
 * Imágenes en WebP (pedido de Dirección del 2026-12-02) contra PostgreSQL real.
 * - Lo que se sube desde ahora: la foto de una comida y la imagen de un ejercicio se guardan en WebP de 1600 px como
 *   máximo, con su miniatura de 400 px, y API-MED-04 las sirve con `Content-Type: image/webp`.
 * - Lo ya guardado: el comando `a-webp` (`conversion-a-webp.ts`) sobre medios JPEG de antes (la foto de una comida unida a
 *   su registro y la imagen de un ejercicio, asociada por su historia). En seco no escribe nada; con escritura quedan en
 *   WebP con el mismo `mediaId` y su rastro, y todo lo que los citaba los sigue mostrando; otra corrida no hace nada. La
 *   imagen de una receta no se toca (REC-D02). Lo que no se puede leer se informa sin cortar el resto; si se pierde la
 *   confirmación del COMMIT, lo convertido se confirma al releer.
 * - La base sostiene la regla: los bytes se reescriben solo con su recodificación, una vez, y el medio y sus bytes juntos.
 */
import type { INestApplication } from '@nestjs/common';
import { PrismaClient, type FinalidadDeMedio, type ProcedenciaDeImagen } from '@prisma/client';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { convertirMediosAWebp, type InformeDeLaConversion } from '../../apps/api/src/medios/conversion-a-webp';
import { PrismaService } from '../../apps/api/src/prisma/prisma.service';
import { appDePrueba, conSesion } from './soporte-api';
import { circuitoConPlanActivo } from './soporte-nutricion';
import { asociarImagen, cuerpoDeImagen, IMAGENES_DEL_PAQUETE } from './soporte-por-serie';
import { alimentosUsda, crearReceta, cuerpoDeReceta, leerContenido, RECETAS, subirImagen } from './soporte-recetas';
import { prepararAsesorado, prepararProfesional, type Parte } from './soporte-vinculo';

let app: INestApplication;
let prisma: PrismaService;
const admin = new PrismaClient();

beforeAll(async () => {
  app = await appDePrueba();
  prisma = app.get(PrismaService);
});
afterAll(async () => {
  await app?.close();
  await admin.$disconnect();
});

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

/** Una «foto» sintética (degradés, ondas y algo de ruido): se comprime como una foto y no como un color liso. */
async function fotoSintetica(ancho: number, alto: number, semilla: number): Promise<Buffer> {
  const pixeles = Buffer.alloc(ancho * alto * 3);
  let s = semilla;
  const ruido = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) % 17) - 8;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * 3;
      pixeles[i] = Math.max(0, Math.min(255, Math.round((x / ancho) * 200 + 30 * Math.sin((y + semilla) / 37)) + ruido()));
      pixeles[i + 1] = Math.max(0, Math.min(255, Math.round((y / alto) * 180 + 40 * Math.cos(x / 53)) + ruido()));
      pixeles[i + 2] = Math.max(0, Math.min(255, Math.round(128 + 90 * Math.sin((x + y + semilla) / 71)) + ruido()));
    }
  }
  return sharp(pixeles, { raw: { width: ancho, height: alto, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
}

/** API-MED-03 (con o sin variante) y API-MED-04: los bytes, su `Content-Type` y su formato real. */
async function leer(parte: Parte, mediaId: string, variante?: 'thumbnail' | 'large') {
  const acceso = await conSesion(app, parte.token).get(`/api/v1/media/${mediaId}/access${variante ? `?variant=${variante}` : ''}`).expect(200);
  const r = await leerContenido(app, acceso.body.data.path as string).expect(200);
  const bytes = r.body as Buffer;
  const m = await sharp(bytes).metadata();
  return { bytes, tipo: r.headers['content-type'] as string, formato: m.format, ancho: m.width ?? 0, alto: m.height ?? 0, exif: m.exif };
}

/**
 * Un medio de antes del 2026-12-02: un JPEG de 1600 px de calidad 82 en `contenido_de_medio`, sin miniatura, como los que
 * hay en test. `bytes` permite sembrar lo guardado tal cual (por ejemplo, algo que no se decodifica).
 */
async function medioDeAntes(propietarioId: string, finalidad: FinalidadDeMedio, opciones: { semilla?: number; bytes?: Buffer; autoria?: string | null } = {}) {
  const jpeg = opciones.bytes ?? (await sharp(await fotoSintetica(1800, 1350, opciones.semilla ?? 3)).resize({ width: 1600 }).jpeg({ quality: 82 }).toBuffer());
  const procedenciaDeImagen: ProcedenciaDeImagen = finalidad === 'EVIDENCIA_DE_INGESTA' ? 'APORTADA_POR_LA_PERSONA' : 'GENERADA_POR_IA';
  const medio = await admin.medio.create({
    data: { propietarioId, finalidad, procedenciaDeImagen, autoria: opciones.autoria ?? null, tipoDeclarado: 'image/jpeg', bytesDeclarados: jpeg.length, procedencia: { prueba: 'medio de antes del 2026-12-02' } },
  });
  await admin.contenidoDeMedio.create({ data: { medioId: medio.id, bytes: new Uint8Array(jpeg) } });
  await admin.medio.update({
    where: { id: medio.id },
    data: {
      estado: 'DISPONIBLE',
      tipoOriginal: 'image/jpeg',
      bytesOriginales: jpeg.length,
      anchoOriginal: 1600,
      altoOriginal: 1200,
      sha256Original: sha256(jpeg),
      tipoProcesado: 'image/jpeg',
      bytesProcesados: jpeg.length,
      anchoProcesado: 1600,
      altoProcesado: 1200,
      sha256Procesado: sha256(jpeg),
      momentoDeSubida: new Date(),
    },
  });
  return { mediaId: medio.id, jpeg };
}

const corrida = (escribir: boolean) =>
  convertirMediosAWebp(admin, { escribir, lote: 2, corrida: { operador: escribir ? 'Prueba de integración' : null, comando: 'medios-en-webp.int-spec', appEnv: 'test', momento: new Date().toISOString() } });
const ids = (l: readonly { mediaId: string }[]) => l.map((x) => x.mediaId);

describe('Imágenes en WebP · lo que se sube desde ahora', () => {
  it('la foto de una comida y la imagen de un ejercicio se guardan en WebP de 1600 px con su miniatura, y se sirven como image/webp', async () => {
    const ase = await prepararAsesorado(app, 'webp-comida', { a3: true });
    const pro = await prepararProfesional(app, 'webp-ejercicio', ['ENTRENAMIENTO']);
    const foto = await fotoSintetica(3000, 2000, 11);
    const comida = await subirImagen(app, ase, foto, { contentType: 'image/jpeg', purpose: 'MEAL_EVIDENCE' });
    const ilustracion = await sharp({ create: { width: 2048, height: 2048, channels: 4, background: { r: 30, g: 90, b: 200, alpha: 0.4 } } }).png().toBuffer();
    const ejercicio = await subirImagen(app, pro, ilustracion, { contentType: 'image/png', purpose: 'EXERCISE_REFERENCE', authorship: 'Generada en la prueba (ninguna foto real)' });
    for (const [parte, subida, ancho, alto] of [
      [ase, comida, 1600, 1067],
      [pro, ejercicio, 1600, 1600],
    ] as const) {
      expect(subida.medio).toMatchObject({ status: 'AVAILABLE', contentType: 'image/webp', width: ancho, height: alto });
      const guardada = await leer(parte, subida.mediaId);
      expect([guardada.tipo, guardada.formato, guardada.ancho, guardada.alto, guardada.exif]).toEqual(['image/webp', 'webp', ancho, alto, undefined]);
      expect(guardada.bytes.length).toBe(subida.medio.byteSize);
      const miniatura = await leer(parte, subida.mediaId, 'thumbnail');
      // 400 px en el lado menor: un marco chico con cover no la estira (una foto vertical no queda de 300 × 400).
      expect([miniatura.tipo, miniatura.formato, Math.min(miniatura.ancho, miniatura.alto)]).toEqual(['image/webp', 'webp', 400]);
      expect(miniatura.bytes.length).toBeLessThan(guardada.bytes.length);
      const fila = await prisma.medio.findUniqueOrThrow({ where: { id: subida.mediaId } });
      expect([fila.tipoProcesado, fila.sha256Procesado]).toEqual(['image/webp', sha256(guardada.bytes)]);
      expect(await prisma.varianteGuardadaDeMedio.count({ where: { medioId: subida.mediaId, variante: 'MINIATURA' } })).toBe(1);
    }
    // Más liviano que el JPEG de calidad 82 de antes, con las mismas medidas.
    const jpegDeAntes = await sharp(foto).resize({ width: 1600, height: 1600, fit: 'inside' }).jpeg({ quality: 82 }).toBuffer();
    expect(comida.medio.byteSize as number).toBeLessThan(jpegDeAntes.length);
  });
});

describe('Imágenes en WebP · el comando a-webp sobre lo ya guardado', () => {
  it('en seco no escribe; con escritura pasa a WebP el mismo medio con su rastro y todo lo sigue mostrando; otra vez, no hace nada', async () => {
    // ─── Lo de antes, con sus referencias ───────────────────────────────────────────────────────────────────────────
    const c = await circuitoConPlanActivo(app, 'webp-comando');
    const comida = await medioDeAntes(c.ase.id, 'EVIDENCIA_DE_INGESTA', { semilla: 5 });
    const registro = await conSesion(app, c.ase.token)
      .post('/api/v1/me/nutrition/meal-records')
      .send({ kind: 'DIFFERENT', activePlanId: c.planId, dayTypeId: null, mealId: null, occurredAt: new Date().toISOString(), description: 'Una comida sintética con foto', approximateQuantity: null, mediaIds: [comida.mediaId] })
      .expect(201);
    const receta = (await crearReceta(app, c.pro, cuerpoDeReceta(RECETAS[0]!, await alimentosUsda(app, c.pro))).expect(201)).body.data;
    const deReceta = await medioDeAntes(c.pro.id, 'RECETA_REFERENCIA', { semilla: 9 });
    await conSesion(app, c.pro.token).put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: deReceta.mediaId, expectedVersion: receta.version }).expect(200);
    // La miniatura de la receta ya se había generado desde el JPEG (la primera lectura con variante, DL-191).
    expect((await leer(c.pro, deReceta.mediaId, 'thumbnail')).tipo).toBe('image/webp');
    const entrenador = await prepararProfesional(app, 'webp-comando-trn', ['ENTRENAMIENTO']);
    const deEjercicio = await medioDeAntes(entrenador.id, 'REFERENCIA_DE_EJERCICIO', { semilla: 13, autoria: 'Generada en la prueba (ninguna foto real)' });
    const creado = (await conSesion(app, entrenador.token).post('/api/v1/training/exercises').send({ name: 'Remo sintético para WebP', muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } }).expect(201)).body.data;
    await asociarImagen(app, entrenador, creado.exerciseId, cuerpoDeImagen(IMAGENES_DEL_PAQUETE[0]!, creado.versionId, deEjercicio.mediaId, 0)).expect(200);
    // Uno que no se decodifica, con su huella coherente: se informa como fallido y no corta el resto.
    const roto = await medioDeAntes(c.ase.id, 'EVIDENCIA_DE_INGESTA', { bytes: Buffer.from('esto no es una imagen, pero es lo que quedó guardado') });
    const nuestros = [comida, deEjercicio];
    const nuestrosIds = nuestros.map((m) => m.mediaId);
    const foto = async (id: string) => ({ medio: await prisma.medio.findUniqueOrThrow({ where: { id } }), contenido: Buffer.from((await prisma.contenidoDeMedio.findUniqueOrThrow({ where: { medioId: id } })).bytes) });
    const antes = await Promise.all(nuestrosIds.map(foto));
    const recetaAntes = await foto(deReceta.mediaId);

    // ─── En seco ────────────────────────────────────────────────────────────────────────────────────────────────────
    const seco: InformeDeLaConversion = await corrida(false);
    expect(seco.escribir).toBe(false);
    expect(ids(seco.convertidos)).toEqual(expect.arrayContaining(nuestrosIds));
    expect(seco.fallidos).toContainEqual({ mediaId: roto.mediaId, motivo: 'ILEGIBLE' });
    // La imagen de una receta no entra (REC-D02: lo de antes no se reescribe): se cuenta aparte.
    expect([...ids(seco.convertidos), ...ids(seco.salteados), ...ids(seco.fallidos)]).not.toContain(deReceta.mediaId);
    expect(seco.recetasSinTocar).toBeGreaterThanOrEqual(1);
    const enSeco = seco.convertidos.filter((x) => nuestrosIds.includes(x.mediaId));
    for (const x of enSeco) expect(x.despues.bytes).toBeLessThan(x.antes.bytes);
    expect(enSeco.find((x) => x.mediaId === comida.mediaId)!.despues).toMatchObject({ ancho: 1600, alto: 1200 });
    expect(seco.bytesDespues).toBeLessThan(seco.bytesAntes);
    // No escribió nada: las filas y los bytes son los mismos, y no hay rastro.
    expect(await Promise.all(nuestrosIds.map(foto))).toEqual(antes);
    expect(await prisma.recodificacionDeMedio.count({ where: { medioId: { in: [...nuestrosIds, roto.mediaId] } } })).toBe(0);

    // ─── Con escritura ──────────────────────────────────────────────────────────────────────────────────────────────
    const escrito = await corrida(true);
    expect(ids(escrito.convertidos)).toEqual(expect.arrayContaining(nuestrosIds));
    expect(ids(escrito.convertidos)).not.toContain(deReceta.mediaId);
    expect(escrito.fallidos).toContainEqual({ mediaId: roto.mediaId, motivo: 'ILEGIBLE' });
    for (const [i, m] of nuestros.entries()) {
      const { medio, contenido } = await foto(m.mediaId);
      const viejo = antes[i]!.medio;
      // El mismo medio: lo declarado, lo recibido y los momentos no cambian; lo guardado es un WebP.
      expect(medio).toMatchObject({ estado: 'DISPONIBLE', tipoProcesado: 'image/webp', sha256Original: viejo.sha256Original, momentoDeSubida: viejo.momentoDeSubida, tipoDeclarado: 'image/jpeg', propietarioId: viejo.propietarioId });
      expect(medio.sha256Procesado).toBe(sha256(contenido));
      expect(medio.bytesProcesados).toBe(contenido.length);
      expect(contenido.length).toBeLessThan(m.jpeg.length);
      expect((await sharp(contenido).metadata()).format).toBe('webp');
      // El rastro: lo de antes y lo de ahora, con quién lo corrió.
      expect(await prisma.recodificacionDeMedio.findUniqueOrThrow({ where: { medioId: m.mediaId } })).toMatchObject({
        tipoAnterior: 'image/jpeg',
        bytesAnteriores: m.jpeg.length,
        sha256Anterior: sha256(m.jpeg),
        tipoNuevo: 'image/webp',
        bytesNuevos: contenido.length,
        sha256Nuevo: sha256(contenido),
        operador: 'Prueba de integración',
      });
      expect(await prisma.varianteGuardadaDeMedio.count({ where: { medioId: m.mediaId, variante: 'MINIATURA' } })).toBe(1);
    }
    expect(await prisma.recodificacionDeMedio.count({ where: { medioId: roto.mediaId } })).toBe(0);

    // Todo lo que los citaba los sigue mostrando, ahora en WebP: la foto, a su titular y al profesional del plan, unida a
    // su registro; la imagen de la receta y la del ejercicio, por su historia, sin filas nuevas.
    for (const parte of [c.ase, c.pro]) {
      const l = await leer(parte, comida.mediaId);
      expect([l.tipo, l.formato, l.ancho, l.alto]).toEqual(['image/webp', 'webp', 1600, 1200]);
    }
    expect((await prisma.evidenciaVisualDeIngesta.findFirstOrThrow({ where: { medioId: comida.mediaId } })).ingestaId).toBe(registro.body.data.recordId);
    // La imagen de la receta sigue con su JPEG de 1600 px, sin rastro; sus variantes WebP, perezosas (REC-D02).
    expect(await foto(deReceta.mediaId)).toEqual(recetaAntes);
    expect(await prisma.recodificacionDeMedio.count({ where: { medioId: deReceta.mediaId } })).toBe(0);
    const deLaReceta = await leer(c.pro, deReceta.mediaId);
    expect([deLaReceta.tipo, deLaReceta.ancho, deLaReceta.alto]).toEqual(['image/jpeg', 1600, 1200]);
    expect([(await leer(c.pro, deReceta.mediaId, 'large')).ancho, (await leer(c.pro, deReceta.mediaId, 'thumbnail')).ancho]).toEqual([1200, 400]);
    expect((await prisma.asociacionDeImagenDeReceta.findMany({ where: { recetaId: receta.recipeId } })).map((a) => [a.numero, a.medioId])).toEqual([[1, deReceta.mediaId]]);
    const delEjercicio = await leer(entrenador, deEjercicio.mediaId);
    expect([delEjercicio.tipo, delEjercicio.ancho]).toEqual(['image/webp', 1600]);
    expect((await prisma.asociacionDeImagenDeEjercicio.findMany({ where: { ejercicioId: creado.exerciseId } })).map((a) => [a.numero, a.medioId])).toEqual([[1, deEjercicio.mediaId]]);

    // ─── Otra vez: no hace nada ─────────────────────────────────────────────────────────────────────────────────────
    const otra = await corrida(true);
    for (const id of nuestrosIds) {
      expect(ids(otra.convertidos)).not.toContain(id);
      expect(ids(otra.salteados)).not.toContain(id);
    }
    expect(otra.fallidos).toContainEqual({ mediaId: roto.mediaId, motivo: 'ILEGIBLE' });
    expect(otra.yaEnWebp).toBeGreaterThanOrEqual(2);
    expect(await prisma.recodificacionDeMedio.count({ where: { medioId: { in: nuestrosIds } } })).toBe(2);

    // ─── La base sostiene la regla ──────────────────────────────────────────────────────────────────────────────────
    const id = comida.mediaId;
    await expect(admin.$executeRawUnsafe(`UPDATE contenido_de_medio SET bytes = '\\x00' WHERE medio_id = '${id}'`)).rejects.toThrow(/no se reescriben/);
    await expect(admin.$executeRawUnsafe(`UPDATE medio SET tipo_procesado = 'image/jpeg' WHERE id = '${id}'`)).rejects.toThrow(/TRANSICION_NO_DECLARADA/);
    await expect(admin.$executeRawUnsafe(`UPDATE recodificacion_de_medio SET operador = 'otro' WHERE medio_id = '${id}'`)).rejects.toThrow();
    await expect(admin.$executeRawUnsafe(`DELETE FROM recodificacion_de_medio WHERE medio_id = '${id}'`)).rejects.toThrow();
    // Un rastro que no parte de lo guardado de verdad no entra.
    const otroDeAntes = await medioDeAntes(c.ase.id, 'EVIDENCIA_DE_INGESTA', { semilla: 21 });
    await expect(
      admin.recodificacionDeMedio.create({
        data: {
          medioId: otroDeAntes.mediaId,
          tipoAnterior: 'image/jpeg',
          bytesAnteriores: otroDeAntes.jpeg.length,
          anchoAnterior: 1600,
          altoAnterior: 1200,
          sha256Anterior: 'a'.repeat(64),
          tipoNuevo: 'image/webp',
          bytesNuevos: 10,
          anchoNuevo: 1600,
          altoNuevo: 1200,
          sha256Nuevo: 'b'.repeat(64),
          operador: 'Prueba',
          procedencia: { prueba: true },
        },
      }),
    ).rejects.toThrow(/parte de lo que está guardado/);
  });

  it('la base rechaza al confirmar una conversión a medias: el medio sin sus bytes, o los bytes sin el medio', async () => {
    const ase = await prepararAsesorado(app, 'webp-a-medias', { a3: true });
    for (const reescribe of ['solo el medio', 'solo los bytes'] as const) {
      const deAntes = await medioDeAntes(ase.id, 'EVIDENCIA_DE_INGESTA', { semilla: reescribe === 'solo el medio' ? 31 : 37 });
      const webp = await sharp(deAntes.jpeg).webp({ quality: 80 }).toBuffer();
      const nuevo = { tipo: 'image/webp', bytes: webp.length, ancho: 1600, alto: 1200, sha256: sha256(webp) };
      await expect(
        admin.$transaction(async (tx) => {
          await tx.recodificacionDeMedio.create({
            data: {
              medioId: deAntes.mediaId,
              tipoAnterior: 'image/jpeg',
              bytesAnteriores: deAntes.jpeg.length,
              anchoAnterior: 1600,
              altoAnterior: 1200,
              sha256Anterior: sha256(deAntes.jpeg),
              tipoNuevo: nuevo.tipo,
              bytesNuevos: nuevo.bytes,
              anchoNuevo: nuevo.ancho,
              altoNuevo: nuevo.alto,
              sha256Nuevo: nuevo.sha256,
              operador: 'Prueba',
              procedencia: { prueba: reescribe },
            },
          });
          if (reescribe === 'solo el medio') {
            await tx.medio.update({ where: { id: deAntes.mediaId }, data: { tipoProcesado: nuevo.tipo, bytesProcesados: nuevo.bytes, anchoProcesado: nuevo.ancho, altoProcesado: nuevo.alto, sha256Procesado: nuevo.sha256 } });
          } else {
            await tx.contenidoDeMedio.update({ where: { medioId: deAntes.mediaId }, data: { bytes: new Uint8Array(webp) } });
          }
        }),
      ).rejects.toThrow(/los dos en la misma transacción/);
      // Nada quedó: ni el rastro ni la mitad reescrita.
      expect(await prisma.recodificacionDeMedio.count({ where: { medioId: deAntes.mediaId } })).toBe(0);
      const medio = await prisma.medio.findUniqueOrThrow({ where: { id: deAntes.mediaId } });
      const contenido = Buffer.from((await prisma.contenidoDeMedio.findUniqueOrThrow({ where: { medioId: deAntes.mediaId } })).bytes);
      expect([medio.tipoProcesado, medio.sha256Procesado, sha256(contenido)]).toEqual(['image/jpeg', sha256(deAntes.jpeg), sha256(deAntes.jpeg)]);
    }
  });

  it('si se pierde la confirmación del COMMIT, la imagen que quedó en WebP se informa como convertida (al releer), no como fallida', async () => {
    const ase = await prepararAsesorado(app, 'webp-commit-perdido', { a3: true });
    const deAntes = await medioDeAntes(ase.id, 'EVIDENCIA_DE_INGESTA', { semilla: 41 });
    const corte = (cuando: 'despues' | 'antes') =>
      new Proxy(admin, {
        get(destino, propiedad, receptor) {
          if (propiedad !== '$transaction') return Reflect.get(destino, propiedad, receptor);
          return async (...argumentos: unknown[]) => {
            if (cuando === 'despues') await (destino.$transaction as (...a: unknown[]) => Promise<unknown>)(...argumentos);
            throw new Error('Server has closed the connection.');
          };
        },
      });
    const correr = (prisma: PrismaClient) =>
      convertirMediosAWebp(prisma, { escribir: true, lote: 50, corrida: { operador: 'Prueba de integración', comando: 'medios-en-webp.int-spec', appEnv: 'test', momento: new Date().toISOString() } });
    // Se cortó antes de escribir: sigue en JPEG y es un fallido de verdad.
    const conCorteAntes = await correr(corte('antes'));
    expect(conCorteAntes.fallidos).toContainEqual({ mediaId: deAntes.mediaId, motivo: 'NO_SE_PUDO_GUARDAR' });
    expect(ids(conCorteAntes.convertidos)).not.toContain(deAntes.mediaId);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: deAntes.mediaId } })).tipoProcesado).toBe('image/jpeg');
    expect(await prisma.recodificacionDeMedio.count({ where: { medioId: deAntes.mediaId } })).toBe(0);
    // El COMMIT llegó a la base y la respuesta se perdió: quedó convertida, y así lo dice el informe.
    const conCorteDespues = await correr(corte('despues'));
    expect(conCorteDespues.convertidos.find((x) => x.mediaId === deAntes.mediaId)).toMatchObject({ confirmadoAlReleer: true });
    expect(ids(conCorteDespues.fallidos)).not.toContain(deAntes.mediaId);
    expect((await prisma.medio.findUniqueOrThrow({ where: { id: deAntes.mediaId } })).tipoProcesado).toBe('image/webp');
    expect(await prisma.recodificacionDeMedio.count({ where: { medioId: deAntes.mediaId } })).toBe(1);
  });
});
