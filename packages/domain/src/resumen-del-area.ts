/**
 * El Resumen de cada área (maqueta aprobada por Elián el 2026-12-03: «Está aprobada. Veamos cómo se pasa a la realidad»):
 * las cuentas nuevas de sus piezas, sin React. La pantalla solo dibuja; lo que ya calculaba la Vista general se reutiliza
 * (`vista-general-de-la-ficha.ts`).
 *
 * - **El mismo período que la ficha:** doce semanas cerradas y la actual (o cuatro u ocho), sobre el eje de semanas.
 * - **Lo indicado y lo registrado, lado a lado:** nunca se resta uno del otro.
 * - **Un faltante no es un cero:** lo que no tiene dato queda en `null` y se cuenta aparte.
 * - **Coincidir no es causar:** los días con sesión en «A qué hora come» solo se marcan; nada se explica.
 * - Ningún «cumplimiento», «adherencia», puntaje ni «volumen».
 */
import { diasEntreFechasCiviles, diaDeLaSemanaCivil, semanaDelEje, sumarDiasCiviles, type DiaDeNutricion, type EjeDeLasSemanas } from './vista-general-de-la-ficha';
import type { ContrasteDescriptivo } from './contratos-nutricion';
import type { EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import type { ResultadoDeEntrenamientoIndicadoYRegistrado } from './contratos-analisis';
import { registroVigente } from './copy-entrenamiento';

// ─── Comunes ────────────────────────────────────────────────────────────────────────────────────

/** Los minutos del día (0 a 1439) de un instante, en la zona del asesorado. */
export function minutosEnLaZona(instante: string, zona: string): number {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instante));
  const h = Number(partes.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(partes.find((p) => p.type === 'minute')?.value ?? 0);
  return (h % 24) * 60 + m;
}

/** «7:45», «21:05». */
export function horaEnTexto(minutos: number): string {
  const enteros = Math.round(minutos);
  return `${Math.floor(enteros / 60) % 24}:${String(enteros % 60).padStart(2, '0')}`;
}

/** La mediana de una lista no vacía (de dos centrales, su promedio). */
export function medianaDe(xs: readonly number[]): number | null {
  if (xs.length === 0) return null;
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2;
}

// ─── Nutrición ──────────────────────────────────────────────────────────────────────────────────

export interface MediaDelDiaDeLaSemana {
  /** 0 = lunes … 6 = domingo. */
  readonly dia: number;
  /** La media de los días con cantidades de ese día de la semana (sin hoy); `null` sin días. */
  readonly media: number | null;
  /** Cuántos días la sostienen: la base que se escribe al lado («sá · 3 d»). */
  readonly dias: number;
}

/**
 * La media de las calorías (o de un macro) por día de la semana, con su base: ¿los fines de semana come distinto? Se
 * muestra el dato; no se explica. Solo los días con cantidades y anteriores a hoy (el día en curso todavía cambia).
 */
export function mediaPorDiaDeLaSemana(dias: readonly DiaDeNutricion[], hoy: string): MediaDelDiaDeLaSemana[] {
  return Array.from({ length: 7 }, (_, d) => {
    const vs = dias.filter((x) => x.estado === 'con' && x.valor !== null && x.fecha < hoy && diaDeLaSemanaCivil(x.fecha) === d).map((x) => x.valor as number);
    return { dia: d, media: vs.length > 0 ? vs.reduce((s, v) => s + v, 0) / vs.length : null, dias: vs.length };
  });
}

/** Un registro de comida con su hora, para «A qué hora come». */
export interface HoraDeUnRegistro {
  readonly comida: string;
  readonly fecha: string;
  /** Minutos del día en la zona del asesorado. */
  readonly minutos: number;
}

export interface HorasDeUnaComida {
  readonly comida: string;
  /** La hora mediana de sus registros, en minutos. */
  readonly mediana: number;
  readonly registros: number;
  /** Un punto por registro: su columna (el comienzo de su tramo de `paso` minutos), su lugar en la pila y si ese día hubo sesión. */
  readonly puntos: readonly { readonly columna: number; readonly pila: number; readonly fecha: string; readonly minutos: number; readonly conSesion: boolean }[];
  /** Cuántos registros fueron en días con sesión registrada, y su mediana; `null` sin el dato de Entrenamiento. */
  readonly conSesion: { readonly registros: number; readonly mediana: number | null } | null;
}

