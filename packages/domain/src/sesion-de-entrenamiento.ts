/**
 * La sesión en curso como una secuencia de eventos de tiempo (WP-ENTRENAMIENTO-SERIES; DL-124). La API y la APK usan
 * esta misma lógica:
 * - `aplicarEventos` decide qué se registra. Las reglas:
 *   - una sola corrida por borrador, con un solo ejercicio activo;
 *   - a lo sumo una medición abierta, sea un descanso o una serie cronometrada;
 *   - nada se mide en pausa;
 *   - el orden causal es la secuencia, sin huecos;
 *   - un reintento no suma, y el mismo identificador con otro contenido es un conflicto.
 * - `calcularTiempos` arma los tiempos con su calidad, desde los eventos registrados. La sesión, los ejercicios y lo no
 *   asignado salen de `resumenDeSesion`; cada descanso y cada serie cronometrada, de `duracionDeIntervalo`.
 * - `enVivo` da lo que la APK muestra mientras corre. No se guarda ni se manda: la API no recibe un evento por segundo.
 * Es lógica pura y sin reloj propio: quien llama pasa los instantes.
 */
import type {
  BaseDelRelojApi,
  CalculoDeTiempos,
  CalidadDeTiempoApi,
  DuracionApi,
  EventoDeTiempo,
  InstanteDeEventoApi,
  MotivoDeEvento,
  ResultadoDeEvento,
} from './contratos-entrenamiento-por-serie';
import {
  descansoCalculado,
  duracionDeIntervalo,
  mismoRelojMonotonico,
  resumenDeSesion,
  TOLERANCIA_ENTRE_RELOJES_MS,
  type BaseDelReloj,
  type CalidadDeTiempo,
  type DuracionCalculada,
  type InstanteDeEvento,
} from './tiempos-de-entrenamiento';

export const CALIDAD_HACIA_API: Readonly<Record<CalidadDeTiempo, CalidadDeTiempoApi>> = {
  MEDIDO: 'MEASURED',
  ESTIMADO: 'ESTIMATED',
  INCOMPLETO: 'INCOMPLETE',
  SIN_DATO: 'NO_DATA',
  INVALIDO: 'INVALID',
};

export const BASE_DEL_RELOJ_DESDE_LA_API: Readonly<Record<BaseDelRelojApi, BaseDelReloj>> = {
  ELAPSED_SINCE_BOOT: 'DESDE_EL_ARRANQUE',
  PROCESS_MONOTONIC: 'DEL_PROCESO',
};

/** El instante de un evento, en la forma de `tiempos-de-entrenamiento.ts`. */
export function instanteDelEvento(at: InstanteDeEventoApi): InstanteDeEvento {
  return {
    civilMs: Date.parse(at.civil),
    monotonico: at.monotonic ? { ancla: at.monotonic.anchor, ms: at.monotonic.ms, base: BASE_DEL_RELOJ_DESDE_LA_API[at.monotonic.clock] } : null,
    origen: at.source === 'MONOTONIC' ? 'MONOTONICO' : at.source === 'DECLARED' ? 'DECLARADO' : 'RELOJ_CIVIL_RECUPERADO',
  };
}

const duracionApi = (d: DuracionCalculada): DuracionApi => ({ ms: d.ms === null ? null : Math.round(d.ms), quality: CALIDAD_HACIA_API[d.calidad] });

// ─── DL-230: el tope de una sesión de entrenamiento ─────────────────────────────────────────────

/**
 * DL-230 (decisión de Dirección del 2026-12-07): una sesión de entrenamiento dura como máximo 12 horas desde que empezó.
 * Al llegar, se cierra sola, con lo registrado guardado y sin afirmar cuándo terminó (`LEFT_INCOMPLETE`).
 */
export const TOPE_DE_LA_SESION_DE_ENTRENAMIENTO_MS = 12 * 60 * 60 * 1000;

