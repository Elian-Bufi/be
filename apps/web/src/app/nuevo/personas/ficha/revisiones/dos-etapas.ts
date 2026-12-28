/**
 * Dos etapas del plan, una al lado de la otra: qué tiempo se lee y qué se compara, sin React ni red
 * (`test/nuevo-revisiones-adjuntos.test.mjs`). La cuenta (la mediana de cada etapa, lo que queda afuera y cuánto hace falta para
 * dibujarlas) es la de Analizar: `graficos/cruces/dos-etapas.ts`.
 */
import { etapasDelArea, serieDisponible, type EtapasDeLaRevision, type PuntoAnalitico, type VigenciaDePlan } from '@be/domain';
import { escalaDeLaSerie, lecturaDelPunto } from '../../../../pro/advisees/graficos/arma-tu-grafico/compositor';
import { dosEtapasLadoALado, etapaDeLaPlanificacion, type DosEtapasLadoALado } from '../../../../pro/advisees/graficos/cruces/dos-etapas';
import { seriesDeLaUltima } from '../../../../pro/advisees/graficos/entrenamiento/carga-repeticiones-y-rir';
import { observacionesDelPeriodo } from '../../../../pro/advisees/graficos/entrenamiento/comparador';
import { DOMINIO, type AreaConRevision, type VersionDelPlan } from './lectura';
import type { Metrica } from './series';
import type { Tramo } from './tiempo';
import type { DeLaSerie, SesionesConSusSeries } from './ultima-serie';

/** Desde que se activó la de antes hasta que otra reemplazó a la de después, o hasta hoy. `null`: no se sabe cuándo empezó. */
export function elTiempoDeLasDos({ antes, despues }: EtapasDeLaRevision, planes: readonly Pick<VersionDelPlan, 'planId' | 'numero' | 'dia'>[], hoy: string): Tramo | null {
  const desde = planes.find((p) => p.planId === antes.planId)?.dia ?? null;
  const siguiente = planes.find((p) => p.numero === despues.numero + 1)?.dia ?? hoy;
  return desde ? { desde, hasta: siguiente < hoy ? siguiente : hoy } : null;
}

export type DeLasComidas = Metrica | 'WEIGHT';
export const SERIE_DE: Readonly<Record<DeLasComidas | DeLaSerie, { readonly id: string; readonly unidad: string; readonly nombre: string; readonly tono: string }>> = {
  ENERGY: { id: 'nutricion.energia', unidad: 'kcal', nombre: 'Calorías por día', tono: 'nutricion' },
  PROTEIN: { id: 'nutricion.proteinas', unidad: 'g', nombre: 'Proteínas por día', tono: 'proteinas' },
  CARBOHYDRATE: { id: 'nutricion.carbohidratos', unidad: 'g', nombre: 'Carbohidratos por día', tono: 'carbohidratos' },
  FAT: { id: 'nutricion.grasas', unidad: 'g', nombre: 'Grasas por día', tono: 'grasas' },
  WEIGHT: { id: 'antropometria.peso', unidad: 'kg', nombre: 'Peso', tono: 'antropometria' },
  carga: { id: 'entrenamiento.carga', unidad: 'kg', nombre: 'Carga de la última serie', tono: 'entrenamiento' },
  repeticiones: { id: 'entrenamiento.repeticiones', unidad: 'repeticiones', nombre: 'Repeticiones de la última serie', tono: 'entrenamiento' },
  rir: { id: 'entrenamiento.rir', unidad: 'RIR', nombre: 'RIR de la última serie', tono: 'entrenamiento' },
};

/** La última serie de cada sesión de un ejercicio, con la versión del plan que siguió: el día del cambio pudo hacer la de antes. */
export function laUltimaConSuVersion({ ejecuciones, objetivosPorVersion }: SesionesConSusSeries, { clave, unidad }: { readonly clave: string; readonly unidad: 'kg' | 'lb' }, que: DeLaSerie, { desde, hasta }: Tramo): readonly PuntoAnalitico[] {
  const version = new Map(ejecuciones.map((x) => [x.executionId, x.planId]));
  const puntos = seriesDeLaUltima(observacionesDelPeriodo(ejecuciones, clave, objetivosPorVersion, desde, hasta), unidad).series[que]?.points ?? [];
  // «ultima:carga:<sesión>:<ejercicio del plan>»
  return puntos.map((p) => ({ ...p, planVersionIds: [version.get(p.pointId.split(':')[2] ?? '')].filter((v) => v !== undefined) }));
}

export interface LoQueSeCompara {
  readonly area: AreaConRevision;
  readonly etapas: EtapasDeLaRevision;
  readonly planes: readonly VigenciaDePlan[];
  readonly que: DeLasComidas | DeLaSerie;
  /** Si no es la de siempre: la carga puede estar en libras. */
  readonly unidad?: string;
  readonly puntos: readonly PuntoAnalitico[];
  readonly leido: Tramo;
  readonly hoy: string;
  /** El instante de la lectura. */
  readonly ahora: string;
}

/** `null` si una de las dos no figura en lo que se leyó: no hay con qué separar una de otra. */
export function lasDosEtapas({ area, etapas, planes, que, unidad = SERIE_DE[que].unidad, puntos, leido, hoy, ahora }: LoQueSeCompara): DosEtapasLadoALado | null {
  const todas = etapasDelArea(planes, DOMINIO[area], hoy, ahora);
  const a = todas.find((e) => e.planVersionId === etapas.antes.planId);
  const b = todas.find((e) => e.planVersionId === etapas.despues.planId);
  const serie = serieDisponible(SERIE_DE[que].id, unidad);
  if (!a || !b || !serie) return null;
  const { definicion } = serie;
  return dosEtapasLadoALado({
    serie: { points: [...puntos], unit: unidad },
    definicion,
    a: etapaDeLaPlanificacion(a, 'A'),
    b: etapaDeLaPlanificacion(b, 'B'),
    leido,
    escala: escalaDeLaSerie(serie, unidad),
    lectura: (p) => lecturaDelPunto(p, definicion, unidad),
  });
}
