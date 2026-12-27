/**
 * Cuánto trabajó y qué tan cerca del límite, sin React ni red (`test/nuevo-entrenamiento-trabajo.test.mjs`).
 * - **Las semanas son tramos de siete días que terminan hoy:** la última siempre está entera, y se compara con las demás.
 * - **Una serie** cuenta 1 en los músculos principales del ejercicio y ½ en los que acompañan (`PESO_DEL_ROL`). Las aproximaciones no.
 * - **Lo previsto** sale de la agenda, con cada fecha ya resuelta por BE (API-PRJ-01): hacerla otro día la resuelve; que falte el
 *   registro no dice que no la hizo. Una sesión sin día puesto se espera una vez por semana. La semana en que cambia la versión es una
 *   sola: lo que ya tuvo con una no se le vuelve a pedir con la otra.
 * - **La diferencia se explica entera:** lo planificado, más lo que hizo de más, es lo hecho, lo que anotó sin detalle, lo que hizo en
 *   otro ejercicio del que no se saben los músculos, lo que hizo de menos, lo que avisó que no hacía y lo que no tiene registro. Si no
 *   cierra, la cuenta está mal.
 * - **Si una versión del plan no se pudo leer,** lo que hizo de ella sigue siendo previsto (el registro trae lo que tenía indicado); lo
 *   que no registró no se sabe, y esas semanas no se comparan contra un total que está incompleto.
 */
import {
  bloquesDeLaSemana,
  cardioDe,
  enumerarZonas,
  equilibrios,
  numero,
  PESO_DEL_ROL,
  seriesEfectivasDe,
  sumarDias,
  textoDelEsfuerzo,
  ventanasDeLasSesiones,
  ZONAS_MUSCULARES,
  type NotacionDelEsfuerzo,
  type PlanConObjetivos,
} from '@be/domain';
import type { LoPrevisto } from '../../../datos/entrenamiento';
import { MOVIMIENTOS, type MovimientoDeCadaUno } from '../../../plantillas/comparacion';
import type { ZonasDeLosEjercicios } from '../../../plantillas/lectura';
import { enCorto, type EjercicioHecho, type SesionHecha } from './lectura';

// ─── Las semanas ──────────────────────────────────────────────────────────────────────────────

export const SEMANAS_DEL_TRABAJO = 12;
/** Con cuántas se compara: las últimas contra las primeras. */
export const LAS_ULTIMAS = 4;
export interface Semana {
  readonly desde: string;
  readonly hasta: string;
}
export const semanasHastaHoy = (hoy: string, cuantas = SEMANAS_DEL_TRABAJO): Semana[] =>
  Array.from({ length: cuantas }, (_, i) => {
    const hasta = sumarDias(hoy, (i - cuantas + 1) * 7);
    return { desde: sumarDias(hasta, -6), hasta };
  });
const enCual = (semanas: readonly Semana[], fecha: string): number => semanas.findIndex((s) => fecha >= s.desde && fecha <= s.hasta);

// ─── Lo previsto y qué pasó con cada sesión ───────────────────────────────────────────────────

export type QuePaso = 'hecha' | 'no-pudo' | 'sin-registro';
export interface EjercicioDeLaCasilla {
  /** El indicado. `null`: lo hizo sin que estuviera previsto. */
  readonly exerciseId: string | null;
  readonly clave: string;
  readonly nombre: string;
  readonly indicadas: number;
  /** Lo que hizo en su lugar: el mismo, u otro. `null`: no registró nada de él. */
  readonly hizo: { readonly exerciseId: string | null; readonly clave: string; readonly nombre: string; readonly series: number; readonly enUnaFrase: boolean } | null;
}
/** Una sesión, prevista o no, en la semana en que pasó. */
export interface Casilla {
  readonly semana: number;
  readonly fecha: string | null;
  readonly paso: QuePaso;
  readonly prevista: boolean;
  readonly ejercicios: readonly EjercicioDeLaCasilla[];
}
/** De qué plan se habla: del que rige hoy o de uno que ya no. */
export type DeQuePlan = 'el-de-hoy' | 'uno-anterior';
export interface RirIndicado {
  readonly semana: number;
  readonly clave: string;
  readonly rir: number;
}
export interface ElTrabajo {
  readonly semanas: readonly Semana[];
  readonly casillas: readonly Casilla[];
  readonly series: readonly SerieDelTrabajo[];
  /** El RIR indicado de cada serie prevista, en su semana. */
  readonly rirIndicado: readonly RirIndicado[];
  /** De cuántas fechas previstas no se sabe qué tenían. */
  readonly sinLeer: number;
  /** Cuántas versiones del plan, de las que rigieron en estas semanas, no se pudieron leer. */
  readonly versionesSinLeer: number;
  /** Las semanas de las que no se sabe todo lo que pedía el plan. */
  readonly aMedias: ReadonlySet<number>;
  /** El plan tiene semanas distintas y no dice en qué días: no se sabe cuál tocaba. */
  readonly sinSaberCual: DeQuePlan | null;
  /** Hay sesiones sin día puesto: cada una se cuenta una vez por semana, como en todo BE. */
  readonly sinDias: DeQuePlan | null;
}