/**
 * El cierre por el tope es un `SESSION_FINISHED` con `LEFT_INCOMPLETE`, como «Dejarla incompleta», con un identificador
 * que empieza así. Así lo reconocen la APK (para decir por qué se cerró) y quien lea los eventos, sin un campo nuevo que
 * una APK anterior rechazaría.
 */
export const PREFIJO_DEL_CIERRE_POR_TOPE = 'cierre-por-tope';

/**
 * Un evento que solo cierra sin afirmar nada: deja la sesión incompleta (no dice cuándo terminó) o deja incompleta una
 * medición abierta. Siempre se acepta, también después del tope: es la salida de una corrida que quedó abierta.
 */
export const cierraSinAfirmar = (e: EventoDeTiempo): boolean => (e.type === 'SESSION_FINISHED' && e.resolution === 'LEFT_INCOMPLETE') || e.type === 'MEASUREMENT_LEFT_INCOMPLETE';

/** Si el evento es el cierre por el tope (DL-230). */
export const esCierrePorTope = (e: EventoDeTiempo): boolean => e.type === 'SESSION_FINISHED' && e.resolution === 'LEFT_INCOMPLETE' && e.eventId.startsWith(`${PREFIJO_DEL_CIERRE_POR_TOPE}-`);

/**
 * Lo que pasó entre dos instantes de la corrida, con la regla de los tiempos (`duracionDeIntervalo`): el reloj desde el
 * arranque si los dos lo tienen con la misma ancla (sigue contando con el teléfono dormido y con la app cerrada); si no, o
 * si el del proceso se quedó atrás del civil, el civil. `null` si no se puede afirmar (un reloj que retrocedió).
 */
export function transcurridoEntre(desde: InstanteDeEventoApi, hasta: InstanteDeEventoApi): number | null {
  return duracionDeIntervalo(instanteDelEvento(desde), instanteDelEvento(hasta)).ms;
}

/**
 * Lo que pasó entre dos instantes medido solo con el reloj monotónico de la corrida: los dos con la misma ancla y la misma
 * base. Ese reloj no se adelanta (a lo sumo se queda atrás, si el del proceso no contó un reposo). Con anclas distintas
 * (otro dispositivo, el teléfono se reinició) o sin monotónico, `null`: el civil de dos momentos no alcanza, porque uno
 * adelantado daría más tiempo del que pasó.
 */
export function transcurridoConElMismoReloj(desde: InstanteDeEventoApi, hasta: InstanteDeEventoApi): number | null {
  const a = desde.monotonic;
  const b = hasta.monotonic;
  if (!a || !b || a.anchor !== b.anchor || a.clock !== b.clock) return null;
  return b.ms >= a.ms ? b.ms - a.ms : null;
}

/**
 * Si `instante` ya está a 12 horas o más del inicio de la corrida (DL-230), medido con el mismo reloj monotónico
 * (`transcurridoConElMismoReloj`): el tope nunca llega antes de tiempo. Sin poder afirmarlo, no; la APK lo completa con
 * la hora del servidor desde que confirmó el inicio, y la API no cuenta como en curso lo que empezó hace 12 horas.
 */
export function pasaElTope(inicio: InstanteDeEventoApi, instante: InstanteDeEventoApi): boolean {
  const ms = transcurridoConElMismoReloj(inicio, instante);
  return ms !== null && ms >= TOPE_DE_LA_SESION_DE_ENTRENAMIENTO_MS;
}

/**
 * DL-230: si la corrida de estos eventos está abierta (empezó y no terminó) y en `ahora` ya llegó al tope, medido con el
 * mismo reloj monotónico (`pasaElTope`). La APK la cierra entonces, aunque haya estado cerrada o sin red a las 12 horas:
 * el reloj desde el arranque sigue contando con la app cerrada.
 */
export function corridaQueLlegoAlTope(eventos: readonly EventoDeTiempo[], ahora: InstanteDeEventoApi): boolean {
  const estado = estadoDeLaCorrida(eventos);
  if (estado.runId === null || estado.cierre !== null) return false;
  const inicio = eventos.find((e) => e.type === 'SESSION_STARTED');
  return inicio !== undefined && pasaElTope(inicio.at, ahora);
}

