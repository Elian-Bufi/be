/**
 * El plan de entrenamiento de una persona, leído para su ficha: desde cuándo rige, en qué fase está, qué días va, qué sigue y lo que se
 * indicó aparte de las series. Sin React ni red (`test/nuevo-entrenamiento-plan.test.mjs`).
 * - **Lo que sigue no es una orden:** sin días puestos, la persona elige qué sesión hace. Se dice cuál viene después de la última que
 *   registró, y con eso a la vista.
 * - **Los días que suele ir** salen de lo que registró. Si no alcanza para decirlo, no se dice.
 * - Las anotaciones del plan y de cada fase son del profesional: la persona no las ve.
 */
import {
  agendaDelDia,
  COPY_AGENDA_DE_ENTRENAMIENTO as A,
  cuandoEs,
  DIAS_DE_LA_SEMANA,
  diaDeLaSemana,
  diasDeLaSemanaEnPalabras,
  diasEntreFechas,
  fechasDeLasFases,
  finDelPlan,
  nombreDeLaFase,
  nombreDelDia,
  numero,
  planificacionPodada,
  progresionEnPalabras,
  semanasDeMas,
  semanasQueSumanLasFases,
  sumarDias,
  unoRMDeLaActivacionEnUnRenglon,
  ventanasDeLasSesiones,
  type DiaDeLaSemana,
  type PlanConObjetivos,
} from '@be/domain';
import { diaDelAnioEnCurso, rangoCivil } from '../../../../../../lib/formato';
import { enUnaLinea, type SesionHecha } from '../lectura';

const JUNTO = '\u00a0';
type Bloque = PlanConObjetivos['blocks'][number];
type Sesion = Bloque['sessions'][number];
/** Lo que hace falta de cada sesión registrada. */
export type Registrada = Pick<SesionHecha, 'fecha' | 'planId' | 'sessionId' | 'nombre' | 'hecha'>;

/** «hoy», «ayer», «hace 9 días», «hace 31 semanas». */
export function haceCuanto(dia: string, hoy: string): string {
  const dias = diasEntreFechas(dia, hoy);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return dias < 14 ? `hace ${dias}${JUNTO}días` : `hace ${numero(Math.floor(dias / 7))}${JUNTO}semanas`;
}

// ─── Las fases ────────────────────────────────────────────────────────────────────────────────

export interface FaseDelPlan {
  readonly posicion: number;
  readonly nombre: string;
  readonly semanas: number | null;
  /** «1 al 28 de septiembre», si el plan tiene fechas. */
  readonly fechas: string | null;
  readonly cuando: 'paso' | 'ahora' | 'viene' | null;
  /** «Semana 3 de 6», en la que está hoy. */
  readonly va: string | null;
  /** Cuántas semanas ya empezaron: 0 si todavía no llega, todas si ya pasó. */
  readonly empezadas: number;
}
export function lasFases(plan: Pick<PlanConObjetivos, 'blocks' | 'planning'>, hoy: string): FaseDelPlan[] {
  const fechas = fechasDeLasFases(plan.planning, plan.blocks);
  return plan.blocks.map((b, posicion) => {
    const f = fechas[posicion] ?? null;
    const semanas = plan.planning?.phases.find((x) => x.blockId === b.blockId)?.weeks ?? null;
    const cuando = !f ? null : f.hasta < hoy ? 'paso' : f.desde > hoy ? 'viene' : 'ahora';
    const empezadas = semanas === null || cuando === null || cuando === 'viene' ? 0 : cuando === 'paso' ? semanas : Math.min(semanas, Math.floor(diasEntreFechas(f!.desde, hoy) / 7) + 1);
    return {
      posicion,
      nombre: nombreDeLaFase(b.label, posicion),
      semanas,
      fechas: f && rangoCivil(f.desde, f.hasta),
      cuando,
      va: cuando === 'ahora' && semanas !== null ? `Semana ${empezadas} de ${semanas}` : null,
      empezadas,
    };
  });
}

