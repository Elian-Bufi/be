/**
 * «Trabajo y esfuerzo» en la ficha nueva: las semanas, lo planificado contra lo hecho, de dónde sale la diferencia, lo que movió y qué
 * tan cerca del límite (`personas/ficha/entrenamiento/trabajo.ts`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMINATA, kg, PLAN, PLANCHA, PRENSA, REMO, SENTADILLA, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const L = await import('../src/app/nuevo/personas/ficha/entrenamiento/lectura.ts');
const T = await import('../src/app/nuevo/personas/ficha/entrenamiento/trabajo.ts');

const HOY = '2026-12-27';
const zonas = new Map([
  [SENTADILLA, [{ zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }]],
  [PRENSA, [{ zoneId: 'cuadriceps', role: 'PRIMARY' }]],
  [REMO, [{ zoneId: 'dorsal', role: 'PRIMARY' }, { zoneId: 'biceps', role: 'SECONDARY' }]],
  [PLANCHA, [{ zoneId: 'recto-abdominal', role: 'PRIMARY' }]],
]);
const NOMBRES = { [SENTADILLA]: 'Sentadilla trasera con barra', [REMO]: 'Remo sentado en polea baja', [PLANCHA]: 'Plancha', [PRENSA]: 'Prensa' };
const tres = (carga, reps = [8, 8, 8], rir = 2) => reps.map((r) => serie(carga === null ? null : kg(carga), r, rir));

/** Un plan con esas sesiones: `{ dia1: [[SENTADILLA, 3], …] }`. */
const plan = (sesiones, { agenda = null, ciclos = false } = {}) => {
  const suyas = Object.entries(sesiones).map(([sessionId, ejercicios]) => ({
    sessionId,
    label: sessionId,
    prescriptions: ejercicios.map(([exerciseId, cuantas, rir = 2], i) => ({
      prescriptionId: `p${i + 1}`,
      exerciseId,
      exerciseVersionId: exerciseId,
      exerciseName: NOMBRES[exerciseId],
      suggestedLoad: null,
      professionalParameters: [],
      sets: [{ setIndex: 1, setKind: 'WARM_UP', target: { rir: null } }, ...Array.from({ length: cuantas }, (_, k) => ({ setIndex: k + 2, target: { rir } }))],
    })),
  }));
  return { planId: PLAN, planning: null, agenda, blocks: [{ blockId: 'f1', label: 'Fase', sessions: ciclos ? [] : suyas, microcycles: ciclos ? suyas.map((s) => ({ label: s.label, sessions: [s] })) : [] }] };
};
const conDias = (...ids) => ({ startDate: '2026-01-01', moves: [], sessions: ids.map((sessionId) => ({ sessionId, weekdays: ['MONDAY'] })) });
const prevista = (date, resuelta = null, sessionId = 'da1') => ({ date, planVersionId: PLAN, sessionId, sessionLabel: 'Día 1', resolvedBy: resuelta && { executionId: resuelta.executionId, date: resuelta.date, sessionCondition: 'COMPLETED' } });
const VERSION = { domain: 'TRAINING', planVersionId: PLAN, label: 'v1', from: '2026-01-01', to: null };
const cierra = (c) => assert.ok(Math.abs(c.pide + c.deMas - (c.hizo + c.sinDetalle + c.sinSaber + c.deMenos + c.noPudo + c.sinRegistro)) < 1e-9, JSON.stringify(c));

test('las semanas son doce tramos de siete días, y el último termina hoy', () => {
  const s = T.semanasHastaHoy(HOY);
  assert.equal(s.length, 12);
  assert.deepEqual(s.at(-1), { desde: '2026-12-21', hasta: HOY });
  assert.deepEqual(s[0], { desde: '2026-10-05', hasta: '2026-10-11' });
});

