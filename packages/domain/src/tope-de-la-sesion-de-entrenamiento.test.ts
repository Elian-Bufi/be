/**
 * DL-230 (decisión de Dirección del 2026-12-07): una sesión de entrenamiento dura como máximo 12 horas desde que empezó.
 * La regla es del dominio, igual en la API y en la APK (`aplicarEventos`): lo marcado a 12 horas o más del inicio no se
 * registra, salvo lo que solo cierra sin afirmar nada, y lo marcado antes se acepta aunque llegue tarde. El cierre por el
 * tope es un `LEFT_INCOMPLETE` con su prefijo: nada se inventa, y un tiempo que falta no es un cero.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { EventoDeTiempo, InstanteDeEventoApi } from './contratos-entrenamiento-por-serie';
import {
  aplicarEventos,
  calcularTiempos,
  cierraSinAfirmar,
  corridaQueLlegoAlTope,
  esCierrePorTope,
  llegaTardeSinPrueba,
  pasaElTope,
  PREFIJO_DEL_CIERRE_POR_TOPE,
  TOPE_DE_LA_SESION_DE_ENTRENAMIENTO_MS,
  transcurridoConElMismoReloj,
  transcurridoEntre,
  type ContextoDeEventos,
} from './sesion-de-entrenamiento';

const HORA = 3_600;
const INICIO_CIVIL = Date.parse('2026-12-07T08:00:00.000-03:00');
/** El reloj desde el arranque `ancla` (cuenta el reposo), `s` segundos después del inicio; el civil avanza igual salvo que se diga. */
const arranque = (s: number, ancla = 'arranque-uno', civilS = s): InstanteDeEventoApi => ({
  civil: new Date(INICIO_CIVIL + civilS * 1000).toISOString(),
  monotonic: { anchor: ancla, ms: 1_000_000 + s * 1000, clock: 'ELAPSED_SINCE_BOOT' },
  source: 'MONOTONIC',
});
/** El reloj del proceso: no cuenta el reposo. */
const proceso = (s: number, civilS = s, ancla = 'proceso-uno'): InstanteDeEventoApi => ({
  civil: new Date(INICIO_CIVIL + civilS * 1000).toISOString(),
  monotonic: { anchor: ancla, ms: 5_000 + s * 1000, clock: 'PROCESS_MONOTONIC' },
  source: 'MONOTONIC',
});
const declarado = (s: number): InstanteDeEventoApi => ({ civil: new Date(INICIO_CIVIL + s * 1000).toISOString(), monotonic: null, source: 'DECLARED' });

type Paso = EventoDeTiempo extends infer E ? (E extends unknown ? Omit<E, 'eventId' | 'runId' | 'sequence' | 'compoundActionId'> & { eventId?: string } : never) : never;
function corrida(pasos: readonly Paso[], desde = 1, runId = 'corrida-uno'): EventoDeTiempo[] {
  return pasos.map((p, i) => ({ compoundActionId: null, eventId: `${runId}-${String(desde + i).padStart(3, '0')}`, ...p, runId, sequence: desde + i }) as EventoDeTiempo);
}
const CONTEXTO: ContextoDeEventos = { prescripciones: new Set(['pA']), otraSesionEnCurso: false };

test('DL-230 · el tope es de 12 horas, y se mide solo con el mismo reloj monotónico: nunca llega antes de tiempo', () => {
  assert.equal(TOPE_DE_LA_SESION_DE_ENTRENAMIENTO_MS, 12 * HORA * 1000);
  // Con el reloj desde el arranque: cuenta el teléfono dormido y la app cerrada en el mismo arranque.
  assert.equal(transcurridoConElMismoReloj(arranque(0), arranque(12 * HORA)), 12 * HORA * 1000);
  assert.equal(pasaElTope(arranque(0), arranque(12 * HORA - 1)), false);
  assert.equal(pasaElTope(arranque(0), arranque(12 * HORA)), true);
  assert.equal(pasaElTope(proceso(0), proceso(12 * HORA)), true);
  // El civil cambiado a mano no mueve una medida del mismo arranque.
  assert.equal(pasaElTope(arranque(0), arranque(11 * HORA, 'arranque-uno', 30 * HORA)), false);
  // Revisión del PR 378: con otro arranque (el teléfono se reinició, u otro dispositivo) el civil no alcanza, porque uno
  // adelantado la cerraría antes de tiempo. La APK lo completa con la hora del servidor.
  assert.equal(transcurridoConElMismoReloj(arranque(0), arranque(10, 'arranque-dos', 13 * HORA)), null);
  assert.equal(pasaElTope(arranque(0), arranque(10, 'arranque-dos', 13 * HORA)), false);
  assert.equal(pasaElTope(arranque(0), proceso(12 * HORA, 12 * HORA, 'arranque-uno')), false, 'otra base, aunque el ancla coincida');
  // El reloj del proceso no cuenta el reposo: se queda atrás y cierra tarde, nunca antes.
  assert.equal(pasaElTope(proceso(0), proceso(60, 12 * HORA + 60)), false);
  // Sin monotónico, o con un reloj que retrocede, no se afirma nada: no se cierra por eso.
  assert.equal(transcurridoEntre(declarado(100), declarado(0)), null);
  assert.equal(pasaElTope(declarado(0), declarado(13 * HORA)), false);
  assert.equal(pasaElTope(arranque(100), arranque(0)), false);
});