type SesionDelPlan = PlanConObjetivos['blocks'][number]['sessions'][number];

/** Las sesiones de una versión como quedan en esa fecha: en una semana de descarga, con menos series. */
function sesionesEn(plan: PlanConObjetivos, fecha: string): Map<string, SesionDelPlan> {
  const bloques = bloquesDeLaSemana(plan.blocks, plan.planning, fecha, (p: SesionDelPlan['prescriptions'][number]) => p.exerciseName);
  return new Map(bloques.flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)]).map((s) => [s.sessionId, s as SesionDelPlan]));
}
const loQuePedia = (s: SesionDelPlan): EjercicioDeLaCasilla[] =>
  s.prescriptions.flatMap((p) => (cardioDe(p) ? [] : [{ exerciseId: p.exerciseId, clave: `e:${p.exerciseId}`, nombre: p.exerciseName, indicadas: seriesEfectivasDe(p), hizo: null }]));

const loQueHizoDe = (e: EjercicioHecho): EjercicioDeLaCasilla['hizo'] => (e.registrado ? { exerciseId: e.exerciseId, clave: e.clave, nombre: e.nombre, series: e.series.length, enUnaFrase: e.enUnaFrase !== null && e.series.length === 0 } : null);
/** Una sesión registrada. Si no estaba prevista, lo indicado ese día no se le pide a nadie: todo lo que hizo es de más. */
const deLaSesion = (s: SesionHecha, prevista: boolean): EjercicioDeLaCasilla[] =>
  s.ejercicios.flatMap((e) => {
    const hizo = s.hecha ? loQueHizoDe(e) : null;
    const indicadas = prevista ? e.indicadas : 0;
    return indicadas === 0 && !hizo ? [] : [{ exerciseId: e.indicado, clave: `e:${e.indicado}`, nombre: e.enLugarDe ?? e.nombre, indicadas, hizo }];
  });

