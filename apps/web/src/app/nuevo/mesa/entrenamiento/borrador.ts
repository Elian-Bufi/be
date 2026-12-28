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
  planificacionDeLaPlantillaComoDelPlan,
  planificacionParaLaPlantilla,
  planificacionPodada,
  PLANIFICACION_VACIA,
  type AgendaDeEntrenamiento,
  type EstructuraDePlanDeEntrenamientoEntrada,
  type NotacionDelEsfuerzo,
  type PlanConObjetivos,
  type PlanificacionDelPlan,
  type PreparacionDePlantilla,
} from '@be/domain';
import type { CuerpoDelGuardado } from '../../../pro/advisees/es-lo-que-mande';
import { topesPasadosDeEntrenamiento } from '../../../pro/advisees/topes-del-plan';
import { agendaVigente, sesionesParaLaAgenda } from './dias';

export type Bloques = EstructuraDePlanDeEntrenamientoEntrada['blocks'];
/** Una fase. */
export type BloqueE = Bloques[number];
export type SesionE = NonNullable<BloqueE['sessions']>[number];
export type PrescripcionE = SesionE['prescriptions'][number];

/** Lo que una plantilla tiene además de las sesiones. */
export interface DatosDeLaPlantilla {
  /** Todavía no se guardó como plantilla. En una que ya existe, el nombre y la descripción se cambian sin crear una versión. */
  readonly nueva: boolean;
  readonly nombre: string;
  readonly descripcion: string;
  readonly conCargas: boolean;
}

/** Todo lo que se puede cambiar en la mesa. Deshacer lo vuelve entero. */
export interface Estado {
  readonly bloques: Bloques;
  readonly planificacion: PlanificacionDelPlan;
  readonly agenda: AgendaDeEntrenamiento | null;
  readonly notacion: NotacionDelEsfuerzo;
  readonly proximaRevision: string | null;
  /** Solo en la mesa de una plantilla. */
  readonly plantilla?: DatosDeLaPlantilla;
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

export const estadoDeLaPreparacion = (p: PreparacionDePlantilla): Estado => ({
  bloques: structuredClone(p.structure.blocks),
  planificacion: planificacionDeLaPlantillaComoDelPlan(p.planning) ?? PLANIFICACION_VACIA,
  agenda: null,
  notacion: notacionDe(null),
  proximaRevision: null,
  plantilla: { nueva: p.templateId === null, nombre: p.name, descripcion: p.description ?? '', conCargas: p.copySuggestedLoads },
});

export const citadosDeLaPreparacion = (p: PreparacionDePlantilla): Citados => Object.fromEntries(Object.entries(p.exercises).map(([id, e]) => [id, { exerciseId: e.exerciseId, nombre: e.exerciseName }]));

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
  readonly plantilla?: DatosDeLaPlantilla;
}

/** Un estado como se manda y como se compara. */
export function loQueViaja(e: Estado): LoQueViaja {
  const bloques = conElComunDeLasSeries(e.bloques);
  if (e.plantilla) {
    // Una plantilla no lleva días ni nada de una persona: se compara y se manda como la guarda BE.
    const planificacion = planificacionDeLaPlantillaComoDelPlan(planificacionParaLaPlantilla(planificacionQueViaja(e.planificacion, bloques)));
    return { bloques, agenda: null, planificacion, notacion: e.notacion, proximaRevision: null, plantilla: e.plantilla };
  }
  const dias = agendaVigente(e.agenda, sesionesParaLaAgenda(bloques));
  return { bloques, agenda: dias && dias.sessions.length > 0 ? dias : null, planificacion: planificacionQueViaja(e.planificacion, bloques), notacion: e.notacion, proximaRevision: e.proximaRevision || null };
}

/** En la forma en que se reconoce lo que quedó guardado cuando la respuesta se perdió (`es-lo-que-mande.ts`). */
export const paraComparar = (v: LoQueViaja, objetivo: string | null): CuerpoDelGuardado => ({
  estructura: v.bloques,
  proximaRevision: v.proximaRevision,
  agenda: v.agenda,
  objetivo,
  planificacion: v.planificacion,
  ...(v.plantilla ? { metadatos: { ...(v.plantilla.nueva ? { nombre: v.plantilla.nombre.trim(), descripcion: v.plantilla.descripcion.trim() } : {}), conCargas: v.plantilla.conCargas } } : {}),
});

/** Lo que no deja guardar: lo que se ve acá y los topes de BE. Mientras haya algo, no viaja nada. */
export const loQueImpideGuardar = (bloques: Bloques) => [...loQueNoDejaGuardarElEntrenamiento(bloques), ...topesPasadosDeEntrenamiento(bloques)];
