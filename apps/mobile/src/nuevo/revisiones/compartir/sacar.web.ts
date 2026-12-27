/**
 * Sacar una imagen de la revisión, en la web: el navegador pinta las mismas piezas en un lienzo del tamaño real. Se comparte
 * con el menú del teléfono si el navegador lo tiene; si no, se guarda como archivo. Nada sale del aparato por su cuenta.
 */
import { LETRA } from '../../letra';
import type { Pieza } from './lamina';
import type { PedidoDeImagenes } from './sacar';

export type { ImagenParaSacar, PedidoDeImagenes } from './sacar';

export const NECESITA_DIBUJARLA = false;
export const SE_GUARDA_APARTE = true;

/** `#RRGGBB` con su opacidad. */
const conOpacidad = (color: string, opacidad: number): string => `${color.slice(0, 7)}${Math.round(opacidad * 255).toString(16).padStart(2, '0')}`;

/** La esfera, del mismo archivo que ya muestra la imagen en la pantalla. */
async function laEsfera(dibujada: PedidoDeImagenes['dibujada']): Promise<HTMLImageElement> {
  const enLaPantalla = (dibujada.current as unknown as HTMLElement | null)?.querySelector('image');
  const donde = enLaPantalla?.getAttribute('href') ?? enLaPantalla?.getAttribute('xlink:href');
  if (!donde) throw new Error('No se encontró la esfera.');
  const imagen = new window.Image();
  imagen.src = donde;
  await imagen.decode();
  return imagen;
}

function pintar(c: CanvasRenderingContext2D, p: Pieza, imagen: HTMLImageElement): void {
  switch (p.t) {
    case 'caja':
      c.beginPath();
      c.roundRect(p.x, p.y, p.w, p.h, Math.min(p.r, p.w / 2, p.h / 2));
      if (p.relleno) {
        c.fillStyle = conOpacidad(p.relleno, p.opacidad ?? 1);
        c.fill();
      }
      if (p.borde) {
        c.strokeStyle = p.borde;
        c.lineWidth = 2;
        c.stroke();
      }
      return;
    case 'circulo':
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (p.relleno) {
        c.fillStyle = p.relleno;
        c.fill();
      }
      if (p.borde) {
        c.strokeStyle = p.borde;
        c.lineWidth = p.grosor ?? 2;
        c.stroke();
      }
      return;
    case 'trazo':
      c.strokeStyle = p.color;
      c.lineWidth = p.grosor;
      c.lineCap = p.redondo ? 'round' : 'butt';
      c.lineJoin = 'round';
      c.setLineDash([...(p.cortado ?? [])]);
      c.stroke(new Path2D(p.d));
      c.setLineDash([]);
      return;
    case 'luz': {
      const luz = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      luz.addColorStop(0, conOpacidad(p.color, p.opacidad));
      luz.addColorStop(1, conOpacidad(p.color, 0));
      c.fillStyle = luz;
      c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      return;
    }
    case 'texto':
      c.font = `${p.tamano}px ${LETRA[p.letra]}`;
      // Un navegador que no lo conoce lo ignora: la letra queda apenas más suelta y nada se sale.
      c.letterSpacing = `${p.juntas * p.tamano}px`;
      c.textAlign = p.desde === 'middle' ? 'center' : p.desde;
      c.textBaseline = 'alphabetic';
      c.fillStyle = p.color;
      c.fillText(p.texto, p.x, p.y);
      return;
    case 'esfera':
      c.drawImage(imagen, p.x, p.y, p.lado, p.lado);
  }
}

async function enArchivos({ imagenes, ancho, alto, dibujada }: PedidoDeImagenes): Promise<File[]> {
  const imagen = await laEsfera(dibujada);
  const archivos: File[] = [];
  for (const { lamina, archivo } of imagenes) {
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const c = lienzo.getContext('2d');
    if (!c) throw new Error('El navegador no pudo dibujar la imagen.');
    for (const p of lamina.piezas) pintar(c, p, imagen);
    const datos = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/png'));
    if (!datos) throw new Error('El navegador no pudo guardar la imagen.');
    archivos.push(new File([datos], archivo, { type: 'image/png' }));
  }
  return archivos;
}

/** Si el navegador abre el menú de compartir con una imagen: en un teléfono, casi siempre; en una computadora, casi nunca. */
export function sePuedeCompartir(): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Uint8Array(1)], 'be.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
}

export async function compartirImagenes(pedido: PedidoDeImagenes): Promise<void> {
  const files = await enArchivos(pedido);
  try {
    await navigator.share({ files });
  } catch (e) {
    // Cerrar el menú sin elegir nada no es una falla.
    if (!(e instanceof DOMException && e.name === 'AbortError')) throw e;
  }
}

export async function guardarImagenes(pedido: PedidoDeImagenes): Promise<void> {
  for (const archivo of await enArchivos(pedido)) {
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = archivo.name;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    // Con varias seguidas, el navegador necesita un momento entre una y otra.
    await new Promise((listo) => setTimeout(listo, 250));
    URL.revokeObjectURL(url);
  }
}
