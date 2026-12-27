'use client';

/** Lo que lee la vista del Plan: el que rige con sus series, todas sus versiones y el objetivo de hoy. */
import type { PlanConObjetivos, ResumenDeVersionDePlanDeEntrenamiento } from '@be/domain';
import { useEffect, useMemo } from 'react';
import { useObjetivoDeHoy, usePlanDeHoy, type ObjetivoDeHoy } from '../../../../datos/personas';
import type { PorQueNo } from '../../../../datos/usar-estante';
import { useAlVolver } from '../../../../piezas/usar-al-volver';
import { leerPlan, type PlantillaLeida } from '../../../../plantillas/lectura';
import { useFicha } from '../../usar-ficha';

export interface ElPlan {
  readonly tipo: 'cargando' | 'falla' | 'lista';
  readonly motivo: PorQueNo | null;
  /** `null`: no tiene un plan activo, o todavía no llegó. */
  readonly vigente: PlanConObjetivos | null;
  readonly leido: PlantillaLeida | null;
  readonly versiones: readonly ResumenDeVersionDePlanDeEntrenamiento[];
  /** `null`: no tiene. `undefined`: no se sabe todavía. */
  readonly objetivo: ObjetivoDeHoy | null | undefined;
  readonly sinObjetivo: PorQueNo | null;
  readonly releer: () => void;
  readonly releerElObjetivo: () => void;
}
const SIN_VERSIONES: ElPlan['versiones'] = [];

export function useElPlan(): ElPlan {
  const { token, id, sesionPerdida, avisarSinAcceso } = useFicha();
  const plan = usePlanDeHoy(token, id, sesionPerdida, 'de-nuevo');
  const objetivo = useObjetivoDeHoy(token, id, sesionPerdida, 'de-nuevo');
  useAlVolver(() => {
    plan.releer(true);
    objetivo.releer(true);
  });
  const [p, o] = [plan.lectura, objetivo.lectura];
  // Se dejó de poder ver mientras se miraba: el marco vuelve a preguntar qué se comparte.
  const noEsta = (p.tipo === 'falla' && p.motivo === 'NO_ESTA') || (o.tipo === 'falla' && o.motivo === 'NO_ESTA');
  useEffect(() => {
    if (noEsta) avisarSinAcceso();
  }, [noEsta, avisarSinAcceso]);
  const vigente = p.tipo === 'lista' ? p.valor.vigente : null;
  return {
    tipo: p.tipo,
    motivo: p.tipo === 'falla' ? p.motivo : null,
    vigente,
    leido: useMemo(() => vigente && leerPlan(vigente), [vigente]),
    versiones: p.tipo === 'lista' ? p.valor.versiones : SIN_VERSIONES,
    objetivo: o.tipo === 'lista' ? o.valor : undefined,
    sinObjetivo: o.tipo === 'falla' ? o.motivo : null,
    releer: () => plan.releer(true),
    releerElObjetivo: () => objetivo.releer(true),
  };
}
