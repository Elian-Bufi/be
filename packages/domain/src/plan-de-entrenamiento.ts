/**
 * La estructura del plan de entrenamiento y el registro de ejecución, como reglas puras (B-08; 09v10 §5-§6, §27-§30).
 *
 * Se separan tres momentos, porque el 09 los separa:
 * - **al guardar el borrador de plan** (API-TRN-10) se rechaza lo mal formado: dos nodos con el mismo identificador,
 *   un bloque con sesiones y microciclos a la vez, un criterio de intensidad fuera de los dos admitidos. Un borrador
 *   incompleto **sí** se guarda: para eso es un borrador;
 * - **al validar** (API-TRN-11) se informa lo que falta, como `issues`, con `200` aunque `valid` sea falso;
 * - **al activar** (API-TRN-12) se exige que no falte nada.
 *
 * Lo mismo para la ejecución: al guardar el borrador se rechaza lo incoherente (series en un registro agregado), y
 * al confirmar se exige el contenido mínimo según la granularidad y la condición (09v10:1161).
 *
 * **Qué no se valida, y es deliberado** (09v10:738-744): que el programa sea «bueno», el volumen o la frecuencia
 * ideales, la selección de ejercicios, la progresión. Tampoco se exige criterio de intensidad: REG-06-128 es
 * condicional, y una prescripción sin criterio es legítima (DL-088).
 */
import type {
  AgendaDeEntrenamiento,
  BaseDeCarga,
  BaseDeRepeticiones,
  EjercicioRegistradoEntrada,
  EstructuraDePlanDeEntrenamientoEntrada,
  PlanificacionDelPlan,
  SesionEntrada,
  VersionDePlanDeEntrenamiento,
} from './contratos-entrenamiento';
import { CAMPOS_CON_ORIGEN } from './contratos-entrenamiento';
import type { PlanConObjetivos } from './contratos-entrenamiento-por-serie';
import { problemasDeObjetivosPorSerie } from './objetivos-por-serie';
import { semanasDeMas } from './planificacion-del-plan';
import { calentamientoFueraDeLugar, tipoGuardado } from './tipos-de-serie';
import {
  bloqueDelEjercicioGuardado,
  bloquesGuardados,
  CodigoDeProblemaDeBloque,
  problemasDeLosBloquesAlGuardar,
  problemasDeLosBloquesParaActivar,
  type BloqueDeLaSesionGuardado,
} from './bloques-de-la-sesion';
import type { ValidationIssue } from './contratos';
import type { CondicionDeSesion, GranularidadDeRegistro, MotivoDeIntensidadInvalida } from './entrenamiento';
import { type LoQueSeHace } from './objetivo-por-tiempo';

// ─── Lo que se guarda (versión de plan en borrador) y lo que se congela (instantánea) ───────────
export type CriterioApi = 'PERCENT_RM' | 'RIR';
export interface IntensidadGuardada {
  readonly criterion: CriterioApi;
  readonly target: { readonly value: number; readonly reference: { readonly description: string } | null };
}
export interface SeriePrescriptaGuardada {
  /** DL-263: repeticiones o un tiempo. */
  readonly repetitions: LoQueSeHace | null;
  readonly note: string | null;
  /**
   * DL-122: los objetivos propios de la serie, con tres estados. La clave ausente hereda de la prescripción; `null` quita
   * el objetivo en esta serie; un valor lo sobrescribe. Se guardan solo si vinieron: un plan sin ellos queda igual.
   */
  readonly rir?: number | null;
  readonly suggestedLoad?: { readonly value: number; readonly unit: 'kg' | 'lb' } | null;
  readonly restSeconds?: number | null;
  /** DL-178: solo `WARM_UP` se guarda; ausente es efectiva, como todas las series de antes (`tipos-de-serie.ts`). */
  readonly setKind?: 'WARM_UP';
}
export interface ParametroGuardado {
  readonly label: string;
  readonly value: string | number;
  readonly unit: string | null;
}
export interface PrescripcionGuardada {
  readonly prescriptionId: string;
  readonly exerciseVersionId: string;
  readonly sets: readonly SeriePrescriptaGuardada[];
  readonly intensity: IntensidadGuardada | null;
  readonly suggestedLoad: { readonly value: number; readonly unit: 'kg' | 'lb' } | null;
  readonly professionalParameters: readonly ParametroGuardado[];
  readonly note: string | null;
  /** DL-122: el descanso que heredan las series y las bases de la carga y de las repeticiones. Solo si vinieron. */
  readonly restSeconds?: number | null;
  readonly loadBasis?: BaseDeCarga | null;
  readonly repetitionBasis?: BaseDeRepeticiones | null;
  /** DL-181: el bloque de la sesión al que pertenece; ausente si va suelto, como todos los de antes. */
  readonly exerciseGroupId?: string;
}
export interface SesionGuardada {
  readonly sessionId: string;
  readonly label: string;
  readonly instructions: string | null;
  readonly prescriptions: readonly PrescripcionGuardada[];
  /** DL-181: los bloques de la sesión; ausente si no tiene, como todas las de antes (`bloques-de-la-sesion.ts`). */
  readonly exerciseGroups?: readonly BloqueDeLaSesionGuardado[];
}
export interface MicrocicloGuardado {
  readonly microcycleId: string;
  readonly label: string;
  readonly purpose: string | null;
  readonly sessions: readonly SesionGuardada[];
}
export interface BloqueGuardado {
  readonly blockId: string;
  readonly label: string;
  readonly purpose: string | null;
  readonly microcycles: readonly MicrocicloGuardado[];
  readonly sessions: readonly SesionGuardada[];
}
/** El contenido de una versión de plan: el orden es el del arreglo (REG-06-111: «en orden identificable»). */
export interface ContenidoDePlanDeEntrenamiento {
  readonly blocks: readonly BloqueGuardado[];
  /** DL-137: la agenda de la versión. Ausente en los planes de antes y en los que no la usan. */
  readonly agenda?: AgendaDeEntrenamiento | null;
  /**
   * DL-192 (RPE-D01): la notación del esfuerzo. Se guarda solo `RPE`; ausente es RIR, como en todos los planes de antes:
   * lo que no existe no se guarda. Los valores siguen siendo RIR (`notacion-del-esfuerzo.ts`).
   */
  readonly effortNotation?: 'RPE';
  /**
   * DL-196: la planificación (fechas, semanas de cada fase, objetivo, aproximaciones y anotaciones privadas). Ausente en
   * los planes de antes. Solo la leen el profesional y la agenda; las anotaciones no salen nunca para la persona.
   */
  readonly planning?: PlanificacionDelPlan | null;
}