export function elTrabajo(sesiones: readonly SesionHecha[], previsto: LoPrevisto | null, planes: ReadonlyMap<string, PlanConObjetivos | null>, hoy: string, cuantas = SEMANAS_DEL_TRABAJO): ElTrabajo {
  const todas = semanasHastaHoy(hoy, cuantas);
  const [desde, hasta] = [todas[0]!.desde, hoy];
  const deEsas = sesiones.filter((s) => s.fecha >= desde && s.fecha <= hasta && (s.hecha || s.noPudo));
  const porId = new Map(deEsas.map((s) => [s.id, s]));
  const casillas: Casilla[] = [];
  const puestas = new Set<string>();
  const rirIndicado: RirIndicado[] = [];
  const aMedias = new Set<number>();
  let sinLeer = 0;
  let versionesSinLeer = 0;
  let sinSaberCual: DeQuePlan | null = null;
  let sinDias: DeQuePlan | null = null;

  const anotarElRir = (s: SesionDelPlan, semana: number) => {
    for (const p of s.prescriptions) for (const x of p.sets) if (x.setKind !== 'WARM_UP' && x.target.rir !== null && !cardioDe(p)) rirIndicado.push({ semana, clave: `e:${p.exerciseId}`, rir: x.target.rir });
  };
  /** Lo previsto de cada semana, de qué versión es y cómo se llama. */
  const cubiertas: { readonly semana: number; readonly planId: string | null; readonly nombre: string }[] = [];
  /** Las que tenían fecha esa semana: si la hizo otra vez, la segunda va de más. */
  const conFecha = new Set<string>();
  const enEsaSemana = (semana: number, planId: string, sessionId: string): string => `${semana}|${planId}|${sessionId}`;
  const esperadas: { readonly semana: number; readonly planId: string; readonly s: SesionDelPlan }[] = [];
  const poner = (s: SesionHecha, prevista: boolean) => {
    puestas.add(s.id);
    if (prevista) cubiertas.push({ semana: enCual(todas, s.fecha), planId: s.planId, nombre: s.nombre });
    casillas.push({ semana: enCual(todas, s.fecha), fecha: s.fecha, paso: s.hecha ? 'hecha' : 'no-pudo', prevista, ejercicios: deLaSesion(s, prevista) });
  };

  for (const p of previsto?.plannedDates ?? []) {
    // La de hoy todavía puede hacerla: no falta nada.
    if (p.date < desde || p.date > hasta || (p.date === hoy && !p.resolvedBy)) continue;
    const plan = planes.get(p.planVersionId) ?? null;
    const suya = plan ? (sesionesEn(plan, p.date).get(p.sessionId) ?? null) : null;
    const semana = enCual(todas, p.date);
    if (suya) anotarElRir(suya, semana);
    conFecha.add(enEsaSemana(semana, p.planVersionId, p.sessionId));
    const hecha = p.resolvedBy ? porId.get(p.resolvedBy.executionId) : undefined;
    if (hecha) poner(hecha, true);
    else if (suya) {
      cubiertas.push({ semana, planId: p.planVersionId, nombre: suya.label });
      casillas.push({ semana, fecha: p.date, paso: 'sin-registro', prevista: true, ejercicios: loQuePedia(suya) });
    } else {
      sinLeer += 1;
      aMedias.add(semana);
    }
  }

  // Las que no tienen día puesto: una vez por semana, con la versión que rigió la mayor parte de esa semana. La que hizo es de su plan
  // aunque la versión haya cambiado en el medio.
  for (const v of (previsto?.planVersions ?? []).filter((x) => x.domain === 'TRAINING')) {
    const plan = planes.get(v.planVersionId);
    const cual: DeQuePlan = v.to === null || v.to > hoy ? 'el-de-hoy' : 'uno-anterior';
    if (!plan) {
      let rigio = false;
      for (const [i, semana] of todas.entries()) {
        const suyas = deEsas.filter((x) => !puestas.has(x.id) && x.planId === v.planVersionId && enCual(todas, x.fecha) === i && !conFecha.has(enEsaSemana(i, v.planVersionId, x.sessionId)));
        if (suyas.length === 0 && !(v.from <= semana.hasta && (v.to === null || v.to > semana.desde))) continue;
        rigio = true;
        aMedias.add(i);
        for (const sessionId of new Set(suyas.map((x) => x.sessionId))) {
          const deEsa = suyas.filter((x) => x.sessionId === sessionId);
          poner(deEsa.find((x) => x.hecha) ?? deEsa[0]!, true);
        }
      }
      if (rigio) versionesSinLeer += 1;
      continue;
    }
    const conDia = new Set((plan.agenda?.sessions ?? []).flatMap((x) => (x.weekdays.length > 0 ? [x.sessionId] : [])));
    const ventanas = ventanasDeLasSesiones(plan.planning, plan.blocks);
    const enCiclos = new Set(plan.blocks.flatMap((b) => (b.microcycles.length > 1 ? b.microcycles.flatMap((m) => m.sessions.map((s) => s.sessionId)) : [])));
    for (const [i, semana] of todas.entries()) {
      const elDelMedio = sumarDias(semana.desde, 3);
      const rige = v.from <= elDelMedio && (v.to === null || v.to > elDelMedio);
      for (const [sessionId, s] of sesionesEn(plan, semana.hasta)) {
        if (conDia.has(sessionId)) continue;
        const ventana = ventanas.get(sessionId);
        // Si un día no pudo y la hizo otro, vale la que hizo.
        const suyas = deEsas.filter((x) => !puestas.has(x.id) && x.planId === v.planVersionId && x.sessionId === sessionId && enCual(todas, x.fecha) === i);
        const hecha = suyas.find((x) => x.hecha) ?? suyas[0];
        const seEsperaba = rige && !(ventana && (semana.hasta < ventana.desde || semana.hasta > ventana.hasta));
        if (!hecha && !seEsperaba) continue;
        if (!hecha && enCiclos.has(sessionId)) {
          if (sinSaberCual !== 'el-de-hoy') sinSaberCual = cual;
          aMedias.add(i);
          continue;
        }
        if (sinDias !== 'el-de-hoy') sinDias = cual;
        if (hecha) {
          anotarElRir(s, i);
          poner(hecha, true);
        } else esperadas.push({ semana: i, planId: v.planVersionId, s });
      }
    }
  }
  // Cada una de otra versión, esa semana, ocupa el lugar de una de las que se esperan: la que se llama igual, o la primera que quede.
  for (const i of new Set(esperadas.map((e) => e.semana))) {
    const quedan = esperadas.filter((e) => e.semana === i);
    const deOtra = cubiertas.filter((c) => c.semana === i && c.planId !== quedan[0]!.planId);
    const sinPar = deOtra.filter((c) => {
      const igual = quedan.findIndex((e) => e.s.label === c.nombre);
      if (igual >= 0) quedan.splice(igual, 1);
      return igual < 0;
    });
    for (const { s } of quedan.slice(sinPar.length)) {
      anotarElRir(s, i);
      casillas.push({ semana: i, fecha: null, paso: 'sin-registro', prevista: true, ejercicios: loQuePedia(s) });
    }
  }
  for (const s of deEsas) if (!puestas.has(s.id) && s.hecha) poner(s, false);

  // Antes de la primera sesión, prevista o hecha, no hay semanas en blanco: todavía no había empezado.
  const primera = Math.min(todas.length - 1, ...casillas.map((c) => c.semana));
  return {
    semanas: todas.slice(primera),
    casillas: casillas.map((c) => ({ ...c, semana: c.semana - primera })),
    series: lasSeries(deEsas, todas).map((s) => ({ ...s, semana: s.semana - primera })),
    rirIndicado: rirIndicado.map((x) => ({ ...x, semana: x.semana - primera })),
    sinLeer,
    versionesSinLeer,
    aMedias: new Set([...aMedias].flatMap((i) => (i >= primera ? [i - primera] : []))),
    sinSaberCual,
    sinDias,
  };
}