test('lo planificado menos lo hecho se explica entero, sesión por sesión', () => {
  const conTodo = sesion('2026-12-07', [[SENTADILLA, tres(60)], [REMO, tres(30, [10, 10])], [PLANCHA, 'tres de 40 segundos']]);
  const noPudo = sesion('2026-12-14', [[SENTADILLA, null], [REMO, null], [PLANCHA, null]], { noPudo: 'Viaje' });
  const trabajo = T.elTrabajo(
    L.loQueHizo([conTodo, noPudo]),
    { plannedDates: [prevista('2026-12-07', conTodo), prevista('2026-12-14', noPudo), prevista('2026-12-21')], planVersions: [VERSION] },
    new Map([[PLAN, plan({ da1: [[SENTADILLA, 3], [REMO, 3], [PLANCHA, 3]] }, { agenda: conDias('da1') })]]),
    HOY,
  );
  assert.equal(trabajo.semanas.length, 3, 'las semanas empiezan con lo primero que hubo');
  const c = T.contar(trabajo.casillas);
  assert.deepEqual([c.pide, c.hizo, c.sinDetalle, c.deMenos, c.noPudo, c.sinRegistro, c.deMas], [27, 5, 3, 1, 9, 9, 0]);
  assert.deepEqual(c.sesiones, { hecha: 1, 'no-pudo': 1, 'sin-registro': 1 });
  cierra(c);
  assert.deepEqual(T.deDondeSale(c).map((x) => `${x.cuantas} ${x.texto}`), ['9 en una sesión sin registro', '9 en una sesión que avisó que no hacía', '3 de plancha, sin anotar series', '1 de menos, en las sesiones que registró']);
});

test('en un músculo, cada serie vale según su papel, y si cambió el ejercicio cuenta el que hizo', () => {
  const x = sesion('2026-12-21', [[SENTADILLA, { otro: PRENSA, series: tres(100) }], [REMO, tres(30)]]);
  // De una versión de ejercicio se sabe cuál es si alguna sesión la tuvo indicada.
  const deAntes = sesion('2026-06-01', [[PRENSA, tres(90)]]);
  const trabajo = T.elTrabajo(L.loQueHizo([deAntes, x]), { plannedDates: [prevista('2026-12-21', x)], planVersions: [VERSION] }, new Map([[PLAN, plan({ da1: [[SENTADILLA, 3], [REMO, 3]] }, { agenda: conDias('da1') })]]), HOY);
  const filas = T.porMusculo(trabajo, zonas, new Set([0]), 'series');
  const de = (zona) => filas.find((f) => f.zona === zona).cuenta;
  assert.deepEqual([de('cuadriceps').pide, de('cuadriceps').hizo], [3, 3]);
  // La sentadilla pedía glúteos como acompañante y la prensa no los trabaja: faltan.
  assert.deepEqual([de('gluteos').pide, de('gluteos').hizo, de('gluteos').deMenos], [1.5, 0, 1.5]);
  assert.deepEqual([de('dorsal').hizo, de('biceps').hizo], [3, 1.5]);
  for (const f of filas) cierra(f.cuenta);
  assert.equal(T.porMusculo(trabajo, zonas, new Set([0]), 'falta')[0].zona, 'gluteos');
  assert.deepEqual(T.losDelMusculo(trabajo.casillas, 'cuadriceps', zonas).map((e) => [e.nombre, e.principal, e.pide, e.hizo]), [['Sentadilla trasera con barra', true, 3, 0], ['Prensa', true, 0, 3]]);
});

test('si hizo otro ejercicio y no se sabe qué trabaja, no es «de menos»: se dice', () => {
  const x = sesion('2026-12-21', [[SENTADILLA, { otro: PRENSA, series: tres(100) }]]);
  const trabajo = T.elTrabajo(L.loQueHizo([x]), { plannedDates: [prevista('2026-12-21', x)], planVersions: [VERSION] }, new Map([[PLAN, plan({ da1: [[SENTADILLA, 3]] }, { agenda: conDias('da1') })]]), HOY);
  const c = T.contar(trabajo.casillas, T.enElMusculo('cuadriceps', zonas));
  assert.deepEqual([c.pide, c.hizo, c.sinSaber, c.deMenos, T.loQueFalta(c)], [3, 0, 3, 0, 0]);
  cierra(c);
  assert.equal(T.deDondeSale(c)[0].texto, 'en que hizo prensa: no se sabe qué músculos trabaja');
  // Contando series enteras, sí las hizo.
  assert.equal(T.contar(trabajo.casillas).hizo, 3);
});

test('una sesión que no estaba prevista suma lo que hizo y no le pide nada', () => {
  const x = sesion('2026-12-22', [[SENTADILLA, tres(60)], [REMO, null]]);
  const trabajo = T.elTrabajo(L.loQueHizo([x]), { plannedDates: [], planVersions: [] }, new Map(), HOY);
  const c = T.contar(trabajo.casillas);
  assert.deepEqual([c.pide, c.hizo, c.deMas, c.deMenos], [0, 3, 3, 0]);
  cierra(c);
});

