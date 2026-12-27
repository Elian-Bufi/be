'use client';

/** Lo que va antes de un plan: sus evaluaciones y su objetivo. Las ventanas se abren desde el plan, y al terminar se vuelve a leer lo que cambió. */
import { useState, type ReactNode } from 'react';
import { useEvaluacionesDeEntrenamiento, type SusEvaluacionesDeEntrenamiento } from '../../../../datos/para-entrenar';
import { SIN_VINCULAR } from '../../nutricion/evaluacion/anotar';
import { LasEvaluaciones } from '../../nutricion/evaluacion/su-evaluacion';
import { useFicha } from '../../usar-ficha';
import { VentanaDeLaEvaluacion } from '../evaluacion/evaluacion';
import { VentanaDelObjetivo } from '../objetivo/objetivo';
import type { ElPlan } from './usar-el-plan';

export interface AntesDelPlan {
  readonly evaluaciones: SusEvaluacionesDeEntrenamiento;
  readonly evaluar: () => void;
  readonly verLasEvaluaciones: () => void;
  readonly fijarElObjetivo: () => void;
  readonly ventana: ReactNode;
}

/** `haceFalta`: las evaluaciones ya se muestran, y no solo al abrir una ventana. */
export function useAntesDelPlan(plan: ElPlan, haceFalta = false): AntesDelPlan {
  const ficha = useFicha();
  const [abierta, setAbierta] = useState<'evaluar' | 'evaluaciones' | 'objetivo' | null>(null);
  const evaluaciones = useEvaluacionesDeEntrenamiento(ficha, haceFalta || abierta !== null);
  const cerrar = () => setAbierta(null);
  const ventana =
    abierta === 'evaluar' ? (
      <VentanaDeLaEvaluacion
        alCerrar={(puedeHaberQuedado) => {
          cerrar();
          if (puedeHaberQuedado) evaluaciones.releer(true);
        }}
        alGuardar={({ sinVincular }) => {
          cerrar();
          evaluaciones.releer(true);
          ficha.avisar(sinVincular ? { texto: SIN_VINCULAR, accion: { texto: 'Vincularlos', alTocar: () => setAbierta('evaluaciones') } } : { texto: plan.objetivo ? 'La evaluación quedó registrada.' : 'La evaluación quedó registrada. Sigue su objetivo.' });
        }}
      />
    ) : abierta === 'evaluaciones' ? (
      <LasEvaluaciones {...evaluaciones} area="training" alEvaluar={() => setAbierta('evaluar')} alCerrar={cerrar} />
    ) : abierta === 'objetivo' ? (
      <VentanaDelObjetivo
        vigente={plan.objetivo ?? null}
        evaluaciones={evaluaciones}
        alEvaluar={() => setAbierta('evaluar')}
        // Cancelar no cambió nada: releer sacaría de la pantalla lo que se estaba mirando.
        alCerrar={(puedeHaberQuedado) => {
          cerrar();
          if (puedeHaberQuedado) plan.releerElObjetivo();
        }}
        alGuardar={() => {
          cerrar();
          plan.releerElObjetivo();
          ficha.releer();
          ficha.avisar({ texto: plan.vigente ? 'El objetivo quedó guardado. El plan activo sigue igual: para usarlo, armá una versión nueva.' : 'El objetivo quedó guardado. Ya podés armar el plan.' });
        }}
      />
    ) : null;
  return { evaluaciones, evaluar: () => setAbierta('evaluar'), verLasEvaluaciones: () => setAbierta('evaluaciones'), fijarElObjetivo: () => setAbierta('objetivo'), ventana };
}