// ─── El estado de la corrida ────────────────────────────────────────────────────────────────────

export interface MedicionAbierta {
  readonly kind: 'REST' | 'SET';
  readonly measurementId: string;
  readonly prescriptionId: string;
  readonly setIndex: number;
  readonly inicio: EventoDeTiempo;
}

export interface EstadoDeLaCorrida {
  readonly runId: string | null;
  readonly lastSequence: number;
  readonly pausada: boolean;
  readonly cierre: null | 'FINISHED' | 'LEFT_INCOMPLETE';
  readonly ejercicioActivo: string | null;
  readonly medicionAbierta: MedicionAbierta | null;
  /** Los identificadores de descanso y de serie cronometrada ya usados: no se reusan. */
  readonly idsDeMedicion: ReadonlySet<string>;
}

export const CORRIDA_SIN_EMPEZAR: EstadoDeLaCorrida = {
  runId: null,
  lastSequence: 0,
  pausada: false,
  cierre: null,
  ejercicioActivo: null,
  medicionAbierta: null,
  idsDeMedicion: new Set(),
};

/** El estado después de un evento ya admitido. No valida: eso es `motivoDeRechazo`. */
export function aplicarAlEstado(estado: EstadoDeLaCorrida, ev: EventoDeTiempo): EstadoDeLaCorrida {
  const base = { ...estado, lastSequence: ev.sequence };
  switch (ev.type) {
    case 'SESSION_STARTED':
      return { ...base, runId: ev.runId };
    case 'SESSION_PAUSED':
      return { ...base, pausada: true };
    case 'SESSION_RESUMED':
      return { ...base, pausada: false };
    case 'SESSION_FINISHED':
      return { ...base, cierre: ev.resolution, pausada: false, medicionAbierta: null };
    case 'EXERCISE_ACTIVATED':
      return { ...base, ejercicioActivo: ev.prescriptionId };
    case 'REST_STARTED':
      return { ...base, medicionAbierta: { kind: 'REST', measurementId: ev.restId, prescriptionId: ev.prescriptionId, setIndex: ev.setIndex, inicio: ev }, idsDeMedicion: new Set([...estado.idsDeMedicion, ev.restId]) };
    case 'SET_TIMING_STARTED':
      return { ...base, medicionAbierta: { kind: 'SET', measurementId: ev.timingId, prescriptionId: ev.prescriptionId, setIndex: ev.setIndex, inicio: ev }, idsDeMedicion: new Set([...estado.idsDeMedicion, ev.timingId]) };
    case 'REST_FINISHED':
    case 'SET_TIMING_FINISHED':
    case 'MEASUREMENT_LEFT_INCOMPLETE':
      return { ...base, medicionAbierta: null };
  }
}

export const estadoDeLaCorrida = (eventos: readonly EventoDeTiempo[]): EstadoDeLaCorrida =>
  [...eventos].sort((a, b) => a.sequence - b.sequence).reduce(aplicarAlEstado, CORRIDA_SIN_EMPEZAR);

export interface ContextoDeEventos {
  /** Las prescripciones de la sesión de esa ocurrencia, según la instantánea del plan. */
  readonly prescripciones: ReadonlySet<string>;
  /** Si el titular tiene otra sesión en curso, en otro borrador sin registrar. */
  readonly otraSesionEnCurso: boolean;
  /**
   * DL-230, solo en la API: hace cuánto (ms) recibió el inicio de esta corrida; sin el dato (la APK, o un inicio que llega
   * en este mismo pedido), no se usa. Ver `llegaTardeSinPrueba`.
   */
  readonly inicioRecibidoHaceMs?: number | null;
}

