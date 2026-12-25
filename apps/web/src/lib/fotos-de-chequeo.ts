/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · las fotos de chequeo en el website del profesional: la lectura de lo que puede comparar
 * (API-FCH-05) y las fotos que mira (API-FCH-06), con lo que ya se cargó guardado hasta que vence su ruta firmada.
 *
 * La parte pura (`chequeosParaElComparador`, `fotosQueFaltan`, `fotosDeLaRespuesta`) no depende de React: la prueba
 * `test/fotos-de-chequeo.test.mjs`. El hook (`useFotosParaComparar`) la usa.
 *
 * Lo que sostiene:
 * - **sin el permiso, nada:** un 404 de API-FCH-05 (la función apagada, sin el permiso propio de la persona, o el PDP que
 *   no lo deja) es «no disponible», y la sección no se muestra; un 404 de API-FCH-06 (el permiso se retiró mientras se
 *   miraba) deja todas las fotos como retiradas;
 * - **retirada no es otra foto:** una foto WITHDRAWN se dibuja como «Foto retirada», nunca se reemplaza (RN-INF-04);
 * - **rutas de vida corta:** cada ruta vence a los 15 minutos; se vuelve a pedir un minuto antes, sin caché.
 */
import type { ChequeosDeLaPersonaResponse, FotosParaElProfesionalResponse, PoseDeChequeo, Resultado } from '@be/domain';
import { venceLaRuta } from './vence-la-ruta';

/** Un chequeo, como lo dibuja el comparador: su fecha y la foto de cada pose. */
export interface ChequeoDelComparador {
  readonly id: string;
  /** `AAAA-MM-DD`. */
  readonly fecha: string;
  readonly fotos: readonly { readonly pose: PoseDeChequeo; readonly fotoId: string }[];
}

/** Lo que se sabe de una foto: lista para mostrar, retirada, cargando o con error. */
export type FotoDelComparador =
  | { readonly estado: 'disponible'; readonly url: string; readonly ancho: number; readonly alto: number; readonly venceMs: number }
  | { readonly estado: 'retirada' }
  /** DL-235 en el informe: con el acceso de hoy no se puede mostrar (sin el permiso, como si no hubiera chequeos). */
  | { readonly estado: 'no-disponible' }
  | { readonly estado: 'cargando' }
  | { readonly estado: 'error' };

/** Antes de que venza la ruta, se pide otra: un minuto de margen. */
export const MARGEN_ANTES_DE_VENCER_MS = 60_000;

/** Los chequeos de API-FCH-05, como los dibuja el comparador. */
export function chequeosParaElComparador(datos: ChequeosDeLaPersonaResponse['data']): ChequeoDelComparador[] {
  return datos.checkIns.map((c) => ({ id: c.checkInId, fecha: c.takenOn, fotos: c.photos.map((f) => ({ pose: f.pose, fotoId: f.photoId })) }));
}

/** Las fotos que hay que pedir: las que no se tienen, las que dieron error y las que vencen pronto. Las retiradas, no. */
export function fotosQueFaltan(ids: readonly (string | null | undefined)[], cargadas: ReadonlyMap<string, FotoDelComparador>, ahoraMs: number): string[] {
  const faltan: string[] = [];
  for (const id of ids) {
    if (!id || faltan.includes(id)) continue;
    const f = cargadas.get(id);
    if (!f || f.estado === 'error' || (f.estado === 'disponible' && f.venceMs - MARGEN_ANTES_DE_VENCER_MS <= ahoraMs)) faltan.push(id);
  }
  return faltan;
}

/**
 * Lo que dice API-FCH-06 de cada foto pedida. Un 404 (el permiso se retiró, o el vínculo ya no lo deja): todas retiradas.
 * Otra falla: error (se puede reintentar). `urlDe` antepone la base de la API a la ruta firmada; `ahoraMs`, cuándo llegó.
 */
export function fotosDeLaRespuesta(pedidas: readonly string[], r: Resultado<FotosParaElProfesionalResponse>, urlDe: (ruta: string) => string, ahoraMs: number): Map<string, FotoDelComparador> {
  const fotos = new Map<string, FotoDelComparador>();
  if (!r.ok) {
    const retiradas = r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND';
    for (const id of pedidas) fotos.set(id, retiradas ? { estado: 'retirada' } : { estado: 'error' });
    return fotos;
  }
  const venceMs = venceLaRuta(r.datos.data.expiresAt, ahoraMs);
  for (const f of r.datos.data.photos) {
    fotos.set(f.photoId, f.status === 'AVAILABLE' ? { estado: 'disponible', url: urlDe(f.image), ancho: f.width, alto: f.height, venceMs } : { estado: 'retirada' });
  }
  // Una pedida que no volvió (no debería pasar): retirada, nunca otra foto en su lugar.
  for (const id of pedidas) if (!fotos.has(id)) fotos.set(id, { estado: 'retirada' });
  return fotos;
}