test('la de hoy sin registrar todavía no falta, y la de una versión que no se leyó se dice', () => {
  const trabajo = T.elTrabajo([], { plannedDates: [prevista('2026-12-20'), prevista(HOY)], planVersions: [VERSION] }, new Map([[PLAN, null]]), HOY);
  assert.equal(trabajo.casillas.length, 0);
  assert.equal(trabajo.sinLeer, 1);
});

test('una sesión sin día puesto se espera una vez por semana', () => {
  const x = sesion('2026-12-16', [[SENTADILLA, tres(60)]], { nombre: 'Día 1' });
  const trabajo = T.elTrabajo(L.loQueHizo([x]), { plannedDates: [], planVersions: [{ ...VERSION, from: '2026-12-07' }] }, new Map([[PLAN, plan({ [x.plannedSession.sessionId]: [[SENTADILLA, 3]] })]]), HOY);
  assert.deepEqual(trabajo.casillas.map((c) => [c.semana, c.paso]).sort(), [[0, 'sin-registro'], [1, 'hecha'], [2, 'sin-registro']]);
  assert.equal(trabajo.semanas.length, 3);
  // Con semanas distintas y sin días, no se sabe cuál tocaba: no se le pide ninguna.
  const enCiclos = T.elTrabajo(L.loQueHizo([x]), { plannedDates: [], planVersions: [VERSION] }, new Map([[PLAN, plan({ a: [[SENTADILLA, 3]], b: [[REMO, 3]] }, { ciclos: true })]]), HOY);
  assert.equal(enCiclos.sinSaberCual, 'el-de-hoy');
  assert.equal(T.contar(enCiclos.casillas).pide, 0);
  assert.equal(T.losDatosDeArriba(enCiclos).sesiones.previstas, null, 'no se compara contra un total que no se sabe');
});

test('si la versión cambió en el medio de la semana, lo que hizo con la anterior sigue siendo de su plan', () => {
  const x = sesion('2026-12-15', [[SENTADILLA, tres(60)]], { nombre: 'Día 1' });
  const suya = x.plannedSession.sessionId;
  const conCambio = { ...VERSION, from: '2026-12-07', to: '2026-12-20' };
  const de = (v) => T.elTrabajo(L.loQueHizo([x]), { plannedDates: [], planVersions: [v] }, new Map([[PLAN, plan({ [suya]: [[SENTADILLA, 3]], otra: [[REMO, 3]] })]]), HOY);
  // Rigió seis de los siete días: esa semana se esperaban las dos, y en la siguiente, ninguna.
  const seis = T.contar(de(conCambio).casillas.filter((c) => c.semana === 1));
  assert.deepEqual([seis.pide, seis.hizo, seis.deMas, seis.sinRegistro], [6, 3, 0, 3]);
  assert.equal(de(conCambio).casillas.some((c) => c.semana === 2), false);
  // Rigió dos: la que hizo cuenta como suya, y la otra no se espera.
  const dos = T.contar(de({ ...conCambio, to: '2026-12-16' }).casillas.filter((c) => c.semana === 1));
  assert.deepEqual([dos.pide, dos.hizo, dos.deMas, dos.sinRegistro], [3, 3, 0, 0]);
});

