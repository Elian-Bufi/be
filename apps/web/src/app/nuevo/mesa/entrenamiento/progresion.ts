/**
 * La progresión en la mesa, sin React: la de una fase, que siguen todos sus ejercicios, o la propia de uno. Es una regla (DL-196 y
 * DL-201): la sesión no cambia, y las cuentas de cada semana son del dominio (`progresiones.ts`). Acá se arma y se deja en la planificación.
 */
import {
  cambiaAlgo,
  cardioDe,
  conProgresion,
  DESCARGA_POR_OMISION,
  progresionDeLaFase,
  progresionDelEjercicio,
  progresionPorOmision,
  sinLaProgresion,
  sinReglaPropia,
  type ModeloDeProgresion,
  type OrigenDeLaProgresion,
  type ProgresionDeLaFase,
} from '@be/domain';
import { aproximacionesDe } from '../../../pro/advisees/training/fases-del-plan';
import { ejerciciosDeLaFase, vistaPreviaDeLaFase, type EjercicioDeLaFase, type FilaDeLaVistaPrevia } from '../../../pro/advisees/training/progresion-del-editor';
import type { Estado } from './borrador';
import { conElEjercicio, sesionEn } from './cambios';
import type { Lugar } from './historia';

/** De quién es: de la fase del lugar (`ejercicio` en `null`) o de un ejercicio de su sesión. */
export interface DeQuien {
  readonly lugar: Lugar;
  readonly ejercicio: number | null;
}
export interface LaQueRige {
  readonly regla: ProgresionDeLaFase | null;
  readonly origen: OrigenDeLaProgresion;
}

const suId = (e: Estado, q: DeQuien): string | null => (q.ejercicio === null ? null : (sesionEn(e.bloques, q.lugar)?.prescriptions[q.ejercicio]?.prescriptionId ?? null));

export function laQueRige(e: Estado, q: DeQuien): LaQueRige {
  const blockId = e.bloques[q.lugar.fase]?.blockId;
  if (q.ejercicio !== null) return progresionDelEjercicio(e.planificacion, blockId, suId(e, q));
  const regla = progresionDeLaFase(e.planificacion, blockId);
  return { regla, origen: regla ? 'FASE' : 'NINGUNA' };
}

/**
 * Con su regla cambiada. La propia de un ejercicio arranca de la que venía siguiendo. Sin modelo ni descarga, la de una fase se va; la
 * de un ejercicio queda, porque dice que ese no cambia aunque la fase sí.
 */
export function conLaRegla(e: Estado, q: DeQuien, cambio: (r: ProgresionDeLaFase) => ProgresionDeLaFase, nuevoId: () => string): Estado {
  const b = e.bloques[q.lugar.fase];
  if (!b) return e;
  const antes = laQueRige(e, q).regla;
  // Un plan viejo puede no tener identificadores, y la regla los nombra.
  const blockId = b.blockId ?? nuevoId();
  const id = q.ejercicio === null ? null : (suId(e, q) ?? nuevoId());
  const conFase: Estado = b.blockId ? e : { ...e, bloques: e.bloques.map((x, n) => (n === q.lugar.fase ? { ...x, blockId } : x)) };
  const estado = q.ejercicio === null ? conFase : conElEjercicio(conFase, q.lugar, q.ejercicio, (p) => ({ ...p, prescriptionId: id! }));
  const regla: ProgresionDeLaFase = { ...cambio(antes ?? progresionPorOmision(blockId, null, 0)), blockId, prescriptionIds: id === null ? null : [id] };
  return { ...estado, planificacion: id === null && !cambiaAlgo(regla) ? sinLaProgresion(estado.planificacion, regla) : conProgresion(estado.planificacion, regla) };
}

/** Un ejercicio vuelve a seguir la de su fase. */
export function comoLaFase(e: Estado, q: DeQuien): Estado {
  const id = suId(e, q);
  return id === null ? e : { ...e, planificacion: sinReglaPropia(e.planificacion, [id]) };
}

/** Lo que admite el contrato en `repRange`. */
export const TOPE_DEL_RANGO = 50;

/** Otro modelo. La semana de descarga queda: se combina con cualquiera. */
export function conElModelo(r: ProgresionDeLaFase, modelo: ModeloDeProgresion | null, paso: number, rango: { readonly min: number; readonly max: number } | null): ProgresionDeLaFase {
  const nueva = progresionPorOmision(r.blockId, modelo, paso);
  // La regla va hasta 50 repeticiones; el ejercicio puede pedir más.
  const suyo = rango && { min: Math.min(rango.min, TOPE_DEL_RANGO - 1), max: Math.min(rango.max, TOPE_DEL_RANGO) };
  return { ...nueva, deload: r.deload, repRange: modelo === 'DOUBLE' && suyo ? suyo : nueva.repRange };
}

/** Sin decir cuál, la última de la fase; sin semanas, la cuarta. */
export const conDescarga = (r: ProgresionDeLaFase, si: boolean, semanas: number | null): ProgresionDeLaFase => ({ ...r, deload: si ? { ...DESCARGA_POR_OMISION, week: semanas ?? 4 } : null });

/** Los de fuerza de la fase, o el elegido: el cardio va por duración y no progresa por kilos. */
export function losQueSiguen(e: Estado, q: DeQuien, nombreDe: (exerciseVersionId: string) => string): EjercicioDeLaFase[] {
  const b = e.bloques[q.lugar.fase];
  if (!b) return [];
  const todos = ejerciciosDeLaFase(b, (p) => nombreDe(p.exerciseVersionId), (s) => s.label).filter((x) => !cardioDe(x.prescripcion));
  if (q.ejercicio === null) return todos;
  const suyo = sesionEn(e.bloques, q.lugar)?.prescriptions[q.ejercicio];
  return todos.filter((x) => x.prescripcion === suyo);
}

/** Cómo queda cada semana. Los que no cambian no van. */
export const comoQueda = (e: Estado, q: DeQuien, semanas: number, nombreDe: (exerciseVersionId: string) => string): FilaDeLaVistaPrevia[] => {
  const blockId = e.bloques[q.lugar.fase]?.blockId;
  return blockId ? vistaPreviaDeLaFase(e.planificacion, blockId, losQueSiguen(e, q, nombreDe), semanas, (id) => aproximacionesDe(e.planificacion, id)) : [];
};
