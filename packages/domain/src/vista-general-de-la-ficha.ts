/**
 * La Vista general de la ficha del profesional (rediseño del 2026-12-03, aprobado por Dirección: «me gusta, son gráficos
 * que aportan»): las cuentas de las tres tarjetas, sin React. La pantalla solo dibuja.
 *
 * - **El eje común:** las semanas del período (de lunes a domingo), las mismas en las tres tarjetas: una semana sin datos
 *   se ve vacía en las tres a la vez, y el Resumen no la explica (coincidir no es causar).
 * - **Lo indicado y lo registrado, lado a lado:** nunca se resta uno del otro.
 * - **Un faltante no es un cero:** una semana sin media o sin sesiones queda sin valor (`null`), no en 0.
 * - **Los anillos son repartos:** cada uno suma 100 % y se dice su base; no miden avance.
 * - Ningún «cumplimiento», «adherencia» ni «volumen».
 */
import { DIAS_DE_LA_SEMANA, type DiaDeLaSemana } from './contratos-entrenamiento';
import type { ResultadoDeEntrenamientoIndicadoYRegistrado } from './contratos-analisis';
import { esZonaMuscular, type IdDeZonaMuscular } from './zonas-musculares';

const DIA = 86_400_000;
const mediodia = (f: string): number => Date.parse(`${f}T12:00:00Z`);
const fecha = (x: number): string => new Date(x).toISOString().slice(0, 10);
export const sumarDiasCiviles = (f: string, n: number): string => fecha(mediodia(f) + n * DIA);
export const diasEntreFechasCiviles = (desde: string, hasta: string): number => Math.round((mediodia(hasta) - mediodia(desde)) / DIA);

/** El lunes de la semana de una fecha civil (la semana va de lunes a domingo, como un calendario en Argentina). */
function lunesDe(f: string): string {
  const d = new Date(mediodia(f)).getUTCDay();
  return sumarDiasCiviles(f, -((d + 6) % 7));
}

// ─── El eje común de las semanas ────────────────────────────────────────────────────────────────

export interface SemanaDelEje {
  readonly indice: number;
  readonly lunes: string;
  readonly domingo: string;
  /** La semana de hoy: todavía no terminó. */
  readonly enCurso: boolean;
  /** Empieza antes del período: sus días anteriores no se leen. */
  readonly cortada: boolean;
}

export interface EjeDeLasSemanas {
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly semanas: readonly SemanaDelEje[];
}

/** Las semanas que tocan el período, del lunes de `desde` al domingo de la semana de `hasta`. */
export function ejeDeLasSemanas(desde: string, hasta: string, hoy: string): EjeDeLasSemanas {
  const primero = lunesDe(desde);
  const ultimo = lunesDe(hasta);
  const semanas: SemanaDelEje[] = [];
  for (let lunes = primero, i = 0; lunes <= ultimo; lunes = sumarDiasCiviles(lunes, 7), i++) {
    const domingo = sumarDiasCiviles(lunes, 6);
    semanas.push({ indice: i, lunes, domingo, enCurso: hoy >= lunes && hoy <= domingo, cortada: lunes < desde });
  }
  return { desde, hasta, hoy, semanas };
}

/** El índice de la semana de una fecha en el eje, o `null` si cae afuera. */
export function semanaDelEje(eje: EjeDeLasSemanas, f: string): number | null {
  const primero = eje.semanas[0];
  if (!primero || f < primero.lunes) return null;
  const i = Math.floor(diasEntreFechasCiviles(primero.lunes, f) / 7);
  return i < eje.semanas.length ? i : null;
}

/** El día de la semana (0 = lunes) de una fecha civil. */
export const diaDeLaSemanaCivil = (f: string): number => (new Date(mediodia(f)).getUTCDay() + 6) % 7;