// ─── Contar lo planificado y lo hecho ─────────────────────────────────────────────────────────

export interface Cuenta {
  readonly pide: number;
  readonly hizo: number;
  readonly sinDetalle: number;
  /** Hizo otro ejercicio en su lugar, y no se sabe qué músculos trabaja. */
  readonly sinSaber: number;
  readonly deMenos: number;
  readonly deMas: number;
  readonly noPudo: number;
  readonly sinRegistro: number;
  readonly sesiones: Readonly<Record<QuePaso, number>>;
  /** Los que anotó en una frase, en corto. */
  readonly enUnaFrase: readonly string[];
  /** Los que hizo en lugar de otro y no tienen músculos cargados, en corto. */
  readonly sinMusculos: readonly string[];
}
/** Cuánto vale cada serie de un ejercicio: 1 en todos para contar series; en un músculo, según su papel. `null`: no se sabe. */
export type Peso = (exerciseId: string | null) => number | null;
export const TODAS_VALEN: Peso = () => 1;
export const enElMusculo =
  (zona: string, zonas: ZonasDeLosEjercicios): Peso =>
  (exerciseId) => {
    const suyas = (exerciseId ? zonas.get(exerciseId) : null) ?? [];
    return suyas.length === 0 ? null : Math.max(0, ...suyas.flatMap((z) => (z.zoneId === zona ? [PESO_DEL_ROL[z.role]] : [])));
  };

