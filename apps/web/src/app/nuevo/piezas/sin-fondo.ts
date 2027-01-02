/**
 * Una foto, sin su fondo blanco y ajustada a la figura: abre la imagen, le saca el fondo (`recorte.ts`) y la devuelve. Sin React ni sesión:
 * la primera hoja de una máquina lleva una copia armada desde acá (`scripts/armar-maquina-primero.mjs`).
 */
import { sacarElFondoBlanco } from './recorte';

export interface FotoLista {
  /** Como dirección `data:`: la política del sitio no deja mostrar otra cosa (`lib/medios.ts`). */
  readonly src: string;
  readonly recortada: boolean;
}

/** El lado mayor con el que se trabaja: alcanza para verla grande y se recorta en un parpadeo. */
const LADO_MAXIMO = 1000;

/**
 * Si el navegador no puede (no la decodifica, no hay lienzo), la foto va como vino: es mejor que ninguna. `recien`: el lienzo ya recortado, para
 * quien quiere mostrarlo sin esperar a que se pase a dirección.
 */
export async function sinFondo(comoVino: string, ladoMaximo = LADO_MAXIMO, recien?: (lienzo: HTMLCanvasElement) => void): Promise<FotoLista> {
  const tal = { src: comoVino, recortada: false };
  try {
    const imagen = new Image();
    imagen.src = comoVino;
    await imagen.decode();
    const escala = Math.min(1, ladoMaximo / Math.max(imagen.naturalWidth, imagen.naturalHeight));
    const [ancho, alto] = [Math.round(imagen.naturalWidth * escala), Math.round(imagen.naturalHeight * escala)];
    const lienzo = document.createElement('canvas');
    const contexto = lienzo.getContext('2d', { willReadFrequently: true });
    if (!contexto) return tal;
    lienzo.width = ancho;
    lienzo.height = alto;
    contexto.imageSmoothingQuality = 'high';
    contexto.drawImage(imagen, 0, 0, ancho, alto);
    const puntos = contexto.getImageData(0, 0, ancho, alto);
    const figura = sacarElFondoBlanco(puntos.data, ancho, alto);
    if (!figura) return tal;
    // Cambiar las medidas del lienzo lo vacía: queda solo la figura.
    lienzo.width = figura.ancho;
    lienzo.height = figura.alto;
    contexto.putImageData(puntos, -figura.x, -figura.y, figura.x, figura.y, figura.ancho, figura.alto);
    if (recien) {
      recien(lienzo);
      // Un respiro, para que se dibuje antes de seguir.
      await new Promise((sigue) => setTimeout(sigue));
    }
    return { src: lienzo.toDataURL('image/webp', 0.9), recortada: true };
  } catch {
    return tal;
  }
}
