/**
 * Grabar la dirección de una máquina en una etiqueta NFC, desde el mismo navegador. Hoy lo hace Chrome en Android: donde no se puede, el
 * botón no aparece y queda «Copiar la dirección». La etiqueta no se bloquea: es para siempre, y la dirección de BE todavía puede cambiar.
 */
export interface GrabadorDeEtiquetas {
  write(mensaje: { records: { recordType: 'url'; data: string }[] }, opciones: { signal: AbortSignal }): Promise<void>;
}
type ConGrabador = { readonly NDEFReader?: new () => GrabadorDeEtiquetas };

export const sePuedeGrabar = (donde: object): boolean => typeof (donde as ConGrabador).NDEFReader === 'function';

export type ComoSalioLaEtiqueta = 'grabada' | 'cancelada' | { readonly falla: string };

const FALLAS: Readonly<Record<string, string>> = {
  NotAllowedError: 'El teléfono no dio permiso para usar NFC. Se cambia en los permisos del sitio.',
  NotSupportedError: 'Este teléfono no tiene NFC, o la etiqueta no sirve.',
  NotReadableError: 'El NFC está apagado. Prendelo en los ajustes del teléfono.',
  NetworkError: 'Se cortó a la mitad. Dejá el teléfono quieto sobre la etiqueta y probá otra vez.',
};

export async function grabarEtiqueta(donde: object, enlace: string, signal: AbortSignal): Promise<ComoSalioLaEtiqueta> {
  try {
    const Grabador = (donde as ConGrabador).NDEFReader;
    if (!Grabador) return { falla: FALLAS.NotSupportedError! };
    await new Grabador().write({ records: [{ recordType: 'url', data: enlace }] }, { signal });
    return 'grabada';
  } catch (e) {
    if (signal.aborted) return 'cancelada';
    return { falla: FALLAS[(e as { name?: string } | null)?.name ?? ''] ?? 'No se pudo grabar. Probá otra vez.' };
  }
}