/**
 * «A qué hora come»: los registros de cada comida en columnas de `paso` minutos (10 por omisión), apilados, con la hora
 * mediana. `diasConSesion` son los días con una sesión registrada (de Entrenamiento, si el profesional también lo ve); con
 * `null`, no se marca nada. Las comidas van por su hora mediana.
 */
export function horasPorComida(registros: readonly HoraDeUnRegistro[], diasConSesion: ReadonlySet<string> | null, paso = 10): HorasDeUnaComida[] {
  const porComida = new Map<string, HoraDeUnRegistro[]>();
  for (const r of registros) porComida.set(r.comida, [...(porComida.get(r.comida) ?? []), r]);
  return [...porComida]
    .map(([comida, rs]): HorasDeUnaComida => {
      const orden = [...rs].sort((a, b) => a.minutos - b.minutos || a.fecha.localeCompare(b.fecha));
      const alto = new Map<number, number>();
      const puntos = orden.map((r) => {
        const columna = Math.floor(r.minutos / paso) * paso;
        const pila = alto.get(columna) ?? 0;
        alto.set(columna, pila + 1);
        return { columna, pila, fecha: r.fecha, minutos: r.minutos, conSesion: diasConSesion?.has(r.fecha) ?? false };
      });
      const con = diasConSesion ? orden.filter((r) => diasConSesion.has(r.fecha)) : null;
      return {
        comida,
        mediana: medianaDe(orden.map((r) => r.minutos)) ?? 0,
        registros: orden.length,
        puntos,
        conSesion: con ? { registros: con.length, mediana: medianaDe(con.map((r) => r.minutos)) } : null,
      };
    })
    .sort((a, b) => a.mediana - b.mediana || a.comida.localeCompare(b.comida, 'es'));
}

/**
 * El estado de una comida del plan en un día:
 * - `OPCION`: se registró una opción del plan;
 * - `DIFERENTE`: no hay opción del plan, pero sí una comida diferente registrada en ella;
 * - `SIN_REGISTRO`: el día tiene registros, pero esa comida del plan no (un hueco, no un cero);
 * - `DIA_SIN_REGISTROS`: el día entero sin registros, con un plan vigente (ya pasado);
 * - `NO_VA`: esa comida no estaba en el plan de ese día, o no se puede saber (sin plan, o sin día tipo);
 * - `DESPUES`: un día que todavía no llegó; `HOY`: el día en curso, sin registros todavía.
 */
export type EstadoDeLaComidaDelDia = 'OPCION' | 'DIFERENTE' | 'SIN_REGISTRO' | 'DIA_SIN_REGISTROS' | 'NO_VA' | 'DESPUES' | 'HOY';

export interface MatrizDeLasComidas {
  /** Las comidas del plan, en el orden en que aparecen en el plan. */
  readonly comidas: readonly string[];
  readonly dias: readonly { readonly fecha: string; readonly estados: readonly EstadoDeLaComidaDelDia[] }[];
  /** Cuántas celdas de cada estado (las de los días pasados): la leyenda dice cada número. */
  readonly cuentas: Readonly<Record<EstadoDeLaComidaDelDia, number>>;
}

/** «Las comidas del plan, día por día»: el contraste de API-NUT-17 (el mismo de Registros) de `desde` a `hasta`, en una matriz. */
export function matrizDeLasComidas(contraste: ContrasteDescriptivo['days'], desde: string, hasta: string, hoy: string): MatrizDeLasComidas {
  const porFecha = new Map(contraste.map((d) => [d.date, d]));
  const comidas: string[] = [];
  for (const d of [...contraste].sort((a, b) => a.date.localeCompare(b.date))) for (const m of d.meals) if (!comidas.includes(m.label)) comidas.push(m.label);
  const cuentas: Record<EstadoDeLaComidaDelDia, number> = { OPCION: 0, DIFERENTE: 0, SIN_REGISTRO: 0, DIA_SIN_REGISTROS: 0, NO_VA: 0, DESPUES: 0, HOY: 0 };
  const dias: { fecha: string; estados: EstadoDeLaComidaDelDia[] }[] = [];
  for (let f = desde; f <= hasta; f = sumarDiasCiviles(f, 1)) {
    const d = porFecha.get(f);
    const estados = comidas.map((c): EstadoDeLaComidaDelDia => {
      if (f > hoy) return 'DESPUES';
      // Un día sin plan vigente no tiene comidas del plan: no es un día «sin registros» (nada que decir).
      if (!d) return f === hoy ? 'HOY' : 'NO_VA';
      if (d.dataState === 'NO_DATA') return f === hoy ? 'HOY' : d.planId ? 'DIA_SIN_REGISTROS' : 'NO_VA';
      const m = d.meals.find((x) => x.label === c);
      if (!m) return 'NO_VA';
      if (m.state === 'REGISTERED') return 'OPCION';
      return m.differentMealExecutionIds.length > 0 ? 'DIFERENTE' : 'SIN_REGISTRO';
    });
    if (f < hoy || (f === hoy && d?.dataState === 'HAS_DATA')) for (const e of estados) cuentas[e]++;
    dias.push({ fecha: f, estados });
  }
  return { comidas, dias, cuentas };
}

