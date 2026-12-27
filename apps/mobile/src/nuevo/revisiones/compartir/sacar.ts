/**
 * Sacar una imagen de la revisión, en el teléfono: se fotografía la lámina dibujada a su tamaño real y se abre el menú del
 * teléfono, que ofrece mandarla y también guardarla. En la web es otra cosa: `sacar.web.ts`.
 */
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import type { Lamina } from './lamina';

export interface ImagenParaSacar {
  readonly lamina: Lamina;
  readonly archivo: string;
}
export interface PedidoDeImagenes {
  readonly imagenes: readonly ImagenParaSacar[];
  readonly ancho: number;
  readonly alto: number;
  /** La imagen ya dibujada: en el teléfono, a su tamaño real y fuera de la vista; en la web, la que se está mirando. */
  readonly dibujada: RefObject<View | null>;
}

/** En el teléfono la foto sale de lo dibujado; en la web, de las piezas. */
export const NECESITA_DIBUJARLA = true;
/** El menú del teléfono ya ofrece guardarla. */
export const SE_GUARDA_APARTE = false;

export const sePuedeCompartir = (): boolean => true;

export async function compartirImagenes({ dibujada }: PedidoDeImagenes): Promise<void> {
  if (!dibujada.current || !(await Sharing.isAvailableAsync())) throw new Error('No se puede compartir desde este teléfono.');
  const uri = await captureRef(dibujada, { format: 'png', quality: 1, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Guardar o compartir la imagen' });
}

export async function guardarImagenes(pedido: PedidoDeImagenes): Promise<void> {
  await compartirImagenes(pedido);
}
