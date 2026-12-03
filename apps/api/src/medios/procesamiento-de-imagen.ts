import { LIMITES_DE_MEDIO, TipoDeImagenSchema, type TipoDeImagen } from '@be/domain';
import { createHash } from 'node:crypto';
import sharp, { type Metadata, type OutputInfo, type Sharp } from 'sharp';
import { errores } from '../http/errores';

// Cada imagen es distinta: el caché de libvips no ahorra nada y retendría memoria.
sharp.cache(false);

const TIPO_DE_FORMATO: Readonly<Record<string, TipoDeImagen>> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Una imagen recodificada: lo que se guarda, con sus medidas y su huella. */
export interface ImagenGuardable<T extends 'image/jpeg' | 'image/webp' = 'image/jpeg' | 'image/webp'> {
  readonly tipo: T;
  readonly bytes: number;
  readonly ancho: number;
  readonly alto: number;
  readonly sha256: string;
  readonly contenido: Buffer;
}

export interface ImagenProcesada {
  readonly original: { readonly tipo: TipoDeImagen; readonly bytes: number; readonly ancho: number; readonly alto: number; readonly sha256: string };
  /** Lo guardado: el WebP de 1600 px, o la grande WebP de 1200 px de una imagen de receta (DL-191). */
  readonly procesada: ImagenGuardable<'image/webp'>;
  /** La miniatura WebP (DL-191; desde el 2026-12-02, de toda imagen): 400 px en el lado mayor (receta) o en el menor (lo demás). */
  readonly miniatura: ImagenGuardable<'image/webp'>;
}

/**
 * Cómo se recodifica (imágenes en WebP, 2026-12-02): `WEBP`, lo de siempre (la foto de una comida, la imagen de un
 * ejercicio), a 1600 px; `VARIANTES_WEBP`, la imagen de una receta (DL-191), con la grande de 1200 px. Las dos, con su
 * miniatura de 400 px.
 */
export type FormaDeGuardar = 'WEBP' | 'VARIANTES_WEBP';

/** La medida y la calidad de lo guardado según la forma: 1600 px a calidad 80, o la grande de una receta (DL-191). */
function guardadoSegun(forma: FormaDeGuardar): { readonly lado: number; readonly calidad: number } {
  return forma === 'VARIANTES_WEBP'
    ? { lado: LIMITES_DE_MEDIO.ladoDeLaGrande, calidad: LIMITES_DE_MEDIO.calidadWebp }
    : { lado: LIMITES_DE_MEDIO.ladoMaximoGuardado, calidad: LIMITES_DE_MEDIO.calidadWebpGuardada };
}

export const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/** El tipo de un `Content-Type` (sin parámetros, en minúsculas), si es uno de los admitidos. */
export function tipoAdmitido(contentType: string | undefined): TipoDeImagen | null {
  const tipo = (contentType ?? '').split(';')[0]!.trim().toLowerCase();
  const r = TipoDeImagenSchema.safeParse(tipo);
  return r.success ? r.data : null;
}

/**
 * DL-120 · validación y recodificación en el servidor (08 §21: EXIF depurado al ingerir).
 * 1. El tipo real sale de los bytes, no de lo declarado: otro formato (GIF, TIFF, HEIF…) es FILE_TYPE_NOT_ALLOWED; uno
 *    admitido pero distinto del declarado, o bytes que no son una imagen, FILE_CONTENT_INVALID.
 * 2. Medidas de 64 a 8000 px por lado y hasta 40 megapíxeles (`limitInputPixels`: una imagen mayor no se decodifica).
 * 3. Decodificación completa: una imagen truncada o con advertencias del decodificador no pasa.
 * 4. Se orienta según el EXIF, se aplana sobre blanco si tiene transparencia, se achica a 1600 px en el lado mayor sin
 *    agrandar y se guarda en WebP de calidad 80 y esfuerzo 6 (imágenes en WebP, 2026-12-02; hasta entonces, JPEG de
 *    calidad 82). `sharp` no copia metadatos salvo que se le pida: EXIF, GPS, ICC y XMP no pasan.
 * 5. El SHA-256 de lo recibido identifica la subida (repetirla responde el mismo medio); el de lo guardado, el contenido.
 * 6. DL-191 (`VARIANTES_WEBP`, la imagen de una receta): lo guardado es la grande de 1200 px, a calidad 78.
 * 7. Toda imagen lleva su miniatura WebP (DL-191; desde el 2026-12-02, no solo la de una receta), sin agrandar: la de una
 *    receta, 400 px en el lado mayor; la de una comida o un ejercicio, 400 px en el lado menor (una foto vertical no se
 *    estira en un marco apaisado). Sale de la imagen original orientada, no de lo guardado: no hereda sus artefactos.
 * 8. DL-219 (`PERFIL`, la foto de perfil): cuadrada, recortada al centro, de 640 px con su miniatura de 256 px.
 */