/** DL-192: el contenido con su notación del esfuerzo: `RPE` se guarda, RIR (lo de siempre) se quita. */
export function conLaNotacion<T extends { readonly effortNotation?: 'RPE' }>(contenido: T, notacion: 'RIR' | 'RPE'): T {
  const { effortNotation: _antes, ...resto } = contenido;
  return (notacion === 'RPE' ? { ...resto, effortNotation: 'RPE' } : resto) as T;
}

/**
 * DL-137: la agenda que queda después de cambiar la estructura sin tocarla: sin las sesiones que ya no están en el plan
 * ni sus movimientos. Si no queda ninguna sesión con días, no queda agenda.
 */
export function agendaPodada(agenda: AgendaDeEntrenamiento | null | undefined, sesionesDelPlan: ReadonlySet<string>): AgendaDeEntrenamiento | null {
  if (!agenda) return null;
  const sessions = agenda.sessions.filter((s) => sesionesDelPlan.has(s.sessionId));
  if (sessions.length === 0) return null;
  return { startDate: agenda.startDate, sessions, moves: agenda.moves.filter((m) => sesionesDelPlan.has(m.sessionId)) };
}

/**
 * La instantánea congela, además, el ejercicio de cada prescripción tal como estaba en el catálogo al activar: un
 * cambio posterior de catálogo no la reescribe (REG-06-112; 09v10:706, 1592).
 */
export interface EjercicioCongelado {
  readonly exerciseId: string;
  readonly exerciseName: string;
}
export interface InstantaneaDeEntrenamiento {
  readonly contenido: ContenidoDePlanDeEntrenamiento;
  readonly ejercicios: Readonly<Record<string, EjercicioCongelado>>;
}

// ─── Códigos de problema (DL-088) ───────────────────────────────────────────────────────────────
export const CodigoDeProblemaDePlanDeEntrenamiento = {
  // Al guardar: estructura mal formada (TRAINING_PLAN_STRUCTURE_INVALID).
  DUPLICATE_NODE_ID: 'DUPLICATE_NODE_ID',
  SESSIONS_AND_MICROCYCLES_IN_BLOCK: 'SESSIONS_AND_MICROCYCLES_IN_BLOCK',
  // DL-178: una serie de calentamiento después de una efectiva. El calentamiento va arriba.
  WARM_UP_AFTER_WORKING_SET: 'WARM_UP_AFTER_WORKING_SET',
  // Al guardar: intensidad (INTENSITY_CRITERION_INVALID).
  INTENSITY_CRITERION_UNKNOWN: 'INTENSITY_CRITERION_UNKNOWN',
  INTENSITY_CRITERIA_COMBINED: 'INTENSITY_CRITERIA_COMBINED',
  PERCEIVED_EXERTION_AS_CRITERION: 'PERCEIVED_EXERTION_AS_CRITERION',
  INTENSITY_TARGET_OUT_OF_RANGE: 'INTENSITY_TARGET_OUT_OF_RANGE',
  // DL-122: un RIR por serie sin criterio RIR en la prescripción, o fuera de 0 a 10.
  SET_RIR_WITHOUT_RIR_CRITERION: 'SET_RIR_WITHOUT_RIR_CRITERION',
  SET_RIR_OUT_OF_RANGE: 'SET_RIR_OUT_OF_RANGE',
  // Al guardar o al validar: la referencia al catálogo (EXERCISE_REFERENCE_INVALID).
  EXERCISE_REFERENCE_INVALID: 'EXERCISE_REFERENCE_INVALID',
  EXERCISE_NOT_AVAILABLE: 'EXERCISE_NOT_AVAILABLE',
  // Al validar: lo que falta.
  BLOCK_REQUIRED: 'BLOCK_REQUIRED',
  SESSION_REQUIRED: 'SESSION_REQUIRED',
  PRESCRIPTION_REQUIRED: 'PRESCRIPTION_REQUIRED',
  // DL-197 (ET1-D03, F4): las fases suman más semanas que el plan. No se activa (Dirección, 2026-11-25).
  PHASES_EXCEED_PLAN_WEEKS: 'PHASES_EXCEED_PLAN_WEEKS',
  // DL-181: los bloques de la sesión (`bloques-de-la-sesion.ts`). Los dos primeros, al guardar; los otros, al validar.
  ...CodigoDeProblemaDeBloque,
} as const;
const P = CodigoDeProblemaDePlanDeEntrenamiento;

