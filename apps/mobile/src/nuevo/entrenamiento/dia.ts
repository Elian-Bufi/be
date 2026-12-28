/**
 * Las cuentas de la pestaña Entrenamiento: qué sesión se muestra y por qué, cuánto lleva cada ejercicio, qué se hizo la
 * última vez, cuántas series le tocan a cada músculo y las doce semanas del historial.
 *
 * - **El aro de la sesión se lee en minutos.** Cada ejercicio ocupa lo que lleva: la misma cuenta de la duración estimada
 *   del dominio (los descansos indicados y unos cinco segundos por repetición), repartida por ejercicio. Los arcos suman
 *   siempre el total que se lee al lado. De un ejercicio sin nada para estimar no se inventa un tiempo: ocupa un tramo
 *   mínimo, punteado.
 * - **Qué sesión se muestra lo decide el plan, nunca BE**: la que está en curso; la que eligió la persona; con días, la que
 *   toca hoy; sin días, la que sigue en el orden del plan. Se dice siempre por qué está esa, y las otras quedan a un toque.
 * - **La semana se cuenta, no se califica**: «2 sesiones esta semana». Contra cuántas, solo si el plan tiene días.
 * - **Una semana vacía es sin registro**, no sin entrenar.
 *
 * Es lógica pura: la prueba `dia.test.ts`.
 */
import {
  bloqueDe,
  cardioDe,
  cuandoEs,
  duracionEstimadaDeLaSesion,

  esCardio,
  esDeCalentamiento,
  esZonaMuscular,
  nombreDeZona,
  nombreDelDia,
  numero,
  ordenDeZona,
  SEGUNDOS_POR_REPETICION,
  seriesEfectivasDe,
  type IdDeZonaMuscular,
  type PrescripcionParaEstimar,
  type SesionConBloques,
  type TipoDeSerie,
  esPorTiempo,
} from '@be/domain';
import { diaYMes, fechaCorta } from '../../formato';
import { lunesDe, sesionQueSigue, type SesionRegistrada } from '../../la-que-sigue';
import { lunesDeLasUltimasSemanas, sumarDias, type AgendaDeLasSemanas } from '../../semanas-de-entrenamiento';
import type { ZonasDelEjercicio } from '../../zonas-de-la-sesion';
import { fraccion, type Arco } from '../aro/geometria';

// ─── Los minutos de cada ejercicio ──────────────────────────────────────────────────────────────

export interface TramoDeLaSesion {
  readonly prescriptionId: string;
  /** En qué minuto de la sesión empieza. */
  readonly desde: number;
  /** Cuánto lleva; 0 si el plan no dice nada con qué estimarlo. */
  readonly minutos: number;
}

export interface MinutosDeLaSesion {
  readonly total: number;
  readonly tramos: readonly TramoDeLaSesion[];
}

type Repeticiones = NonNullable<NonNullable<PrescripcionParaEstimar['sets'][number]['target']>['repetitions']> | null | undefined;
/** Lo que dura una serie: su tiempo, si es por tiempo (DL-263), o unos segundos por repetición. */
const segundosDeLaSerie = (r: Repeticiones): number => {
  const n = !r ? 0 : esPorTiempo(r) ? r.seconds : ('value' in r ? r.value : (r.min + r.max) / 2) * SEGUNDOS_POR_REPETICION;
  return Number.isFinite(n) ? n : 0;
};
const indicado = (n: number | null | undefined): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

/** Los segundos de un ejercicio suelto, con las reglas de `duracionEstimadaDeLaSesion`. */
function segundosDe(p: PrescripcionParaEstimar): number {
  const cardio = cardioDe(p);
  if (cardio) return indicado(cardio.duracionMinutos) * 60;
  // Lo que va por lado se hace dos veces; su descanso, una.
  const veces = p.repetitionBasis === 'PER_SIDE' ? 2 : 1;
  return p.sets.reduce((s, x) => {
    const descanso = x.target ? x.target.restSeconds : x.restSeconds === undefined ? p.restSeconds : x.restSeconds;
    return s + segundosDeLaSerie(x.target ? x.target.repetitions : x.repetitions) * veces + indicado(descanso);
  }, 0);
}