export function contar(casillas: readonly Casilla[], peso: Peso = TODAS_VALEN): Cuenta {
  const c = { pide: 0, hizo: 0, sinDetalle: 0, sinSaber: 0, deMenos: 0, deMas: 0, noPudo: 0, sinRegistro: 0 };
  const sesiones = { hecha: 0, 'no-pudo': 0, 'sin-registro': 0 };
  const frases = new Set<string>();
  const sinMusculos = new Set<string>();
  for (const { paso, ejercicios } of casillas) {
    let toca = false;
    for (const e of ejercicios) {
      const pide = e.indicadas * (peso(e.exerciseId) ?? 0);
      const vale = e.hizo ? peso(e.hizo.exerciseId) : 0;
      const hizo = (e.hizo?.series ?? 0) * (vale ?? 0);
      if (pide === 0 && hizo === 0) continue;
      toca = true;
      c.pide += pide;
      c.hizo += hizo;
      if (paso === 'no-pudo') c.noPudo += pide;
      else if (paso === 'sin-registro') c.sinRegistro += pide;
      else if (e.hizo?.enUnaFrase) {
        c.sinDetalle += pide;
        frases.add(enCorto(e.hizo.nombre));
      } else if (vale === null && e.hizo) {
        c.sinSaber += pide;
        sinMusculos.add(enCorto(e.hizo.nombre));
      } else if (hizo >= pide) c.deMas += hizo - pide;
      else c.deMenos += pide - hizo;
    }
    if (toca) sesiones[paso] += 1;
  }
  return { ...c, sesiones, enUnaFrase: [...frases], sinMusculos: [...sinMusculos] };
}

export interface FilaDelMusculo {
  readonly zona: string;
  readonly nombre: string;
  readonly cuenta: Cuenta;
  /** Semana por semana, todas. */
  readonly porSemana: readonly Cuenta[];
}
export type OrdenDeLosMusculos = 'series' | 'falta';
/** Lo que falta de verdad: ni lo que anotó en una frase, ni lo que no se sabe. */
export const loQueFalta = (c: Cuenta): number => c.pide - c.hizo - c.sinDetalle - c.sinSaber;

/** Los músculos que el plan trabaja, o que trabajó. `miradas`: las semanas que se suman. */
export function porMusculo({ casillas, semanas }: Pick<ElTrabajo, 'casillas' | 'semanas'>, zonas: ZonasDeLosEjercicios, miradas: ReadonlySet<number>, orden: OrdenDeLosMusculos): FilaDelMusculo[] {
  const deEsas = casillas.filter((c) => miradas.has(c.semana));
  const cuanto = (f: FilaDelMusculo): number => (orden === 'falta' ? loQueFalta(f.cuenta) : Math.max(f.cuenta.pide, f.cuenta.hizo));
  return ZONAS_MUSCULARES.map(({ zoneId, name }): FilaDelMusculo => {
    const peso = enElMusculo(zoneId, zonas);
    return { zona: zoneId, nombre: name, cuenta: contar(deEsas, peso), porSemana: semanas.map((_, i) => contar(casillas.filter((c) => c.semana === i), peso)) };
  })
    .filter((f) => f.porSemana.some((c) => c.pide > 0 || c.hizo > 0))
    .sort((a, b) => cuanto(b) - cuanto(a));
}

export interface EjercicioDelMusculo {
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  readonly principal: boolean;
  readonly pide: number;
  readonly hizo: number;
}
/** Qué ejercicios trabajan un músculo: lo que pedía el plan y lo que hizo de cada uno, en series enteras. */
export function losDelMusculo(casillas: readonly Casilla[], zona: string, zonas: ZonasDeLosEjercicios): EjercicioDelMusculo[] {
  const peso = enElMusculo(zona, zonas);
  const todos = new Map<string, { clave: string; exerciseId: string | null; nombre: string; principal: boolean; pide: number; hizo: number }>();
  const de = (e: { readonly clave: string; readonly exerciseId: string | null; readonly nombre: string }) => {
    const este = todos.get(e.clave) ?? { clave: e.clave, exerciseId: e.exerciseId, nombre: e.nombre, principal: peso(e.exerciseId) === PESO_DEL_ROL.PRIMARY, pide: 0, hizo: 0 };
    todos.set(e.clave, este);
    return este;
  };
  for (const e of casillas.flatMap((c) => c.ejercicios)) {
    if (e.indicadas > 0 && (peso(e.exerciseId) ?? 0) > 0) de(e).pide += e.indicadas;
    if (e.hizo && e.hizo.series > 0 && (peso(e.hizo.exerciseId) ?? 0) > 0) de(e.hizo).hizo += e.hizo.series;
  }
  return [...todos.values()].sort((a, b) => Number(b.principal) - Number(a.principal) || b.pide - a.pide || b.hizo - a.hizo);
}