const MOTIVO_A_CODIGO: Readonly<Record<MotivoDeIntensidadInvalida, string>> = {
  CRITERIO_DESCONOCIDO: P.INTENSITY_CRITERION_UNKNOWN,
  DOS_CRITERIOS: P.INTENSITY_CRITERIA_COMBINED,
  ESFUERZO_COMO_CRITERIO: P.PERCEIVED_EXERTION_AS_CRITERION,
  VALOR_SIN_CRITERIO: P.INTENSITY_CRITERION_UNKNOWN,
};

/**
 * El criterio llega como texto y se interpreta acá, con su motivo. `RPE` y sus variantes son esfuerzo percibido
 * usado como criterio (REG-06-129; H-09-TRN-02); los dos tokens juntos son dos criterios (09v10:371, 1589).
 */
export function interpretarCriterio(texto: string): { readonly criterio: CriterioApi } | { readonly motivo: MotivoDeIntensidadInvalida } {
  const t = texto.trim().toUpperCase();
  if (t === 'PERCENT_RM' || t === 'RIR') return { criterio: t };
  if (/RPE|PERCEIVED|ESFUERZO|BORG/.test(t)) return { motivo: 'ESFUERZO_COMO_CRITERIO' };
  if (t.includes('PERCENT_RM') && t.includes('RIR')) return { motivo: 'DOS_CRITERIOS' };
  return { motivo: 'CRITERIO_DESCONOCIDO' };
}

/**
 * Rango de **significado** del objetivo, no un valor prescripto (DL-088): un porcentaje de la repetición máxima está
 * entre 0 y 100, y las repeticiones en reserva no son negativas. El valor concreto lo decide el profesional.
 */
function objetivoEnRango(criterio: CriterioApi, valor: number): boolean {
  return criterio === 'PERCENT_RM' ? valor > 0 && valor <= 100 : valor >= 0 && valor <= 10;
}

export type ResultadoDeNormalizacion =
  | { readonly ok: true; readonly contenido: ContenidoDePlanDeEntrenamiento }
  | { readonly ok: false; readonly tipo: 'ESTRUCTURA' | 'INTENSIDAD'; readonly issues: readonly ValidationIssue[] };

/**
 * Normaliza la estructura que manda el profesional: asigna identificadores a los nodos nuevos, conserva los que
 * vienen (REG-06-111), y rechaza lo mal formado. Primero la estructura, después la intensidad: un error de forma se
 * informa antes que uno de contenido.
 */