/**
 * En qué minuto empieza cada ejercicio y cuánto lleva. El total es el de la duración estimada, el mismo que se lee al lado:
 * los tramos se reparten ese número en proporción a lo que indica el plan. El descanso entre vueltas de un bloque se
 * reparte entre sus ejercicios. `null` si el plan no trae con qué estimar.
 */
export function minutosDeLaSesion(sesion: SesionConBloques<PrescripcionParaEstimar & { readonly prescriptionId: string }>): MinutosDeLaSesion | null {
  const estimada = duracionEstimadaDeLaSesion(sesion);
  if (!estimada) return null;
  const segundos = sesion.prescriptions.map(segundosDe);
  for (const g of sesion.exerciseGroups ?? []) {
    if (g.kind !== 'ROUNDS') continue;
    const suyos = sesion.prescriptions.flatMap((p, i) => (bloqueDe(p) === g.groupId ? [i] : []));
    for (const i of suyos) segundos[i]! += (indicado(g.rounds) * indicado(g.restAfterRoundSeconds)) / suyos.length;
  }
  const suma = segundos.reduce((a, b) => a + b, 0);
  let desde = 0;
  return {
    total: estimada.totalMinutos,
    tramos: sesion.prescriptions.map((p, i) => {
      const minutos = suma > 0 ? (segundos[i]! / suma) * estimada.totalMinutos : 0;
      const tramo = { prescriptionId: p.prescriptionId, desde, minutos };
      desde += minutos;
      return tramo;
    }),
  };
}

// ─── El aro ──────────────────────────────────────────────────────────────────────────────────────

/** Lo que ocupa en el aro un ejercicio sin nada para estimar. */
const TRAMO_MINIMO = 0.035;

/** Qué parte de la vuelta ocupa cada ejercicio, sin huecos. Sin minutos, todos lo mismo. */
export function repartoDelAro(m: MinutosDeLaSesion | null, cuantos: number): Arco[] {
  if (cuantos <= 0) return [];
  if (!m || m.total <= 0) return Array.from({ length: cuantos }, (_, i) => ({ desde: i / cuantos, hasta: (i + 1) / cuantos }));
  const sinTiempo = m.tramos.filter((t) => t.minutos <= 0).length;
  const paraRepartir = 1 - sinTiempo * TRAMO_MINIMO;
  let desde = 0;
  return m.tramos.map((t) => {
    const hasta = desde + (t.minutos <= 0 ? TRAMO_MINIMO : (t.minutos / m.total) * paraRepartir);
    const arco = { desde, hasta };
    desde = hasta;
    return arco;
  });
}

/** Dónde cae un minuto de la sesión en la vuelta. */
export function vueltaDelMinuto(minuto: number, m: MinutosDeLaSesion, reparto: readonly Arco[]): number {
  const i = m.tramos.findIndex((t) => t.minutos > 0 && minuto >= t.desde && minuto < t.desde + t.minutos);
  if (i < 0) return 0;
  const t = m.tramos[i]!;
  const a = reparto[i]!;
  return a.desde + ((minuto - t.desde) / t.minutos) * (a.hasta - a.desde);
}

/** Las rayas: una por minuto y una más larga cada cinco; en una sesión de más de una hora y media, una cada cinco. */
export function rayasDeLosMinutos(m: MinutosDeLaSesion | null, reparto: readonly Arco[]): { readonly vuelta: number; readonly mayor: boolean }[] {
  if (!m || m.total <= 0) return [];
  const paso = m.total > 90 ? 5 : 1;
  return Array.from({ length: Math.ceil(m.total / paso) }, (_, i) => i * paso).map((minuto) => ({ vuelta: vueltaDelMinuto(minuto, m, reparto), mayor: minuto % (paso === 5 ? 15 : 5) === 0 }));
}

/** Lo que dos números necesitan entre sí para leerse, en vueltas. */
const ENTRE_NUMEROS = 0.045;

