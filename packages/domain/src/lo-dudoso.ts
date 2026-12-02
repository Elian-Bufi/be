/**
 * Lo dudoso (Dirección, 18/11; propuesta 3 de la auditoría de profundidad): una sola regla para todo BE, declarada y
 * versionada. Hasta el 2/12 vivía en el Resumen de Entrenamiento del website (`training/resumen-del-entrenador.ts`), y el
 * mismo ejercicio podía dar un 1RM en el Resumen y otro en «Analizar»: el Resumen dejaba afuera una carga de 800 kg y
 * Analizar la estimaba.
 *
 * - **No corrige nada.** Un dato dudoso no se cambia ni se borra: queda afuera de las cuentas (la mejor serie, el 1RM
 *   estimado, la mediana de los descansos, los minutos de la sesión) y **se dice cuántos** («2 datos dudosos sin
 *   contar»). El registro sigue a la vista donde se lo lista.
 * - **Los límites son de una persona, no de un récord:** más que eso es un error de tipeo (800 en lugar de 80, 17 min de
 *   descanso por una charla).
 * - **Lo usan:** el Resumen y las Revisiones de Entrenamiento (`resumen-del-entrenador.ts`), la estimación de fuerza de
 *   «Analizar» y de GR-02 (`estimarLaSerie`, que la API aplica en API-PRJ-01 y en las series observadas) y el 1RM de
 *   referencia del editor (`calibrar` y `entraEnElRegistro`).
 * - **Nutrición y Antropometría no tienen límites todavía:** los fija Dirección (la auditoría propone «un día con energía
 *   fuera de lo creíble», «una porción absurda» y «un peso que salta entre dos tomas cercanas»). El lugar está preparado
 *   (`LIMITES_DE_NUTRICION`, `LIMITES_DE_ANTROPOMETRIA`): mientras valgan `null`, nada es dudoso y ninguna pantalla dice
 *   «0 datos dudosos». Ponerles un valor es una versión nueva de esta regla.
 *
 * Sin React, sin base y sin red.
 */
import { numero } from './formato-numeros';

/** La versión de la regla: sube cuando cambia un límite o se suma uno (como `BE-E1RM`, nunca se reescribe una vieja). */
export const VERSION_DE_LO_DUDOSO = 1;

type UnidadDeCarga = 'kg' | 'lb';

/**
 * Los límites de lo creíble en Entrenamiento (Dirección, 18/11): una serie de más de 500 kg (1100 lb), una serie con 0
 * repeticiones escritas, un descanso de más de 10 min y una sesión de más de 4 h.
 */
export const LIMITES_CREIBLES = {
  cargaMaxima: { kg: 500, lb: 1100 } as Readonly<Record<UnidadDeCarga, number>>,
  descansoMaximoMs: 10 * 60 * 1000,
  sesionMaximaMinutos: 4 * 60,
} as const;

/** Si una carga pasa lo creíble: más de 500 kg o de 1100 lb. Sin carga, no es dudosa (es otra cosa: no tiene). */
export function esCargaDudosa(carga: { readonly value: number; readonly unit: UnidadDeCarga } | null | undefined): boolean {
  return !!carga && carga.value > LIMITES_CREIBLES.cargaMaxima[carga.unit];
}

/** Qué hace dudosa a una serie, si algo: la carga o las 0 repeticiones escritas. `null` si es creíble. */
export function porQueEsDudosa(s: { readonly completedRepetitions: number | null; readonly load: { readonly value: number; readonly unit: UnidadDeCarga } | null }): 'load' | 'completedRepetitions' | null {
  if (esCargaDudosa(s.load)) return 'load';
  if (s.completedRepetitions === 0) return 'completedRepetitions';
  return null;
}

/** Si una serie registrada es dudosa: 0 repeticiones escritas o una carga fuera de lo creíble. */
export const esSerieDudosa = (s: { readonly completedRepetitions: number | null; readonly load: { readonly value: number; readonly unit: UnidadDeCarga } | null }): boolean => porQueEsDudosa(s) !== null;

/** Si un descanso medido es dudoso: más de 10 min. */
export const esDescansoDudoso = (ms: number): boolean => ms > LIMITES_CREIBLES.descansoMaximoMs;

/** Si la duración de una sesión es dudosa: más de 4 h. Sin duración, no. */
export const esSesionDudosa = (minutos: number | null | undefined): boolean => minutos != null && minutos > LIMITES_CREIBLES.sesionMaximaMinutos;

/** «3 datos dudosos sin contar», o nada. El mismo texto en todas las pantallas. */
export const textoDeLosDudosos = (n: number): string | null => (n <= 0 ? null : n === 1 ? '1 dato dudoso sin contar' : `${numero(n)} datos dudosos sin contar`);

// ─── Nutrición y Antropometría: el lugar, sin límites (los fija Dirección) ──────────────────────────────────────────

/** Los límites de Nutrición, cuando Dirección los fije: la energía de un día registrado, en kcal. */
export interface LimitesDeNutricion {
  readonly energiaDelDiaKcal: { readonly minima: number; readonly maxima: number };
}

/** PENDIENTE DE DIRECCIÓN: sin límites, ningún día de Nutrición es dudoso. No se inventan. */
export const LIMITES_DE_NUTRICION: LimitesDeNutricion | null = null;

/** Si la energía registrada de un día pasa lo creíble. Sin límites declarados (o sin valor), nunca. */
export function esDiaDeNutricionDudoso(energiaKcal: number | null, limites: LimitesDeNutricion | null = LIMITES_DE_NUTRICION): boolean {
  if (!limites || energiaKcal === null) return false;
  return energiaKcal < limites.energiaDelDiaKcal.minima || energiaKcal > limites.energiaDelDiaKcal.maxima;
}

/** Los límites de Antropometría, cuando Dirección los fije: cuánto peso puede cambiar entre dos tomas cercanas. */
export interface LimitesDeAntropometria {
  readonly saltoDePesoKg: number;
  /** Hasta cuántos días entre tomas se considera «cercanas». */
  readonly diasEntreTomas: number;
}

/** PENDIENTE DE DIRECCIÓN: sin límites, ningún peso es dudoso. No se inventan. */
export const LIMITES_DE_ANTROPOMETRIA: LimitesDeAntropometria | null = null;

/** Si el peso de una toma salta frente a la anterior más de lo creíble. Sin límites declarados, nunca. */
export function esSaltoDePesoDudoso(
  anterior: { readonly fecha: string; readonly kg: number },
  actual: { readonly fecha: string; readonly kg: number },
  limites: LimitesDeAntropometria | null = LIMITES_DE_ANTROPOMETRIA,
): boolean {
  if (!limites) return false;
  const dias = Math.abs(Date.parse(`${actual.fecha}T12:00:00Z`) - Date.parse(`${anterior.fecha}T12:00:00Z`)) / 86_400_000;
  return dias <= limites.diasEntreTomas && Math.abs(actual.kg - anterior.kg) > limites.saltoDePesoKg;
}