export interface ParDelEquilibrio {
  readonly clave: string;
  readonly lados: readonly [LadoDelPar, LadoDelPar];
}
export interface LadoDelPar {
  readonly nombre: string;
  readonly hizo: number;
  /** Lo que anotó sin detalle por serie: lo hizo, y no se sabe cuántas. */
  readonly sinDetalle: number;
  readonly pide: number;
}
/** Los pares que mira BE, por semana: lo hecho y lo planificado de cada lado. */
export function comoSeEquilibra(filas: readonly FilaDelMusculo[], semanas: number): ParDelEquilibrio[] {
  const de = (que: 'hizo' | 'sinDetalle' | 'pide') =>
    equilibrios({
      zonas: filas.map((f) => ({ zoneId: f.zona as (typeof ZONAS_MUSCULARES)[number]['zoneId'], nombre: f.nombre, series: f.cuenta[que] / semanas, ejercicios: 0, dias: 0 })),
      sesionesSinDias: 0,
      ejerciciosSinZonas: 0,
      maximo: 0,
    });
  const [hizo, sinDetalle, pide] = (['hizo', 'sinDetalle', 'pide'] as const).map((que) => new Map(de(que).map((e) => [e.clave, e] as const)));
  return [...new Set([...pide!.keys(), ...hizo!.keys()])].map((clave) => {
    const [h, f, p] = [hizo!.get(clave), sinDetalle!.get(clave), pide!.get(clave)];
    const lado = (cual: 'izquierda' | 'derecha'): LadoDelPar => ({ nombre: (h ?? p)![cual].nombre, hizo: h?.[cual].series ?? 0, sinDetalle: f?.[cual].series ?? 0, pide: p?.[cual].series ?? 0 });
    return { clave, lados: [lado('izquierda'), lado('derecha')] };
  });
}

// ─── Cuánto movió ─────────────────────────────────────────────────────────────────────────────

export interface SerieDelTrabajo {
  readonly semana: number;
  readonly fecha: string;
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  /** Carga por repeticiones, en kilos. `null`: sin carga, o sin las repeticiones. */
  readonly kilos: number | null;
  readonly repeticiones: number | null;
  readonly rir: number | null;
}
const KILOS_DE_UNA_LIBRA = 0.45359237;
function lasSeries(sesiones: readonly SesionHecha[], semanas: readonly Semana[]): SerieDelTrabajo[] {
  return sesiones.flatMap((s) =>
    s.hecha
      ? s.ejercicios.flatMap((e) =>
          e.series.map((x) => ({
            semana: enCual(semanas, s.fecha),
            fecha: s.fecha,
            clave: e.clave,
            exerciseId: e.exerciseId,
            nombre: e.nombre,
            kilos: x.carga && x.repeticiones !== null ? x.carga.value * (x.carga.unit === 'lb' ? KILOS_DE_UNA_LIBRA : 1) * x.repeticiones : null,
            repeticiones: x.repeticiones,
            rir: x.rir,
          })),
        )
      : [],
  );
}

export const QUE_SE_SUMA = [
  { valor: 'kilos', texto: 'Kilos movidos' },
  { valor: 'series', texto: 'Series' },
  { valor: 'repeticiones', texto: 'Repeticiones' },
] as const;
export type QueSeSuma = (typeof QUE_SE_SUMA)[number]['valor'];
const cuantoSuma = (s: SerieDelTrabajo, que: QueSeSuma): number => (que === 'series' ? 1 : (s[que] ?? 0));
export const sumar = (series: readonly SerieDelTrabajo[], que: QueSeSuma): number => series.reduce((n, s) => n + cuantoSuma(s, que), 0);

