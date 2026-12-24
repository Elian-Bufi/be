import localFont from 'next/font/local';

/**
 * Las letras de la versión nueva del espacio profesional (`app/nuevo/`; Dirección, 2026-12-24), autoalojadas como las del
 * resto del sitio: los archivos y sus licencias ya estaban en esta carpeta, se sirven desde el mismo origen y solo las pide
 * el marco de la versión nueva, que es el único que las importa.
 * - **Poppins 300 y 500:** los títulos y las cifras grandes, finos.
 * - **Instrument Serif itálica:** una sola palabra, el «vs» entre dos cosas que se miran una al lado de la otra.
 * - **IBM Plex Mono 400:** los ejes de un gráfico y los atajos del teclado.
 * El texto sigue en Inter.
 */
export const letraDeTitulosDeLaVersionNueva = localFont({
  src: [
    { path: './poppins-latin-300.woff2', weight: '300', style: 'normal' },
    { path: './poppins-latin-500.woff2', weight: '500', style: 'normal' },
  ],
  display: 'swap',
  variable: '--letra-be-titulo',
  adjustFontFallback: 'Arial',
  fallback: ['Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
});

export const letraSerifDeLaVersionNueva = localFont({
  src: './instrument-serif-latin-400-italic.woff2',
  weight: '400',
  style: 'italic',
  display: 'swap',
  variable: '--letra-be-serif',
  adjustFontFallback: 'Times New Roman',
  fallback: ['Iowan Old Style', 'Georgia', 'Times New Roman', 'serif'],
});

export const letraDeEjesDeLaVersionNueva = localFont({
  src: './ibm-plex-mono-latin-400.woff2',
  weight: '400',
  style: 'normal',
  display: 'swap',
  variable: '--letra-be-eje',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
});

/** Las tres variables, para la raíz de la versión nueva. */
export const LETRAS_DE_LA_VERSION_NUEVA = `${letraDeTitulosDeLaVersionNueva.variable} ${letraSerifDeLaVersionNueva.variable} ${letraDeEjesDeLaVersionNueva.variable}`;