/**
 * DL-230 (revisión del PR 378): un evento que llega a la API 12 horas o más después de que recibió el inicio solo se acepta
 * si su propio reloj prueba que se marcó antes del tope: el reloj desde el arranque, con la misma ancla que el inicio (sigue
 * contando con el teléfono dormido). El del proceso no lo prueba (no cuenta el reposo: días después puede decir «una
 * hora»), ni el civil. Así una corrida olvidada no junta eventos para siempre, y lo marcado sin señal en el gimnasio que
 * llega tarde se registra igual.
 */
export function llegaTardeSinPrueba(inicio: InstanteDeEventoApi, instante: InstanteDeEventoApi, contexto: ContextoDeEventos): boolean {
  const hace = contexto.inicioRecibidoHaceMs;
  if (hace === undefined || hace === null || hace < TOPE_DE_LA_SESION_DE_ENTRENAMIENTO_MS) return false;
  const ms = instante.monotonic?.clock === 'ELAPSED_SINCE_BOOT' ? transcurridoConElMismoReloj(inicio, instante) : null;
  return ms === null || ms >= TOPE_DE_LA_SESION_DE_ENTRENAMIENTO_MS;
}

/** Por qué un evento no puede seguir a este estado, o `null` si puede. La secuencia y los duplicados se ven antes. */
export function motivoDeRechazo(estado: EstadoDeLaCorrida, ev: EventoDeTiempo, contexto: ContextoDeEventos): MotivoDeEvento | null {
  if (ev.type === 'SESSION_STARTED') {
    if (estado.runId !== null) return 'SESSION_ALREADY_STARTED';
    if (contexto.otraSesionEnCurso) return 'ANOTHER_SESSION_IN_PROGRESS';
    return null;
  }
  if (estado.runId === null) return 'SESSION_NOT_STARTED';
  if (ev.runId !== estado.runId) return 'RUN_MISMATCH';
  if (estado.cierre !== null) return 'SESSION_FINISHED';
  const abierta = estado.medicionAbierta;
  switch (ev.type) {
    case 'SESSION_PAUSED':
      if (estado.pausada) return 'SESSION_PAUSED';
      return abierta ? 'MEASUREMENT_OPEN' : null;
    case 'SESSION_RESUMED':
      return estado.pausada ? null : 'SESSION_NOT_PAUSED';
    case 'SESSION_FINISHED':
      // Dejarla incompleta no exige resolver lo abierto: también queda incompleto. Terminarla, sí.
      return ev.resolution === 'FINISHED' && abierta ? 'MEASUREMENT_OPEN' : null;
    case 'EXERCISE_ACTIVATED':
      if (estado.pausada) return 'SESSION_PAUSED';
      if (!contexto.prescripciones.has(ev.prescriptionId)) return 'PRESCRIPTION_NOT_IN_SESSION';
      return estado.ejercicioActivo === ev.prescriptionId ? 'EXERCISE_ALREADY_ACTIVE' : null;
    case 'REST_STARTED':
    case 'SET_TIMING_STARTED': {
      if (estado.pausada) return 'SESSION_PAUSED';
      if (abierta) return 'MEASUREMENT_OPEN';
      if (!contexto.prescripciones.has(ev.prescriptionId)) return 'PRESCRIPTION_NOT_IN_SESSION';
      return estado.idsDeMedicion.has(ev.type === 'REST_STARTED' ? ev.restId : ev.timingId) ? 'MEASUREMENT_ID_REUSED' : null;
    }
    case 'REST_FINISHED':
      return abierta?.kind === 'REST' && abierta.measurementId === ev.restId ? null : 'MEASUREMENT_NOT_OPEN';
    case 'SET_TIMING_FINISHED':
      return abierta?.kind === 'SET' && abierta.measurementId === ev.timingId ? null : 'MEASUREMENT_NOT_OPEN';
    case 'MEASUREMENT_LEFT_INCOMPLETE':
      return abierta?.measurementId === ev.measurementId ? null : 'MEASUREMENT_NOT_OPEN';
  }
}

