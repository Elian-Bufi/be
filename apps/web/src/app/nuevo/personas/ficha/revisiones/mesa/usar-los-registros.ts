'use client';

/** Los registros del período que se revisa, con lo que se puede marcar de ellos (API-NUT-17 y API-TRN-21 con sus fechas). */
import { useMemo } from 'react';
import { useElContexto, type DeQuien } from '../../../../datos/revisiones';
import type { AreaConRevision } from '../lectura';
import type { Tramo } from '../tiempo';
import { lasCandidatas } from './registros';

export type LosRegistrosLeidos = ReturnType<typeof useLosRegistros>;
export function useLosRegistros(quien: DeQuien, area: AreaConRevision, periodo: Tramo | null, hoy: string) {
  const { lectura, releer } = useElContexto(quien, area, periodo);
  /** `null`: todavía no se sabe cuáles hay. */
  const candidatas = useMemo(() => (lectura.tipo === 'lista' ? lasCandidatas(lectura.valor, hoy) : null), [lectura, hoy]);
  return { lectura, releer, candidatas };
}
