'use client';

/** Lo que va antes de un plan: sus evaluaciones y su objetivo. Las ventanas se abren desde el plan, y al terminar se vuelve a leer lo que cambió. */
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../../../../lib/direccion';
import { useEvaluacionesDeEntrenamiento, type SusEvaluacionesDeEntrenamiento } from '../../../../datos/para-entrenar';
import { SIN_VINCULAR } from '../../nutricion/evaluacion/anotar';
import { LasEvaluaciones } from '../../nutricion/evaluacion/su-evaluacion';
import { useFicha } from '../../usar-ficha';
import { VentanaDeLaEvaluacion } from '../evaluacion/evaluacion';
import { VentanaDelObjetivo } from '../objetivo/objetivo';
import { VentanaDeLaPrimeraSesion } from '../primera/primera';
import { hayAlgoAnotado } from '../primera/sesion';
import { useLaSesion } from '../primera/usar-sesion';
import type { ElPlan } from './usar-el-plan';

export interface AntesDelPlan {
  readonly evaluaciones: SusEvaluacionesDeEntrenamiento;
  readonly evaluar: () => void;
  readonly verLasEvaluaciones: () => void;
  readonly hacerLaPrimera: () => void;
  /** Hay una primera sesión empezada, sin registrar. */
  readonly primeraEmpezada: boolean;
  readonly fijarElObjetivo: () => void;
  readonly ventana: ReactNode;
}

/** `haceFalta`: las evaluaciones ya se muestran, y no solo al abrir una ventana. */
export function useAntesDelPlan(plan: ElPlan, haceFalta = false): AntesDelPlan {
  const ficha = useFicha();
  const [abierta, setAbierta] = useState<'evaluar' | 'evaluaciones' | 'objetivo' | 'primera' | null>(null);
  const [primera] = useLaSesion(ficha.id);
  const evaluaciones = useEvaluacionesDeEntrenamiento(ficha, haceFalta || abierta !== null);
  const cerrar = () => setAbierta(null);
  // Se llega desde la lista de primeras sesiones. El pedido sale de la dirección: al recargar no se vuelve a abrir.
  const ruta = usePathname();
  const pide = useSearchParams().get('primera');
  useEffect(() => {
    if (!pide) return;
    setAbierta(pide === 'ver' ? 'evaluaciones' : 'primera');
    const queda = new URLSearchParams(loQueDiceLaDireccion().toString());
    queda.delete('primera');
    cambiarLaDireccion(`${ruta}?${queda.toString()}`);
  }, [pide, ruta]);
  const suyos = useMemo(() => plan.vigente?.blocks.flatMap((b) => b.sessions.flatMap((s) => s.prescriptions.map((p) => p.exerciseName))), [plan.vigente]);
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
    ) : abierta === 'primera' ? (
      <VentanaDeLaPrimeraSesion
        enSuPlan={suyos}
        alCerrar={() => {
          cerrar();
          // Pudo quedar registrada la de antes de un corte.
          evaluaciones.releer(true);
        }}
        alGuardar={() => {
          cerrar();
          evaluaciones.releer(true);
          ficha.avisar({ texto: 'La primera sesión quedó registrada, con qué arranca cada ejercicio.', accion: { texto: 'Verla', alTocar: () => setAbierta('evaluaciones') } });
        }}
      />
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
  return { evaluaciones, evaluar: () => setAbierta('evaluar'), verLasEvaluaciones: () => setAbierta('evaluaciones'), hacerLaPrimera: () => setAbierta('primera'), primeraEmpezada: primera !== null && hayAlgoAnotado(primera), fijarElObjetivo: () => setAbierta('objetivo'), ventana };
}