export async function procesarImagen(bytes: Buffer, tipoDeclarado: TipoDeImagen, forma: FormaDeGuardar | 'PERFIL' = 'WEBP'): Promise<ImagenProcesada> {
  let metadatos: Metadata;
  try {
    metadatos = await sharp(bytes, { limitInputPixels: false }).metadata();
  } catch {
    throw errores.contenidoDeArchivoInvalido([{ code: 'NOT_AN_IMAGE', path: '(body)' }]);
  }
  const tipoReal = metadatos.format ? TIPO_DE_FORMATO[metadatos.format] : undefined;
  if (!tipoReal) throw errores.tipoDeArchivoNoAdmitido([{ code: 'FILE_TYPE_NOT_ALLOWED', path: '(body)' }]);
  if (tipoReal !== tipoDeclarado) throw errores.contenidoDeArchivoInvalido([{ code: 'CONTENT_DIFFERS_FROM_DECLARED_TYPE', path: '(body)' }]);
  const ancho = metadatos.width ?? 0;
  const alto = metadatos.height ?? 0;
  const { ladoMinimo, ladoMaximo, pixelesMaximos } = LIMITES_DE_MEDIO;
  if (ancho < ladoMinimo || alto < ladoMinimo || ancho > ladoMaximo || alto > ladoMaximo || ancho * alto > pixelesMaximos) {
    throw errores.contenidoDeArchivoInvalido([{ code: 'IMAGE_DIMENSIONS_OUT_OF_RANGE', path: '(body)' }]);
  }
  const original = { tipo: tipoReal, bytes: bytes.length, ancho, alto, sha256: sha256(bytes) };
  const base = () => {
    const imagen = sharp(bytes, { limitInputPixels: pixelesMaximos, failOn: 'warning' }).rotate();
    return metadatos.hasAlpha ? imagen.flatten({ background: '#ffffff' }) : imagen;
  };
  try {
    // Una después de la otra: dos decodificaciones a la vez de una imagen de 40 megapíxeles duplicarían la memoria.
    if (forma === 'PERFIL') {
      // DL-219: la foto de perfil, cuadrada y recortada al centro (el website ya la manda recortada), sin agrandar.
      const menor = Math.min(ancho, alto);
      const procesada = await cuadradoDeLado(base(), LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil, menor, LIMITES_DE_MEDIO.calidadWebpGuardada);
      const miniatura = await cuadradoDeLado(base(), LIMITES_DE_MEDIO.ladoDeLaMiniaturaDePerfil, menor);
      return { original, procesada, miniatura };
    }
    const { lado, calidad } = guardadoSegun(forma);
    const procesada = await webpDeLado(base(), lado, calidad);
    const miniatura = await miniaturaSegun(forma, base(), procesada);
    return { original, procesada, miniatura };
  } catch {
    throw errores.contenidoDeArchivoInvalido([{ code: 'IMAGE_NOT_DECODABLE', path: '(body)' }]);
  }
}

/** La miniatura según la forma: la de una receta, 400 px en el lado mayor (DL-191); la de lo demás, en el lado menor. */
function miniaturaSegun(forma: FormaDeGuardar, imagen: Sharp, guardado: { readonly ancho: number; readonly alto: number }): Promise<ImagenGuardable<'image/webp'>> {
  return forma === 'VARIANTES_WEBP' ? webpDeLado(imagen, LIMITES_DE_MEDIO.ladoDeLaMiniatura) : miniaturaDeLadoMenor(imagen, guardado);
}

/**
 * Imágenes en WebP (2026-12-02) · la miniatura de la foto de una comida o de la imagen de un ejercicio: 400 px en el lado
 * MENOR, sin pasar las medidas de lo guardado. La app la pide para un marco chico con `cover` (la foto de una comida en
 * «Hoy», 4:3, en las APK 0.32 y 0.33 ya publicadas): con 400 px en el lado mayor, una foto vertical (la cámara saca 3:4 y
 * el selector no recorta) quedaba de 300 × 400 y el marco la estiraba hasta 1,67×, más que el 1,25× que la app tolera.
 * Con 400 px en el lado menor (una vertical, 400 × 533), ningún marco que elige la miniatura la estira de más. La de una
 * receta sigue como en DL-191 (sus marcos son apaisados y su miniatura ya estaba aprobada).
 */
async function miniaturaDeLadoMenor(imagen: Sharp, guardado: { readonly ancho: number; readonly alto: number }): Promise<ImagenGuardable<'image/webp'>> {
  const escala = Math.min(1, LIMITES_DE_MEDIO.ladoDeLaMiniatura / Math.min(guardado.ancho, guardado.alto));
  // Las dos medidas, calculadas acá: el lado menor queda en 400 justos (con `fill` la proporción se corre menos de un píxel).
  const salida = await imagen
    .resize({ width: Math.max(1, Math.round(guardado.ancho * escala)), height: Math.max(1, Math.round(guardado.alto * escala)), fit: 'fill' })
    .webp({ quality: LIMITES_DE_MEDIO.calidadWebp, effort: LIMITES_DE_MEDIO.esfuerzoWebp })
    .toBuffer({ resolveWithObject: true });
  return guardable('image/webp', salida);
}