/** El minuto en que empieza cada ejercicio, escrito afuera del aro: el del elegido va en la marca, y no se pisan. */
export function numerosDelAro(m: MinutosDeLaSesion | null, reparto: readonly Arco[], elegido: number): { readonly texto: string; readonly vuelta: number }[] {
  if (!m || m.total <= 0) return [];
  const puestos: { texto: string; vuelta: number }[] = [];
  m.tramos.forEach((t, i) => {
    if (i === elegido || t.minutos <= 0) return;
    const vuelta = reparto[i]!.desde;
    const cerca = puestos.some((p) => Math.min(fraccion(p.vuelta - vuelta), fraccion(vuelta - p.vuelta)) < ENTRE_NUMEROS);
    if (!cerca) puestos.push({ texto: numero(Math.round(t.desde), 0), vuelta });
  });
  return puestos;
}

/** Lo que dice la marca de arriba: cuándo empieza el ejercicio elegido. Sin minutos, cuál es. */
export function textoDeLaMarca(m: MinutosDeLaSesion | null, elegido: number, cuantos: number): string {
  const t = m?.tramos[elegido];
  if (!t || t.minutos <= 0) return `${numero(elegido + 1, 0)} de ${numero(cuantos, 0)}`;
  return Math.round(t.desde) === 0 ? 'arranca' : `min ${numero(Math.round(t.desde), 0)}`;
}

/** El arco de un tramo, con su aire a cada lado; el elegido deja lugar a la marca. */
export function arcoConAire(a: Arco, R: number, conMarca: boolean): Arco {
  const vueltas = (px: number) => px / (2 * Math.PI * Math.max(1, R));
  const largo = a.hasta - a.desde;
  const antes = Math.min(vueltas(conMarca ? 19 : 7), largo * 0.35);
  return { desde: a.desde + antes, hasta: a.hasta - Math.min(vueltas(7), largo * 0.35) };
}

// ─── La carga que pide el plan ──────────────────────────────────────────────────────────────────

/** La carga de las series que cuentan: «60 kg», o de la menor a la mayor si cambia: «60 a 62,5 kg». `null`, si no la indicó o si mezcla unidades. */
export function cargaQuePideElPlan(p: { readonly sets: readonly { readonly setKind?: string; readonly target: { readonly suggestedLoad: { readonly value: number; readonly unit: string } | null } }[] }): string | null {
  const cargas = p.sets.filter((s) => s.setKind !== 'WARM_UP').flatMap((s) => s.target.suggestedLoad ?? []);
  const unidad = cargas[0]?.unit;
  if (unidad === undefined || cargas.some((c) => c.unit !== unidad)) return null;
  const [menor, mayor] = [Math.min(...cargas.map((c) => c.value)), Math.max(...cargas.map((c) => c.value))];
  return `${menor === mayor ? numero(menor) : `${numero(menor)} a ${numero(mayor)}`} ${unidad}`;
}

// ─── La última vez ───────────────────────────────────────────────────────────────────────────────

/** Lo mínimo de una sesión registrada para decir qué se hizo la última vez con un ejercicio. */
export interface RegistroDelEjercicio {
  readonly date: string;
  readonly exercises: readonly {
    readonly performedExerciseVersionId: string;
    readonly performedExerciseName: string;
    readonly sets:
      | readonly {
          readonly load: { readonly value: number; readonly unit: string } | null;
          readonly completedRepetitions?: number | null;
          readonly durationSeconds?: number | null;
          readonly setKind?: TipoDeSerie;
        }[]
      | null;
  }[];
}

const enMinusculas = (t: string): string => t.trim().toLocaleLowerCase('es-AR');

/**
 * Lo más pesado de la última vez que se registró este ejercicio (la misma versión o el mismo nombre: un plan nuevo puede
 * citar otra versión): «hasta 67,5 kg × 8». Sin carga, las repeticiones; sin repeticiones, el tiempo, en palabras: «15:00»
 * al lado de «la última vez» se lee como una hora. «Hasta» dice que es la mayor de varias series. `null` si no hay nada.
 */