test('la semana en que cambia la versión es una sola: lo que ya tuvo con una no se le pide de nuevo con la otra', () => {
  const NUEVA = 'otra-version';
  const de = (fecha, nombre, planId = PLAN) => sesion(fecha, [[SENTADILLA, tres(60)]], { nombre, planId });
  const [a, b] = [de('2026-12-21', 'Día 1'), de('2026-12-22', 'Día 2')];
  const ids = [a, b].map((x) => x.plannedSession.sessionId);
  assert.notEqual(ids[0], ids[1]);
  const elPlan = (planId, nombres, agenda = null) => {
    const p = plan(Object.fromEntries(nombres.map((_, i) => [ids[i] ?? `s${i}`, [[SENTADILLA, 3]]])), { agenda });
    return { ...p, planId, blocks: p.blocks.map((f) => ({ ...f, sessions: f.sessions.map((s, i) => ({ ...s, label: nombres[i] })) })) };
  };
  const contada = (hechas, corte, nombres = ['Día 1', 'Día 2'], { fechas = [], agenda = null } = {}) => {
    const lo = L.loQueHizo(hechas);
    const t = T.elTrabajo(lo, { plannedDates: fechas, planVersions: [{ ...VERSION, from: '2026-12-21', to: corte }, { ...VERSION, planVersionId: NUEVA, from: corte }] }, new Map([[PLAN, elPlan(PLAN, ['Día 1', 'Día 2'], agenda)], [NUEVA, elPlan(NUEVA, nombres)]]), HOY);
    const c = T.contar(t.casillas);
    cierra(c);
    return [c.pide, c.hizo, c.deMas, c.sinRegistro];
  };
  // Hizo las dos con la vieja, y la nueva rige desde el miércoles.
  assert.deepEqual(contada([a, b], '2026-12-23'), [6, 6, 0, 0]);
  // Hizo una: falta la otra, una vez.
  assert.deepEqual(contada([b], '2026-12-23'), [6, 3, 0, 3]);
  // La nueva tiene tres: falta la que se sumó.
  assert.deepEqual(contada([a, b], '2026-12-23', ['Día 1', 'Día 2', 'Día 3']), [9, 6, 0, 3]);
  // Con otros nombres, igual ocupan el lugar de dos.
  assert.deepEqual(contada([a, b], '2026-12-23', ['Empuje', 'Tracción']), [6, 6, 0, 0]);
  // Al revés: rigió más la vieja, y las hizo con la nueva.
  assert.deepEqual(contada([de('2026-12-26', 'Día 1', NUEVA), de('2026-12-27', 'Día 2', NUEVA)], '2026-12-26'), [6, 6, 0, 0]);
  // La vieja tenía un día puesto y no hay registro: tampoco se pide otra vez.
  assert.deepEqual(contada([], '2026-12-23', undefined, { agenda: conDias(...ids), fechas: [prevista('2026-12-21', null, ids[0])] }), [6, 0, 0, 6]);
});

test('si alterna dos sesiones sin día, la que repite en la semana va de más; y si un día no pudo y la hizo otro, vale la que hizo', () => {
  const de = (fecha, mas = {}) => sesion(fecha, [[SENTADILLA, mas.noPudo ? null : tres(60)]], { nombre: 'Día 1', ...mas });
  const contada = (xs) => {
    const t = T.elTrabajo(L.loQueHizo(xs), { plannedDates: [], planVersions: [{ ...VERSION, from: '2026-12-21' }] }, new Map([[PLAN, plan({ [xs[0].plannedSession.sessionId]: [[SENTADILLA, 3]] })]]), HOY);
    assert.equal(t.sinDias, 'el-de-hoy');
    return T.contar(t.casillas);
  };
  const repite = contada([de('2026-12-21'), de('2026-12-24')]);
  assert.deepEqual([repite.pide, repite.hizo, repite.deMas], [3, 6, 3]);
  cierra(repite);
  const otroDia = contada([de('2026-12-21'), de('2026-12-24', { noPudo: 'Viaje' })]);
  assert.deepEqual([otroDia.pide, otroDia.hizo, otroDia.noPudo], [3, 3, 0]);
});

test('si las sesiones sin día puesto son de una versión que ya no rige, se dice de cuál', () => {
  const NUEVA = 'otra-version';
  const x = sesion('2026-12-08', [[SENTADILLA, tres(60)]], { nombre: 'Día 1' });
  const suya = x.plannedSession.sessionId;
  const planVersions = [{ ...VERSION, from: '2026-12-07', to: '2026-12-14' }, { ...VERSION, planVersionId: NUEVA, from: '2026-12-14' }];
  const de = (agenda) => T.elTrabajo(L.loQueHizo([x]), { plannedDates: [], planVersions }, new Map([[PLAN, plan({ [suya]: [[SENTADILLA, 3]] })], [NUEVA, { ...plan({ [suya]: [[SENTADILLA, 3]] }, { agenda }), planId: NUEVA }]]), HOY).sinDias;
  assert.equal(de(conDias(suya)), 'uno-anterior');
  assert.equal(de(null), 'el-de-hoy', 'si la de hoy tampoco tiene, se habla de esa');
});