test('DL-230 · lo marcado antes del tope se registra aunque llegue tarde; lo de después, no', () => {
  const empezada = corrida([
    { type: 'SESSION_STARTED', at: arranque(0) },
    { type: 'EXERCISE_ACTIVATED', prescriptionId: 'pA', at: arranque(10) },
  ]);
  // Un descanso marcado a las 11 h 59 llega con el teléfono recién conectado, a las 30 h: se registra.
  const tarde = corrida([{ type: 'REST_STARTED', restId: 'descanso-1', prescriptionId: 'pA', setIndex: 1, at: arranque(12 * HORA - 60) }], 3);
  const r1 = aplicarEventos(empezada, tarde, CONTEXTO);
  assert.deepEqual(r1.resultados.map((r) => r.status), ['RECORDED']);
  // Terminar ese descanso a las 12 h 01 ya no: la sesión se cerró por el tope.
  const conDescanso = [...empezada, ...tarde];
  const fuera = corrida([{ type: 'REST_FINISHED', restId: 'descanso-1', at: arranque(12 * HORA + 60) }], 4);
  const r2 = aplicarEventos(conDescanso, fuera, CONTEXTO);
  assert.deepEqual(r2.resultados, [{ eventId: fuera[0]!.eventId, status: 'REJECTED', reason: 'SESSION_FINISHED' }]);
  assert.equal(r2.aRegistrar.length, 0);
  // Tampoco «terminó» a esa hora: no se afirma una sesión de más de 12 horas.
  const terminada = corrida([{ type: 'SESSION_FINISHED', resolution: 'FINISHED', at: arranque(12 * HORA + 1) }], 3);
  assert.equal(aplicarEventos(empezada, terminada, CONTEXTO).resultados[0]!.reason, 'SESSION_FINISHED');
  // Y lo que sigue en el mismo pedido depende de ese rechazo.
  const dos = corrida(
    [
      { type: 'SESSION_PAUSED', at: arranque(13 * HORA) },
      { type: 'SESSION_RESUMED', at: arranque(13 * HORA + 5) },
    ],
    3,
  );
  assert.deepEqual(aplicarEventos(empezada, dos, CONTEXTO).resultados.map((r) => r.reason), ['SESSION_FINISHED', 'PREVIOUS_EVENT_NOT_RECORDED']);
});

