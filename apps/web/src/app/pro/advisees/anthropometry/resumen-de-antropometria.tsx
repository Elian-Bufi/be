'use client';

/**
 * El Resumen de Antropometría (la maqueta del Resumen de cada área, aprobada por Elián el 2026-12-03, en su versión
 * corta): las piezas viven en `resumen-del-area/antropometria.tsx`; acá, la raíz con el período de la ficha.
 */
import { useCallback } from 'react';
import { usePedidas } from '../resumen-del-area/base';
import { RaizDelResumenDelArea, type PeriodoDelResumen } from '../resumen-del-area/marco-del-resumen';
import { ResumenDeAntropometria } from '../resumen-del-area/antropometria';
import { useAntropometria } from './antropometria';

export function VistaDeResumenDeAntropometria({ periodo, destino }: { periodo: PeriodoDelResumen; destino: (vista: string, extra?: Readonly<Record<string, string>>) => string }) {
  const { token, asesoradoId, sesionPerdida } = useAntropometria();
  const { pedidas, pedir } = usePedidas();
  const preparar = useCallback(() => destino('preparacion'), [destino]);
  return (
    <RaizDelResumenDelArea area="ANTROPOMETRIA" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} periodo={periodo} destino={destino} pedir={pedir}>
      <ResumenDeAntropometria pedidas={pedidas} onPreparar={preparar()} />
    </RaizDelResumenDelArea>
  );
}