const SIN_CLASIFICAR = 'otros';
/** Qué movimiento es cada uno. Sin la clasificación, todos van juntos. */
export function movimientoDe(exerciseId: string | null, movimientos: MovimientoDeCadaUno | null): string {
  if (!movimientos) return SIN_CLASIFICAR;
  const patron = (exerciseId ? movimientos.get(exerciseId) : null) ?? null;
  return MOVIMIENTOS.find((m) => m.patrones.includes(patron))?.clave ?? SIN_CLASIFICAR;
}
/** De abajo hacia arriba, en la columna: las piernas primero. */
const DE_ABAJO_HACIA_ARRIBA = ['rodilla', 'cadera', 'empuje', 'traccion', 'core', 'otros'] as const;
export interface Columna {
  readonly total: number;
  readonly partes: readonly { readonly clave: string; readonly valor: number }[];
}
export const columnasDelTrabajo = (series: readonly SerieDelTrabajo[], semanas: number, que: QueSeSuma, movimientos: MovimientoDeCadaUno | null): Columna[] =>
  Array.from({ length: semanas }, (_, i) => {
    const suyas = series.filter((s) => s.semana === i);
    const partes = DE_ABAJO_HACIA_ARRIBA.map((clave) => ({ clave, valor: sumar(suyas.filter((s) => movimientoDe(s.exerciseId, movimientos) === clave), que) }));
    return { total: sumar(suyas, que), partes };
  });
/** Los movimientos que aparecen, de abajo hacia arriba, con su nombre. */
export const losMovimientos = (columnas: readonly Columna[]): { readonly clave: string; readonly nombre: string }[] =>
  DE_ABAJO_HACIA_ARRIBA.flatMap((clave) => (columnas.some((c) => c.partes.some((p) => p.clave === clave && p.valor > 0)) ? [{ clave, nombre: MOVIMIENTOS.find((m) => m.clave === clave)!.nombre }] : []));

export interface LoDeUnEjercicio {
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  readonly valor: number;
}
/** Cuánto puso cada ejercicio en esas semanas, por semana. De más a menos. */
export function loDeCadaEjercicio(series: readonly SerieDelTrabajo[], miradas: ReadonlySet<number>, que: QueSeSuma): LoDeUnEjercicio[] {
  const todos = new Map<string, { clave: string; exerciseId: string | null; nombre: string; valor: number }>();
  for (const s of series) {
    if (!miradas.has(s.semana)) continue;
    const este = todos.get(s.clave) ?? { clave: s.clave, exerciseId: s.exerciseId, nombre: s.nombre, valor: 0 };
    este.valor += cuantoSuma(s, que) / miradas.size;
    todos.set(s.clave, este);
  }
  return [...todos.values()].filter((e) => e.valor > 0).sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, 'es'));
}

// ─── Los datos de arriba ──────────────────────────────────────────────────────────────────────

export interface LosDatosDeArriba {
  /** Por semana, en las últimas cuatro (o en las que haya); y en las cuatro primeras, si hay con qué comparar. */
  readonly porSemana: Readonly<Record<QueSeSuma, { readonly ahora: number; readonly antes: number | null }>>;
  /** Cuántas semanas son «las últimas». */
  readonly semanas: number;
  /** Las series que pide el plan, por semana. `null`: no se sabe, o no se sabe de todas. */
  readonly seriesDelPlan: number | null;
  /** `hechas`: de las previstas; las que no lo estaban, o repitió, son `deMas`. Sin saber cuáles se preveían, `hechas` son todas. */
  readonly sesiones: { readonly hechas: number; readonly previstas: number | null; readonly deMas: number };
  readonly rir: { readonly promedio: number; readonly series: number } | null;
}
export function losDatosDeArriba({ semanas, casillas, series, aMedias }: Pick<ElTrabajo, 'semanas' | 'casillas' | 'series' | 'aMedias'>): LosDatosDeArriba {
  const cuantas = Math.min(LAS_ULTIMAS, semanas.length);
  const ultima = (semana: number): boolean => semana >= semanas.length - cuantas;
  const hayAntes = semanas.length >= LAS_ULTIMAS * 2;
  const de = (que: QueSeSuma) => ({
    ahora: sumar(series.filter((s) => ultima(s.semana)), que) / cuantas,
    antes: hayAntes ? sumar(series.filter((s) => s.semana < LAS_ULTIMAS), que) / LAS_ULTIMAS : null,
  });
  const suyas = casillas.filter((c) => ultima(c.semana));
  const previstas = suyas.filter((c) => c.prevista);
  const seSabe = previstas.length > 0 && ![...aMedias].some(ultima);
  const hechas = suyas.filter((c) => c.paso === 'hecha');
  const deLasPrevistas = hechas.filter((c) => c.prevista).length;
  const conRir = series.filter((s) => ultima(s.semana) && s.rir !== null);
  return {
    porSemana: { kilos: de('kilos'), series: de('series'), repeticiones: de('repeticiones') },
    semanas: cuantas,
    seriesDelPlan: seSabe ? contar(previstas).pide / cuantas : null,
    sesiones: seSabe ? { hechas: deLasPrevistas, previstas: previstas.length, deMas: hechas.length - deLasPrevistas } : { hechas: hechas.length, previstas: null, deMas: 0 },
    rir: conRir.length > 0 ? { promedio: conRir.reduce((n, s) => n + s.rir!, 0) / conRir.length, series: conRir.length } : null,
  };
}