export function laUltimaVez(ejercicio: { readonly exerciseVersionId: string; readonly exerciseName: string }, registros: readonly RegistroDelEjercicio[]): { readonly fecha: string; readonly texto: string } | null {
  const nombre = enMinusculas(ejercicio.exerciseName);
  let mejor: { fecha: string; texto: string } | null = null;
  for (const r of registros) {
    if (mejor && r.date <= mejor.fecha) continue;
    const series = r.exercises
      .filter((e) => e.performedExerciseVersionId === ejercicio.exerciseVersionId || enMinusculas(e.performedExerciseName) === nombre)
      .flatMap((e) => (e.sets ?? []).filter((s) => !esDeCalentamiento(s)));
    const texto = loMasPesado(series);
    if (texto) mejor = { fecha: r.date, texto: series.length > 1 ? `hasta ${texto}` : texto };
  }
  return mejor;
}

function loMasPesado(series: readonly NonNullable<RegistroDelEjercicio['exercises'][number]['sets']>[number][]): string | null {
  const conCarga = series.filter((s) => s.load !== null);
  if (conCarga.length > 0) {
    // Dos unidades en la misma vez no se comparan: vale la de la última serie.
    const unidad = conCarga[conCarga.length - 1]!.load!.unit;
    const tope = conCarga.filter((s) => s.load!.unit === unidad).sort((a, b) => b.load!.value - a.load!.value || indicado(b.completedRepetitions) - indicado(a.completedRepetitions))[0]!;
    return `${numero(tope.load!.value)} ${unidad}${indicado(tope.completedRepetitions) > 0 ? ` × ${numero(tope.completedRepetitions!, 0)}` : ''}`;
  }
  const reps = Math.max(0, ...series.map((s) => indicado(s.completedRepetitions)));
  if (reps > 0) return reps === 1 ? '1 repetición' : `${numero(reps, 0)} repeticiones`;
  const segundos = Math.max(0, ...series.map((s) => indicado(s.durationSeconds)));
  return segundos > 0 ? tiempoEnPalabras(segundos) : null;
}

/** «45 s», «15 min», «1 min 10 s», «1 h 5 min»: cuánto duró, para leer en una frase. Los segundos se dicen hasta la hora. */
export function tiempoEnPalabras(segundos: number): string {
  const total = Math.round(segundos);
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const resto = total % 60;
  return [horas > 0 ? `${horas} h` : null, minutos > 0 ? `${minutos} min` : null, horas === 0 && (resto > 0 || minutos === 0) ? `${resto} s` : null].filter(Boolean).join(' ');
}

// ─── Las series de cada músculo ──────────────────────────────────────────────────────────────────

export interface SeriesDelMusculo {
  readonly zoneId: IdDeZonaMuscular;
  readonly nombre: string;
  /** Las de los ejercicios en los que es el principal. */
  readonly principal: number;
  /** Las de los ejercicios en los que acompaña. */
  readonly acompana: number;
}

type PrescripcionConSeries = Omit<Parameters<typeof esCardio>[0], 'sets'> & { readonly sets: readonly (Parameters<typeof esCardio>[0]['sets'][number] & { readonly setKind?: string | null })[] };

/** Las series de trabajo de un ejercicio: sin las de calentamiento, y ninguna en uno de cardio, que se hace por tiempo. */
export const seriesDeTrabajo = (p: PrescripcionConSeries): number => (esCardio(p) ? 0 : seriesEfectivasDe(p));

/**
 * Cuántas series de la sesión le tocan a cada músculo, las del ejercicio principal y las de cuando acompaña, por separado:
 * no se suman con un peso. Sin calentamiento. Un músculo repetido en un mismo ejercicio cuenta una vez, con su papel mayor.
 */