export function normalizarEstructuraDeEntrenamiento(entrada: EstructuraDePlanDeEntrenamientoEntrada, nuevoId: () => string): ResultadoDeNormalizacion {
  const estructura: ValidationIssue[] = [];
  const intensidad: ValidationIssue[] = [];
  const vistos = new Set<string>();
  const id = (dado: string | undefined, ruta: string): string => {
    const valor = dado ?? nuevoId();
    if (vistos.has(valor)) estructura.push({ code: P.DUPLICATE_NODE_ID, path: ruta });
    vistos.add(valor);
    return valor;
  };

  const sesion = (s: SesionEntrada, ruta: string): SesionGuardada => {
    // DL-181: los bloques de la sesión. Su identificador es de la sesión (ENP-D09), no del plan.
    estructura.push(...problemasDeLosBloquesAlGuardar(s, ruta));
    return {
    sessionId: id(s.sessionId, `${ruta}.sessionId`),
    label: s.label,
    instructions: s.instructions ?? null,
    prescriptions: s.prescriptions.map((p, k) => {
      const rp = `${ruta}.prescriptions[${k}]`;
      let intensity: IntensidadGuardada | null = null;
      if (p.intensity) {
        const c = interpretarCriterio(p.intensity.criterion);
        if ('motivo' in c) intensidad.push({ code: MOTIVO_A_CODIGO[c.motivo], path: `${rp}.intensity.criterion` });
        else if (!objetivoEnRango(c.criterio, p.intensity.target.value)) intensidad.push({ code: P.INTENSITY_TARGET_OUT_OF_RANGE, path: `${rp}.intensity.target.value` });
        else intensity = { criterion: c.criterio, target: { value: p.intensity.target.value, reference: p.intensity.target.reference ?? null } };
      }
      // DL-122: el RIR por serie, solo con criterio RIR y de 0 a 10. Con una intensidad ya inválida no se agrega ruido.
      if (!p.intensity || intensity) {
        for (const problema of problemasDeObjetivosPorSerie({ intensity, sets: p.sets })) intensidad.push({ code: P[problema.motivo], path: `${rp}.sets[${problema.setIndex - 1}].rir` });
      }
      // DL-178: las de calentamiento, arriba. No se reordena en silencio: el profesional ve dónde está la que no va.
      const fueraDeLugar = calentamientoFueraDeLugar(p.sets);
      if (fueraDeLugar !== null) estructura.push({ code: P.WARM_UP_AFTER_WORKING_SET, path: `${rp}.sets[${fueraDeLugar}].setKind` });
      return {
        prescriptionId: id(p.prescriptionId, `${rp}.prescriptionId`),
        exerciseVersionId: p.exerciseVersionId,
        sets: p.sets.map((x) => ({
          repetitions: x.repetitions,
          note: x.note ?? null,
          // El tri-estado se conserva: la clave ausente sigue ausente y `null` sigue siendo `null`.
          ...(x.rir !== undefined ? { rir: x.rir } : {}),
          ...(x.suggestedLoad !== undefined ? { suggestedLoad: x.suggestedLoad } : {}),
          ...(x.restSeconds !== undefined ? { restSeconds: x.restSeconds } : {}),
          ...tipoGuardado(x),
        })),
        intensity,
        suggestedLoad: p.suggestedLoad ?? null,
        professionalParameters: (p.professionalParameters ?? []).map((q) => ({ label: q.label, value: q.value, unit: q.unit ?? null })),
        note: p.note ?? null,
        ...(p.restSeconds !== undefined ? { restSeconds: p.restSeconds } : {}),
        ...(p.loadBasis !== undefined ? { loadBasis: p.loadBasis } : {}),
        ...(p.repetitionBasis !== undefined ? { repetitionBasis: p.repetitionBasis } : {}),
        ...bloqueDelEjercicioGuardado(p),
      };
    }),
    // DL-181: solo si tiene bloques; una sesión sin ellos queda idéntica a las de antes.
    ...bloquesGuardados(s),
    };
  };

  const blocks = entrada.blocks.map((b, i): BloqueGuardado => {
    const rb = `blocks[${i}]`;
    const microcycles = b.microcycles ?? [];
    const sesiones = b.sessions ?? [];
    // «Cuando existen microciclos, las sesiones se organizan bajo ellos» (09v10:281).
    if (microcycles.length > 0 && sesiones.length > 0) estructura.push({ code: P.SESSIONS_AND_MICROCYCLES_IN_BLOCK, path: `${rb}.sessions` });
    return {
      blockId: id(b.blockId, `${rb}.blockId`),
      label: b.label,
      purpose: b.purpose ?? null,
      microcycles: microcycles.map((m, j) => ({
        microcycleId: id(m.microcycleId, `${rb}.microcycles[${j}].microcycleId`),
        label: m.label,
        purpose: m.purpose ?? null,
        sessions: m.sessions.map((s, k) => sesion(s, `${rb}.microcycles[${j}].sessions[${k}]`)),
      })),
      sessions: sesiones.map((s, k) => sesion(s, `${rb}.sessions[${k}]`)),
    };
  });

  if (estructura.length > 0) return { ok: false, tipo: 'ESTRUCTURA', issues: estructura };
  if (intensidad.length > 0) return { ok: false, tipo: 'INTENSIDAD', issues: intensidad };
  return { ok: true, contenido: { blocks } };
}

/** Cada sesión con su ubicación y su ruta. La usan la validación, la instantánea y las ocurrencias. */
export interface SesionUbicada {
  readonly bloque: BloqueGuardado;
  readonly microciclo: MicrocicloGuardado | null;
  readonly sesion: SesionGuardada;
  readonly ruta: string;
}
export function sesionesDelPlan(contenido: ContenidoDePlanDeEntrenamiento): SesionUbicada[] {
  const r: SesionUbicada[] = [];
  contenido.blocks.forEach((bloque, i) => {
    bloque.microcycles.forEach((microciclo, j) =>
      microciclo.sessions.forEach((sesion, k) => r.push({ bloque, microciclo, sesion, ruta: `blocks[${i}].microcycles[${j}].sessions[${k}]` })),
    );
    bloque.sessions.forEach((sesion, k) => r.push({ bloque, microciclo: null, sesion, ruta: `blocks[${i}].sessions[${k}]` }));
  });
  return r;
}

/** Cada prescripción con su ruta, para verificar las referencias al catálogo con el lugar exacto del problema. */
export function prescripcionesDelPlan(contenido: ContenidoDePlanDeEntrenamiento): { readonly prescripcion: PrescripcionGuardada; readonly ruta: string }[] {
  return sesionesDelPlan(contenido).flatMap((s) => s.sesion.prescriptions.map((prescripcion, k) => ({ prescripcion, ruta: `${s.ruta}.prescriptions[${k}]` })));
}

/**
 * Lo que falta para poder activar (API-TRN-11). Vinculado a bloque → sesión → ejercicio (B10-06:571-577). No incluye
 * la falta de criterio de intensidad: REG-06-128 la admite. Las referencias al catálogo las agrega el servicio.
 */
