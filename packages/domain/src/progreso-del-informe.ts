/**
 * DL-236 · las pantallas de progreso del recap (RD-05): la fuerza, sesión por sesión. Funciones puras sobre las sesiones
 * registradas en la forma de API-TRN-19 (las mismas que lee Analizar). Lo físico y la constancia los cuenta la API.
 */
import { registroVigente } from './copy-entrenamiento';
import type { EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import { epley } from './estimacion-de-fuerza';
import { direccionDelCambio, type DireccionDelDato } from './informe-de-revision';
import { registradasEfectivas } from './tipos-de-serie';

/** Hasta cuántas repeticiones se estima el 1RM (Epley v1, como la estimación de la fuerza). */
export const REPETICIONES_MAXIMAS_DEL_1RM = 10;

export interface MejorSerieDeLaSesion {
  readonly date: string;
  readonly load: number;
  readonly unit: 'kg' | 'lb';
  readonly repetitions: number | null;
  readonly estimated1rm: number | null;
}

/**
 * La mejor serie de cada sesión con ese ejercicio, en orden de fecha: la de más carga (a igual carga, la de más
 * repeticiones). Como la mejor serie de la Vista general: del registro vigente, sin el calentamiento, sin las sesiones «no
 * realizadas» ni las sustituciones, y en la unidad de la primera serie (kg y lb nunca se mezclan).
 */
export function mejoresSeriesPorSesion(ejecuciones: readonly EjecucionDeEntrenamiento[], exerciseId: string): MejorSerieDeLaSesion[] {
  const id = exerciseId.toLowerCase();
  let unidad: 'kg' | 'lb' | null = null;
  const salida: MejorSerieDeLaSesion[] = [];
  for (const x of [...ejecuciones].sort((a, b) => a.date.localeCompare(b.date))) {
    if (x.effectiveView.kind === 'NOT_RESOLVABLE') continue;
    const r = registroVigente(x);
    if (r.sessionCondition === 'NOT_COMPLETED') continue;
    let mejor: MejorSerieDeLaSesion | null = null;
    for (const e of r.exercises) {
      if (e.substituted || !e.sets) continue;
      const prescripcion = x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId);
      if (!prescripcion || prescripcion.exerciseId.toLowerCase() !== id) continue;
      for (const s of registradasEfectivas(e.sets, prescripcion.sets)) {
        if (!s.load || !(s.load.value > 0)) continue;
        unidad ??= s.load.unit;
        if (s.load.unit !== unidad) continue;
        const reps = s.completedRepetitions;
        if (!mejor || s.load.value > mejor.load || (s.load.value === mejor.load && (reps ?? -1) > (mejor.repetitions ?? -1))) {
          const estimado = reps !== null && reps >= 1 && reps <= REPETICIONES_MAXIMAS_DEL_1RM ? Math.round(epley(s.load.value, reps) * 10) / 10 : null;
          mejor = { date: x.date, load: s.load.value, unit: s.load.unit, repetitions: reps, estimated1rm: estimado };
        }
      }
    }
    if (mejor) salida.push(mejor);
  }
  return salida;
}

/**
 * El progreso de un ejercicio en el período: la mejor serie de la primera sesión frente a la de la última. Con una sola
 * sesión no hay con qué comparar (`UNKNOWN`). Se busca que suba: la fuerza no se ofrece como logro si bajó o no cambió.
 */
export function progresoDeFuerza(series: readonly MejorSerieDeLaSesion[], metrica: 'LOAD' | 'ESTIMATED_1RM'): {
  readonly first: MejorSerieDeLaSesion | null;
  readonly last: MejorSerieDeLaSesion | null;
  readonly difference: number | null;
  readonly direction: DireccionDelDato;
} {
  const first = series[0] ?? null;
  const last = series.length >= 2 ? series[series.length - 1]! : null;
  const valor = (s: MejorSerieDeLaSesion | null) => (s === null ? null : metrica === 'LOAD' ? s.load : s.estimated1rm);
  const a = valor(first);
  const b = valor(last);
  const difference = a !== null && b !== null ? Math.round((b - a) * 10) / 10 : null;
  return { first, last, difference, direction: direccionDelCambio(a, b, 'INCREASE') };
}
