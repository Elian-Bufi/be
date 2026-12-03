import localFont from 'next/font/local';

/**
 * Las letras de la portada de alta gama (pedido de Dirección del 2026-12-02, maqueta A aprobada), autoalojadas como las
 * del resto del sitio (`letra.ts`): viven al lado de este módulo, se sirven desde el mismo origen (`font-src 'self'`) y
 * solo las pide la portada, que es la única que las importa.
 * - **Poppins 300 y 500**: los títulos, finos (la marca, más liviana que el 600 de los momentos de marca del escritorio).
 * - **Instrument Serif itálica**: una sola frase por título («en el tiempo», «las mismas fechas»).
 * - **IBM Plex Mono 400 y 500**: fechas, unidades y rótulos del instrumento.
 * Las tres son de la SIL Open Font License 1.1 (LICENCIA-POPPINS.txt, LICENCIA-INSTRUMENT-SERIF.txt y
 * LICENCIA-IBM-PLEX-MONO.txt), del paquete Fontsource 5.3.0, con el subconjunto latino. El texto corrido sigue en Inter.
 */
export const letraDeTitulosDeLaPortada = localFont({
  src: [
    { path: './poppins-latin-300.woff2', weight: '300', style: 'normal' },
    { path: './poppins-latin-500.woff2', weight: '500', style: 'normal' },
  ],
  display: 'swap',
  variable: '--letra-portada-titulo',
  adjustFontFallback: 'Arial',
  fallback: ['Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
});

export const letraSerifDeLaPortada = localFont({
  src: './instrument-serif-latin-400-italic.woff2',
  weight: '400',
  style: 'italic',
  display: 'swap',
  variable: '--letra-portada-serif',
  adjustFontFallback: 'Times New Roman',
  fallback: ['Iowan Old Style', 'Georgia', 'Times New Roman', 'serif'],
});

export const letraDeDatosDeLaPortada = localFont({
  src: [
    { path: './ibm-plex-mono-latin-400.woff2', weight: '400', style: 'normal' },
    { path: './ibm-plex-mono-latin-500.woff2', weight: '500', style: 'normal' },
  ],
  display: 'swap',
  variable: '--letra-portada-dato',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
});

/** Las tres variables, para la raíz de la portada. */
export const LETRAS_DE_LA_PORTADA = `${letraDeTitulosDeLaPortada.variable} ${letraSerifDeLaPortada.variable} ${letraDeDatosDeLaPortada.variable}`;
