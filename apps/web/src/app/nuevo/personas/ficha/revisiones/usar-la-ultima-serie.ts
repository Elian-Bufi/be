'use client';

/** La última serie de cada sesión de un ejercicio (`ultima-serie.ts`). Las sesiones se leen una vez: cambiar de ejercicio no pide nada. */
import { useMemo } from 'react';
import type { ComoPedir } from '../../../datos/estante';
import { useSusSeries, type DeQuien } from '../../../datos/revisiones';
import type { EjercicioQueSeMira } from './series';
import type { Tramo } from './tiempo';
import { laUltimaSerie } from './ultima-serie';

export function useLaUltimaSerie(quien: DeQuien, entre: Tramo | null, ejercicio: Pick<EjercicioQueSeMira, 'clave' | 'unidad'> | null, como: ComoPedir) {
  const { lectura, releer } = useSusSeries(quien, ejercicio ? entre : null, como);
  const [desde, hasta, clave, unidad] = [entre?.desde ?? '', entre?.hasta ?? '', ejercicio?.clave ?? '', ejercicio?.unidad ?? 'kg'];
  const serie = useMemo(() => (lectura.tipo === 'lista' && clave ? laUltimaSerie(lectura.valor, { clave, unidad }, { desde, hasta }) : null), [lectura, clave, unidad, desde, hasta]);
  return { lectura, serie, releer };
}