export function seriesPorMusculo(
  prescripciones: readonly (PrescripcionConSeries & { readonly exerciseId: string })[],
  fichas: ReadonlyMap<string, ZonasDelEjercicio>,
): SeriesDelMusculo[] {
  const cuenta = new Map<IdDeZonaMuscular, { principal: number; acompana: number }>();
  for (const p of prescripciones) {
    const series = seriesDeTrabajo(p);
    if (series === 0) continue;
    const papeles = new Map<IdDeZonaMuscular, 'PRIMARY' | 'SECONDARY'>();
    for (const z of fichas.get(p.exerciseId)?.muscleZones ?? []) {
      if (!esZonaMuscular(z.zoneId)) continue;
      if (z.role === 'PRIMARY' || !papeles.has(z.zoneId)) papeles.set(z.zoneId, z.role);
    }
    for (const [zona, papel] of papeles) {
      const c = cuenta.get(zona) ?? { principal: 0, acompana: 0 };
      if (papel === 'PRIMARY') c.principal += series;
      else c.acompana += series;
      cuenta.set(zona, c);
    }
  }
  return [...cuenta]
    .map(([zoneId, c]) => ({ zoneId, nombre: nombreDeZona(zoneId) ?? zoneId, ...c }))
    .sort((a, b) => b.principal - a.principal || b.acompana - a.acompana || ordenDeZona(a.zoneId) - ordenDeZona(b.zoneId));
}

/** «Glúteos: 7 series, y 3 más en las que acompaña». */
export function musculoParaLeer(m: SeriesDelMusculo): string {
  const series = (n: number) => (n === 1 ? '1 serie' : `${numero(n, 0)} series`);
  if (m.principal === 0) return `${m.nombre}: acompaña en ${series(m.acompana)}`;
  return `${m.nombre}: ${series(m.principal)}${m.acompana > 0 ? `, y ${numero(m.acompana, 0)} más en las que acompaña` : ''}`;
}

// ─── Qué sesión se muestra y por qué ─────────────────────────────────────────────────────────────

/** Lo que hace falta de una sesión del plan, con lo que pasó hoy. */
export interface SesionDelPlan {
  readonly occurrenceId: string;
  readonly plannedSession: { readonly sessionId: string; readonly label: string };
  readonly execution: { readonly state: string; readonly sessionCondition: string | null };
}

export type PorQue =
  | { readonly tipo: 'en-curso' }
  | { readonly tipo: 'elegida' }
  /** Con días: la que toca hoy. */
  | { readonly tipo: 'toca-hoy' }
  /** Con días, la próxima: hoy no toca ninguna, o ya se registró. */
  | { readonly tipo: 'proxima'; readonly fecha: string }
  | { readonly tipo: 'sigue'; readonly despuesDe: string | null; readonly fecha: string | null }
  | { readonly tipo: 'primera' }
  | { readonly tipo: 'sin-historial' }
  | { readonly tipo: 'la-unica' };

export interface SesionALaVista {
  readonly indice: number;
  readonly porQue: PorQue;
}

/** La que seguía la última vez que se pudo saber. */
export interface LaQueSeguia {
  readonly sessionId: string;
  readonly porQue: PorQue;
}

export interface AgendaDelDia {
  readonly today: readonly { readonly sessionId: string }[];
  readonly upcoming: readonly { readonly sessionId: string; readonly plannedDate: string }[];
}

const registrada = (s: SesionDelPlan): boolean => s.execution.state === 'REGISTERED';
/** Si quedó registrada como hecha, entera o con cambios. */
export const fueHecha = (s: Pick<SesionDelPlan, 'execution'>): boolean => s.execution.state === 'REGISTERED' && s.execution.sessionCondition !== 'NOT_COMPLETED';
export const noSePudo = (s: Pick<SesionDelPlan, 'execution'>): boolean => s.execution.state === 'REGISTERED' && s.execution.sessionCondition === 'NOT_COMPLETED';

/**
 * La sesión que se ve al abrir Entrenamiento. `null` mientras falta leer lo registrado (sin días, el orden del plan depende
 * de eso) o si el plan no tiene sesiones.
 */