/** La forma canónica de un evento: las claves ordenadas, para comparar contenidos sin depender del orden. */
function canonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  if (valor !== null && typeof valor === 'object') {
    return `{${Object.keys(valor as object)
      .sort()
      .filter((k) => (valor as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonico((valor as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(valor);
}
export const mismoEvento = (a: EventoDeTiempo, b: EventoDeTiempo): boolean => canonico(a) === canonico(b);

/**
 * Qué pasa con cada evento nuevo frente a los ya registrados. Los nuevos van en el orden en que se mandaron.
 * - **Duplicado:** el mismo identificador con el mismo contenido. No se registra de nuevo y no suma tiempo.
 * - **Conflicto:** el mismo identificador con otro contenido, o una secuencia ya ocupada por otro evento.
 * - **Rechazo:** una transición imposible o un hueco en la secuencia.
 * - Desde el primer evento que no se registra, los siguientes que no sean duplicados se rechazan: dependen de él.
 * - **DL-230 · el tope de 12 horas:** un evento marcado a 12 horas o más del inicio de la corrida se rechaza como
 *   `SESSION_FINISHED` (la sesión ya se cerró por el tope), salvo los que solo cierran sin afirmar nada (`cierraSinAfirmar`):
 *   así la corrida siempre se puede cerrar. Lo que se marcó antes del tope se acepta aunque llegue tarde (el teléfono estaba
 *   sin red): se mide con los instantes del propio evento, no con la hora en que llega.
 */
export function aplicarEventos(registrados: readonly EventoDeTiempo[], nuevos: readonly EventoDeTiempo[], contexto: ContextoDeEventos): { resultados: ResultadoDeEvento[]; aRegistrar: EventoDeTiempo[] } {
  const porId = new Map(registrados.map((e) => [e.eventId, e] as const));
  let estado = estadoDeLaCorrida(registrados);
  let inicio: InstanteDeEventoApi | null = registrados.find((e) => e.type === 'SESSION_STARTED')?.at ?? null;
  let detenido = false;
  const resultados: ResultadoDeEvento[] = [];
  const aRegistrar: EventoDeTiempo[] = [];
  const no = (ev: EventoDeTiempo, status: 'CONFLICT' | 'REJECTED', reason: MotivoDeEvento) => {
    resultados.push({ eventId: ev.eventId, status, reason });
    detenido = true;
  };
  for (const ev of nuevos) {
    const previo = porId.get(ev.eventId);
    if (previo) {
      if (mismoEvento(previo, ev)) resultados.push({ eventId: ev.eventId, status: 'DUPLICATE', reason: null });
      else no(ev, 'CONFLICT', 'EVENT_ID_REUSED');
      continue;
    }
    if (detenido) {
      // Revisión del PR 378: lo que solo cierra sin afirmar (el cierre por el tope, «Dejarla incompleta») se registra igual,
      // a continuación de lo último registrado. Si no, un rechazo anterior del mismo lote dejaría la corrida abierta para
      // siempre.
      const cierre = cierraSinAfirmar(ev) && estado.runId !== null && ev.runId === estado.runId && estado.cierre === null ? { ...ev, sequence: estado.lastSequence + 1 } : null;
      if (cierre && motivoDeRechazo(estado, cierre, contexto) === null) {
        estado = aplicarAlEstado(estado, cierre);
        porId.set(cierre.eventId, cierre);
        aRegistrar.push(cierre);
        resultados.push({ eventId: ev.eventId, status: 'RECORDED', reason: null });
        continue;
      }
      resultados.push({ eventId: ev.eventId, status: 'REJECTED', reason: 'PREVIOUS_EVENT_NOT_RECORDED' });
      continue;
    }
    // La corrida antes que la secuencia: un segundo inicio desde otro dispositivo es eso, no una secuencia repetida.
    if (estado.runId !== null && ev.runId !== estado.runId) {
      no(ev, 'REJECTED', ev.type === 'SESSION_STARTED' ? 'SESSION_ALREADY_STARTED' : 'RUN_MISMATCH');
      continue;
    }
    if (ev.sequence <= estado.lastSequence) {
      no(ev, 'CONFLICT', 'SEQUENCE_REUSED');
      continue;
    }
    if (ev.sequence > estado.lastSequence + 1) {
      no(ev, 'REJECTED', 'SEQUENCE_GAP');
      continue;
    }
    const motivo =
      motivoDeRechazo(estado, ev, contexto) ??
      (inicio && ev.type !== 'SESSION_STARTED' && !cierraSinAfirmar(ev) && (pasaElTope(inicio, ev.at) || llegaTardeSinPrueba(inicio, ev.at, contexto)) ? 'SESSION_FINISHED' : null);
    if (motivo) {
      no(ev, 'REJECTED', motivo);
      continue;
    }
    if (ev.type === 'SESSION_STARTED') inicio = ev.at;
    estado = aplicarAlEstado(estado, ev);
    porId.set(ev.eventId, ev);
    aRegistrar.push(ev);
    resultados.push({ eventId: ev.eventId, status: 'RECORDED', reason: null });
  }
  return { resultados, aRegistrar };
}

// ─── Los tiempos ────────────────────────────────────────────────────────────────────────────────

/** Los eventos que arman los totales de la sesión: inicio, pausas, fin y ejercicio activo. Las mediciones, no. */
const TIPOS_DE_LA_SESION: ReadonlySet<EventoDeTiempo['type']> = new Set(['SESSION_STARTED', 'SESSION_PAUSED', 'SESSION_RESUMED', 'SESSION_FINISHED', 'EXERCISE_ACTIVATED']);

/**
 * La línea de tiempo de la corrida para los totales de la sesión, hecha solo con sus eventos (`TIPOS_DE_LA_SESION`). Es
 * monotónica si todos se tomaron con el mismo reloj monotónico (misma base y misma ancla) y, con el reloj del proceso,
 * si además el civil no se le adelantó (el teléfono pudo haber dormido). Si no, es civil y la calidad es `ESTIMADO`. Con
 * el reloj desde el arranque, la sesión sigue medida aunque la app se haya cerrado y vuelto a abrir en el mismo arranque.
 * Un descanso o una serie cerrados por declaración («Terminó ahora») afectan solo su medición.
 * Los valores se redondean al milisegundo antes de sumar: así la suma de los ejercicios y de lo no asignado da
 * exactamente la sesión sin pausas.
 */
function lineaDeTiempo(eventos: readonly EventoDeTiempo[]): { t: (e: EventoDeTiempo) => number; calidad: CalidadDeTiempo } {
  const instantes = eventos.map((e) => instanteDelEvento(e.at));
  const primero = instantes[0]!;
  const ultimo = instantes[instantes.length - 1]!;
  const unSoloReloj = instantes.every((i) => mismoRelojMonotonico(primero, i));
  const pudoDormir =
    unSoloReloj && primero.monotonico!.base === 'DEL_PROCESO' && ultimo.civilMs - primero.civilMs - (ultimo.monotonico!.ms - primero.monotonico!.ms) > TOLERANCIA_ENTRE_RELOJES_MS;
  return unSoloReloj && !pudoDormir ? { t: (e) => Math.round(e.at.monotonic!.ms), calidad: 'MEDIDO' } : { t: (e) => Math.round(Date.parse(e.at.civil)), calidad: 'ESTIMADO' };
}

const SIN = (calidad: CalidadDeTiempo): DuracionApi => ({ ms: null, quality: CALIDAD_HACIA_API[calidad] });

/**
 * Los tiempos de una corrida, con su calidad.
 * - **Sin inicio:** no hay nada que afirmar.
 * - **Sin fin, o dejada incompleta:** la sesión, los ejercicios y lo no asignado quedan incompletos. Nunca se cierran a
 *   la hora de reabrir.
 * - **Terminada:** el total, las pausas, «sin pausas», cada ejercicio y lo no asignado, sobre una sola línea de tiempo.
 * - **Descansos y series cronometradas:** cada uno con su propio par de instantes. El descanso trae su recomendado
 *   histórico y la diferencia, sin juicio.
 */
export function calcularTiempos(eventos: readonly EventoDeTiempo[], recomendado: (prescriptionId: string, setIndex: number) => number | null): CalculoDeTiempos {
  const ordenados = [...eventos].sort((a, b) => a.sequence - b.sequence);
  const estado = estadoDeLaCorrida(ordenados);
  const inicio = ordenados.find((e) => e.type === 'SESSION_STARTED') ?? null;
  const fin = ordenados.find((e): e is Extract<EventoDeTiempo, { type: 'SESSION_FINISHED' }> => e.type === 'SESSION_FINISHED') ?? null;
  const cierreDe = (id: string) => ordenados.find((e) => (e.type === 'REST_FINISHED' && e.restId === id) || (e.type === 'SET_TIMING_FINISHED' && e.timingId === id) || (e.type === 'MEASUREMENT_LEFT_INCOMPLETE' && e.measurementId === id));
  const finMedido = (id: string) => {
    const c = cierreDe(id);
    return c && c.type !== 'MEASUREMENT_LEFT_INCOMPLETE' ? c : null;
  };

  const rests = ordenados.flatMap((e) => {
    if (e.type !== 'REST_STARTED') return [];
    const finDelDescanso = finMedido(e.restId);
    const objetivo = recomendado(e.prescriptionId, e.setIndex);
    const d = descansoCalculado(instanteDelEvento(e.at), finDelDescanso ? instanteDelEvento(finDelDescanso.at) : null, objetivo);
    return [
      {
        restId: e.restId,
        prescriptionId: e.prescriptionId,
        setIndex: e.setIndex,
        startedAt: e.at.civil,
        finishedAt: finDelDescanso?.at.civil ?? null,
        duration: duracionApi(d),
        recommendedSeconds: objetivo,
        differenceMs: d.diferenciaMs === null ? null : Math.round(d.diferenciaMs),
      },
    ];
  });
  const timedSets = ordenados.flatMap((e) => {
    if (e.type !== 'SET_TIMING_STARTED') return [];
    const finDeLaSerie = finMedido(e.timingId);
    return [
      {
        timingId: e.timingId,
        prescriptionId: e.prescriptionId,
        setIndex: e.setIndex,
        startedAt: e.at.civil,
        finishedAt: finDeLaSerie?.at.civil ?? null,
        duration: duracionApi(duracionDeIntervalo(instanteDelEvento(e.at), finDeLaSerie ? instanteDelEvento(finDeLaSerie.at) : null)),
      },
    ];
  });

  const activados = [...new Set(ordenados.flatMap((e) => (e.type === 'EXERCISE_ACTIVATED' ? [e.prescriptionId] : [])))];
  let session: CalculoDeTiempos['session'];
  let exercises: CalculoDeTiempos['exercises'];
  let unassigned: DuracionApi;
  if (!inicio) {
    session = { elapsed: SIN('SIN_DATO'), pauses: SIN('SIN_DATO'), withoutPauses: SIN('SIN_DATO') };
    exercises = [];
    unassigned = SIN('SIN_DATO');
  } else if (!fin || fin.resolution === 'LEFT_INCOMPLETE') {
    session = { elapsed: SIN('INCOMPLETO'), pauses: SIN('INCOMPLETO'), withoutPauses: SIN('INCOMPLETO') };
    exercises = activados.map((prescriptionId) => ({ prescriptionId, duration: SIN('INCOMPLETO') }));
    unassigned = SIN('INCOMPLETO');
  } else {
    const corrida = ordenados.filter((e) => e.sequence >= inicio.sequence && e.sequence <= fin.sequence && TIPOS_DE_LA_SESION.has(e.type));
    const { t, calidad } = lineaDeTiempo(corrida);
    const invertida = corrida.some((e, i) => i > 0 && t(e) < t(corrida[i - 1]!));
    if (invertida) {
      session = { elapsed: SIN('INVALIDO'), pauses: SIN('INVALIDO'), withoutPauses: SIN('INVALIDO') };
      exercises = activados.map((prescriptionId) => ({ prescriptionId, duration: SIN('INVALIDO') }));
      unassigned = SIN('INVALIDO');
    } else {
      const pausas: { inicio: number; fin: number | null }[] = [];
      const tramos: { ejercicio: string; inicio: number; fin: null }[] = [];
      for (const e of corrida) {
        if (e.type === 'SESSION_PAUSED') pausas.push({ inicio: t(e), fin: null });
        else if (e.type === 'SESSION_RESUMED') {
          const abierta = pausas[pausas.length - 1];
          if (abierta && abierta.fin === null) abierta.fin = t(e);
        } else if (e.type === 'EXERCISE_ACTIVATED') tramos.push({ ejercicio: e.prescriptionId, inicio: t(e), fin: null });
      }
      const r = resumenDeSesion({ inicio: t(inicio), fin: t(fin), pausas, tramos });
      const q = CALIDAD_HACIA_API[calidad];
      session = { elapsed: { ms: r.transcurridoMs, quality: q }, pauses: { ms: r.pausasMs, quality: q }, withoutPauses: { ms: r.sinPausasMs, quality: q } };
      exercises = activados.map((prescriptionId) => ({ prescriptionId, duration: { ms: r.porEjercicioMs[prescriptionId] ?? 0, quality: q } }));
      unassigned = { ms: r.sinEjercicioMs, quality: q };
    }
  }

  const abierta = estado.medicionAbierta;
  return {
    state: estado.cierre ?? (estado.runId === null ? 'NOT_STARTED' : estado.pausada ? 'PAUSED' : 'IN_PROGRESS'),
    runId: estado.runId,
    lastSequence: estado.lastSequence,
    startedAt: inicio?.at.civil ?? null,
    finishedAt: fin && fin.resolution === 'FINISHED' ? fin.at.civil : null,
    activePrescriptionId: estado.cierre === null ? estado.ejercicioActivo : null,
    openMeasurement: abierta ? { kind: abierta.kind, measurementId: abierta.measurementId, prescriptionId: abierta.prescriptionId, setIndex: abierta.setIndex, startedAt: abierta.inicio.at.civil } : null,
    session,
    exercises,
    unassigned,
    rests,
    timedSets,
  };
}

// ─── Mientras corre ─────────────────────────────────────────────────────────────────────────────

/**
 * Lo que la APK muestra mientras corre, con `ahora` como fin provisorio: la sesión sin pausas y la medición abierta.
 * Se recalcula desde los instantes cada vez que se muestra, nunca sumando ticks: si el teléfono bloqueó la pantalla,
 * al volver da lo que corresponde. No es un dato registrado.
 */
export function enVivo(eventos: readonly EventoDeTiempo[], ahora: InstanteDeEventoApi): { readonly sesionSinPausas: DuracionApi; readonly medicionAbierta: DuracionApi | null; readonly pausada: boolean } {
  const ordenados = [...eventos].sort((a, b) => a.sequence - b.sequence);
  const estado = estadoDeLaCorrida(ordenados);
  const inicio = ordenados.find((e) => e.type === 'SESSION_STARTED');
  if (!inicio || estado.cierre !== null) return { sesionSinPausas: SIN(inicio ? 'INCOMPLETO' : 'SIN_DATO'), medicionAbierta: null, pausada: false };
  const provisorio: EventoDeTiempo = { eventId: 'provisorio', runId: inicio.runId, sequence: estado.lastSequence + 1, at: ahora, compoundActionId: null, type: 'SESSION_FINISHED', resolution: 'FINISHED' };
  const calculo = calcularTiempos([...ordenados, provisorio], () => null);
  const abierta = estado.medicionAbierta;
  return {
    sesionSinPausas: calculo.session.withoutPauses,
    medicionAbierta: abierta ? duracionApi(duracionDeIntervalo(instanteDelEvento(abierta.inicio.at), instanteDelEvento(ahora))) : null,
    pausada: estado.pausada,
  };
}