/**
 * El período de la Vista general en semanas cerradas más la en curso: el lunes de hace `n` semanas, hasta hoy. Con 12, son
 * las doce semanas cerradas y la actual.
 */
export const periodoEnSemanas = (n: number, hoy: string): { readonly desde: string; readonly hasta: string } => ({ desde: sumarDiasCiviles(lunesDe(hoy), -7 * n), hasta: hoy });

// ─── Porcentajes: siempre con su base y su número al lado (ED-30) ───────────────────────────────

/** La parte de un total, en por ciento (`null` sin total). Es un reparto: los porcentajes de un todo suman 100. */
export function parteDelTotal(valor: number, total: number, decimales = 1): number | null {
  if (!(total > 0)) return null;
  const f = 10 ** decimales;
  return Math.round((valor / total) * 100 * f) / f;
}

// ─── Nutrición ──────────────────────────────────────────────────────────────────────────────────

/** Un día de Nutrición, como lo mira la Vista general. */
export interface DiaDeNutricion {
  readonly fecha: string;
  /** El valor del día si tiene cantidades en todos sus registros; `null` si no. */
  readonly valor: number | null;
  /** `con`: con cantidades · `hueco`: registros sin cantidades (o a medias) · `sin`: sin registros · `nada`: nada que decir. */
  readonly estado: 'con' | 'hueco' | 'sin' | 'nada';
}

/** La media de los días con cantidades (sin hoy, que todavía puede cambiar), con cuántos días la sostienen. */
export function mediaDeLosDias(dias: readonly DiaDeNutricion[], hoy: string): { readonly media: number | null; readonly dias: number } {
  const con = dias.filter((d) => d.estado === 'con' && d.valor !== null && d.fecha < hoy);
  if (con.length === 0) return { media: null, dias: 0 };
  return { media: con.reduce((s, d) => s + (d.valor as number), 0) / con.length, dias: con.length };
}

/** El rango de una semana: el día más bajo y el más alto con cantidades (sin hoy). `null` sin días. */
export function rangoDeLosDias(dias: readonly DiaDeNutricion[], hoy: string): { readonly minimo: number; readonly maximo: number; readonly dias: number } | null {
  const vs = dias.filter((d) => d.estado === 'con' && d.valor !== null && d.fecha < hoy).map((d) => d.valor as number);
  return vs.length === 0 ? null : { minimo: Math.min(...vs), maximo: Math.max(...vs), dias: vs.length };
}

/** Cuántos días con algún registro hubo desde una fecha (inclusive) hasta ayer, sobre cuántos días pasaron. */
export function diasConRegistrosDesde(dias: readonly DiaDeNutricion[], desde: string, hoy: string): { readonly con: number; readonly de: number } {
  const de = Math.max(0, diasEntreFechasCiviles(desde, hoy));
  const con = dias.filter((d) => d.fecha >= desde && d.fecha < hoy && (d.estado === 'con' || d.estado === 'hueco')).length;
  return { con, de };
}

/** Las kcal de un gramo de cada macro (Atwater): proteínas y carbohidratos 4, grasas 9. */
export const KCAL_POR_GRAMO = { proteinas: 4, carbohidratos: 4, grasas: 9 } as const;
export type ClaveDeMacro = keyof typeof KCAL_POR_GRAMO;
export const MACROS_EN_ORDEN: readonly ClaveDeMacro[] = ['proteinas', 'carbohidratos', 'grasas'];

/**
 * El reparto de las kcal de los macros: la parte de cada uno sobre la suma de las kcal de los tres (la base). Cada anillo
 * suma 100 %: es un reparto, no un avance. `null` si falta un macro (no se reparte con un hueco).
 */