test('de una versión que no se pudo leer, lo que hizo no va de más; lo que falta no se sabe y esas semanas no se comparan', () => {
  const de = (fecha, nombre = 'Día 1') => sesion(fecha, [[SENTADILLA, tres(60)]], { nombre });
  const hechas = [de('2026-12-15'), de('2026-12-17', 'Día 2'), de('2026-12-22'), de('2026-12-24')];
  const trabajo = T.elTrabajo(L.loQueHizo(hechas), { plannedDates: [], planVersions: [{ ...VERSION, from: '2026-12-14' }] }, new Map([[PLAN, null]]), HOY);
  assert.deepEqual([trabajo.versionesSinLeer, [...trabajo.aMedias]], [1, [0, 1]]);
  const c = T.contar(trabajo.casillas);
  // Cuatro hechas y una repetida en la semana: esa sola va de más.
  assert.deepEqual([c.pide, c.hizo, c.deMas], [9, 12, 3]);
  cierra(c);
  const arriba = T.losDatosDeArriba(trabajo);
  assert.deepEqual([arriba.seriesDelPlan, arriba.sesiones], [null, { hechas: 4, previstas: null, deMas: 0 }]);
  // Con fecha puesta: la que la cumplió es la prevista, y la de otro día de esa semana va de más.
  const [cumplio, otra] = [de('2026-12-21'), de('2026-12-23')];
  const conFecha = T.contar(T.elTrabajo(L.loQueHizo([cumplio, otra]), { plannedDates: [prevista('2026-12-21', cumplio, cumplio.plannedSession.sessionId)], planVersions: [VERSION] }, new Map([[PLAN, null]]), HOY).casillas);
  assert.deepEqual([conFecha.pide, conFecha.hizo, conFecha.deMas], [3, 6, 3]);
});

test('arriba, las sesiones hechas son las previstas que hizo; las otras se cuentan aparte', () => {
  const [prevista1, suelta] = [sesion('2026-12-21', [[SENTADILLA, tres(60)]]), sesion('2026-12-23', [[SENTADILLA, tres(60)]], { nombre: 'Suelta' })];
  const trabajo = T.elTrabajo(L.loQueHizo([prevista1, suelta]), { plannedDates: [prevista('2026-12-21', prevista1), prevista('2026-12-24')], planVersions: [VERSION] }, new Map([[PLAN, plan({ da1: [[SENTADILLA, 3]] }, { agenda: conDias('da1') })]]), HOY);
  assert.deepEqual(T.losDatosDeArriba(trabajo).sesiones, { hechas: 1, previstas: 2, deMas: 1 });
});

test('los kilos son carga por repeticiones; lo que no lleva carga no suma, y las libras se pasan', () => {
  const x = sesion('2026-12-22', [[SENTADILLA, [serie(kg(60), 10), serie({ value: 100, unit: 'lb' }, 10)]], [PLANCHA, [serie(null, null, null, { durationSeconds: 40 })]]]);
  const { series } = T.elTrabajo(L.loQueHizo([x]), null, new Map(), HOY);
  assert.equal(Math.round(T.sumar(series, 'kilos')), 1054);
  assert.equal(T.sumar(series, 'series'), 3);
  assert.equal(T.sumar(series, 'repeticiones'), 20);
});

test('cada columna se parte por movimiento, y lo que puso cada ejercicio suma lo mismo', () => {
  const x = sesion('2026-12-22', [[SENTADILLA, tres(60)], [REMO, tres(30)], [PLANCHA, tres(null)]]);
  const { series, semanas } = T.elTrabajo(L.loQueHizo([x]), null, new Map(), HOY);
  const columnas = T.columnasDelTrabajo(series, semanas.length, 'series', new Map([[SENTADILLA, 'SQUAT'], [REMO, 'PULL'], [PLANCHA, null]]));
  assert.deepEqual(columnas[0].partes.filter((p) => p.valor > 0).map((p) => [p.clave, p.valor]), [['rodilla', 3], ['traccion', 3], ['otros', 3]]);
  assert.deepEqual(T.losMovimientos(columnas).map((m) => m.nombre), ['Rodilla', 'Tracción', 'Otros']);
  assert.equal(columnas[0].partes.reduce((n, p) => n + p.valor, 0), columnas[0].total);
  assert.equal(T.loDeCadaEjercicio(series, new Set([0]), 'series').reduce((n, e) => n + e.valor, 0), 9);
  // Sin la clasificación, una columna entera.
  assert.deepEqual(T.columnasDelTrabajo(series, 1, 'series', null)[0].partes.filter((p) => p.valor > 0).length, 1);
});

