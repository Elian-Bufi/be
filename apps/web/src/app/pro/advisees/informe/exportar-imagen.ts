/**
 * DL-236 · el recap como imagen (RD-05), del lado del cliente y sin bibliotecas: la pantalla del recap ya está dibujada en
 * la página a su tamaño real (1080 de ancho); se copia con los estilos que el navegador le calculó, con las letras de BE
 * (Poppins e Inter, autoalojadas) y las imágenes adentro, se pone en un SVG y el SVG se pasa a un lienzo, que da el PNG.
 * Lo marcado con `data-no-exportar` (las zonas seguras dibujadas para mirar) no sale en la imagen.
 */

const leerComoDatos = (b: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

async function comoDatos(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const r = await fetch(url);
  return leerComoDatos(await r.blob());
}

/** Las reglas @font-face de la página (las de next/font), con sus archivos adentro. */
async function letrasDeLaPagina(): Promise<string> {
  const reglas: string[] = [];
  for (const hoja of Array.from(document.styleSheets)) {
    let lista: CSSRuleList;
    try {
      lista = hoja.cssRules;
    } catch {
      continue;
    }
    for (const regla of Array.from(lista)) {
      if (!(regla instanceof CSSFontFaceRule)) continue;
      let texto = regla.cssText;
      for (const m of texto.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) {
        try {
          texto = texto.replace(m[0], `url(${await comoDatos(new URL(m[2]!, hoja.href ?? window.location.href).href)})`);
        } catch {
          // Sin ese archivo, la imagen sale con la letra de respaldo.
        }
      }
      reglas.push(texto);
    }
  }
  return reglas.join('\n');
}

/** Copia los estilos calculados de cada elemento a su copia: la imagen no ve las hojas de estilo de la página. */
function conEstilos(original: Element, copia: Element): void {
  const cs = window.getComputedStyle(original);
  const declaraciones: string[] = [];
  for (let k = 0; k < cs.length; k++) {
    const p = cs.item(k);
    declaraciones.push(`${p}:${cs.getPropertyValue(p)}`);
  }
  copia.setAttribute('style', declaraciones.join(';'));
  const hijos = Array.from(original.children);
  const copias = Array.from(copia.children);
  hijos.forEach((h, k) => {
    if (copias[k]) conEstilos(h, copias[k]!);
  });
}

/** El PNG de un nodo ya dibujado a su tamaño real. */
export async function imagenDelNodo(nodo: HTMLElement, ancho: number, alto: number): Promise<Blob> {
  await document.fonts.ready;
  const copia = nodo.cloneNode(true) as HTMLElement;
  conEstilos(nodo, copia);
  copia.querySelectorAll('[data-no-exportar]').forEach((e) => e.remove());
  copia.style.transform = 'none';
  copia.style.margin = '0';
  for (const img of Array.from(copia.querySelectorAll('img'))) {
    try {
      img.setAttribute('src', await comoDatos(img.src));
    } catch {
      img.remove();
    }
  }
  const letras = await letrasDeLaPagina();
  const html = new XMLSerializer().serializeToString(copia);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}"><foreignObject x="0" y="0" width="${ancho}" height="${alto}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${letras}</style>${html}</div></foreignObject></svg>`;
  const imagen = new Image();
  imagen.decoding = 'sync';
  const listo = new Promise<void>((resolve, reject) => {
    imagen.onload = () => resolve();
    imagen.onerror = () => reject(new Error('No se pudo armar la imagen.'));
  });
  imagen.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await listo;
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('Este navegador no deja armar la imagen.');
  ctx.drawImage(imagen, 0, 0, ancho, alto);
  return new Promise<Blob>((resolve, reject) => lienzo.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo armar la imagen.'))), 'image/png'));
}

/** Descarga un archivo armado en el navegador. */
export function descargar(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