export function composicionDeLosMacros(gramos: Readonly<Record<ClaveDeMacro, number | null>>): { readonly base: number; readonly partes: Readonly<Record<ClaveDeMacro, number>> } | null {
  if (MACROS_EN_ORDEN.some((m) => gramos[m] === null || (gramos[m] as number) < 0)) return null;
  const kcal = Object.fromEntries(MACROS_EN_ORDEN.map((m) => [m, (gramos[m] as number) * KCAL_POR_GRAMO[m]])) as Record<ClaveDeMacro, number>;
  const base = MACROS_EN_ORDEN.reduce((s, m) => s + kcal[m], 0);
  if (!(base > 0)) return null;
  return { base, partes: Object.fromEntries(MACROS_EN_ORDEN.map((m) => [m, parteDelTotal(kcal[m], base, 1) as number])) as Record<ClaveDeMacro, number> };
}

// ─── Entrenamiento ──────────────────────────────────────────────────────────────────────────────

/** Los cuatro grupos del anillo de series (a ratificar, DL-217): el gris queda para «otros». */
export const GRUPOS_DE_ZONAS: readonly { readonly clave: 'PIERNAS' | 'TIRON' | 'EMPUJE' | 'CORE'; readonly nombre: string; readonly zonas: readonly IdDeZonaMuscular[] }[] = [
  { clave: 'PIERNAS', nombre: 'Piernas y glúteos', zonas: ['gluteos', 'cuadriceps', 'aductores', 'isquios', 'tibial', 'gemelos'] },
  { clave: 'TIRON', nombre: 'Espalda y tirón', zonas: ['trapecio', 'romboides', 'dorsal', 'biceps'] },
  { clave: 'EMPUJE', nombre: 'Pecho, hombros y empuje', zonas: ['pectoral', 'deltoides', 'triceps'] },
  { clave: 'CORE', nombre: 'Core y otros', zonas: ['recto-abdominal', 'oblicuos', 'erectores', 'antebrazo'] },
];
export type ClaveDeGrupo = (typeof GRUPOS_DE_ZONAS)[number]['clave'];

export interface GrupoDeZonas {
  readonly clave: ClaveDeGrupo;
  readonly nombre: string;
  readonly series: number;
  /** La parte de las series del total, en por ciento entero; `null` sin total. */
  readonly parte: number | null;
}

/** Las series por zona en los cuatro grupos, siempre en el mismo orden (un grupo sin series queda con 0 series). */
export function gruposDeLasZonas(zonas: readonly { readonly zoneId: string; readonly sets: number }[]): { readonly grupos: readonly GrupoDeZonas[]; readonly total: number } {
  const series = new Map<ClaveDeGrupo, number>(GRUPOS_DE_ZONAS.map((g) => [g.clave, 0]));
  for (const z of zonas) {
    if (!esZonaMuscular(z.zoneId)) continue;
    const g = GRUPOS_DE_ZONAS.find((x) => x.zonas.includes(z.zoneId as IdDeZonaMuscular));
    if (g) series.set(g.clave, (series.get(g.clave) ?? 0) + z.sets);
  }
  const total = [...series.values()].reduce((s, x) => s + x, 0);
  return { total, grupos: GRUPOS_DE_ZONAS.map((g) => ({ clave: g.clave, nombre: g.nombre, series: series.get(g.clave) ?? 0, parte: parteDelTotal(series.get(g.clave) ?? 0, total, 0) })) };
}

/**
 * El estado de un día en la matriz de Entrenamiento:
 * - `REGISTRADA`: una sesión registrada que resuelve la fecha prevista de ese día (punto lleno);
 * - `OTRO_DIA`: una sesión registrada que no es la prevista para ese día: resuelve otra fecha o ninguna (rombo lleno);
 * - `PLAN_SIN_REGISTRO`: una fecha prevista ya pasada que sigue sin registro (aro); `HOY_PLAN`, la de hoy (en curso);
 * - `NO_REALIZADA`: la prevista se registró «no realizada» (aro tachado);
 * - `HECHA_OTRO_DIA`: la prevista se resolvió con una sesión de otro día (aro punteado);
 * - `DESPUES`: un día posterior a hoy («—»); `NADA`: nada previsto ni registrado.
 */
