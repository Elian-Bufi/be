/**
 * La franja de arriba, sin React: cada fase con sus semanas y los kilos que se le van a pedir en cada una.
 *
 * Los kilos son de lo **indicado**, nunca de lo que hizo: series efectivas × repeticiones (un rango cuenta su punto medio) × la carga
 * escrita, con la progresión de la fase ya aplicada (`prescripcionDeLaSemana` del dominio), por las veces que esa sesión va en la
 * semana según sus días. Lo que no tiene carga escrita (su peso, el cardio, un porcentaje sin 1RM) no suma, y se dice cuántos son.
 * La carga vale como está escrita: «por mancuerna» no se duplica.
 */
import {
  cardioDe,
  esSemanaDeDescarga,
  fechasDeLasFases,
  prescripcionDeLaSemana,
  reglasDeLaFase,
  sumarDias,
  type AgendaDeEntrenamiento,
  type PlanificacionDelPlan,
} from '@be/domain';
import { tarjetasDeLaBarra } from '../../../pro/advisees/training/barra-de-fases';
import { aproximacionesDe } from '../../../pro/advisees/training/fases-del-plan';
import { sesionesDelBloque, type BloqueE, type Citados, type Estado, type PrescripcionE, type SesionE } from './borrador';
import { diasDe } from './dias';

const KILOS_POR_LIBRA = 0.45359237;
const valido = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Los kilos de un ejercicio en una sesión; `null` si nada de lo escrito tiene carga y repeticiones. */
export function kilosDelEjercicio(p: PrescripcionE): number | null {
  let suma: number | null = null;
  for (const s of p.sets) {
    if (s.setKind === 'WARM_UP') continue;
    const carga = s.suggestedLoad === undefined ? p.suggestedLoad : s.suggestedLoad;
    const r = s.repetitions;
    // Una serie por tiempo no tiene repeticiones que multiplicar.
    const veces = !r || 'seconds' in r ? null : 'value' in r ? r.value : (r.min + r.max) / 2;
    if (!carga || !valido(carga.value) || !valido(veces)) continue;
    suma = (suma ?? 0) + carga.value * (carga.unit === 'lb' ? KILOS_POR_LIBRA : 1) * veces;
  }
  return suma;
}

export interface SemanaDeLaFranja {
  /** 1 la primera de la fase. */
  readonly numero: number;
  /** `null`: ningún ejercicio de esa semana tiene una carga escrita. */
  readonly kilos: number | null;
  readonly descarga: boolean;
  /** Pasa del fin del plan. */
  readonly fuera: boolean;
  /** Su lunes, o el día en que empieza el plan; `null` sin fechas. */
  readonly desde: string | null;
  readonly esHoy: boolean;
}
export interface FaseDeLaFranja {
  readonly posicion: number;
  readonly nombre: string;
  readonly color: number;
  /** `null`: sin escribir. Se dibuja como una. */
  readonly cuantas: number | null;
  readonly semanas: readonly SemanaDeLaFranja[];
  /** Cuántos ejercicios (sin el cardio) no suman kilos porque no tienen una carga escrita. */
  readonly sinCarga: number;
}

/** Las sesiones de una semana de la fase: las de siempre o, en un plan viejo que guardaba cada semana aparte, las de esa. */
export const sesionesDeLaSemana = (b: BloqueE, semana: number): readonly SesionE[] => {
  const aparte = b.microcycles ?? [];
  return aparte.length > 0 ? aparte[(semana - 1) % aparte.length]!.sessions : (b.sessions ?? []);
};

function unaSemana(b: BloqueE, plan: PlanificacionDelPlan, agenda: AgendaDeEntrenamiento | null, citados: Citados, semana: number, semanas: number): { readonly kilos: number | null; readonly descarga: boolean } {
  const reglas = b.blockId ? reglasDeLaFase(plan, b.blockId) : null;
  const deEsta = reglas ? { ...reglas, semana, semanas } : null;
  const sesiones = sesionesDeLaSemana(b, semana);
  let kilos: number | null = null;
  for (const s of sesiones) {
    const veces = Math.max(1, diasDe(agenda, s.sessionId).length);
    for (const p of s.prescriptions) {
      const nombre = citados[p.exerciseVersionId]?.nombre ?? '';
      const suma = kilosDelEjercicio(deEsta ? prescripcionDeLaSemana(p, deEsta, nombre, aproximacionesDe(plan, p.prescriptionId)) : p);
      if (suma !== null) kilos = (kilos ?? 0) + suma * veces;
    }
  }
  const ids = sesiones.flatMap((s) => s.prescriptions.map((p) => p.prescriptionId));
  return { kilos, descarga: !!deEsta && esSemanaDeDescarga(deEsta, ids) };
}

export function fasesDeLaFranja(e: Pick<Estado, 'bloques' | 'planificacion' | 'agenda'>, citados: Citados, hoy: string): readonly FaseDeLaFranja[] {
  const { bloques, planificacion: plan, agenda } = e;
  const fin = plan.weeks;
  const fechas = fechasDeLasFases({ ...plan, weeks: null }, bloques);
  return tarjetasDeLaBarra(plan, bloques).map((t, i) => {
    const b = bloques[i]!;
    const cuantas = t.semanas ?? 1;
    const semanas = Array.from({ length: cuantas }, (_, k): SemanaDeLaFranja => {
      const desde = fechas[i] ? sumarDias(fechas[i].desde, k * 7) : null;
      return {
        numero: k + 1,
        ...unaSemana(b, plan, agenda, citados, k + 1, cuantas),
        fuera: fin !== null && t.desde !== null && t.desde + k > fin,
        desde,
        esHoy: desde !== null && hoy >= desde && hoy < sumarDias(desde, 7),
      };
    });
    const deFuerza = sesionesDelBloque(b).flatMap((s) => s.prescriptions.filter((p) => !cardioDe(p)));
    return { posicion: i, nombre: t.nombre, color: t.color, cuantas: t.semanas, semanas, sinCarga: deFuerza.filter((p) => kilosDelEjercicio(p) === null).length };
  });
}

/** Cuánto de alto ocupa cada semana, de 0 a 1, contra la más cargada del plan. Sin ninguna carga, todas parejas. */
export function altosDeLaFranja(fases: readonly FaseDeLaFranja[]): (s: SemanaDeLaFranja) => number {
  const mayor = Math.max(0, ...fases.flatMap((f) => f.semanas.map((s) => s.kilos ?? 0)));
  return (s) => (mayor === 0 ? 0.35 : s.kilos === null ? 0 : Math.max(0.08, s.kilos / mayor));
}

/** «6,6 t», «840 kg». */
export const enToneladas = (kilos: number): string =>
  kilos >= 1000 ? `${new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kilos / 1000)} t` : `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(kilos)} kg`;