test('DL-230 (revisión del PR 378) · en la API, lo que llega 12 h después de recibido el inicio solo vale si el reloj desde el arranque lo prueba', () => {
  const desdeElArranque = corrida([{ type: 'SESSION_STARTED', at: arranque(0) }]);
  const delProceso = corrida([{ type: 'SESSION_STARTED', at: proceso(0) }]);
  const tarde: ContextoDeEventos = { ...CONTEXTO, inicioRecibidoHaceMs: 13 * HORA * 1000 };
  const activar = (at: InstanteDeEventoApi) => corrida([{ type: 'EXERCISE_ACTIVATED', prescriptionId: 'pA', at }], 2);
  // Marcado a la hora de empezar, con el reloj desde el arranque: se acepta aunque llegue 13 h después.
  assert.deepEqual(aplicarEventos(desdeElArranque, activar(arranque(HORA)), tarde).resultados.map((r) => r.status), ['RECORDED']);
  assert.equal(llegaTardeSinPrueba(arranque(0), arranque(HORA), tarde), false);
  // El reloj del proceso no prueba nada (no cuenta el reposo): «una hora» puede ser días.
  assert.deepEqual(aplicarEventos(delProceso, activar(proceso(HORA)), tarde).resultados.map((r) => r.reason), ['SESSION_FINISHED']);
  // Con otro arranque, tampoco.
  assert.deepEqual(aplicarEventos(desdeElArranque, activar(arranque(HORA, 'arranque-dos')), tarde).resultados.map((r) => r.reason), ['SESSION_FINISHED']);
  // Antes de las 12 h desde la llegada del inicio, o sin el dato (la APK), la regla de siempre.
  assert.deepEqual(aplicarEventos(delProceso, activar(proceso(HORA)), { ...CONTEXTO, inicioRecibidoHaceMs: 2 * HORA * 1000 }).resultados.map((r) => r.status), ['RECORDED']);
  assert.deepEqual(aplicarEventos(delProceso, activar(proceso(HORA)), CONTEXTO).resultados.map((r) => r.status), ['RECORDED']);
  // Cerrar sin afirmar, siempre.
  const cierre = corrida([{ type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', at: declarado(13 * HORA) }], 2);
  assert.deepEqual(aplicarEventos(delProceso, cierre, tarde).resultados.map((r) => r.status), ['RECORDED']);
  // También si el mismo lote tuvo un rechazo antes: el cierre va a continuación de lo registrado, y la corrida no queda
  // abierta para siempre.
  const lote = corrida(
    [
      { type: 'EXERCISE_ACTIVATED', prescriptionId: 'pA', at: proceso(HORA) },
      { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', at: declarado(13 * HORA) },
    ],
    2,
  );
  const conRechazo = aplicarEventos(delProceso, lote, tarde);
  assert.deepEqual(conRechazo.resultados.map((r) => r.status), ['REJECTED', 'RECORDED']);
  assert.deepEqual(conRechazo.aRegistrar.map((e) => [e.type, e.sequence]), [['SESSION_FINISHED', 2]]);
  // Lo que no cierra sigue dependiendo del rechazo anterior.
  const sinCierre = corrida(
    [
      { type: 'EXERCISE_ACTIVATED', prescriptionId: 'pA', at: proceso(HORA) },
      { type: 'SESSION_PAUSED', at: proceso(HORA + 1) },
    ],
    2,
  );
  assert.deepEqual(aplicarEventos(delProceso, sinCierre, tarde).resultados.map((r) => r.reason), ['SESSION_FINISHED', 'PREVIOUS_EVENT_NOT_RECORDED']);
});

test('DL-230 · cerrar sin afirmar siempre se puede, también después del tope', () => {
  const empezada = corrida([
    { type: 'SESSION_STARTED', at: arranque(0) },
    { type: 'EXERCISE_ACTIVATED', prescriptionId: 'pA', at: arranque(10) },
    { type: 'REST_STARTED', restId: 'descanso-1', prescriptionId: 'pA', setIndex: 1, at: arranque(11 * HORA) },
  ]);
  // La medición abierta queda incompleta y la sesión se cierra por el tope, aunque se haga a las 30 h.
  const cierre = corrida(
    [
      { type: 'MEASUREMENT_LEFT_INCOMPLETE', measurementId: 'descanso-1', at: declarado(30 * HORA) },
      { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', at: declarado(30 * HORA), eventId: `${PREFIJO_DEL_CIERRE_POR_TOPE}-uno` },
    ],
    4,
  );
  assert.ok(cierre.every(cierraSinAfirmar));
  const r = aplicarEventos(empezada, cierre, CONTEXTO);
  assert.deepEqual(r.resultados.map((x) => x.status), ['RECORDED', 'RECORDED']);
  // El cierre por el tope no deja la sesión abierta, ni afirma cuándo terminó: los tiempos de la sesión quedan sin dato,
  // nunca en cero ni en 12 horas.
  const t = calcularTiempos([...empezada, ...cierre], () => null);
  assert.equal(t.state, 'LEFT_INCOMPLETE');
  assert.equal(t.finishedAt, null);
  assert.deepEqual(t.session.elapsed, { ms: null, quality: 'INCOMPLETE' });
  assert.deepEqual(t.session.withoutPauses, { ms: null, quality: 'INCOMPLETE' });
  // El descanso que quedó abierto no tiene un fin inventado.
  assert.deepEqual(t.rests[0]!.duration, { ms: null, quality: 'INCOMPLETE' });
  assert.equal(t.rests[0]!.finishedAt, null);
});

test('DL-230 · el cierre por el tope se reconoce por su identificador, y «Dejarla incompleta» no es uno', () => {
  const [porTope, aMano] = corrida([
    { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', at: declarado(13 * HORA), eventId: `${PREFIJO_DEL_CIERRE_POR_TOPE}-abc12345` },
    { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', at: declarado(13 * HORA) },
  ]);
  assert.equal(esCierrePorTope(porTope!), true);
  assert.equal(esCierrePorTope(aMano!), false);
  assert.equal(esCierrePorTope({ ...porTope!, resolution: 'FINISHED' } as EventoDeTiempo), false);
});

test('DL-230 · qué corrida llegó al tope: abierta y con 12 horas desde su inicio; una cerrada o sin empezar, no', () => {
  const abierta = corrida([
    { type: 'SESSION_STARTED', at: arranque(0) },
    { type: 'EXERCISE_ACTIVATED', prescriptionId: 'pA', at: arranque(10) },
  ]);
  assert.equal(corridaQueLlegoAlTope(abierta, arranque(12 * HORA - 1)), false);
  assert.equal(corridaQueLlegoAlTope(abierta, arranque(12 * HORA)), true);
  // La app estuvo cerrada y el teléfono se reinició: con el civil no se cierra (la APK espera la hora del servidor).
  assert.equal(corridaQueLlegoAlTope(abierta, arranque(5, 'arranque-dos', 20 * HORA)), false);
  const cerrada = [...abierta, ...corrida([{ type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', at: declarado(HORA) }], 3)];
  assert.equal(corridaQueLlegoAlTope(cerrada, arranque(20 * HORA)), false);
  assert.equal(corridaQueLlegoAlTope([], arranque(20 * HORA)), false);
});