export function sesionALaVista({
  plan,
  enCurso,
  elegida,
  agenda,
  registradas,
  laQueSeguia = null,
  hoy,
}: {
  readonly plan: readonly SesionDelPlan[];
  /** La ocurrencia en curso, si es una de estas. */
  readonly enCurso: string | null;
  readonly elegida: string | null;
  readonly agenda: AgendaDelDia | null;
  /** `undefined`, todavía no se leyó; `null`, no se pudo leer. */
  readonly registradas: readonly SesionRegistrada[] | null | undefined;
  /** La última que se supo que seguía, hoy y con esta cuenta: para cuando no se puede leer lo registrado. */
  readonly laQueSeguia?: LaQueSeguia | null;
  readonly hoy: string;
}): SesionALaVista | null {
  if (plan.length === 0) return null;
  const corriendo = enCurso ? plan.findIndex((s) => s.occurrenceId === enCurso) : -1;
  if (corriendo >= 0) return { indice: corriendo, porQue: { tipo: 'en-curso' } };
  const laElegida = elegida ? plan.findIndex((s) => s.plannedSession.sessionId === elegida) : -1;
  if (laElegida >= 0) return { indice: laElegida, porQue: { tipo: 'elegida' } };
  const donde = (sessionId: string) => plan.findIndex((s) => s.plannedSession.sessionId === sessionId);
  if (agenda) {
    const deHoy = agenda.today.map((t) => donde(t.sessionId)).find((i) => i >= 0 && !registrada(plan[i]!));
    if (deHoy !== undefined) return { indice: deHoy, porQue: { tipo: 'toca-hoy' } };
    const proxima = agenda.upcoming.find((u) => donde(u.sessionId) >= 0);
    if (proxima) return { indice: donde(proxima.sessionId), porQue: { tipo: 'proxima', fecha: proxima.plannedDate } };
  }
  if (plan.length === 1) return { indice: 0, porQue: { tipo: 'la-unica' } };
  if (registradas === undefined) return null;
  const sigue = sesionQueSigue(
    plan.map((s) => s.plannedSession),
    registradas,
  );
  if (!sigue) return null;
  // Sin poder leer lo registrado (sin red), vale la que ya se sabía que seguía: no se propone otra por no saber.
  if (sigue.motivo === 'sin-historial' && laQueSeguia) {
    const i = donde(laQueSeguia.sessionId);
    if (i >= 0) return { indice: i, porQue: laQueSeguia.porQue };
  }
  if (sigue.motivo !== 'sigue') return { indice: sigue.indice, porQue: { tipo: sigue.motivo } };
  const anterior = plan[(sigue.indice - 1 + plan.length) % plan.length]!.plannedSession;
  const fechas = (registradas ?? []).filter((r) => r.realizada && r.sessionId === anterior.sessionId && r.date <= hoy).map((r) => r.date);
  return { indice: sigue.indice, porQue: { tipo: 'sigue', despuesDe: anterior.label, fecha: fechas.length > 0 ? fechas.reduce((a, b) => (a > b ? a : b)) : null } };
}

/** «de hoy», «de ayer», «del domingo 20», «del 3 de noviembre»: cuándo fue, sin que haya que hacer la cuenta. */
export function deCuando(fecha: string, hoy: string): string {
  if (fecha === hoy) return 'de hoy';
  if (fecha === sumarDias(hoy, -1)) return 'de ayer';
  return fecha > sumarDias(hoy, -7) ? `del ${nombreDelDia(fecha)} ${Number(fecha.slice(8, 10))}` : `del ${diaYMes(fecha)}`;
}

/** Por qué se ve esta sesión y no otra. `null` si no hay nada para aclarar. */
export function textoDelPorQue(p: PorQue, hoy: string): string | null {
  switch (p.tipo) {
    case 'elegida':
      return 'La elegiste vos';
    case 'toca-hoy':
      return 'Es la de hoy en tu plan';
    case 'proxima':
      return `${cuandoEs(p.fecha, hoy)}, según tu plan`;
    case 'sigue':
      return p.despuesDe ? `Sigue a ${p.despuesDe}${p.fecha ? `, ${deCuando(p.fecha, hoy)}` : ''}` : null;
    case 'primera':
      return 'Es la primera de tu plan';
    case 'sin-historial':
      return 'No pudimos leer lo que registraste: puede que hoy te toque otra';
    default:
      return null;
  }
}