export function problemasDeCompletitud(contenido: ContenidoDePlanDeEntrenamiento): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (contenido.blocks.length === 0) issues.push({ code: P.BLOCK_REQUIRED, path: 'blocks' });
  // DL-197 (ET1-D03): con fases que pasan del fin del plan, no se activa: lo de después del fin no tendría fechas.
  if (semanasDeMas(contenido.planning, contenido.blocks) > 0) issues.push({ code: P.PHASES_EXCEED_PLAN_WEEKS, path: 'planning.phases' });
  contenido.blocks.forEach((b, i) => {
    if (b.microcycles.length === 0 && b.sessions.length === 0) issues.push({ code: P.SESSION_REQUIRED, path: `blocks[${i}].sessions` });
    b.microcycles.forEach((m, j) => {
      if (m.sessions.length === 0) issues.push({ code: P.SESSION_REQUIRED, path: `blocks[${i}].microcycles[${j}].sessions` });
    });
  });
  for (const s of sesionesDelPlan(contenido)) {
    if (s.sesion.prescriptions.length === 0) issues.push({ code: P.PRESCRIPTION_REQUIRED, path: `${s.ruta}.prescriptions` });
    // DL-181: ningún bloque vacío, y los «En vueltas» con dos ejercicios o más.
    issues.push(...problemasDeLosBloquesParaActivar(s.sesion, s.ruta));
  }
  return issues;
}

// ─── Referencias al catálogo e instantánea (REG-06-105, 112) ────────────────────────────────────

/** Las versiones de ejercicio que cita el plan, sin repetir. */
export function referenciasDeEjercicio(contenido: ContenidoDePlanDeEntrenamiento): string[] {
  return [...new Set(prescripcionesDelPlan(contenido).map((p) => p.prescripcion.exerciseVersionId))];
}

/** Lo que el catálogo dice de una versión de ejercicio que el actor puede citar. */
export interface EjercicioCitable {
  readonly ejercicioId: string;
  readonly nombre: string;
  readonly disponible: boolean;
}

/**
 * Cada prescripción cita una versión de ejercicio que el profesional puede usar y que sigue disponible. Una
 * referencia a algo que no existe o que no es suyo es `EXERCISE_REFERENCE_INVALID`; una que existía y dejó de estar
 * disponible es `EXERCISE_NOT_AVAILABLE`, porque el arreglo es distinto: elegir otro ejercicio.
 */
export function problemasDeReferencias(contenido: ContenidoDePlanDeEntrenamiento, catalogo: ReadonlyMap<string, EjercicioCitable>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const { prescripcion, ruta } of prescripcionesDelPlan(contenido)) {
    const e = catalogo.get(prescripcion.exerciseVersionId);
    if (!e) issues.push({ code: P.EXERCISE_REFERENCE_INVALID, path: `${ruta}.exerciseVersionId` });
    else if (!e.disponible) issues.push({ code: P.EXERCISE_NOT_AVAILABLE, path: `${ruta}.exerciseVersionId` });
  }
  return issues;
}

/**
 * La instantánea: la estructura tal como se activa, más el ejercicio de cada referencia congelado con su nombre de
 * ese momento. `null` si alguna referencia no se puede resolver: «si no puede preservarse la instantánea, el plan no
 * se activa» (05:8878; REG-06-104).
 */
export function construirInstantaneaDeEntrenamiento(
  contenido: ContenidoDePlanDeEntrenamiento,
  catalogo: ReadonlyMap<string, EjercicioCitable>,
): InstantaneaDeEntrenamiento | null {
  const ejercicios: Record<string, EjercicioCongelado> = {};
  for (const id of referenciasDeEjercicio(contenido)) {
    const e = catalogo.get(id);
    if (!e || !e.disponible) return null;
    ejercicios[id] = { exerciseId: e.ejercicioId, exerciseName: e.nombre };
  }
  return { contenido: JSON.parse(JSON.stringify(contenido)) as ContenidoDePlanDeEntrenamiento, ejercicios };
}