/** Las semanas de las fases que pasan del fin del plan: a la persona no le llegan. */
export function loQueQuedaAfuera({ planning, blocks }: Pick<PlanConObjetivos, 'blocks' | 'planning'>): string | null {
  const fuera = semanasDeMas(planning, blocks);
  if (fuera === 0 || !planning?.weeks) return null;
  return `Las fases suman ${semanasQueSumanLasFases(planning, blocks)} semanas y el plan dura ${planning.weeks}: ${fuera === 1 ? 'la que queda' : `las ${fuera} que quedan`} después del final no le ${fuera === 1 ? 'llega' : 'llegan'}. Se corrige en una versión nueva.`;
}

/** Las sesiones de una fase, también las de sus microciclos, en orden. */
const sesionesDe = (b: Bloque): readonly Sesion[] => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)];
/** La fase que se está haciendo: la de hoy según sus fechas o, sin fechas, la de la última sesión registrada. */
function faseDeAhora(plan: Pick<PlanConObjetivos, 'blocks' | 'planning'>, ultima: Registrada | null, hoy: string): Bloque | null {
  const porFecha = lasFases(plan, hoy).find((f) => f.cuando === 'ahora');
  if (porFecha) return plan.blocks[porFecha.posicion] ?? null;
  return plan.blocks.find((b) => sesionesDe(b).some((s) => s.sessionId === ultima?.sessionId)) ?? plan.blocks.find((b) => sesionesDe(b).length > 0) ?? null;
}

// ─── Los días ─────────────────────────────────────────────────────────────────────────────────

/** Cuántas semanas se miran para decir qué días suele ir, y en cuántas de ellas tiene que haber ido ese día. */
export const SEMANAS_DE_COSTUMBRE = 8;
const LA_MITAD = SEMANAS_DE_COSTUMBRE / 2;
export function losDiasQueSueleIr(sesiones: readonly Registrada[], hoy: string): DiaDeLaSemana[] {
  const desde = sumarDias(hoy, 1 - SEMANAS_DE_COSTUMBRE * 7);
  const fechas = new Set(sesiones.filter((s) => s.hecha && s.fecha >= desde && s.fecha <= hoy).map((s) => s.fecha));
  const veces = new Map<DiaDeLaSemana, number>();
  for (const f of fechas) veces.set(diaDeLaSemana(f), (veces.get(diaDeLaSemana(f)) ?? 0) + 1);
  return DIAS_DE_LA_SEMANA.filter((d) => (veces.get(d) ?? 0) >= LA_MITAD);
}

/** La que viene después de la última que registró de este plan, en el orden de la fase. `null` si no hay cómo saberlo. */
export function loQueSigue(plan: PlanConObjetivos, sesiones: readonly Registrada[], hoy: string): { readonly sigue: string; readonly ultima: string; readonly fecha: string } | null {
  const ultima = laUltimaDelPlan(plan, sesiones);
  if (!ultima) return null;
  const orden = faseDeAhora(plan, ultima, hoy);
  const suyas = orden ? sesionesDe(orden) : [];
  if (suyas.length < 2) return null;
  const lugar = suyas.findIndex((s) => s.sessionId === ultima.sessionId);
  return { sigue: suyas[(lugar + 1) % suyas.length]!.label, ultima: ultima.nombre, fecha: ultima.fecha };
}

/** «67,5 kg × 10, 9, 8» y cuándo: lo último que registró de un ejercicio, en cualquier versión. */
export function laUltimaVez(sesiones: readonly SesionHecha[], clave: string): { readonly que: string; readonly fecha: string } | null {
  for (const s of sesiones) {
    const linea = s.hecha ? s.ejercicios.filter((e) => e.clave === clave && e.registrado).map(enUnaLinea).find((x) => x !== null) : null;
    if (linea) return { que: [linea.cuanto, linea.como].filter(Boolean).join(JUNTO), fecha: s.fecha };
  }
  return null;
}

const laUltimaDelPlan = (plan: PlanConObjetivos, sesiones: readonly Registrada[]): Registrada | null => [...sesiones].filter((s) => s.hecha && s.planId === plan.planId).sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;

