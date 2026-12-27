/**
 * Lo que se edita en la mesa y lo que viaja al guardarlo, sin React.
 *
 * El pedido es el mismo que arma el editor anterior (`pro/advisees/training/editor.tsx`): la estructura entera, los días vigentes o
 * `null` si ninguna sesión tiene, la planificación podada como la poda BE y la versión sobre la que se escribió. Lo que no deja
 * guardar también es lo mismo, y se dice antes de mandar nada.
 */
import {
  conElComunDeLasSeries,
  estructuraConObjetivosComoEntrada,
  loQueNoDejaGuardarElEntrenamiento,
  notacionDe,
  planificacionPodada,
  PLANIFICACION_VACIA,
  type AgendaDeEntrenamiento,
  type EstructuraDePlanDeEntrenamientoEntrada,
  type NotacionDelEsfuerzo,
  type PlanConObjetivos,
  type PlanificacionDelPlan,
} from '@be/domain';
import type { CuerpoDelGuardado } from '../../../pro/advisees/es-lo-que-mande';
import { topesPasadosDeEntrenamiento } from '../../../pro/advisees/topes-del-plan';
import { agendaVigente, sesionesParaLaAgenda } from './dias';

export type Bloques = EstructuraDePlanDeEntrenamientoEntrada['blocks'];
/** Una fase. */
export type BloqueE = Bloques[number];
export type SesionE = NonNullable<BloqueE['sessions']>[number];
export type PrescripcionE = SesionE['prescriptions'][number];

/** Todo lo que se puede cambiar en la mesa. Deshacer lo vuelve entero. */
export interface Estado {
  readonly bloques: Bloques;
  readonly planificacion: PlanificacionDelPlan;
  readonly agenda: AgendaDeEntrenamiento | null;
  readonly notacion: NotacionDelEsfuerzo;
  readonly proximaRevision: string | null;
}

/** Un ejercicio citado por la estructura: cuál del catálogo es y cómo se llama. Por su versión. */
export type Citados = Readonly<Record<string, { readonly exerciseId: string; readonly nombre: string }>>;

export const sesionesDelBloque = (b: BloqueE): SesionE[] => [...(b.sessions ?? []), ...(b.microcycles ?? []).flatMap((m) => m.sessions)];
export const sesionesDe = (bloques: Bloques): SesionE[] => bloques.flatMap(sesionesDelBloque);
export const prescripcionesDe = (bloques: Bloques): PrescripcionE[] => sesionesDe(bloques).flatMap((s) => s.prescriptions);

export const estadoDe = (v: PlanConObjetivos): Estado => ({
  bloques: estructuraConObjetivosComoEntrada(v),
  planificacion: v.planning ?? PLANIFICACION_VACIA,
  agenda: v.agenda,
  notacion: notacionDe(v.effortNotation),
  proximaRevision: v.nextReviewAt,
});

export const citadosDe = (v: PlanConObjetivos): Citados =>
  Object.fromEntries(
    v.blocks
      .flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)])
      .flatMap((s) => s.prescriptions)
      .map((p) => [p.exerciseVersionId, { exerciseId: p.exerciseId, nombre: p.exerciseName }]),
  );

/** La planificación sin lo que nombra fases o ejercicios que ya no están; cada progresión propia, en la fase de su ejercicio. */
function planificacionQueViaja(p: PlanificacionDelPlan, bloques: Bloques): PlanificacionDelPlan | null {
  const faseDe = new Map(bloques.flatMap((b) => (b.blockId ? sesionesDelBloque(b).flatMap((s) => s.prescriptions.flatMap((x) => (x.prescriptionId ? [[x.prescriptionId, b.blockId!] as const] : []))) : [])));
  return planificacionPodada(
    p,
    bloques.flatMap((b) => (b.blockId ? [b.blockId] : [])),
    prescripcionesDe(bloques).flatMap((x) => (x.prescriptionId ? [x.prescriptionId] : [])),
    faseDe,
  );
}

export interface LoQueViaja {
  readonly bloques: Bloques;
  readonly planificacion: PlanificacionDelPlan | null;
  /** `null`: ninguna sesión tiene días. */
  readonly agenda: AgendaDeEntrenamiento | null;
  readonly notacion: NotacionDelEsfuerzo;
  readonly proximaRevision: string | null;
}

/** Un estado como se manda y como se compara. */
export function loQueViaja(e: Estado): LoQueViaja {
  const bloques = conElComunDeLasSeries(e.bloques);
  const dias = agendaVigente(e.agenda, sesionesParaLaAgenda(bloques));
  return { bloques, agenda: dias && dias.sessions.length > 0 ? dias : null, planificacion: planificacionQueViaja(e.planificacion, bloques), notacion: e.notacion, proximaRevision: e.proximaRevision || null };
}

/** En la forma en que se reconoce lo que quedó guardado cuando la respuesta se perdió (`es-lo-que-mande.ts`). */
export const paraComparar = (v: LoQueViaja, objetivo: string | null): CuerpoDelGuardado => ({ estructura: v.bloques, proximaRevision: v.proximaRevision, agenda: v.agenda, objetivo, planificacion: v.planificacion });

/** Lo que no deja guardar: lo que se ve acá y los topes de BE. Mientras haya algo, no viaja nada. */
export const loQueImpideGuardar = (bloques: Bloques) => [...loQueNoDejaGuardarElEntrenamiento(bloques), ...topesPasadosDeEntrenamiento(bloques)];