export type EstadoDelDiaDeEntrenamiento = 'REGISTRADA' | 'OTRO_DIA' | 'PLAN_SIN_REGISTRO' | 'HOY_PLAN' | 'NO_REALIZADA' | 'HECHA_OTRO_DIA' | 'DESPUES' | 'NADA';

export interface DiaDeEntrenamiento {
  readonly fecha: string;
  readonly estado: EstadoDelDiaDeEntrenamiento;
  /** Las sesiones del día, con su nombre (para el globo y la tabla). */
  readonly sesiones: readonly string[];
  /** Para `OTRO_DIA`: la fecha prevista que resolvió, si resolvió una. */
  readonly prevista: string | null;
  /** Para `HECHA_OTRO_DIA`: el día en que se hizo. */
  readonly hecha: string | null;
}

export interface SemanaDeEntrenamiento {
  readonly lunes: string;
  /** Sesiones registradas hechas (sin las «no realizadas»); `null` si la semana es posterior a hoy. */
  readonly registradas: number | null;
  /** Sesiones previstas por la agenda en la semana (dentro del período); `null` si no había ninguna prevista. */
  readonly indicadas: number | null;
  readonly sinRegistro: number;
  readonly noRealizadas: number;
  readonly enCurso: boolean;
  readonly dias: readonly DiaDeEntrenamiento[];
}

const ORDEN_DEL_ESTADO: Readonly<Record<EstadoDelDiaDeEntrenamiento, number>> = { REGISTRADA: 0, OTRO_DIA: 1, NO_REALIZADA: 2, HOY_PLAN: 3, PLAN_SIN_REGISTRO: 4, HECHA_OTRO_DIA: 5, DESPUES: 6, NADA: 7 };

/** Las semanas de Entrenamiento sobre el eje común: las cuentas de cada semana y el estado de cada día. */
export function semanasDeEntrenamiento(eje: EjeDeLasSemanas, r: Pick<ResultadoDeEntrenamientoIndicadoYRegistrado, 'plannedDates' | 'sessions'>): SemanaDeEntrenamiento[] {
  return eje.semanas.map((s) => {
    const dias: DiaDeEntrenamiento[] = Array.from({ length: 7 }, (_, d) => {
      const f = sumarDiasCiviles(s.lunes, d);
      if (f > eje.hoy) return { fecha: f, estado: 'DESPUES', sesiones: [], prevista: null, hecha: null };
      const hechas = r.sessions.filter((x) => x.date === f && x.sessionCondition !== 'NOT_COMPLETED');
      const previstas = r.plannedDates.filter((p) => p.date === f);
      const candidatos: { estado: EstadoDelDiaDeEntrenamiento; sesiones: string[]; prevista: string | null; hecha: string | null }[] = [];
      for (const x of hechas) candidatos.push({ estado: x.plannedDate === f ? 'REGISTRADA' : 'OTRO_DIA', sesiones: [x.sessionLabel], prevista: x.plannedDate, hecha: null });
      for (const p of previstas) {
        const rb = p.resolvedBy;
        if (rb && rb.sessionCondition === 'NOT_COMPLETED') candidatos.push({ estado: 'NO_REALIZADA', sesiones: [p.sessionLabel], prevista: null, hecha: null });
        else if (rb && rb.date !== f) candidatos.push({ estado: 'HECHA_OTRO_DIA', sesiones: [p.sessionLabel], prevista: null, hecha: rb.date });
        else if (!rb) candidatos.push({ estado: f === eje.hoy ? 'HOY_PLAN' : 'PLAN_SIN_REGISTRO', sesiones: [p.sessionLabel], prevista: null, hecha: null });
      }
      if (candidatos.length === 0) return { fecha: f, estado: 'NADA', sesiones: [], prevista: null, hecha: null };
      const principal = [...candidatos].sort((a, b) => ORDEN_DEL_ESTADO[a.estado] - ORDEN_DEL_ESTADO[b.estado])[0]!;
      return { fecha: f, estado: principal.estado, sesiones: [...new Set(candidatos.flatMap((c) => c.sesiones).filter((x) => x !== ''))], prevista: principal.prevista, hecha: principal.hecha };
    });
    const enLaSemana = (f: string) => f >= s.lunes && f <= s.domingo && f >= eje.desde && f <= eje.hasta;
    const previstas = r.plannedDates.filter((p) => enLaSemana(p.date));
    const posterior = s.lunes > eje.hoy;
    return {
      lunes: s.lunes,
      registradas: posterior ? null : r.sessions.filter((x) => enLaSemana(x.date) && x.sessionCondition !== 'NOT_COMPLETED').length,
      indicadas: previstas.length > 0 ? previstas.length : null,
      sinRegistro: previstas.filter((p) => p.resolvedBy === null && p.date < eje.hoy).length,
      noRealizadas: previstas.filter((p) => p.resolvedBy?.sessionCondition === 'NOT_COMPLETED').length,
      enCurso: s.enCurso,
      dias,
    };
  });
}