// ─── Registro de ejecución ──────────────────────────────────────────────────────────────────────
export const CodigoDeProblemaDeRegistro = {
  // Al guardar (EXECUTION_GRANULARITY_INVALID).
  GRANULARITY_REQUIRED_FOR_EXERCISES: 'GRANULARITY_REQUIRED_FOR_EXERCISES',
  GRANULARITY_MISMATCH: 'GRANULARITY_MISMATCH',
  // Al guardar (EXECUTION_VALUE_INVALID).
  DUPLICATE_PRESCRIPTION: 'DUPLICATE_PRESCRIPTION',
  DUPLICATE_SET_INDEX: 'DUPLICATE_SET_INDEX',
  PRESCRIPTION_NOT_IN_SESSION: 'PRESCRIPTION_NOT_IN_SESSION',
  // DL-178: una serie registrada de calentamiento después de una efectiva (lo diga el registro o el plan).
  WARM_UP_AFTER_WORKING_SET: 'WARM_UP_AFTER_WORKING_SET',
  PERFORMED_EXERCISE_INVALID: 'PERFORMED_EXERCISE_INVALID',
  OCCURRED_AT_OUTSIDE_OCCURRENCE_DATE: 'OCCURRED_AT_OUTSIDE_OCCURRENCE_DATE',
  OCCURRED_AT_IN_FUTURE: 'OCCURRED_AT_IN_FUTURE',
  // Al confirmar (EXECUTION_DRAFT_NOT_READY).
  SESSION_CONDITION_REQUIRED: 'SESSION_CONDITION_REQUIRED',
  GRANULARITY_REQUIRED: 'GRANULARITY_REQUIRED',
  NOT_COMPLETED_WITH_EXECUTION_DATA: 'NOT_COMPLETED_WITH_EXECUTION_DATA',
  EXECUTION_DATA_REQUIRED: 'EXECUTION_DATA_REQUIRED',
  SET_REQUIRED: 'SET_REQUIRED',
  SET_WITHOUT_DATA: 'SET_WITHOUT_DATA',
  // Al guardar (EXECUTION_VALUE_INVALID), ED-70: la procedencia de un valor que no está, o `PERSON` en una serie tildada.
  FIELD_ORIGIN_WITHOUT_VALUE: 'FIELD_ORIGIN_WITHOUT_VALUE',
  FIELD_ORIGIN_PERSON_AS_PLANNED: 'FIELD_ORIGIN_PERSON_AS_PLANNED',
  OCCURRED_AT_REQUIRED: 'OCCURRED_AT_REQUIRED',
} as const;
const R = CodigoDeProblemaDeRegistro;

/** El registro en términos de dominio: condición y granularidad ya interpretadas. */
export interface RegistroEnBorrador {
  readonly condicion: CondicionDeSesion | null;
  readonly granularidad: GranularidadDeRegistro | null;
  readonly ejercicios: readonly EjercicioRegistradoEntrada[];
  readonly resumenDeSesion: { readonly description: string } | null;
}

/**
 * Coherencia al guardar: la forma de cada ejercicio corresponde a la granularidad elegida, y no hay duplicados. No
 * se sintetizan series desde un resumen ni al revés (09v10:1101; REG-06-132). La condición `NO_REALIZADA` con datos
 * cargados **no** se rechaza acá: el asesorado puede haber apretado «No pude realizarla» por error, y lo que ya cargó
 * no se le borra. Se exige coherencia al confirmar.
 */
export function problemasDeCoherencia(r: RegistroEnBorrador): { readonly granularidad: ValidationIssue[]; readonly valores: ValidationIssue[] } {
  const granularidad: ValidationIssue[] = [];
  const valores: ValidationIssue[] = [];
  const prescripciones = new Set<string>();
  r.ejercicios.forEach((e, i) => {
    const ruta = `exercises[${i}]`;
    const porSerie = 'sets' in e;
    if (r.granularidad === null) granularidad.push({ code: R.GRANULARITY_REQUIRED_FOR_EXERCISES, path: ruta });
    else if ((r.granularidad === 'SERIE') !== porSerie) granularidad.push({ code: R.GRANULARITY_MISMATCH, path: ruta });
    if (prescripciones.has(e.prescriptionId)) valores.push({ code: R.DUPLICATE_PRESCRIPTION, path: `${ruta}.prescriptionId` });
    prescripciones.add(e.prescriptionId);
    if (porSerie) {
      const indices = new Set<number>();
      e.sets.forEach((s, j) => {
        if (indices.has(s.setIndex)) valores.push({ code: R.DUPLICATE_SET_INDEX, path: `${ruta}.sets[${j}].setIndex` });
        indices.add(s.setIndex);
        // DL-161: «como el plan» son los valores del plan que la persona confirmó. Sin ningún dato no hay
        // nada confirmado, y una serie realizada sin datos no existe: se rechaza ya al guardar, no recién al confirmar.
        // DL-263: tildar una serie por tiempo registra su duración, que también es un dato (DL-223).
        if (s.recordedAs === 'AS_PLANNED' && !serieConDatos(s)) valores.push({ code: R.SET_WITHOUT_DATA, path: `${ruta}.sets[${j}]` });
        // ED-70: la procedencia es de un valor que está; en una serie tildada con lo planificado, nada lo escribió la persona.
        for (const c of CAMPOS_CON_ORIGEN) {
          const origen = s.fieldOrigins?.[c];
          if (origen === undefined) continue;
          if (s[c] === null) valores.push({ code: R.FIELD_ORIGIN_WITHOUT_VALUE, path: `${ruta}.sets[${j}].fieldOrigins.${c}` });
          else if (origen === 'PERSON' && s.recordedAs === 'AS_PLANNED') valores.push({ code: R.FIELD_ORIGIN_PERSON_AS_PLANNED, path: `${ruta}.sets[${j}].fieldOrigins.${c}` });
        }
      });
    }
  });
  // El resumen de sesión es del registro agregado: con series, el detalle ya está en las series.
  if (r.resumenDeSesion !== null && r.granularidad !== 'EJERCICIO_O_SESION') granularidad.push({ code: R.GRANULARITY_MISMATCH, path: 'sessionSummary' });
  return { granularidad, valores };
}