/** Qué días va cada sesión, o que no tiene: «Lunes y jueves: Torso». `sesiones` en `null`, lo que hizo no se leyó. */
export function queDiasVa(plan: PlanConObjetivos, sesiones: readonly Registrada[] | null, hoy: string): string {
  const { agenda } = plan;
  if (agenda) {
    // Los de la fase en la que está: los de las otras se ven al elegirlas.
    const fase = faseDeAhora(plan, laUltimaDelPlan(plan, sesiones ?? []), hoy);
    const lineas = (fase ? sesionesDe(fase) : []).flatMap((s) => {
      const dias = agenda.sessions.find((x) => x.sessionId === s.sessionId)?.weekdays ?? [];
      return dias.length > 0 ? [`${A.diasDeLaSesion(dias).toLowerCase()}, ${s.label}`] : [];
    });
    if (lineas.length === 0) return 'Ninguna sesión tiene días puestos.';
    const dice = `${lineas.join('; ')}.`;
    return plan.blocks.length > 1 ? `En ${nombreDeLaFase(fase!.label, plan.blocks.indexOf(fase!))}: ${dice}` : `${dice.charAt(0).toUpperCase()}${dice.slice(1)}`;
  }
  const suele = sesiones ? losDiasQueSueleIr(sesiones, hoy) : [];
  if (suele.length === 0) return 'Sin días fijos: elige qué sesión hace cada vez.';
  const palabras = diasDeLaSemanaEnPalabras(suele);
  return `Sin días fijos: en las últimas ${SEMANAS_DE_COSTUMBRE} semanas fue sobre todo ${suele.length === 7 ? palabras : `los ${enPlural(palabras)}`}.`;
}
/** «lunes y sábado» → «lunes y sábados». */
const enPlural = (dias: string): string => dias.replace(/(sábado|domingo)/g, '$1s');

export interface FechaDeLaAgenda {
  readonly clave: string;
  readonly cuando: string;
  readonly nombre: string;
  /** Lo que pasó con ella, si ya se sabe. */
  readonly como: string | null;
}
export interface LoQueViene {
  /** De los últimos días, sin registro. */
  readonly pendientes: readonly FechaDeLaAgenda[];
  /** Desde hoy y por una semana. */
  readonly viene: readonly FechaDeLaAgenda[];
}
/**
 * Con días puestos, lo de hoy, lo de la semana que sigue y lo que quedó sin registro. `null` sin días: ahí elige la persona. Con
 * `sesiones` en `null`, lo que hizo no se leyó: no se dice que algo quedó sin registro.
 */
export function loQueViene(plan: PlanConObjetivos, sesiones: readonly Registrada[] | null, hoy: string, rigeDesde: string): LoQueViene | null {
  if (!plan.agenda || plan.agenda.sessions.every((s) => s.weekdays.length === 0)) return null;
  const nombres = new Map(plan.blocks.flatMap(sesionesDe).map((s) => [s.sessionId, s.label]));
  const hechas = (sesiones ?? []).flatMap((s) => (s.planId === plan.planId ? [{ sessionId: s.sessionId, date: s.fecha, condition: s.hecha ? ('COMPLETED' as const) : ('NOT_COMPLETED' as const) }] : []));
  const dia = agendaDelDia(plan.agenda, hechas, hoy, rigeDesde, ventanasDeLasSesiones(plan.planning, plan.blocks));
  const una = ({ sessionId, date }: { readonly sessionId: string; readonly date: string }, cuando: string, como: string | null): FechaDeLaAgenda => ({ clave: `${sessionId}|${date}`, cuando, nombre: nombres.get(sessionId) ?? 'Una sesión', como });
  return {
    pendientes: (sesiones ? dia.pendientes : []).map((p) => una(p, `El ${nombreDelDia(p.date)} ${Number(p.date.slice(8, 10))}`, null)),
    viene: [...dia.hoy.map((p) => una(p, 'Hoy', !p.resolvedBy ? null : p.resolvedBy.condition === 'NOT_COMPLETED' ? 'no la hizo' : 'ya la hizo')), ...dia.proximas.map((p) => una(p, cuandoEs(p.date, hoy), null))],
  };
}

// ─── Lo que se indicó aparte de las series ────────────────────────────────────────────────────

export interface LoIndicadoAparte {
  readonly nombre: string;
  readonly valores: readonly string[];
}
const conSuNombre = (sesiones: readonly Sesion[]): ReadonlyMap<string, string> => new Map(sesiones.flatMap((s) => s.prescriptions.map((p) => [p.prescriptionId, p.exerciseName] as const)));
/** En qué unidad se cargan los ejercicios de una fase: la de la primera carga indicada. */
const laUnidad = (sesiones: readonly Sesion[]): 'kg' | 'lb' => sesiones.flatMap((s) => s.prescriptions.flatMap((p) => p.sets.map((x) => x.target.suggestedLoad?.unit))).find((u) => u !== undefined) ?? 'kg';