/** «lunes, miércoles y viernes». */
export function diasDeLaAgendaEnPalabras(dias: readonly DiaDeLaSemana[]): string {
  const NOMBRE: Readonly<Record<DiaDeLaSemana, string>> = { MONDAY: 'lunes', TUESDAY: 'martes', WEDNESDAY: 'miércoles', THURSDAY: 'jueves', FRIDAY: 'viernes', SATURDAY: 'sábado', SUNDAY: 'domingo' };
  const n = DIAS_DE_LA_SEMANA.filter((d) => dias.includes(d)).map((d) => NOMBRE[d]);
  if (n.length <= 1) return n.join('');
  return `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`;
}

/** Los ejercicios con más sesiones, de más a menos (a igual cuenta, por nombre), hasta `n`. */
export function losDeMasSesiones<T extends { readonly name: string; readonly sessions: number }>(ejercicios: readonly T[], n = 3): T[] {
  return [...ejercicios].filter((e) => e.sessions > 0).sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, 'es')).slice(0, n);
}

/** Un valor por semana: la última estimación de cada semana, en orden de fecha. Una semana sin estimación queda en `null`. */
export function ultimaDeCadaSemana(eje: EjeDeLasSemanas, puntos: readonly { readonly date: string; readonly value: number }[]): (number | null)[] {
  const porSemana: (number | null)[] = eje.semanas.map(() => null);
  for (const p of [...puntos].sort((a, b) => a.date.localeCompare(b.date))) {
    const i = semanaDelEje(eje, p.date);
    if (i !== null) porSemana[i] = p.value;
  }
  return porSemana;
}

// ─── Antropometría ──────────────────────────────────────────────────────────────────────────────

/** Cada cuántos días en promedio entre la primera y la última toma; `null` con menos de dos. */
export function ritmoDeLasTomas(fechas: readonly string[]): number | null {
  const f = [...new Set(fechas)].sort();
  if (f.length < 2) return null;
  return Math.round(diasEntreFechasCiviles(f[0]!, f[f.length - 1]!) / (f.length - 1));
}

/**
 * La escala de una mancuerna: centrada entre la toma anterior y la última, con un largo de al menos `rangoMinimo` (2 cm,
 * 4 mm: un milímetro no parece un salto) y con aire a los lados.
 */
export function escalaDeLaMancuerna(anterior: number, ultima: number, rangoMinimo: number): { readonly abajo: number; readonly arriba: number } {
  const centro = (anterior + ultima) / 2;
  const largo = Math.max(rangoMinimo, Math.abs(ultima - anterior) * 1.4);
  return { abajo: centro - largo / 2, arriba: centro + largo / 2 };
}
