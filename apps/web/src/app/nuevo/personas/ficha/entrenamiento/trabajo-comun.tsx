'use client';

/** Lo que comparten las partes de «Trabajo y esfuerzo». */
import type { LosEjercicios } from '../../../datos/plantillas';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { useFicha } from '../usar-ficha';

/** Las semanas que se miran: todas, las últimas cuatro o una (su lugar en la lista). */
export type QueSemanas = 'todas' | 'ultimas' | number;

export function Foto({ exerciseId, fichas }: { exerciseId: string | null; fichas: LosEjercicios }) {
  const { token, sesionPerdida } = useFicha();
  return <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={exerciseId ? fichas.ficha(exerciseId) : null} />;
}
