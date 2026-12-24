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
  notasDeLaEstructura,
  vaciarLoQueViaja,
  vaciarNota,
  type EstructuraDePlanDeEntrenamientoEntrada,
  type PlanConObjetivos,
} from '@be/domain';

export interface TextoDelPlan {
  /** Dónde está: sirve para elegirlo. No cambia mientras se eligen los demás. */
  readonly lugar: string;
  /** «Nombre de la sesión 1 (fase «Base»)», «Nota de Sentadilla, en «Día 1»». */
  readonly rotulo: string;
  readonly texto: string;
  /** Lo que queda en su lugar si no pasa: «Sesión A». `null`: no queda nada. */
  readonly queda: string | null;
  /** Es solo una medida: no puede nombrar a nadie, y viene marcada. */
  readonly medida: boolean;
}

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

/** Los textos que podrían nombrar a la persona: primero los nombres y los parámetros, después las notas. */
export function textosDelPlan(plan: PlanConObjetivos): TextoDelPlan[] {
  const e = estructuraDelPlan(plan);
  return [
    ...loQueViajaALaPlantilla(e).map((x) => ({
      lugar: x.lugar,
      rotulo: conElEjercicio(x.rotulo, x.lugar, plan),
      texto: x.texto,
      queda: x.generico,
      medida: x.tipo === 'PARAMETRO' && esUnaMedida(loQueHayEn(e, x.lugar) as Parameters<typeof esUnaMedida>[0]),
    })),
    ...notasDeLaEstructura(e).map((n) => ({ lugar: n.lugar, rotulo: conElEjercicio(n.rotulo, n.lugar, plan), texto: n.texto, queda: null, medida: false })),
  ];
}

/** La estructura con lo que se eligió llevar, y sin el resto de los textos. */
export function sinLosTextos(e: EstructuraDePlanDeEntrenamientoEntrada, seLlevan: ReadonlySet<string>): EstructuraDePlanDeEntrenamientoEntrada {
  let r = e;
  // Los nombres, de a uno y volviendo a mirar: el que queda («Sesión A») depende de los de al lado, y no puede repetirse.
  for (let quedan = loQueViajaALaPlantilla(e).length; quedan > 0; quedan -= 1) {
    const x = loQueViajaALaPlantilla(r).find((y) => y.tipo === 'NOMBRE' && !seLlevan.has(y.lugar));
    if (!x) break;
    r = vaciarLoQueViaja(r, x);
  }
  for (const n of notasDeLaEstructura(r)) if (!seLlevan.has(n.lugar)) r = vaciarNota(r, n.lugar);
  // Los parámetros, del último al primero: quitar uno corre a los que le siguen.
  for (const x of loQueViajaALaPlantilla(r).reverse()) if (x.tipo !== 'NOMBRE' && !seLlevan.has(x.lugar)) r = vaciarLoQueViaja(r, x);
  return r;
}
