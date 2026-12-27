/** Qué fotos de chequeo se ponen lado a lado: la misma pose en dos fechas. La lógica, sin pantalla. */
import { POSES_DE_CHEQUEO, type ChequeoPropio, type PoseDeChequeo } from '@be/domain';

export interface FotoConFecha {
  readonly chequeo: string;
  readonly fecha: string;
  readonly photoId: string;
  readonly image: string;
}

/** Las fotos de una pose, de la más vieja a la más nueva. */
export function fotosDeLaPose(chequeos: readonly ChequeoPropio[], pose: PoseDeChequeo): FotoConFecha[] {
  return chequeos
    .flatMap((c) => c.photos.filter((f) => f.pose === pose).map((f): FotoConFecha => ({ chequeo: c.checkInId, fecha: c.takenOn, photoId: f.photoId, image: f.image })))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Las poses que tienen al menos una foto, en el orden en que se sacan. */
export const posesConFotos = (chequeos: readonly ChequeoPropio[]): PoseDeChequeo[] => POSES_DE_CHEQUEO.filter((p) => fotosDeLaPose(chequeos, p).length > 0);

export interface DosFotos {
  readonly antes: number;
  readonly ahora: number;
}

/**
 * Cuáles dos se ven: las que eligió la persona o, si no, la primera y la última. «Antes» queda siempre antes que «ahora»:
 * así las dos fotos nunca son la misma ni se dan vuelta. `null` si hay menos de dos.
 */
export function dosFotos(fotos: readonly FotoConFecha[], antes: string | null, ahora: string | null): DosFotos | null {
  if (fotos.length < 2) return null;
  const lugar = (id: string | null, si: number): number => {
    const i = fotos.findIndex((f) => f.photoId === id);
    return i < 0 ? si : i;
  };
  const a = Math.min(lugar(antes, 0), fotos.length - 2);
  return { antes: a, ahora: Math.max(a + 1, lugar(ahora, fotos.length - 1)) };
}
