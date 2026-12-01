'use client';

/**
 * RR-13 (WP-RESUMEN-Y-REVISIONES): «La estrategia en el tiempo», plegada en las Revisiones de cada área. Es «Patrones»
 * (`PatronesDelPlan`), el mismo componente del panel de los dos editores: no es otro motor de gráficos.
 * - **Qué restringe su `planId`:** es la identidad del plan (`nutritionPlanId` o `trainingPlanId`), no una versión. Solo
 *   decide qué enfoque rige («Para este plan» o el de la persona); los gráficos cubren el período que se elige arriba,
 *   con todas las versiones del plan de fondo. Por eso va con la identidad del plan que se revisa, y el rótulo lo dice.
 * - **Se lee al abrirla:** plegada no pide nada.
 * - **Coincidir no es causar:** dos curvas que cambian juntas no prueban nada, y se dice. En Entrenamiento, la carga y el
 *   máximo estimado se leen de a un ejercicio: los ejercicios no se suman.
 */
import { type AreaDeLasRevisiones } from '@be/domain';
import { useState } from 'react';
import type { Resultado } from '../../../lib/api';
import { PatronesDelPlan } from './graficos/patrones/patrones-del-plan-en-pantalla';

export const COPY_ESTRATEGIA = {
  titulo: 'La estrategia en el tiempo',
  rotulo: 'Los gráficos de Patrones, los mismos del editor del plan, en el período que elijas y con las versiones del plan de fondo.',
  deCadaEjercicio: 'La carga y el máximo estimado se leen de a un ejercicio: los ejercicios no se suman.',
  noPruebaCausas: 'Coinciden en el tiempo; esto no prueba que una cosa cause la otra.',
} as const;

export function EstrategiaEnElTiempo({
  area,
  token,
  asesoradoId,
  sesionPerdida,
  planId,
}: {
  area: AreaDeLasRevisiones;
  token: string;
  asesoradoId: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** La identidad del plan que se revisa (`nutritionPlanId` o `trainingPlanId`), o `null` si no hay plan o no se leyó. */
  planId: string | null;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <details className="estrategia" data-estrategia onToggle={(e) => setAbierta(e.currentTarget.open)}>
      <summary>{COPY_ESTRATEGIA.titulo}</summary>
      <p className="nota estrategia__rotulo">
        {COPY_ESTRATEGIA.rotulo} {area === 'ENTRENAMIENTO' ? `${COPY_ESTRATEGIA.deCadaEjercicio} ` : ''}
        {COPY_ESTRATEGIA.noPruebaCausas}
      </p>
      {abierta ? <PatronesDelPlan token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} area={area} planId={planId} /> : null}
    </details>
  );
}
