'use client';

/**
 * El cuadrado de tu foto que se sube: 640 puntos por lado, con el mismo encuadre que se ve en la ventana (`lib/encuadre.ts`). En
 * WebP, o en JPEG si el navegador no sabe. No se manda la foto entera: lo que quedó afuera del encuadre no sale de esta computadora.
 */
import { LIMITES_DE_MEDIO, type TipoDeImagen } from '@be/domain';
import { dondeDibujar, type Encuadre } from '../../../lib/encuadre';
import type { ImagenElegida } from '../../../lib/medios';

const LADO = LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil;

/** Dibuja la foto encuadrada en un lienzo cuadrado. */
export function dibujar(lienzo: HTMLCanvasElement, imagen: HTMLImageElement, encuadre: Encuadre, lado: number): CanvasRenderingContext2D | null {
  if (lienzo.width !== lado) {
    lienzo.width = lado;
    lienzo.height = lado;
  }
  const pincel = lienzo.getContext('2d');
  if (!pincel) return null;
  // Una foto con partes transparentes queda sobre blanco, como la guarda BE.
  pincel.fillStyle = 'white';
  pincel.fillRect(0, 0, lado, lado);
  pincel.imageSmoothingQuality = 'high';
  const d = dondeDibujar(imagen.naturalWidth, imagen.naturalHeight, lado, encuadre);
  pincel.drawImage(imagen, d.dx, d.dy, d.dw, d.dh);
  return pincel;
}

/** `null`: el navegador no pudo armarlo. */
export async function recortar(elegida: ImagenElegida, imagen: HTMLImageElement, encuadre: Encuadre): Promise<ImagenElegida | null> {
  const lienzo = document.createElement('canvas');
  if (!dibujar(lienzo, imagen, encuadre, LADO)) return null;
  for (const tipo of ['image/webp', 'image/jpeg'] satisfies TipoDeImagen[]) {
    const contenido = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, tipo, 0.9));
    if (contenido?.type === tipo && contenido.size > 0) return { ...elegida, paraSubir: { contenido, tipo }, ancho: LADO, alto: LADO };
  }
  return null;
}