test('arriba, las últimas cuatro semanas; se comparan con las primeras solo si hay ocho', () => {
  const pocas = T.losDatosDeArriba(T.elTrabajo(L.loQueHizo([sesion('2026-12-01', [[SENTADILLA, tres(60)]]), sesion('2026-12-22', [[SENTADILLA, tres(60)]])]), null, new Map(), HOY));
  assert.equal(pocas.semanas, 4);
  assert.deepEqual(pocas.porSemana.series, { ahora: 1.5, antes: null });
  assert.equal(pocas.sesiones.previstas, null);
  const muchas = T.losDatosDeArriba(T.elTrabajo(L.loQueHizo([sesion('2026-10-06', [[SENTADILLA, tres(50)]]), sesion('2026-12-22', [[SENTADILLA, tres(60, [8, 8, 8], 3)]])]), null, new Map(), HOY));
  assert.deepEqual(muchas.porSemana.kilos, { ahora: 360, antes: 300 });
  assert.deepEqual(muchas.rir, { promedio: 3, series: 3 });
});

test('el esfuerzo va en su fila, en RIR o en RPE, con lo indicado', () => {
  assert.deepEqual(T.filasDelEsfuerzo('RIR').map((f) => f.texto), ['RIR 0', 'RIR 1', 'RIR 2', 'RIR 3', 'RIR 4', 'RIR 5 o más']);
  assert.equal(T.filasDelEsfuerzo('RPE').at(-1).texto, 'RPE 6 o menos');
  assert.deepEqual([T.filaDelEsfuerzo(0, 6), T.filaDelEsfuerzo(1.5, 6), T.filaDelEsfuerzo(9, 6)], [0, 2, 5]);
  const indicado = [['e:a', 2], ['e:a', 2], ['e:b', 1], ['e:b', 3]].map(([clave, rir], semana) => ({ semana, clave, rir }));
  assert.deepEqual(T.esfuerzoIndicado(indicado, null, 6), { de: 1, a: 3 });
  assert.deepEqual(T.esfuerzoIndicado(indicado, 'e:a', 6), { de: 2, a: 2 });
  assert.equal(T.esfuerzoIndicado(indicado, 'e:c', 6), null);
  assert.equal(T.indicadoEnPalabras(indicado, 'RIR'), '1 a 3');
  assert.equal(T.indicadoEnPalabras(indicado, 'RPE'), '7 a 9');
  // Cada uno en su semana: el de una versión vieja no se mezcla con el de las últimas.
  const NUEVA = 'otra-version';
  const conRir = (planId, rir) => ({ ...plan({ da1: [[SENTADILLA, 1, rir]] }, { agenda: conDias('da1') }), planId });
  const x = sesion('2026-12-14', [[SENTADILLA, tres(60)]]);
  const { rirIndicado } = T.elTrabajo(L.loQueHizo([x]), { plannedDates: [prevista('2026-12-14', x), { ...prevista('2026-12-21'), planVersionId: NUEVA }], planVersions: [{ ...VERSION, to: '2026-12-20' }, { ...VERSION, planVersionId: NUEVA, from: '2026-12-20' }] }, new Map([[PLAN, conRir(PLAN, 4)], [NUEVA, conRir(NUEVA, 1)]]), HOY);
  assert.deepEqual(rirIndicado.map((i) => [i.semana, i.rir]), [[0, 4], [1, 1]]);
});

test('los pares traen lo hecho y lo planificado de cada lado, por semana', () => {
  const x = sesion('2026-12-22', [[SENTADILLA, tres(60)], [REMO, tres(30)]]);
  const trabajo = T.elTrabajo(L.loQueHizo([x]), { plannedDates: [prevista('2026-12-22', x)], planVersions: [VERSION] }, new Map([[PLAN, plan({ da1: [[SENTADILLA, 3], [REMO, 3]] }, { agenda: conDias('da1') })]]), HOY);
  const pares = T.comoSeEquilibra(T.porMusculo(trabajo, zonas, new Set([0]), 'series'), 1);
  const empuje = pares.find((p) => p.clave === 'EMPUJE_TRACCION');
  assert.deepEqual(empuje.lados.map((l) => [l.nombre, l.hizo, l.pide]), [['Empuje', 0, 0], ['Tracción', 4.5, 4.5]]);
});

test('un cardio no pide series', () => {
  const [x] = L.loQueHizo([sesion('2026-12-22', [[CAMINATA, '20 minutos']])]);
  assert.equal(x.ejercicios[0].indicado, CAMINATA);
  assert.equal(typeof x.ejercicios[0].indicadas, 'number');
});
