/**
 * El renglón, llevado a las semanas de una fase: la misma cuenta de la mesa de Entrenamiento (`semanasDelEjercicio`), con el
 * paso del implemento y la semana de descarga. Sin React, para probarlo solo (`presentacion.test.mjs`).
 */
import {
  DESCARGA_POR_OMISION,
  implementoDelEjercicio,
  pasoPorOmision,
  progresionPorOmision,
  semanasDelEjercicio,
  type ModeloDeProgresion,
  type PrescripcionLeida,
  type ProgresionDeLaFase,
  type SemanaDeLaProgresion,
} from '@be/domain';

export const SEMANAS = 6;
export const SEMANA_DE_DESCARGA = 4;
export type Avance = ModeloDeProgresion | 'NO';

export interface SemanaDelRenglon extends SemanaDeLaProgresion {
  /** Lo que pide el ejercicio esa semana, para el alto de la barra: kilos si lleva carga; si no, repeticiones o segundos. */
  readonly total: number;
}

const piso = (p: PrescripcionLeida): number | null => ('value' in p.repeticiones ? p.repeticiones.value : 'min' in p.repeticiones ? p.repeticiones.min : null);

/** Por tiempo y sin carga no hay qué subir: va igual todas las semanas. */
export const puedeAvanzar = (p: PrescripcionLeida): boolean => p.carga !== null || piso(p) !== null;

export function reglaDelRenglon(p: PrescripcionLeida, ejercicio: string, avance: Avance, conDescarga: boolean): ProgresionDeLaFase {
  const reps = piso(p);
  const paso = pasoPorOmision(implementoDelEjercicio(ejercicio), p.carga?.value ?? null, p.carga?.unit ?? 'kg');
  // La doble progresión necesita un rango de repeticiones: por tiempo no tiene.
  const modelo = avance === 'NO' || !puedeAvanzar(p) || (avance === 'DOUBLE' && reps === null) ? null : avance;
  const regla = progresionPorOmision('portada', modelo, p.carga ? paso : 0);
  return {
    ...regla,
    // Sin carga, lo que sube son las repeticiones.
    repStep: modelo === 'LINEAR' && !p.carga ? 1 : regla.repStep,
    repRange: modelo === 'DOUBLE' && reps !== null ? ('min' in p.repeticiones ? { min: p.repeticiones.min, max: p.repeticiones.max } : { min: reps, max: reps + 2 }) : null,
    deload: conDescarga ? { ...DESCARGA_POR_OMISION, week: SEMANA_DE_DESCARGA, mode: p.carga ? 'LOAD' : 'SETS' } : null,
  };
}

export function semanasDelRenglon(p: PrescripcionLeida, ejercicio: string, regla: ProgresionDeLaFase): readonly SemanaDelRenglon[] {
  const paso = pasoPorOmision(implementoDelEjercicio(ejercicio), p.carga?.value ?? null, p.carga?.unit ?? 'kg');
  const segundos = 'seconds' in p.repeticiones ? p.repeticiones.seconds : null;
  return semanasDelEjercicio(regla, { carga: p.carga?.value ?? null, unidad: p.carga?.unit ?? 'kg', repeticiones: piso(p), series: p.series, paso }, SEMANAS).map((s) => ({
    ...s,
    total: s.series * (s.repeticiones ?? segundos ?? 1) * (s.carga ?? 1),
  }));
}

/** Lo que se hace en cada serie esa semana. Con el rango escrito y sin doble progresión, el rango queda. */
export function porSerie(p: PrescripcionLeida, s: SemanaDeLaProgresion, avance: Avance): string {
  const r = p.repeticiones;
  if ('seconds' in r) return r.seconds < 60 ? `${r.seconds} s` : `${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}`;
  if ('min' in r && avance !== 'DOUBLE' && s.repeticiones === r.min) return `${r.min}-${r.max}`;
  return String(s.repeticiones ?? '');
}

/** Lo que lleva el cuerpo en las manos: los discos de cada lado de una barra de 20 kg, o los kilos de cada mancuerna. */
const DISCOS = [20, 15, 10, 5, 2.5, 1.25] as const;
export function loQueCarga(ejercicio: string, carga: number | null, unidad: 'kg' | 'lb'): { readonly discos: readonly number[] } | { readonly kg: number } | null {
  if (carga === null) return null;
  const kilos = unidad === 'lb' ? carga * 0.45359237 : carga;
  if (/con barra/.test(ejercicio)) {
    let falta = Math.round(Math.max(0, kilos - 20) * 500);
    const discos: number[] = [];
    for (const d of DISCOS) for (; falta >= d * 1000 && discos.length < 9; falta -= d * 1000) discos.push(d);
    return { discos };
  }
  return /mancuerna/.test(ejercicio) && kilos >= 1 ? { kg: Math.round(kilos * 2) / 2 } : null;
}