/**
 * Contenido mínimo para confirmar (09v10:1161). La condición es obligatoria; `NO_REALIZADA` va sin granularidad ni
 * datos de entrenamiento; las otras dos exigen la granularidad y algo registrado. Una serie sin carga, repeticiones ni
 * duración no registra nada (`serieConDatos`). Nada de esto infiere lo faltante: solo exige que lo que se confirma diga algo.
 */
/**
 * Si una serie registrada dice algo: la carga, las repeticiones o, desde DL-223, la duración (más de cero segundos). Un
 * cardio (DL-199) se planifica con su duración y sin series × repeticiones × carga: lo que registra es cuánto duró. Lo
 * mismo vale para cualquier serie medida por tiempo. Nada de esto infiere lo faltante: la duración la midió el
 * cronómetro o la escribió la persona (DL-161).
 */
export const serieConDatos = (s: { readonly load: unknown; readonly completedRepetitions: number | null; readonly durationSeconds?: number | null }): boolean =>
  s.load !== null || s.completedRepetitions !== null || (typeof s.durationSeconds === 'number' && s.durationSeconds > 0);

export function problemasParaConfirmar(r: RegistroEnBorrador): ValidationIssue[] {
  const coherencia = problemasDeCoherencia(r);
  const issues: ValidationIssue[] = [...coherencia.granularidad, ...coherencia.valores];
  if (r.condicion === null) return [{ code: R.SESSION_CONDITION_REQUIRED, path: 'sessionCondition' }, ...issues];
  if (r.condicion === 'NO_REALIZADA') {
    if (r.granularidad !== null || r.ejercicios.length > 0 || r.resumenDeSesion !== null) issues.push({ code: R.NOT_COMPLETED_WITH_EXECUTION_DATA, path: 'sessionCondition' });
    return issues;
  }
  if (r.granularidad === null) return [...issues, { code: R.GRANULARITY_REQUIRED, path: 'granularity' }];
  if (r.granularidad === 'SERIE') {
    if (r.ejercicios.length === 0) issues.push({ code: R.EXECUTION_DATA_REQUIRED, path: 'exercises' });
    r.ejercicios.forEach((e, i) => {
      if (!('sets' in e)) return;
      if (e.sets.length === 0) issues.push({ code: R.SET_REQUIRED, path: `exercises[${i}].sets` });
      e.sets.forEach((s, j) => {
        // La de «como el plan» ya la dijo la coherencia (DL-161): no se repite.
        // DL-223: una serie con solo su duración (el cardio) dice algo.
        if (!serieConDatos(s) && s.recordedAs !== 'AS_PLANNED') issues.push({ code: R.SET_WITHOUT_DATA, path: `exercises[${i}].sets[${j}]` });
      });
    });
  } else if (r.ejercicios.length === 0 && r.resumenDeSesion === null) {
    issues.push({ code: R.EXECUTION_DATA_REQUIRED, path: 'exercises' });
  }
  return issues;
}

