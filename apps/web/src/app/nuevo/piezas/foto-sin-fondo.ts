'use client';

/**
 * La foto de un ejercicio lista para mostrar: sin su fondo blanco (`recorte.ts`) y ajustada a la figura. Una que no tiene
 * fondo blanco va como vino.
 *
 * Se recorta una vez por foto y se recuerda mientras dura la sesión, de a una para no trabar la pantalla. Lo que ya está
 * recortado no se vuelve a pedir: cada pedido de una imagen es un acceso que cuenta para el límite de lecturas. Mientras llega
 * la grande, o si no llega, va la chica que ya se vio en la lista. Una que no se pudo leer se pide de nuevo cuando vuelve la conexión.
 */
import type { VarianteDeMedio } from '@be/domain';
import { useEffect, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { useImagenDeMedio } from '../../../lib/medios';
import { crearEstante } from '../datos/estante';
import type { SesionPerdida } from '../datos/usar-estante';
import { sacarElFondoBlanco } from './recorte';
import { pedirRutasNuevas } from './rutas-que-vencen';

interface FotoLista {
  /** Como dirección `data:`: la política del sitio no deja mostrar otra cosa (`lib/medios.ts`). */
  readonly src: string;
  readonly recortada: boolean;
}
/** Una foto que ya vino con su ruta: en Administración no hay una sesión de profesional con que pedir el acceso. */
export interface FotoFirmada {
  /** Sin ruta, se espera a la que traiga la próxima lectura. */
  readonly ruta: string | null;
  /** Volver a leer lo que la trae: las rutas duran poco. */
  readonly releer: () => void;
}
const HASTA_QUE_SE_LEA = '9999-12-31T00:00:00.000Z';

export type EstadoDeLaFoto = { readonly tipo: 'espera' } | { readonly tipo: 'falla'; readonly reintentar: () => void } | ({ readonly tipo: 'lista' } & FotoLista);

const listas = crearEstante<FotoLista, never>(1);
alSalirDeLaSesion(() => listas.olvidar());

/** El lado mayor con el que se trabaja: alcanza para verla grande y se recorta en un parpadeo. */
const LADO_MAXIMO = 1000;

/** Con `medioId` en `null` (no tiene, o todavía no está por verse), no pide nada. */
export function useFotoSinFondo(token: string, medioId: string | null, variante: VarianteDeMedio, sesionPerdida: SesionPerdida, firmada: FotoFirmada | null = null): EstadoDeLaFoto {
  const clave = medioId ? `${medioId}|${variante}` : null;
  const lista = useSyncExternalStore(
    listas.suscribir,
    () => (clave ? listas.ver(clave) : undefined),
    () => undefined,
  );
  const seSabe = lista?.tipo === 'lista' || (firmada !== null && firmada.ruta === null);
  const rutas = firmada?.ruta ? { thumbnail: firmada.ruta, large: firmada.ruta, expiresAt: HASTA_QUE_SE_LEA } : null;
  const { estado, recargar: pedirOtroAcceso } = useImagenDeMedio(token, seSabe ? null : medioId, sesionPerdida, { recordar: true, variante, rutas });
  const recargar = firmada?.releer ?? pedirOtroAcceso;
  const comoVino = estado.tipo === 'lista' ? estado.dataUrl : null;
  useEffect(() => {
    if (clave && comoVino) listas.pedir(clave, async () => ({ tipo: 'lista', valor: await sinFondo(comoVino) }));
  }, [clave, comoVino]);
  const fallo = medioId !== null && estado.tipo === 'fallo';
  useEffect(() => {
    if (!fallo) return undefined;
    const deNuevo = () => void recargar();
    window.addEventListener('online', deNuevo);
    return () => window.removeEventListener('online', deNuevo);
  }, [fallo, recargar]);
  const [vencida, releer] = [fallo ? (firmada?.ruta ?? null) : null, firmada?.releer];
  useEffect(() => {
    if (vencida && releer) pedirRutasNuevas(vencida, releer);
  }, [vencida, releer]);
  if (lista?.tipo === 'lista') return { tipo: 'lista', ...lista.valor };
  const chica = medioId && variante === 'large' ? listas.ver(`${medioId}|thumbnail`) : undefined;
  if (chica?.tipo === 'lista') return { tipo: 'lista', ...chica.valor };
  return fallo ? { tipo: 'falla', reintentar: () => void recargar() } : { tipo: 'espera' };
}

/** Si el navegador no puede (no la decodifica, no hay lienzo), la foto va como vino: es mejor que ninguna. */
async function sinFondo(comoVino: string): Promise<FotoLista> {
  const tal = { src: comoVino, recortada: false };
  try {
    const imagen = new Image();
    imagen.src = comoVino;
    await imagen.decode();
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.naturalWidth, imagen.naturalHeight));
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
    return { src: lienzo.toDataURL('image/webp', 0.9), recortada: true };
  } catch {
    return tal;
  }
}