/** Lo del plan entero y lo de la fase que se mira: solo lo que se indicó. */
export function loIndicadoAparte(plan: PlanConObjetivos, fase: number, hoy: string): LoIndicadoAparte[] {
  const p = plan.planning ?? null;
  const bloque = plan.blocks[fase];
  const sesiones = bloque ? sesionesDe(bloque) : [];
  const nombres = conSuNombre(sesiones);
  const unidad = laUnidad(sesiones);
  const progresion = (p?.progressions ?? [])
    .filter((x) => x.blockId === bloque?.blockId)
    .map((x) => {
      const de = x.prescriptionIds?.flatMap((id) => nombres.get(id) ?? []) ?? [];
      return `${de.length > 0 ? `${de.join(', ')}: ` : ''}${progresionEnPalabras(x, unidad)}`;
    });
  const maximos = (p?.oneRepMaxAtActivation ?? []).flatMap((u) => (nombres.has(u.prescriptionId) ? [`${nombres.get(u.prescriptionId)}: ${unoRMDeLaActivacionEnUnRenglon(u)}`] : []));
  const pide = [p?.askSessionEffort ? 'el esfuerzo de la sesión al terminar' : null, p?.askSetEffort ? 'el de cada serie' : null].filter((x) => x !== null);
  const duracion = p?.weeks ? `${p.weeks}${JUNTO}${p.weeks === 1 ? 'semana' : 'semanas'}` : null;
  const fechas = p?.startDate ? (p.weeks ? `${rangoCivil(p.startDate, finDelPlan(p.startDate, p.weeks))}, ${duracion}` : `Desde el ${diaDelAnioEnCurso(p.startDate, hoy)}`) : duracion;
  return [
    { nombre: 'Para qué es el plan', valores: p?.goal?.trim() ? [p.goal.trim()] : [] },
    { nombre: 'Cuándo', valores: fechas ? [fechas] : [] },
    { nombre: 'Próxima revisión', valores: plan.nextReviewAt ? [diaDelAnioEnCurso(plan.nextReviewAt, hoy)] : [] },
    { nombre: 'Cómo avanza', valores: progresion },
    { nombre: '1RM con el que se calculó', valores: maximos },
    { nombre: 'Qué se le pide', valores: pide.length > 0 ? [`${pide.join(' y ').replace(/^e/, 'E')}.`] : [] },
    { nombre: 'Cómo ve el esfuerzo', valores: plan.effortNotation === 'RPE' ? ['En RPE. Acá se lee en RIR: RPE 8 es RIR 2.'] : [] },
  ].filter((x) => x.valores.length > 0);
}

/** Tus anotaciones del plan y de la fase que se mira. La persona no las ve. */
export function tusAnotaciones({ planning, blocks }: Pick<PlanConObjetivos, 'blocks' | 'planning'>, fase: number): { readonly de: string; readonly texto: string }[] {
  const notas = planning?.privateNotes;
  const deLaFase = notas?.phases.find((x) => x.blockId === blocks[fase]?.blockId)?.text.trim();
  return [...(notas?.plan?.trim() ? [{ de: 'Del plan', texto: notas.plan.trim() }] : []), ...(deLaFase ? [{ de: `De ${nombreDeLaFase(blocks[fase]!.label, fase)}`, texto: deLaFase }] : [])];
}

// ─── Una fase sola, para guardarla como plantilla ─────────────────────────────────────────────

export function soloLaFase(plan: PlanConObjetivos, fase: number): PlanConObjetivos {
  const bloque = plan.blocks[fase]!;
  const suya = planificacionPodada(plan.planning, [bloque.blockId], sesionesDe(bloque).flatMap((s) => s.prescriptions.map((p) => p.prescriptionId)));
  return { ...plan, blocks: [bloque], planning: suya && { ...suya, startDate: null, weeks: suya.phases[0]?.weeks ?? null } };
}

/** De la clave de una fase leída (`f1`, `f1-m0`), su lugar en el plan. */
export const lugarDeLaFase = (clave: string): number => Number(/^f(\d+)/.exec(clave)?.[1] ?? 0);
