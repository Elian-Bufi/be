/**
 * «Desde el plan de alguien»: qué pasa de su plan a una plantilla tuya, sin React (`test/nuevo-plantillas.test.mjs`).
 *
 * Una plantilla es un molde y no lleva personas (DL-108 D-3). Las series, los descansos y la intensidad pasan siempre. Los
 * textos que escribiste —los nombres de las fases y las sesiones, las notas, los parámetros— pueden nombrarla: se ven de a
 * uno, y **ninguno viene marcado salvo las medidas** («15 min», «35 s»), que no nombran a nadie y sin las que el ejercicio
 * pierde lo que tiene indicado.
 */
import {
  DURACION_SIN_INDICAR,
  estructuraConObjetivosComoEntrada,
  leerIntensidadDelCardio,
  loQueViajaALaPlantilla,
  normalizarTexto,
  sinElUnoRM,
  notasDeLaEstructura,
  type EstructuraDePlanDeEntrenamientoEntrada,
  type PlanConObjetivos,
} from '@be/domain';
import type { TextoDelPlan } from '../piezas/lo-que-escribiste';
import { leerPlan, renglonDeLaTapa } from './lectura';
import { sinLosQueNoVan } from './textos-de-un-plan';

export const estructuraDelPlan = (plan: PlanConObjetivos): EstructuraDePlanDeEntrenamientoEntrada => ({ blocks: estructuraConObjetivosComoEntrada(plan) });

/** Lo que hay en un lugar («blocks[0].sessions[1]»), o `undefined`. */
function loQueHayEn(raiz: unknown, lugar: string): unknown {
  let nodo = raiz;
  for (const paso of lugar.match(/[a-zA-Z]+|\d+/g) ?? []) nodo = typeof nodo === 'object' && nodo !== null ? (nodo as Record<string, unknown>)[paso] : undefined;
  return nodo;
}

/** De qué se puede dar una medida. Con otro rótulo («Rodilla de Ana») el número no alcanza para saber que no dice nada. */
const SE_MIDE: ReadonlySet<string> = new Set(['altura', 'cadencia', 'descanso', 'distancia', 'duracion', 'esfuerzo', 'inclinacion', 'intensidad', 'pausa', 'resistencia', 'ritmo', 'tempo', 'tiempo', 'velocidad', 'zona']);
const SOLO_CIFRAS = /^[\d\s.,:/x×–-]+$/;
const UNA_UNIDAD = /^(?:%|°|[a-z]{1,8}(?:\/[a-z]{1,4})?)?$/i;

export function esUnaMedida(q: { readonly label: string; readonly value: string | number; readonly unit?: string | null }): boolean {
  if (!SE_MIDE.has(normalizarTexto(q.label)) || !UNA_UNIDAD.test(q.unit ?? '')) return false;
  if (typeof q.value === 'number' || SOLO_CIFRAS.test(q.value) || q.value === DURACION_SIN_INDICAR) return true;
  const intensidad = leerIntensidadDelCardio(q.value);
  return intensidad !== null && intensidad.tipo !== 'TEXTO';
}

/** El rótulo, con el nombre del ejercicio en lugar de su número: «del ejercicio 1 de «Día 1»» es «de Bicicleta, en «Día 1»». */
function conElEjercicio(rotulo: string, lugar: string, plan: PlanConObjetivos): string {
  const donde = /^.*\bprescriptions\[\d+\]/.exec(lugar)?.[0];
  const ejercicio = donde ? (loQueHayEn(plan, donde) as { exerciseName?: string } | undefined)?.exerciseName : undefined;
  if (!ejercicio) return rotulo;
  return rotulo.replace(/^Parámetro (?=«)/, '').replace(/(?: del ejercicio| de la prescripción|, prescripción) \d+ de (?=«)/, () => ` de ${ejercicio}, en `);
}

/** Con varias fases, además dice de cuál: dos «Día 1» con la misma plancha se leerían igual. */
function conSuFase(rotulo: string, lugar: string, plan: PlanConObjetivos): string {
  const fase = /^blocks\[(\d+)\]\.sessions/.exec(lugar)?.[1];
  if (plan.blocks.length < 2 || fase === undefined || /\bfase\b/i.test(rotulo)) return rotulo;
  return `${rotulo}, de la fase «${plan.blocks[Number(fase)]?.label?.trim() || Number(fase) + 1}»`;
}

/** Los textos que podrían nombrar a la persona: primero los nombres y los parámetros, después las notas. */
export function textosDelPlan(plan: PlanConObjetivos): TextoDelPlan[] {
  const e = estructuraDelPlan(plan);
  return [
    ...loQueViajaALaPlantilla(e).map((x) => ({
      lugar: x.lugar,
      rotulo: conSuFase(conElEjercicio(x.rotulo, x.lugar, plan), x.lugar, plan),
      texto: x.texto,
      queda: x.generico,
      medida: x.tipo === 'PARAMETRO' && esUnaMedida(loQueHayEn(e, x.lugar) as Parameters<typeof esUnaMedida>[0]),
    })),
    ...notasDeLaEstructura(e).map((n) => ({ lugar: n.lugar, rotulo: conSuFase(conElEjercicio(n.rotulo, n.lugar, plan), n.lugar, plan), texto: n.texto, queda: null, medida: false })),
  ];
}

/** Qué pasa siempre, y cuánto es. Con varias fases, una semana sola no cuenta el plan: se dice cuántas son. */
export const loQuePasaSiempre = (plan: PlanConObjetivos): string =>
  plan.blocks.length > 1 ? `Pasan sus ${plan.blocks.length} fases, con sus ejercicios, las series, los descansos y la intensidad.` : `Pasan sus ejercicios, las series, los descansos y la intensidad: ${renglonDeLaTapa(leerPlan(plan))}.`;

const LOS_TEXTOS = { nombres: loQueViajaALaPlantilla, notas: notasDeLaEstructura } as const;
/** La estructura con lo que se eligió llevar, y sin el resto de los textos. De qué 1RM salía cada porcentaje no se elige: es de la persona y no va. */
export const sinLosTextos = (e: EstructuraDePlanDeEntrenamientoEntrada, seLlevan: ReadonlySet<string>): EstructuraDePlanDeEntrenamientoEntrada => ({
  blocks: sinLosQueNoVan(e, seLlevan, LOS_TEXTOS).blocks.map((b) => ({
    ...b,
    ...(b.sessions ? { sessions: b.sessions.map(sinElUnoRM) } : {}),
    ...(b.microcycles ? { microcycles: b.microcycles.map((m) => ({ ...m, sessions: m.sessions.map(sinElUnoRM) })) } : {}),
  })),
});