/** Cuántas sesiones se registraron como hechas desde el lunes; contra cuántas, solo si el plan tiene días y no hizo más (si el plan cambió a mitad de semana, «2 de 1» no dice nada). */
export function textoDeLaSemana(registradas: readonly SesionRegistrada[] | null | undefined, previstas: number | null, hoy: string): string | null {
  if (!registradas) return null;
  const lunes = lunesDe(hoy);
  const hechas = registradas.filter((r) => r.realizada && r.date >= lunes && r.date <= hoy).length;
  if (previstas !== null && previstas > 0 && hechas <= previstas) return `${numero(hechas, 0)} de ${numero(previstas, 0)} de esta semana`;
  if (hechas === 0) return null;
  return hechas === 1 ? '1 sesión esta semana' : `${numero(hechas, 0)} sesiones esta semana`;
}

/** Cuántas sesiones prevé la agenda para una semana entera; `null` sin agenda. */
export const previstasPorSemana = (agenda: AgendaDeLasSemanas | null): number | null => (agenda ? agenda.porDia.reduce((a, b) => a + b, 0) : null);

export interface Frase {
  readonly antes: string;
  readonly realce: string;
}

/** La frase que abre la pantalla. */
export function fraseDeLaSesion({ sesion, porQue, enPausa, hizoOtra }: { readonly sesion: SesionDelPlan; readonly porQue: PorQue; readonly enPausa: boolean; /** Ya registró otra hoy. */ readonly hizoOtra: boolean }): Frase {
  const nombre = sesion.plannedSession.label.trim();
  const realce = /[.!?…]$/.test(nombre) ? nombre : `${nombre}.`;
  if (porQue.tipo === 'en-curso') return { antes: enPausa ? 'En pausa,' : 'En curso,', realce };
  if (fueHecha(sesion)) return { antes: 'Hoy hiciste', realce };
  if (noSePudo(sesion)) return { antes: 'Hoy no pudiste con', realce };
  if (porQue.tipo === 'proxima' || (hizoOtra && porQue.tipo !== 'elegida' && porQue.tipo !== 'toca-hoy')) return { antes: 'La próxima,', realce };
  // Sin saber qué se registró no se dice que es la de hoy.
  if (porQue.tipo === 'sin-historial') return { antes: 'De tu plan,', realce };
  return { antes: 'Hoy,', realce };
}

// ─── Las semanas del historial ───────────────────────────────────────────────────────────────────

export const SEMANAS_DEL_HISTORIAL_NUEVO = 12;

export interface SemanaEnBloques {
  readonly lunes: string;
  readonly hechas: number;
  /** Las que quedaron registradas como no realizadas. */
  readonly noSePudo: number;
  /** Las que el plan preveía y no tienen registro; `null` si el plan no tiene días o si todavía no regía. */
  readonly sinRegistro: number | null;
  /** DL-265: lo que hizo fuera del plan. No es una sesión: no cubre ninguna de las previstas. */
  readonly otras: number;
  readonly actual: boolean;
  readonly paraLeer: string;
}