// ─── Qué tan cerca del límite ─────────────────────────────────────────────────────────────────

/** Las filas, de más cerca del límite a más lejos. La última junta todo lo que está más lejos. */
export function filasDelEsfuerzo(notacion: NotacionDelEsfuerzo): { readonly rir: number; readonly texto: string }[] {
  const ultimo = notacion === 'RPE' ? 4 : 5;
  return Array.from({ length: ultimo + 1 }, (_, rir) => ({ rir, texto: rir < ultimo ? (textoDelEsfuerzo(rir, notacion) ?? '') : notacion === 'RPE' ? 'RPE 6 o menos' : `RIR ${ultimo} o más` }));
}
/** En qué fila va una serie: las mitades, a la de más lejos. */
export const filaDelEsfuerzo = (rir: number, filas: number): number => Math.min(filas - 1, Math.ceil(rir));

/** De cuánto a cuánto se indicó, en las filas del dibujo; `null`, no se indicó. */
export function esfuerzoIndicado(rirIndicado: ElTrabajo['rirIndicado'], clave: string | null, filas: number): { readonly de: number; readonly a: number } | null {
  const todos = rirIndicado.flatMap((x) => (clave === null || x.clave === clave ? [x.rir] : []));
  if (todos.length === 0) return null;
  const suyas = todos.map((r) => filaDelEsfuerzo(r, filas));
  return { de: Math.min(...suyas), a: Math.max(...suyas) };
}
/** «2», «1 a 3»: el esfuerzo indicado, en la notación de su plan. */
export function indicadoEnPalabras(rirIndicado: ElTrabajo['rirIndicado'], notacion: NotacionDelEsfuerzo): string | null {
  const todos = rirIndicado.map((x) => enSuNotacion(x.rir, notacion));
  if (todos.length === 0) return null;
  const [de, a] = [Math.min(...todos), Math.max(...todos)];
  return de === a ? numero(de) : `${numero(de)} a ${numero(a)}`;
}
export const enSuNotacion = (rir: number, notacion: NotacionDelEsfuerzo): number => (notacion === 'RPE' ? 10 - rir : rir);

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

/** Un número de series: con una coma si hace falta. */
export const unaCifra = (n: number): string => numero(Math.round(n * 10) / 10);
const sesionesDe = (n: number): string => (n === 1 ? 'una sesión' : `${numero(n)} sesiones`);

export interface PorQueFalta {
  readonly clave: 'sin-registro' | 'no-pudo' | 'sin-detalle' | 'sin-saber' | 'de-menos';
  readonly cuantas: number;
  readonly texto: string;
}
/** De dónde sale la diferencia entre lo planificado y lo hecho. */
export function deDondeSale(c: Cuenta): PorQueFalta[] {
  const todas: PorQueFalta[] = [
    { clave: 'sin-registro', cuantas: c.sinRegistro, texto: `en ${sesionesDe(c.sesiones['sin-registro'])} sin registro` },
    { clave: 'no-pudo', cuantas: c.noPudo, texto: `en ${sesionesDe(c.sesiones['no-pudo'])} que avisó que no hacía` },
    { clave: 'sin-detalle', cuantas: c.sinDetalle, texto: `de ${enumerarZonas(c.enUnaFrase)}, sin anotar series` },
    { clave: 'sin-saber', cuantas: c.sinSaber, texto: `en que hizo ${enumerarZonas(c.sinMusculos)}: no se sabe qué músculos trabaja` },
    { clave: 'de-menos', cuantas: c.deMenos, texto: 'de menos, en las sesiones que registró' },
  ];
  return todas.filter((x) => x.cuantas > 0);
}
