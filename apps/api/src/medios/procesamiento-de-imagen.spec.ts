import sharp from 'sharp';
import { ErrorDeApi } from '../http/errores';
import { GuardadoIlegible, miniaturaDesdeLoGuardado, procesarImagen, tipoAdmitido, variantesDesdeLoGuardado, webpDesdeLoGuardado } from './procesamiento-de-imagen';

/** Una imagen sintética de color liso, generada en la prueba (ninguna foto real). */
const imagen = (ancho: number, alto: number, formato: 'jpeg' | 'png' | 'webp' | 'gif', alfa = false) =>
  sharp({ create: { width: ancho, height: alto, channels: alfa ? 4 : 3, background: alfa ? { r: 30, g: 120, b: 200, alpha: 0.5 } : { r: 30, g: 120, b: 200 } } })
    [formato]()
    .toBuffer();

const codigo = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
    return 'SIN ERROR';
  } catch (e) {
    return e instanceof ErrorDeApi ? e.code : String(e);
  }
};

describe('DL-120 · validación y recodificación de una imagen', () => {
  it('admite JPEG, PNG y WebP por su Content-Type, sin parámetros ni mayúsculas', () => {
    expect(tipoAdmitido('image/png')).toBe('image/png');
    expect(tipoAdmitido('IMAGE/JPEG; charset=binary')).toBe('image/jpeg');
    expect(tipoAdmitido('image/webp')).toBe('image/webp');
    expect(tipoAdmitido('image/gif')).toBeNull();
    expect(tipoAdmitido(undefined)).toBeNull();
  });

  it('guarda un WebP de calidad 80 y esfuerzo 6, con 1600 px como máximo en el lado mayor y sin agrandar', async () => {
    const grande = await procesarImagen(await imagen(3000, 2000, 'png'), 'image/png');
    expect(grande.procesada).toMatchObject({ tipo: 'image/webp', ancho: 1600, alto: 1067 });
    expect(grande.original).toMatchObject({ tipo: 'image/png', ancho: 3000, alto: 2000 });
    expect((await sharp(grande.procesada.contenido).metadata()).format).toBe('webp');
    const chica = await procesarImagen(await imagen(200, 120, 'png'), 'image/png');
    expect(chica.procesada).toMatchObject({ ancho: 200, alto: 120 });
    expect((await sharp(chica.procesada.contenido).metadata()).format).toBe('webp');
    expect(chica.original.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('imágenes en WebP · lo guardado pesa menos que el JPEG de calidad 82 de antes, con las mismas medidas', async () => {
    // Una «foto» sintética: degradés, ondas y un poco de ruido, que se comprime como una foto y no como un color liso.
    const ancho = 2400;
    const alto = 1800;
    const pixeles = Buffer.alloc(ancho * alto * 3);
    let semilla = 7;
    const ruido = () => ((semilla = (semilla * 1103515245 + 12345) & 0x7fffffff) % 17) - 8;
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const i = (y * ancho + x) * 3;
        pixeles[i] = Math.max(0, Math.min(255, Math.round((x / ancho) * 200 + 30 * Math.sin(y / 37)) + ruido()));
        pixeles[i + 1] = Math.max(0, Math.min(255, Math.round((y / alto) * 180 + 40 * Math.cos(x / 53)) + ruido()));
        pixeles[i + 2] = Math.max(0, Math.min(255, Math.round(128 + 90 * Math.sin((x + y) / 71)) + ruido()));
      }
    }
    const foto = await sharp(pixeles, { raw: { width: ancho, height: alto, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
    const r = await procesarImagen(foto, 'image/jpeg');
    const jpegDeAntes = await sharp(foto).resize({ width: 1600, height: 1600, fit: 'inside' }).jpeg({ quality: 82 }).toBuffer();
    expect(r.procesada).toMatchObject({ tipo: 'image/webp', ancho: 1600, alto: 1200 });
    expect(Math.max(r.procesada.ancho, r.procesada.alto)).toBeLessThanOrEqual(1600);
    expect(r.procesada.bytes).toBeLessThan(jpegDeAntes.length);
    // La miniatura, de 400 px en el lado menor, es mucho más liviana que lo guardado.
    expect(r.miniatura).toMatchObject({ tipo: 'image/webp', ancho: 533, alto: 400 });
    expect(r.miniatura.bytes * 4).toBeLessThan(r.procesada.bytes);
  });

  it('aplana la transparencia sobre blanco', async () => {
    const r = await procesarImagen(await imagen(100, 80, 'png', true), 'image/png');
    const m = await sharp(r.procesada.contenido).metadata();
    expect(m.hasAlpha).toBe(false);
  });

  it('quita EXIF (con GPS) e ICC: lo guardado no lleva metadatos', async () => {
    const conMetadatos = await sharp({ create: { width: 200, height: 120, channels: 3, background: { r: 200, g: 100, b: 50 } } })
      .jpeg()
      .withExif({ IFD0: { Make: 'CamaraSintetica' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '34/1 36/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '58/1 22/1 0/1' } })
      .withIccProfile('p3')
      .toBuffer();
    const entrada = await sharp(conMetadatos).metadata();
    expect(entrada.exif?.includes(Buffer.from([0x25, 0x88]))).toBe(true); // la etiqueta del GPS (0x8825)
    expect(entrada.icc).toBeDefined();
    const r = await procesarImagen(conMetadatos, 'image/jpeg');
    const salida = await sharp(r.procesada.contenido).metadata();
    expect(salida.exif).toBeUndefined();
    expect(salida.icc).toBeUndefined();
    expect(salida.xmp).toBeUndefined();
    expect(r.procesada.contenido.includes(Buffer.from('CamaraSintetica'))).toBe(false);
  });

  it('rechaza otro formato (FILE_TYPE_NOT_ALLOWED), otro tipo que el declarado o bytes que no son imagen (FILE_CONTENT_INVALID)', async () => {
    expect(await codigo(procesarImagen(await imagen(100, 100, 'gif'), 'image/png'))).toBe('FILE_TYPE_NOT_ALLOWED');
    expect(await codigo(procesarImagen(await imagen(100, 100, 'jpeg'), 'image/png'))).toBe('FILE_CONTENT_INVALID');
    expect(await codigo(procesarImagen(Buffer.from('esto no es una imagen'), 'image/png'))).toBe('FILE_CONTENT_INVALID');
    const jpeg = await imagen(300, 300, 'jpeg');
    expect(await codigo(procesarImagen(jpeg.subarray(0, jpeg.length - 300), 'image/jpeg'))).toBe('FILE_CONTENT_INVALID');
  });

  it('rechaza medidas fuera de 64 a 8000 px por lado (FILE_CONTENT_INVALID)', async () => {
    expect(await codigo(procesarImagen(await imagen(63, 200, 'png'), 'image/png'))).toBe('FILE_CONTENT_INVALID');
    expect(await codigo(procesarImagen(await imagen(8001, 64, 'png'), 'image/png'))).toBe('FILE_CONTENT_INVALID');
    expect(await codigo(procesarImagen(await imagen(64, 64, 'png'), 'image/png'))).toBe('SIN ERROR');
  });
});

describe('DL-191 · TEST-REC-001 a 003: la imagen de una receta en dos variantes WebP', () => {
  it('TEST-REC-001 · guarda la grande de 1200 px y la miniatura de 400 px, en WebP, sin agrandar y sin metadatos', async () => {
    const r = await procesarImagen(await imagen(3000, 2000, 'png'), 'image/png', 'VARIANTES_WEBP');
    expect(r.procesada).toMatchObject({ tipo: 'image/webp', ancho: 1200, alto: 800 });
    expect(r.miniatura).toMatchObject({ tipo: 'image/webp', ancho: 400, alto: 267 });
    for (const v of [r.procesada, r.miniatura]) {
      const m = await sharp(v.contenido).metadata();
      expect(m.format).toBe('webp');
      expect(m.exif).toBeUndefined();
      expect(v.bytes).toBe(v.contenido.length);
      expect(v.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    // Una imagen más chica que la miniatura no se agranda.
    const chica = await procesarImagen(await imagen(300, 200, 'jpeg'), 'image/jpeg', 'VARIANTES_WEBP');
    expect(chica.procesada).toMatchObject({ ancho: 300, alto: 200 });
    expect(chica.miniatura).toMatchObject({ ancho: 300, alto: 200 });
  });

  it('TEST-REC-002 · la foto de una comida y la imagen de un ejercicio: WebP de 1600 px (2026-12-02), con su miniatura de 400 px', async () => {
    const r = await procesarImagen(await imagen(3000, 2000, 'png'), 'image/png');
    expect(r.procesada).toMatchObject({ tipo: 'image/webp', ancho: 1600 });
    expect(r.miniatura).toMatchObject({ tipo: 'image/webp', ancho: 600, alto: 400 });
  });

  it('la miniatura de una foto vertical (3:4, la cámara sin recortar) tiene 400 px en el lado menor: un marco 4:3 con cover no la estira', async () => {
    const vertical = await procesarImagen(await imagen(1500, 2000, 'jpeg'), 'image/jpeg');
    expect(vertical.procesada).toMatchObject({ ancho: 1200, alto: 1600 });
    expect(vertical.miniatura).toMatchObject({ tipo: 'image/webp', ancho: 400, alto: 533 });
    // Con la orientación del EXIF (girada 90°): las medidas son las de la imagen ya orientada.
    const girada = await sharp(await imagen(2000, 1500, 'jpeg')).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const r = await procesarImagen(girada, 'image/jpeg');
    expect(r.procesada).toMatchObject({ ancho: 1200, alto: 1600 });
    expect(r.miniatura).toMatchObject({ ancho: 400, alto: 533 });
    // Una imagen más chica que la miniatura no se agranda.
    expect((await procesarImagen(await imagen(300, 200, 'jpeg'), 'image/jpeg')).miniatura).toMatchObject({ ancho: 300, alto: 200 });
  });

  it('TEST-REC-003 · las variantes de un medio de antes salen de lo guardado (el JPEG de 1600 px)', async () => {
    const guardado = await sharp(await imagen(2400, 1600, 'png')).resize({ width: 1600 }).jpeg({ quality: 82 }).toBuffer();
    const v = await variantesDesdeLoGuardado(guardado);
    expect(v.grande).toMatchObject({ tipo: 'image/webp', ancho: 1200, alto: 800 });
    expect(v.miniatura).toMatchObject({ tipo: 'image/webp', ancho: 400, alto: 267 });
  });
});

describe('Imágenes en WebP · un medio de antes (JPEG de 1600 px) como lo guardaría hoy una subida', () => {
  const jpegDeAntes = async () => sharp(await imagen(2400, 1600, 'png')).resize({ width: 1600 }).jpeg({ quality: 82 }).toBuffer();

  it('la foto de una comida o la imagen de un ejercicio: WebP de 1600 px y su miniatura; la de una receta: la grande de 1200 px', async () => {
    const guardado = await jpegDeAntes();
    const comun = await webpDesdeLoGuardado(guardado, 'WEBP');
    expect(comun.procesada).toMatchObject({ tipo: 'image/webp', ancho: 1600, alto: 1067 });
    expect(comun.miniatura).toMatchObject({ tipo: 'image/webp', ancho: 600, alto: 400 });
    expect(comun.procesada.bytes).toBeLessThan(guardado.length);
    const deReceta = await webpDesdeLoGuardado(guardado, 'VARIANTES_WEBP');
    expect(deReceta.procesada).toMatchObject({ tipo: 'image/webp', ancho: 1200, alto: 800 });
    expect(deReceta.miniatura).toMatchObject({ ancho: 400, alto: 267 });
    expect((await sharp(comun.procesada.contenido).metadata()).format).toBe('webp');
    expect(await miniaturaDesdeLoGuardado(guardado)).toMatchObject({ ancho: 600, alto: 400 });
    const verticalDeAntes = await sharp(await imagen(1200, 1600, 'png')).jpeg({ quality: 82 }).toBuffer();
    expect(await miniaturaDesdeLoGuardado(verticalDeAntes)).toMatchObject({ ancho: 400, alto: 533 });
  });

  it('lo guardado que no se decodifica es GuardadoIlegible (el comando lo informa y sigue)', async () => {
    const guardado = await jpegDeAntes();
    await expect(webpDesdeLoGuardado(guardado.subarray(0, 200), 'WEBP')).rejects.toBeInstanceOf(GuardadoIlegible);
  });
});