/** Las últimas semanas, de lunes a domingo, la más vieja primero, con lo que se registró en cada una. */
export function semanasEnBloques({
  hoy,
  sesiones,
  agenda,
  otras = [],
  cantidad = SEMANAS_DEL_HISTORIAL_NUEVO,
}: {
  readonly hoy: string;
  readonly sesiones: readonly { readonly date: string; readonly hecha: boolean }[];
  readonly agenda: AgendaDeLasSemanas | null;
  readonly otras?: readonly { readonly date: string }[];
  readonly cantidad?: number;
}): SemanaEnBloques[] {
  const actual = lunesDe(hoy);
  return lunesDeLasUltimasSemanas(hoy, cantidad).map((lunes) => {
    const domingo = sumarDias(lunes, 6);
    const suyas = sesiones.filter((s) => s.date >= lunes && s.date <= domingo);
    const hechas = suyas.filter((s) => s.hecha).length;
    const noPudo = suyas.length - hechas;
    const esActual = lunes === actual;
    let sinRegistro: number | null = null;
    if (agenda && domingo >= agenda.desde) {
      // Lo que todavía puede pasar esta semana no se cuenta como sin registro. Lo registrado hoy cubre primero lo de hoy; lo
      // que sobra, una que había quedado pendiente.
      const previstasDe = (cuando: (dia: string) => boolean): number =>
        agenda.porDia.reduce((s, n, i) => {
          const dia = sumarDias(lunes, i);
          return dia >= agenda.desde && cuando(dia) ? s + n : s;
        }, 0);
      const deHoy = suyas.filter((s) => s.date >= hoy).length;
      const demasHoy = Math.max(0, deHoy - previstasDe((dia) => dia === hoy));
      sinRegistro = Math.max(0, previstasDe((dia) => dia < hoy) - (suyas.length - deHoy) - demasHoy);
    }
    const deOtras = otras.filter((a) => a.date >= lunes && a.date <= domingo).length;
    const partes = [
      hechas > 0 ? `${numero(hechas, 0)} ${hechas === 1 ? 'hecha' : 'hechas'}` : null,
      noPudo > 0 ? `${numero(noPudo, 0)} que no ${noPudo === 1 ? 'pudo' : 'pudieron'} ser` : null,
      sinRegistro ? `${numero(sinRegistro, 0)} sin registro` : null,
      deOtras > 0 ? `${numero(deOtras, 0)} ${deOtras === 1 ? 'otra actividad' : 'otras actividades'}` : null,
    ].filter((t): t is string => t !== null);
    return { lunes, hechas, noSePudo: noPudo, sinRegistro, otras: deOtras, actual: esActual, paraLeer: `${esActual ? 'Esta semana' : `Semana del ${diaYMes(lunes)}`}: ${partes.length > 0 ? partes.join(', ') : 'sin registro'}` };
  });
}

/** Las fechas del eje: la primera, la del medio y la de ahora. Con todas, no se leería ninguna. */
export const rotuloDeLaSemana = (i: number, cuantas: number, s: Pick<SemanaEnBloques, 'lunes' | 'actual'>): string | null =>
  s.actual ? 'esta' : i === 0 || i === Math.floor(cuantas / 2) ? fechaCorta(s.lunes) : null;

export const deLaSemana = <T extends { readonly date: string }>(sesiones: readonly T[], lunes: string | null): readonly T[] =>
  lunes === null ? sesiones : sesiones.filter((s) => s.date >= lunes && s.date <= sumarDias(lunes, 6));

// ─── Registrar otro día ──────────────────────────────────────────────────────────────────────────

/** Cuántos días para atrás se pueden elegir: lo que entra en una sola lectura del período. */
export const DIAS_PARA_ATRAS = 30;

export interface DiaDelCalendario {
  readonly fecha: string;
  /** El número del mes. */
  readonly numero: number;
  /** El nombre corto del mes, solo en el primer día que se ve de cada uno. */
  readonly mes: string | null;
  readonly seElige: boolean;
}

/** Las últimas semanas en renglones de lunes a domingo, hasta la de hoy. Se eligen los treinta días anteriores a hoy. */
export function calendarioParaElegir(hoy: string): DiaDelCalendario[][] {
  const primero = sumarDias(hoy, -DIAS_PARA_ATRAS);
  const semanas: DiaDelCalendario[][] = [];
  let mes = '';
  for (let lunes = lunesDe(primero); lunes <= hoy; lunes = sumarDias(lunes, 7)) {
    semanas.push(
      Array.from({ length: 7 }, (_, i) => {
        const fecha = sumarDias(lunes, i);
        const suMes = fechaCorta(fecha).split(' ')[1] ?? '';
        const cambia = suMes !== mes;
        mes = suMes;
        return { fecha, numero: Number(fecha.slice(8, 10)), mes: cambia ? suMes : null, seElige: fecha >= primero && fecha < hoy };
      }),
    );
  }
  return semanas;
}
