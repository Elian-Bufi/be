/**
 * Una sesión del borrador como la lee la persona en la app, sin React (`test/nuevo-como-lo-recibe.test.mjs`): en la semana que se mire,
 * con la progresión de su fase ya aplicada, y de cada ejercicio la carga, las repeticiones, el esfuerzo y lo que se le aclaró.
 */
import {
  cardioDe,
  cardioEnPalabras,
  descansoEnPalabras,
  esPorTiempo,
  ETIQUETA_DE_BASE_DE_CARGA,
  ETIQUETA_DE_BASE_DE_REPETICIONES,
  objetivosEfectivos,
  prescripcionDeLaSemana,
  reglasDeLaFase,
  rotulosDeLasSeries,
  textoDelPlanDeLaSerie,
  type NotacionDelEsfuerzo,
  type PlanificacionDelPlan,
} from '@be/domain';
import { aproximacionesDe } from '../../../pro/advisees/training/fases-del-plan';
import type { BloqueE, PrescripcionE, SesionE } from './borrador';
import { enPalabras } from './datos-propios';
import { esCalentamiento } from './series';

/** La sesión en esa semana de su fase. Sin progresión, la misma. */
export function enLaSemana(sesion: SesionE, fase: BloqueE, planificacion: PlanificacionDelPlan, semana: number, semanas: number, nombreDe: (exerciseVersionId: string) => string): SesionE {
  const reglas = fase.blockId ? reglasDeLaFase(planificacion, fase.blockId) : null;
  if (!reglas) return sesion;
  return { ...sesion, prescriptions: sesion.prescriptions.map((p) => prescripcionDeLaSemana(p, { ...reglas, semana, semanas }, nombreDe(p.exerciseVersionId), aproximacionesDe(planificacion, p.prescriptionId))) };
}

export interface EjercicioQueLee {
  /** Lo que se le pide. Iguales, juntas («3 series»); si cambian, una por una. */
  readonly series: readonly { readonly rotulo: string | null; readonly pide: string }[];
  /** «90 s», si es el mismo en todas; `null` si no se indicó. Si cambia, va en cada serie, como en la app. */
  readonly descanso: string | null;
  readonly aclaraciones: readonly string[];
  /** Pide repeticiones, y ninguna serie que cuente dice con cuánto. */
  readonly sinKilos: boolean;
}

/** Cada dato entero en su renglón: «RIR 2» no se corta. */
const sinCortar = (t: string): string => t.split(' · ').map((x) => x.replaceAll(' ', '\u00a0')).join(' · ');
const finito = (n: number): boolean => Number.isFinite(n);

export function loQueLeePide(p: PrescripcionE, notacion: NotacionDelEsfuerzo): EjercicioQueLee {
  const rotulos = rotulosDeLasSeries(p.sets);
  const aclaraciones = [
    p.note,
    ...p.sets.map((s, n) => (s.note?.trim() ? `${rotulos[n]!.largo}: ${s.note.trim()}` : null)),
    ...enPalabras(p),
    p.loadBasis ? `Carga: ${ETIQUETA_DE_BASE_DE_CARGA[p.loadBasis]}` : null,
    p.repetitionBasis ? `Repeticiones: ${ETIQUETA_DE_BASE_DE_REPETICIONES[p.repetitionBasis]}` : null,
  ].filter((t): t is string => !!t?.trim());
  const cardio = cardioDe(p);
  if (cardio) return { series: [{ rotulo: null, pide: cardioEnPalabras(cardio) }], descanso: null, aclaraciones, sinKilos: false };
  // Lo que todavía no se entiende no se guarda: tampoco se le muestra.
  const objetivos = objetivosEfectivos(p).map((o) => {
    const r = o.repetitions;
    const seLee = !r || (esPorTiempo(r) ? finito(r.seconds) : 'value' in r ? finito(r.value) : finito(r.min) && finito(r.max));
    return { ...o, repetitions: seLee ? r : null, rir: o.rir !== null && finito(o.rir) ? o.rir : null, suggestedLoad: o.suggestedLoad && finito(o.suggestedLoad.value) ? o.suggestedLoad : null };
  });
  const descansos = objetivos.map((o) => (typeof o.restSeconds === 'number' && finito(o.restSeconds) && o.restSeconds > 0 ? descansoEnPalabras(o.restSeconds) : null));
  const elMismo = new Set(descansos).size === 1;
  const todas = objetivos.map((o, n) => ({ rotulo: rotulos[n]!.largo, pide: sinCortar([textoDelPlanDeLaSerie(o, notacion), elMismo || descansos[n] === null ? '' : `descanso ${descansos[n]}`].filter(Boolean).join(' · ')), calienta: esCalentamiento(p.sets[n]!) }));
  const cuentan = todas.filter((s) => !s.calienta);
  const iguales = cuentan.length > 1 && cuentan.every((s) => s.pide === cuentan[0]!.pide);
  return {
    series: [...todas.filter((s) => s.calienta), ...(iguales ? [{ rotulo: `${cuentan.length} series`, pide: cuentan[0]!.pide }] : cuentan)].map(({ rotulo, pide }) => ({ rotulo, pide })),
    descanso: elMismo ? descansos[0]! : null,
    aclaraciones,
    sinKilos: cuentan.length > 0 && objetivos.every((o, n) => esCalentamiento(p.sets[n]!) || (o.suggestedLoad === null && o.repetitions !== null && !esPorTiempo(o.repetitions))),
  };
}
