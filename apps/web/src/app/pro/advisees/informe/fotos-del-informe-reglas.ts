/**
 * Las reglas de las fotos de chequeo en el informe (pedido de Dirección del 2026-12-10), sin React: con qué comparación
 * nace un hallazgo con fotos en el armado, y qué foto se baja y cómo se muestra en las salidas. Las prueba
 * `test/informe-fotos.test.mjs`.
 */
import { chequeosConLaPose, comparacionInicial, POSES_DE_CHEQUEO, type InformeParaLasSalidas, type PoseDeChequeo } from '@be/domain';
import type { ModoDeComparar } from '../../../../components/comparador-de-fotos';
import type { ChequeoDelComparador, FotoDelComparador } from '../../../../lib/fotos-de-chequeo';

/** Cómo se compara, del informe al comparador. */
export const MODO_EN_EL_COMPARADOR: Readonly<Record<'SIDE_BY_SIDE' | 'CURTAIN', ModoDeComparar>> = { SIDE_BY_SIDE: 'lado-a-lado', CURTAIN: 'cortina' };

/** La ruta vale 15 minutos desde que se lee el informe: un minuto antes, se vuelve a leer. */
export const VIDA_DE_LAS_FOTOS_MS = 14 * 60_000;

/** Una foto de un hallazgo: su clave (el número del hallazgo y el lado), cómo viene y su ruta. */
export interface FotoDelInforme {
  readonly clave: string;
  readonly estado: 'AVAILABLE' | 'WITHDRAWN' | 'UNAVAILABLE';
  readonly ruta: string | null;
}

export const claveDeLaFoto = (numero: number, lado: 'A' | 'B'): string => `${numero}-${lado}`;

/** Las fotos de los hallazgos con fotos de un informe, en el orden de los hallazgos. */
export function fotosDelInforme(informe: Pick<InformeParaLasSalidas, 'findings'>): FotoDelInforme[] {
  return informe.findings.flatMap((h) => {
    const e = h.evidence;
    if (e.kind !== 'PHOTOS') return [];
    return [
      { clave: claveDeLaFoto(h.number, 'A'), estado: e.checkA.state, ruta: e.checkA.imagePath },
      { clave: claveDeLaFoto(h.number, 'B'), estado: e.checkB.state, ruta: e.checkB.imagePath },
    ];
  });
}

/** Lo que se muestra de una foto antes de bajarla (o si no se puede): cargando, retirada o no disponible. */
export function estadoSinBajar(f: FotoDelInforme): FotoDelComparador {
  if (f.estado === 'WITHDRAWN') return { estado: 'retirada' };
  if (f.estado === 'UNAVAILABLE' || !f.ruta) return { estado: 'no-disponible' };
  return { estado: 'cargando' };
}

/**
 * La comparación con que nace un hallazgo con fotos: la primera pose con dos chequeos, y los dos que elige el comparador al
 * abrirse (el más viejo y el más nuevo). `null` si ninguna pose tiene dos.
 */
export function comparacionParaAgregar(chequeos: readonly ChequeoDelComparador[]): { readonly pose: PoseDeChequeo; readonly checkAId: string; readonly checkBId: string } | null {
  const paraComparar = chequeos.map((c) => ({ id: c.id, fecha: c.fecha, poses: c.fotos.map((f) => f.pose) }));
  const pose = POSES_DE_CHEQUEO.find((p) => chequeosConLaPose(paraComparar, p).length >= 2);
  if (!pose) return null;
  const par = comparacionInicial(paraComparar, pose, null);
  return par.antes && par.despues && par.antes !== par.despues ? { pose, checkAId: par.antes, checkBId: par.despues } : null;
}

/** Un lado de la comparación guardada: su foto, si sigue en la lista (`null`: «foto retirada»), y la fecha de su chequeo. */
export interface LadoGuardado {
  readonly fotoId: string | null;
  readonly fecha: string;
}

/**
 * Revisión del PR 397 · la comparación que guardó el hallazgo, tal cual, contra lo que hoy se puede comparar (API-FCH-05).
 * Si un chequeo ya no está con esa pose (se borró, se dejó de compartir o quedó afuera del tope), ese lado es «foto
 * retirada» y la comparación no está `completa`: el armado no la cambia solo por otra; la elige el profesional a mano.
 */
export function comparacionGuardada(chequeos: readonly ChequeoDelComparador[], e: { readonly pose: PoseDeChequeo; readonly checkAId: string; readonly checkBId: string }): { readonly antes: LadoGuardado; readonly despues: LadoGuardado; readonly completa: boolean } {
  const lado = (checkId: string): LadoGuardado => {
    const c = chequeos.find((x) => x.id === checkId);
    return { fotoId: c?.fotos.find((f) => f.pose === e.pose)?.fotoId ?? null, fecha: c?.fecha ?? '' };
  };
  const antes = lado(e.checkAId);
  const despues = lado(e.checkBId);
  return { antes, despues, completa: antes.fotoId !== null && despues.fotoId !== null };
}