function guardable<T extends 'image/jpeg' | 'image/webp'>(tipo: T, salida: { data: Buffer; info: OutputInfo }): ImagenGuardable<T> {
  return { tipo, bytes: salida.data.length, ancho: salida.info.width, alto: salida.info.height, sha256: sha256(salida.data), contenido: salida.data };
}

/** Un WebP con el lado mayor en `lado` px (sin agrandar), con la calidad dada (la de las variantes, por omisión) y el esfuerzo de `LIMITES_DE_MEDIO`. */
async function webpDeLado(imagen: Sharp, lado: number, calidad: number = LIMITES_DE_MEDIO.calidadWebp): Promise<ImagenGuardable<'image/webp'>> {
  const salida = await imagen
    .resize({ width: lado, height: lado, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: calidad, effort: LIMITES_DE_MEDIO.esfuerzoWebp })
    .toBuffer({ resolveWithObject: true });
  return guardable('image/webp', salida);
}

/**
 * DL-219 · un WebP cuadrado de `lado` px (o del lado menor de la imagen, si es más chica: nunca se agranda), recortado al
 * centro. Es la foto de perfil y su miniatura.
 */
async function cuadradoDeLado(imagen: Sharp, lado: number, ladoMenor: number, calidad: number = LIMITES_DE_MEDIO.calidadWebp): Promise<ImagenGuardable<'image/webp'>> {
  const l = Math.max(1, Math.min(lado, ladoMenor));
  const salida = await imagen
    .resize({ width: l, height: l, fit: 'cover', position: 'centre' })
    .webp({ quality: calidad, effort: LIMITES_DE_MEDIO.esfuerzoWebp })
    .toBuffer({ resolveWithObject: true });
  return guardable('image/webp', salida);
}

/** Lo que estaba guardado y no se pudo decodificar: el comando lo informa y sigue con el resto. */
export class GuardadoIlegible extends Error {}

/**
 * Imágenes en WebP (2026-12-02) · un medio de antes (un JPEG ya recodificado por BE: orientado, sin metadatos ni
 * transparencia) en WebP, como lo guardaría hoy una subida nueva: la imagen de una receta (`VARIANTES_WEBP`), la grande de
 * 1200 px a calidad 78; lo demás (`WEBP`), 1600 px a calidad 80, sin agrandar. Con su miniatura de 400 px. Se decodifica
 * con los mismos límites; si no se puede, `GuardadoIlegible`.
 */
export async function webpDesdeLoGuardado(guardado: Buffer, forma: FormaDeGuardar): Promise<{ readonly procesada: ImagenGuardable<'image/webp'>; readonly miniatura: ImagenGuardable<'image/webp'> }> {
  const base = () => sharp(guardado, { limitInputPixels: LIMITES_DE_MEDIO.pixelesMaximos, failOn: 'error' });
  try {
    const { lado, calidad } = guardadoSegun(forma);
    const procesada = await webpDeLado(base(), lado, calidad);
    const miniatura = await miniaturaSegun(forma, base(), procesada);
    return { procesada, miniatura };
  } catch {
    throw new GuardadoIlegible('lo guardado no se pudo decodificar');
  }
}

/**
 * La miniatura de lo guardado de una foto de comida o de la imagen de un ejercicio (un medio de antes sin ella), para
 * servirla la primera vez que se pide: 400 px en el lado menor, como una subida nueva.
 */
export async function miniaturaDesdeLoGuardado(guardado: Buffer): Promise<ImagenGuardable<'image/webp'>> {
  const base = () => sharp(guardado, { limitInputPixels: LIMITES_DE_MEDIO.pixelesMaximos, failOn: 'error' });
  const { width, height } = await base().metadata();
  if (!width || !height) throw new GuardadoIlegible('lo guardado no tiene medidas');
  return miniaturaDeLadoMenor(base(), { ancho: width, alto: height });
}

/**
 * DL-191 (REC-D02) · las variantes de un medio de antes, desde lo que ya está guardado (el JPEG de 1600 px, sin
 * metadatos): la grande de 1200 px y la miniatura de 400 px, en WebP. Es lo guardado por BE: se decodifica igual con los
 * mismos límites, y si no se puede (no debería pasar), quien llama sirve lo guardado.
 */
export async function variantesDesdeLoGuardado(guardado: Buffer): Promise<{ readonly grande: ImagenGuardable<'image/webp'>; readonly miniatura: ImagenGuardable<'image/webp'> }> {
  const base = () => sharp(guardado, { limitInputPixels: LIMITES_DE_MEDIO.pixelesMaximos, failOn: 'error' });
  const grande = await webpDeLado(base(), LIMITES_DE_MEDIO.ladoDeLaGrande);
  const miniatura = await webpDeLado(base(), LIMITES_DE_MEDIO.ladoDeLaMiniatura);
  return { grande, miniatura };
}