// ─── Identificador de la ocurrencia (DL-077; 09v10:924) ─────────────────────────────────────────
/** La ocurrencia: una sesión planificada de una versión activada, en una fecha local. */
export interface OcurrenciaPlanificada {
  readonly versionDePlanId: string;
  readonly sesionPlanificadaId: string;
  readonly fechaLocal: string;
}

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const PREFIJO = 'occ_';
// La versión es un UUID de verdad y la fecha existe en el calendario: lo que no, no es una ocurrencia que este servidor
// haya emitido, y no llega a la base (un 404, nunca un 500).
const FORMA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]{1,64}\.\d{4}-\d{2}-\d{2}$/;
const esFechaReal = (f: string): boolean => {
  const d = new Date(`${f}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
};

function aBase64Url(ascii: string): string {
  let salida = '';
  let acumulado = 0;
  let bits = 0;
  for (let i = 0; i < ascii.length; i++) {
    acumulado = (acumulado << 8) | ascii.charCodeAt(i);
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      salida += ALFABETO[(acumulado >> bits) & 63];
    }
    acumulado &= (1 << bits) - 1;
  }
  if (bits > 0) salida += ALFABETO[(acumulado << (6 - bits)) & 63];
  return salida;
}

function deBase64Url(texto: string): string | null {
  let salida = '';
  let acumulado = 0;
  let bits = 0;
  for (const c of texto) {
    const v = ALFABETO.indexOf(c);
    if (v < 0) return null;
    acumulado = (acumulado << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      salida += String.fromCharCode((acumulado >> bits) & 255);
    }
    acumulado &= (1 << bits) - 1;
  }
  return salida;
}

/**
 * El `occurrenceId` es **opaco**: lo emite el servidor, y el cliente lo usa sin interpretarlo. Se codifica en vez de
 * guardarse porque una ocurrencia existe aunque nadie la haya registrado todavía: materializarla al leer «Hoy»
 * haría que una lectura escriba. Decodificar no autoriza nada: el servidor verifica igual que la versión sea del
 * asesorado, que esté vigente ese día y que la sesión exista en su instantánea.
 */
export function codificarOcurrencia(o: OcurrenciaPlanificada): string {
  return PREFIJO + aBase64Url(`${o.versionDePlanId}.${o.sesionPlanificadaId}.${o.fechaLocal}`);
}

/** `null` si no es un identificador que este servidor pueda haber emitido. Solo acepta la forma canónica. */
export function decodificarOcurrencia(id: string): OcurrenciaPlanificada | null {
  if (!id.startsWith(PREFIJO) || id.length > 200) return null;
  const texto = deBase64Url(id.slice(PREFIJO.length));
  if (texto === null || !FORMA.test(texto)) return null;
  const [versionDePlanId, sesionPlanificadaId, fechaLocal] = texto.split('.') as [string, string, string];
  if (!esFechaReal(fechaLocal)) return null;
  const o = { versionDePlanId, sesionPlanificadaId, fechaLocal };
  // Una sola escritura por ocurrencia: dos cadenas que decodifican igual no pueden ser las dos válidas.
  return codificarOcurrencia(o) === id ? o : null;
}

// ─── Del website: la versión leída, como entrada de la edición (API-TRN-10) ──────────────────────

/**
 * La jerarquía de una versión leída como entrada del PATCH: con los identificadores, sin `order` ni nombres. Conserva
 * todo lo que el profesional cargó, incluidas las **notas por serie** (DL-105): el editor del website la usa en cada
 * guardado, y las pruebas de integración, para editar exactamente como él.
 */
export function estructuraComoEntrada(v: VersionDePlanDeEntrenamiento): EstructuraDePlanDeEntrenamientoEntrada['blocks'] {
  const sesion = (s: VersionDePlanDeEntrenamiento['blocks'][number]['sessions'][number]): SesionEntrada => ({
    sessionId: s.sessionId,
    label: s.label,
    instructions: s.instructions,
    prescriptions: s.prescriptions.map((p) => ({
      prescriptionId: p.prescriptionId,
      exerciseVersionId: p.exerciseVersionId,
      sets: p.sets.map((x) => ({ repetitions: x.repetitions, note: x.note, ...tipoGuardado(x) })),
      intensity: p.intensity ? { criterion: p.intensity.criterion, target: { value: p.intensity.target.value, reference: p.intensity.target.reference } } : null,
      suggestedLoad: p.suggestedLoad,
      professionalParameters: p.professionalParameters.map((q) => ({ label: q.label, value: q.value, unit: q.unit })),
      note: p.note,
      ...bloqueDelEjercicioGuardado(p),
    })),
    ...bloquesGuardados(s),
  });
  return v.blocks.map((b) => ({
    blockId: b.blockId,
    label: b.label,
    purpose: b.purpose,
    microcycles: b.microcycles.map((m) => ({ microcycleId: m.microcycleId, label: m.label, purpose: m.purpose, sessions: m.sessions.map(sesion) })),
    sessions: b.sessions.map(sesion),
  }));
}

/**
 * Lo mismo desde API-SER-01, que trae los objetivos por serie (DL-122). Cada serie lleva solo lo que declara, con su
 * tri-estado: lo que hereda no se escribe, para que siga heredando si la prescripción cambia. Las bases y el descanso de
 * la prescripción van solo si están declarados: un plan sin ellos se guarda igual que antes.
 */
export function estructuraConObjetivosComoEntrada(v: PlanConObjetivos): EstructuraDePlanDeEntrenamientoEntrada['blocks'] {
  const sesion = (s: PlanConObjetivos['blocks'][number]['sessions'][number]): SesionEntrada => ({
    sessionId: s.sessionId,
    label: s.label,
    instructions: s.instructions,
    prescriptions: s.prescriptions.map((p) => ({
      prescriptionId: p.prescriptionId,
      exerciseVersionId: p.exerciseVersionId,
      // Las repeticiones son de cada serie y no heredan: el objetivo efectivo es lo declarado.
      sets: p.sets.map((x) => ({
        repetitions: x.target.repetitions,
        note: x.note,
        ...(x.rir !== undefined ? { rir: x.rir } : {}),
        ...(x.suggestedLoad !== undefined ? { suggestedLoad: x.suggestedLoad } : {}),
        ...(x.restSeconds !== undefined ? { restSeconds: x.restSeconds } : {}),
        ...tipoGuardado(x),
      })),
      intensity: p.intensity ? { criterion: p.intensity.criterion, target: { value: p.intensity.target.value, reference: p.intensity.target.reference } } : null,
      suggestedLoad: p.suggestedLoad,
      professionalParameters: p.professionalParameters.map((q) => ({ label: q.label, value: q.value, unit: q.unit })),
      note: p.note,
      ...(p.restSeconds !== null ? { restSeconds: p.restSeconds } : {}),
      ...(p.loadBasis !== null ? { loadBasis: p.loadBasis } : {}),
      ...(p.repetitionBasis !== null ? { repetitionBasis: p.repetitionBasis } : {}),
      ...bloqueDelEjercicioGuardado(p),
    })),
    ...bloquesGuardados(s),
  });
  return v.blocks.map((b) => ({
    blockId: b.blockId,
    label: b.label,
    purpose: b.purpose,
    microcycles: b.microcycles.map((m) => ({ microcycleId: m.microcycleId, label: m.label, purpose: m.purpose, sessions: m.sessions.map(sesion) })),
    sessions: b.sessions.map(sesion),
  }));
}
