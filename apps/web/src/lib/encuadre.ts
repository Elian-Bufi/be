/**
 * DL-219 · el encuadre cuadrado de la foto de perfil, sin React: la cuenta con que el recorte de la cuenta dibuja la vista
 * y el cuadrado que se sube. Pruebas en `apps/web/test/foto-de-perfil.test.mjs`.
 */

/** El zoom más grande: tres veces el encuadre que cubre el cuadrado. */
export const ZOOM_MAXIMO = 3;

export interface Encuadre {
  /** 1 = la foto cubre justo el cuadrado; hasta `ZOOM_MAXIMO`. */
  readonly zoom: number;
  /** De −1 (el borde izquierdo o de arriba) a 1 (el derecho o de abajo); 0 = centrado. */
  readonly x: number;
  readonly y: number;
}

export const ENCUADRE_INICIAL: Encuadre = { zoom: 1, x: 0, y: 0 };

const entre = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Dónde se dibuja una foto de `ancho` × `alto` para un cuadrado de `lado`: la escala que la cubre por el zoom, y el
 * corrimiento según la posición, sin dejar nunca un borde vacío. Es la misma cuenta para la vista y para lo que se sube.
 */
export function dondeDibujar(ancho: number, alto: number, lado: number, e: Encuadre): { readonly dx: number; readonly dy: number; readonly dw: number; readonly dh: number } {
  const escala = Math.max(lado / ancho, lado / alto) * entre(e.zoom, 1, ZOOM_MAXIMO);
  const dw = ancho * escala;
  const dh = alto * escala;
  return { dx: (lado - dw) / 2 - (entre(e.x, -1, 1) * (dw - lado)) / 2, dy: (lado - dh) / 2 - (entre(e.y, -1, 1) * (dh - lado)) / 2, dw, dh };
}

/**
 * Arrastrar la foto `desplazamientoX` × `desplazamientoY` píxeles sobre un lienzo de `lado`: la posición nueva. Arrastrar
 * hacia la derecha muestra más de la izquierda; en un eje sin margen (la foto justa), queda centrada.
 */
export function arrastrar(ancho: number, alto: number, lado: number, desde: Encuadre, desplazamientoX: number, desplazamientoY: number): Encuadre {
  const d = dondeDibujar(ancho, alto, lado, desde);
  const libreX = (d.dw - lado) / 2;
  const libreY = (d.dh - lado) / 2;
  return {
    zoom: desde.zoom,
    x: libreX > 0 ? entre(desde.x - desplazamientoX / libreX, -1, 1) : 0,
    y: libreY > 0 ? entre(desde.y - desplazamientoY / libreY, -1, 1) : 0,
  };
}