// ─── Entrenamiento ──────────────────────────────────────────────────────────────────────────────

export interface AgendaDeUnDiaDeLaSemana {
  /** 0 = lunes … 6 = domingo. */
  readonly dia: number;
  /** Las fechas previstas de ese día de la semana, ya pasadas o de hoy. */
  readonly previstas: number;
  /** Cuántas de esas tienen una sesión registrada (hecha ese día u otro), sin las registradas «no realizadas». */
  readonly registradas: number;
}

/**
 * La columna de la derecha de la agenda: por día de la semana, cuántas fechas previstas tuvo el período (hasta hoy) y en
 * cuántas hay una sesión registrada. Son dos cuentas lado a lado («11 de 13»), nunca un porcentaje.
 */
export function agendaPorDiaDeLaSemana(r: Pick<ResultadoDeEntrenamientoIndicadoYRegistrado, 'plannedDates'>, desde: string, hoy: string): AgendaDeUnDiaDeLaSemana[] {
  const pasadas = r.plannedDates.filter((p) => p.date >= desde && p.date <= hoy);
  return Array.from({ length: 7 }, (_, d) => {
    const del = pasadas.filter((p) => diaDeLaSemanaCivil(p.date) === d);
    return { dia: d, previstas: del.length, registradas: del.filter((p) => p.resolvedBy !== null && p.resolvedBy.sessionCondition !== 'NOT_COMPLETED').length };
  }).filter((x) => x.previstas > 0);
}

/** Las semanas cerradas (de lunes a domingo, antes de la de hoy) desde una fecha: el tramo de «Series por semana». */
export function semanasCerradasDesde(desde: string, hoy: string): { readonly desde: string; readonly hasta: string; readonly semanas: number } | null {
  const lunesDeHoy = sumarDiasCiviles(hoy, -diaDeLaSemanaCivil(hoy));
  const primerLunes = diaDeLaSemanaCivil(desde) === 0 ? desde : sumarDiasCiviles(desde, 7 - diaDeLaSemanaCivil(desde));
  const hasta = sumarDiasCiviles(lunesDeHoy, -1);
  if (primerLunes > hasta) return null;
  return { desde: primerLunes, hasta, semanas: Math.round((diasEntreFechasCiviles(primerLunes, hasta) + 1) / 7) };
}

/** Las series registradas de un tramo, por semana: el total sobre sus semanas, con un decimal (½ por secundario). */
export const seriesPorSemana = (series: number, semanas: number): number | null => (semanas > 0 ? Math.round((series / semanas) * 10) / 10 : null);

/** Un esfuerzo de la sesión (API-ESF-02), con lo que la pieza dibuja. */
export interface EsfuerzoParaLaSemana {
  readonly date: string;
  readonly rating: number;
  readonly durationMinutes: number | null;
  readonly sessionLoad: number | null;
}

/**
 * La carga de la semana (Foster, DL-198): la suma de la carga de sus sesiones con minutos, para comparar a la misma
 * persona en el tiempo. `null` en una semana sin ninguna sesión con carga (no es 0). Sin colores ni umbrales: BE no
 * decide qué es mucho.
 */
export function cargaPorSemana(eje: EjeDeLasSemanas, esfuerzos: readonly EsfuerzoParaLaSemana[]): { readonly carga: number | null; readonly sesiones: number }[] {
  const semanas = eje.semanas.map(() => ({ carga: null as number | null, sesiones: 0 }));
  for (const e of esfuerzos) {
    const i = semanaDelEje(eje, e.date);
    if (i === null || e.sessionLoad === null) continue;
    const s = semanas[i]!;
    s.carga = (s.carga ?? 0) + e.sessionLoad;
    s.sesiones++;
  }
  return semanas;
}

