import type { Metadata } from 'next';

/**
 * Lo que se ve al compartir un enlace de BE en WhatsApp o en una red: título, una frase y la imagen de BE. Es la misma imagen para todas
 * las páginas, y nunca lleva datos de nadie. La dirección del website sale de `next.config.mjs`; sin ella, va sin imagen.
 */
export const direccionDelWebsite = (direccion: string | undefined): URL | undefined => (direccion ? new URL(direccion) : undefined);

export const IMAGEN_AL_COMPARTIR = { url: '/compartir.jpg', width: 1200, height: 630, alt: 'BE: el seguimiento de tus personas, en el tiempo.' } as const;

export function tarjeta(titulo: string, descripcion: string, direccion: string | undefined = process.env.BE_DIRECCION_WEB): Pick<Metadata, 'openGraph' | 'twitter'> {
  const images = direccion ? [IMAGEN_AL_COMPARTIR] : [];
  return {
    openGraph: { type: 'website', locale: 'es_AR', siteName: 'BE', title: titulo, description: descripcion, images },
    twitter: { card: images.length > 0 ? 'summary_large_image' : 'summary', title: titulo, description: descripcion, images },
  };
}
