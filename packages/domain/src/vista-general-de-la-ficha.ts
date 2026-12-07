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
import { DIAS_DE_LA_SEMANA, type DiaDeLaSemana, type EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import type { PuntoAnalitico, ResultadoDeEntrenamientoIndicadoYRegistrado, SeriesSinZonasDelGrupo } from './contratos-analisis';
import { NOMBRE_DEL_GRUPO_MUSCULAR, type GrupoMuscular } from './clasificacion-de-ejercicios';
import { registroVigente } from './copy-entrenamiento';
import { PLIEGUES_ISAK_6, PLIEGUES_ISAK_8 } from './formulas-antropometricas';
import { numeroConPrecision } from './formato-numeros';
import { registradasEfectivas } from './tipos-de-serie';
import { esZonaMuscular, nombreDeZona, ordenDeZona, type IdDeZonaMuscular } from './zonas-musculares';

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

/**
 * Los subtotales que la tarjeta deja fuera de su media, contados con la misma regla que el indicador (`resumirPeriodo`,
 * `parciales`): los días cerrados del período, con valor y de calidad PARTIAL (revisión del PR 377: antes la tarjeta
 * contaba cualquier calidad que no fuera COMPLETE). En Nutrición un día con valor no es nunca UNKNOWN (UNKNOWN es «sin
 * valor conocido»); si lo fuera, no se cuenta como subtotal en ninguno de los dos lados.
 */
export function subtotalesDelPeriodo(
  puntos: readonly Pick<PuntoAnalitico, 'date' | 'dateEnd' | 'value' | 'quality' | 'partialBucket'>[],
  desde: string,
  hasta: string,
  hoy: string,
): number {
  return puntos.filter((p) => p.dateEnd === null && p.date >= desde && p.date <= hasta && p.date < hoy && !p.partialBucket && p.value !== null && p.quality === 'PARTIAL').length;
}

const enDias = (n: number): string => `${numeroConPrecision(n, 0)} ${n === 1 ? 'día' : 'días'}`;
const enSubtotales = (n: number): string => `${numeroConPrecision(n, 0)} ${n === 1 ? 'subtotal' : 'subtotales'}`;

/**
 * La base de la media de lo registrado en la tarjeta de Nutrición, a la vista (crítica externa del 2026-12-07: la tarjeta
 * decía 2.906 kcal/día y el indicador 2.614 en la misma pantalla). La tarjeta promedia los días con cantidades en todos
 * sus registros, sin hoy: un día a medio cargar es un subtotal, no lo que se comió ese día, y un faltante no es un cero.
 * Los subtotales que deja afuera se cuentan acá, para que se vea de dónde sale la diferencia con el indicador.
 * «media de 41 días con cantidades; no cuenta 5 subtotales».
 */
export function baseDeLaMediaDeLaTarjeta(conCantidades: number, deSubtotales: number): string {
  if (conCantidades === 0) return deSubtotales > 0 ? `sin días con cantidades en el período; ${enSubtotales(deSubtotales)}, fuera de la media` : 'sin días con cantidades en el período';
  return `media de ${enDias(conCantidades)} con cantidades${deSubtotales > 0 ? `; no cuenta ${enSubtotales(deSubtotales)}` : ''}`;
}

/**
 * La base de la media de un indicador de Nutrición, al lado del número (la misma crítica): la regla de la métrica
 * (`resumirPeriodo`, la de «Comparar dos períodos» y de las etapas) promedia los días con valor, también los subtotales, y
 * lo dice con sus cuentas: «Media de 46 días con valor, 5 de ellos subtotales». Antes solo lo decía «Cómo se cuenta».
 */
export function baseDeLaMediaDelIndicador(conValor: number, deSubtotales: number): string {
  if (deSubtotales === 0) return `Media de ${enDias(conValor)} con valor`;
  return `Media de ${enDias(conValor)} con valor, ${deSubtotales === conValor ? (conValor === 1 ? 'que es un subtotal' : 'todos subtotales') : `${numeroConPrecision(deSubtotales, 0)} de ellos ${deSubtotales === 1 ? 'subtotal' : 'subtotales'}`}`;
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
 * El grupo del anillo de un grupo general del catálogo (DL-197), solo cuando no hay dudas: «Brazos» puede ser bíceps
 * (tirón) o tríceps (empuje), y «Cardio» no es ninguno; esos quedan aparte, sin repartir.
 */
export const GRUPO_DEL_ANILLO_DEL_GRUPO_GENERAL: Readonly<Record<GrupoMuscular, ClaveDeGrupo | null>> = {
  LEGS: 'PIERNAS',
  CALVES: 'PIERNAS',
  BACK: 'TIRON',
  CHEST: 'EMPUJE',
  SHOULDERS: 'EMPUJE',
  ABS: 'CORE',
  ARMS: null,
  CARDIO: null,
};

/** Un músculo (una zona) dentro de su grupo: lo indicado por semana y lo registrado en el período. */
export interface MusculoDelGrupo {
  readonly zoneId: IdDeZonaMuscular;
  readonly nombre: string;
  /** Series por semana del plan vigente; `null` sin plan vigente. */
  readonly plan: number | null;
  readonly registradas: number;
}

export interface DetalleDelGrupo {
  readonly clave: ClaveDeGrupo;
  readonly nombre: string;
  readonly plan: number | null;
  readonly registradas: number;
  /** Los músculos del grupo con algo indicado o registrado, de la cabeza a los pies. */
  readonly musculos: readonly MusculoDelGrupo[];
  /**
   * Las series de ejercicios sin zonas cuyo grupo general cae en este grupo: no se reparten por músculo ni suman al
   * anillo. `null` si la respuesta no trae el grupo general (un servidor anterior a la ampliación).
   */
  readonly sinDetalle: { readonly plan: number | null; readonly registradas: number } | null;
}

/** Lo que no cae en ningún grupo del anillo: los ejercicios sin zonas de «Brazos», «Cardio» o sin grupo general. */
export interface SinDetalleFueraDeLosGrupos {
  readonly nombre: string;
  readonly plan: number | null;
  readonly registradas: number;
}

/**
 * El detalle por músculo de cada grupo del anillo (pedido de Elián del 2026-12-03): cada grupo con sus músculos, lo
 * indicado por semana y lo registrado en el período, y las series sin detalle por músculo (los ejercicios que solo tienen
 * un grupo general) contadas aparte, sin inventar a qué músculo van.
 */
export function detalleDeLosGrupos(s: ResultadoDeEntrenamientoIndicadoYRegistrado['setsByZone']): { readonly grupos: readonly DetalleDelGrupo[]; readonly fuera: readonly SinDetalleFueraDeLosGrupos[] } {
  const plan = s.prescribed;
  const delPlan = new Map((plan?.zones ?? []).filter((z) => esZonaMuscular(z.zoneId)).map((z) => [z.zoneId, z.sets]));
  const hechas = new Map(s.recorded.zones.filter((z) => esZonaMuscular(z.zoneId)).map((z) => [z.zoneId, z.sets]));
  const conGrupo = s.recorded.setsWithoutZonesByGroup !== undefined;
  const sinZonas = (lista: readonly SeriesSinZonasDelGrupo[] | undefined, clave: ClaveDeGrupo) =>
    (lista ?? []).filter((x) => x.muscleGroup !== null && GRUPO_DEL_ANILLO_DEL_GRUPO_GENERAL[x.muscleGroup] === clave).reduce((n, x) => n + x.sets, 0);
  const grupos = GRUPOS_DE_ZONAS.map((g): DetalleDelGrupo => {
    const musculos = [...g.zonas]
      .sort((a, b) => ordenDeZona(a) - ordenDeZona(b))
      .flatMap((z): MusculoDelGrupo[] => {
        const p = delPlan.get(z) ?? 0;
        const r = hechas.get(z) ?? 0;
        return p > 0 || r > 0 ? [{ zoneId: z, nombre: nombreDeZona(z) ?? z, plan: plan ? p : null, registradas: r }] : [];
      });
    const sinPlan = plan ? sinZonas(plan.setsWithoutZonesByGroup, g.clave) : null;
    const sinHechas = sinZonas(s.recorded.setsWithoutZonesByGroup, g.clave);
    return {
      clave: g.clave,
      nombre: g.nombre,
      plan: plan ? g.zonas.reduce((n, z) => n + (delPlan.get(z) ?? 0), 0) : null,
      registradas: g.zonas.reduce((n, z) => n + (hechas.get(z) ?? 0), 0),
      musculos,
      sinDetalle: conGrupo && ((sinPlan ?? 0) > 0 || sinHechas > 0) ? { plan: sinPlan, registradas: sinHechas } : null,
    };
  });
  // Fuera de los grupos: lo que el grupo general no ubica sin dudas, y lo que no tiene grupo general.
  const fueraDe = (m: GrupoMuscular | null) => m === null || GRUPO_DEL_ANILLO_DEL_GRUPO_GENERAL[m] === null;
  const claves = [...new Set([...(plan?.setsWithoutZonesByGroup ?? []), ...(s.recorded.setsWithoutZonesByGroup ?? [])].filter((x) => fueraDe(x.muscleGroup)).map((x) => x.muscleGroup))];
  const fuera = claves.map((m): SinDetalleFueraDeLosGrupos => ({
    nombre: m === null ? 'Sin grupo en el catálogo' : NOMBRE_DEL_GRUPO_MUSCULAR[m],
    plan: plan ? (plan.setsWithoutZonesByGroup ?? []).filter((x) => x.muscleGroup === m).reduce((n, x) => n + x.sets, 0) : null,
    registradas: (s.recorded.setsWithoutZonesByGroup ?? []).filter((x) => x.muscleGroup === m).reduce((n, x) => n + x.sets, 0),
  }));
  return { grupos, fuera };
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

/**
 * Las sesiones registradas del período, en dos cuentas (crítica externa del 2026-12-07: la tarjeta decía 32 y «Actividad
 * reciente», 33, en la misma pantalla): las realizadas y las registradas como «no realizada», que también son un
 * registro. La tarjeta y «Actividad reciente» las sacan de las mismas sesiones y las dicen igual.
 */
export function cuentaDeLasSesiones(sesiones: readonly { readonly sessionCondition: string }[]): { readonly realizadas: number; readonly noRealizadas: number } {
  const noRealizadas = sesiones.filter((s) => s.sessionCondition === 'NOT_COMPLETED').length;
  return { realizadas: sesiones.length - noRealizadas, noRealizadas };
}

/** «1 no realizada», «2 no realizadas». */
export const noRealizadasEnPalabras = (n: number): string => `${numeroConPrecision(n, 0)} ${n === 1 ? 'no realizada' : 'no realizadas'}`;

/** «32 realizadas · 1 no realizada»; sin «no realizadas», «32 realizadas». */
export function sesionesRealizadasEnPalabras(s: { readonly realizadas: number; readonly noRealizadas: number }): string {
  const realizadas = `${numeroConPrecision(s.realizadas, 0)} ${s.realizadas === 1 ? 'realizada' : 'realizadas'}`;
  return s.noRealizadas > 0 ? `${realizadas} · ${noRealizadasEnPalabras(s.noRealizadas)}` : realizadas;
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

/** La mejor serie de una semana: la de más carga (a igual carga, la de más repeticiones), con su fecha. */
export interface MejorSerieDeLaSemana {
  readonly carga: number;
  readonly unidad: 'kg' | 'lb';
  /** Las repeticiones de esa serie; `null` si no se escribieron (no son 0). */
  readonly repeticiones: number | null;
  readonly fecha: string;
}

/**
 * Pedido de Elián del 2026-12-03 (la Vista general con Carolina R.): cuando un ejercicio no tiene un 1RM estimable (no está
 * en la lista de la estimación, o sus series pasan de 10 repeticiones), su **mejor serie de cada semana**, en carga ×
 * repeticiones. Del registro vigente de cada sesión, sin el calentamiento (DL-178), sin las sesiones «no realizadas» y sin
 * las sustituciones (lo hecho fue otro ejercicio). Una semana sin series con carga queda en `null`: no es 0. La carga va en
 * la unidad de la primera serie del período (kg y lb nunca se mezclan, RM-29).
 */
export function mejorSerieDeCadaSemana(eje: EjeDeLasSemanas, ejecuciones: readonly EjecucionDeEntrenamiento[], exerciseId: string): (MejorSerieDeLaSemana | null)[] {
  const porSemana: (MejorSerieDeLaSemana | null)[] = eje.semanas.map(() => null);
  const id = exerciseId.toLowerCase();
  let unidad: 'kg' | 'lb' | null = null;
  for (const x of [...ejecuciones].sort((a, b) => a.date.localeCompare(b.date))) {
    if (x.effectiveView.kind === 'NOT_RESOLVABLE') continue;
    const i = semanaDelEje(eje, x.date);
    if (i === null) continue;
    const r = registroVigente(x);
    if (r.sessionCondition === 'NOT_COMPLETED') continue;
    for (const e of r.exercises) {
      if (e.substituted || !e.sets) continue;
      const prescripcion = x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId);
      if (!prescripcion || prescripcion.exerciseId.toLowerCase() !== id) continue;
      for (const s of registradasEfectivas(e.sets, prescripcion.sets)) {
        if (!s.load || !(s.load.value > 0)) continue;
        unidad ??= s.load.unit;
        if (s.load.unit !== unidad) continue;
        const actual = porSemana[i];
        const reps = s.completedRepetitions;
        const mejor = !actual || s.load.value > actual.carga || (s.load.value === actual.carga && (reps ?? -1) > (actual.repeticiones ?? -1));
        if (mejor) porSemana[i] = { carga: s.load.value, unidad: s.load.unit, repeticiones: reps, fecha: x.date };
      }
    }
  }
  return porSemana;
}

/** «60 kg × 8», «60 kg» si las repeticiones no se escribieron. */
export function textoDeLaMejorSerie(m: MejorSerieDeLaSemana): string {
  const carga = `${numeroConPrecision(m.carga, m.carga % 1 ? 1 : 0)} ${m.unidad}`;
  return m.repeticiones === null ? carga : `${carga} × ${m.repeticiones}`;
}

// ─── Antropometría ──────────────────────────────────────────────────────────────────────────────

/**
 * El nombre de la suma de los pliegues de una toma, que dice cuál es (crítica externa del 2026-12-07: la tarjeta de la
 * Vista general dice «Suma de 6 pliegues (ISAK)», la que guarda su método, y el Resumen de Antropometría decía «Suma de 8
 * pliegues» por los que midió la última toma: dos números distintos con casi el mismo nombre). Si son exactamente los de
 * ISAK, con su nombre; si no, cuántos se midieron.
 */
export function nombreDeLaSumaDePliegues(claves: readonly string[]): string {
  const medidos = new Set(claves);
  const son = (lista: readonly string[]) => lista.length === medidos.size && lista.every((c) => medidos.has(c));
  if (son(PLIEGUES_ISAK_8)) return 'Suma de 8 pliegues (ISAK)';
  if (son(PLIEGUES_ISAK_6)) return 'Suma de 6 pliegues (ISAK)';
  return medidos.size === 1 ? 'El único pliegue medido' : `Suma de los ${numeroConPrecision(medidos.size, 0)} pliegues medidos`;
}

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

/**
 * El cambio de una medida entre dos tomas, para la tabla de «Medidas» (pedido de Elián del 2026-12-03: las mancuernas no
 * se entendían): con signo y unidad y un decimal fijo («−0,2 mm», «+1,0 cm»), y «sin cambio» si es 0 con ese decimal.
 * Sin palabras que califiquen: subir o bajar no es mejor ni peor.
 */
export function cambioDeLaMedida(anterior: number, ultima: number, unidad: string): string {
  const d = Math.round((ultima - anterior) * 10) / 10;
  if (d === 0) return 'sin cambio';
  return `${d > 0 ? '+' : '−'}${numeroConPrecision(Math.abs(d), 1)} ${unidad}`;
}

/**
 * Dónde va cada rótulo de una pila (la barra de «Toma a toma»), sin que se pisen: cada uno quiere ir a la altura del
 * centro de su segmento (`centro`), y si el de al lado queda a menos de `separacion`, se corre lo justo (hacia arriba o
 * hacia abajo, sin salir de `[minimo, maximo]`). Devuelve la altura de cada rótulo y si quedó lejos de su segmento (la
 * pantalla le dibuja una guía). Las alturas crecen hacia abajo, como en un SVG.
 */
export function rotulosSinPisarse(centros: readonly number[], separacion: number, minimo: number, maximo: number): { readonly y: number; readonly corrido: boolean }[] {
  const orden = centros.map((c, i) => ({ c, i })).sort((a, b) => a.c - b.c);
  const y = orden.map((o) => Math.min(maximo, Math.max(minimo, o.c)));
  // De arriba hacia abajo: cada uno, al menos `separacion` debajo del anterior.
  for (let k = 1; k < y.length; k++) y[k] = Math.max(y[k]!, y[k - 1]! + separacion);
  // Si el último se pasó del piso, se sube el bloque desde abajo.
  if (y.length > 0 && y[y.length - 1]! > maximo) {
    y[y.length - 1] = maximo;
    for (let k = y.length - 2; k >= 0; k--) y[k] = Math.min(y[k]!, y[k + 1]! - separacion);
  }
  const r: { y: number; corrido: boolean }[] = centros.map(() => ({ y: 0, corrido: false }));
  orden.forEach((o, k) => {
    r[o.i] = { y: y[k]!, corrido: Math.abs(y[k]! - o.c) > 1.5 };
  });
  return r;
}