export interface SustitucionDelPeriodo {
  readonly prescripto: string;
  readonly realizado: string;
  readonly veces: number;
  /** La fecha de la última vez. */
  readonly ultima: string;
}

/**
 * «Lo que cambió en la sesión»: las sustituciones del período con sus dos puntas (del registro vigente de cada sesión,
 * sin las «no realizadas»), de la más frecuente a la menos, y las sesiones registradas resumidas (sin series), que no
 * suman a las series por músculo. Una sustitución es legítima: se cuenta, no se juzga.
 */
export function cambiosEnLasSesiones(ejecuciones: readonly EjecucionDeEntrenamiento[], desde: string, hasta: string): { readonly sustituciones: readonly SustitucionDelPeriodo[]; readonly resumidas: number } {
  const porPar = new Map<string, { prescripto: string; realizado: string; veces: number; ultima: string }>();
  let resumidas = 0;
  for (const x of ejecuciones) {
    if (x.date < desde || x.date > hasta || x.effectiveView.kind === 'NOT_RESOLVABLE') continue;
    const r = registroVigente(x);
    if (r.sessionCondition === 'NOT_COMPLETED') continue;
    if (r.granularity === 'EXERCISE_OR_SESSION') resumidas++;
    for (const e of r.exercises) {
      if (!e.substituted) continue;
      const clave = `${e.prescribedExerciseName}→${e.performedExerciseName}`;
      const p = porPar.get(clave) ?? { prescripto: e.prescribedExerciseName, realizado: e.performedExerciseName, veces: 0, ultima: x.date };
      p.veces++;
      if (x.date > p.ultima) p.ultima = x.date;
      porPar.set(clave, p);
    }
  }
  return { sustituciones: [...porPar.values()].sort((a, b) => b.veces - a.veces || b.ultima.localeCompare(a.ultima)), resumidas };
}

/**
 * Los ejercicios con más sesiones en el período, del registro vigente (lo realizado, sin las sustituciones ni las «no
 * realizadas»), hasta `n`: los del 1RM. Sin otra lectura que las sesiones del período.
 */
export function ejerciciosConMasSesiones(ejecuciones: readonly EjecucionDeEntrenamiento[], desde: string, hasta: string, n = 4): { readonly exerciseId: string; readonly nombre: string; readonly sesiones: number }[] {
  const porEjercicio = new Map<string, { nombre: string; sesiones: Set<string> }>();
  for (const x of ejecuciones) {
    if (x.date < desde || x.date > hasta || x.effectiveView.kind === 'NOT_RESOLVABLE') continue;
    const r = registroVigente(x);
    if (r.sessionCondition === 'NOT_COMPLETED') continue;
    for (const e of r.exercises) {
      if (e.substituted) continue;
      const p = x.plannedSession.prescriptions.find((q) => q.prescriptionId === e.prescriptionId);
      if (!p) continue;
      const id = p.exerciseId.toLowerCase();
      const actual = porEjercicio.get(id) ?? { nombre: e.performedExerciseName, sesiones: new Set<string>() };
      actual.sesiones.add(x.executionId);
      porEjercicio.set(id, actual);
    }
  }
  return [...porEjercicio]
    .map(([exerciseId, v]) => ({ exerciseId, nombre: v.nombre, sesiones: v.sesiones.size }))
    .sort((a, b) => b.sesiones - a.sesiones || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, n);
}

/** Las próximas fechas previstas desde mañana, hasta `n` (o hasta el fin del plan, si llega antes). */
export function proximasFechas<T extends { readonly date: string }>(previstas: readonly T[], hoy: string, n: number, fin: string | null = null): T[] {
  return [...previstas]
    .filter((p) => p.date > hoy && (fin === null || p.date <= fin))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, n);
}

// ─── Antropometría ──────────────────────────────────────────────────────────────────────────────

/** Los días entre cada toma y la anterior: «30 días después». La primera, `null`. */
export const diasDesdeLaAnterior = (fechas: readonly string[]): (number | null)[] => fechas.map((f, i) => (i === 0 ? null : diasEntreFechasCiviles(fechas[i - 1]!, f)));
