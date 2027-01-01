/**
 * Los registros de Entrenamiento, en la versión nueva: la fila de cada sesión y sus filtros (`ficha/entrenamiento/las-sesiones.ts`), y un
 * día abierto (`ficha/entrenamiento/dia.ts`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMINATA, OTRO_PLAN, PLAN, PRENSA, REMO, SENTADILLA, kg, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const D = await import('@be/domain');
const L = await import('../src/app/nuevo/personas/ficha/entrenamiento/lectura.ts');
const S = await import('../src/app/nuevo/personas/ficha/entrenamiento/las-sesiones.ts');
const Dia = await import('../src/app/nuevo/personas/ficha/entrenamiento/dia.ts');
const { SIN_FILTROS } = await import('../src/app/nuevo/personas/ficha/entrenamiento/direccion.ts');

const U = '\u00a0';
const HOY = '2026-12-25';
/** Un plan con el RIR y la carga de cada serie: `[[p1, p1, p1], [p2…]]`. Las repeticiones van con la sesión, como en la API. */
const plan = (prescripciones, mas = {}) => ({ blocks: [{ sessions: [{ prescriptions: prescripciones.map((sets, i) => ({ prescriptionId: `p${i + 1}`, sets: sets.map((target, k) => ({ setIndex: k + 1, note: null, target, targetOrigin: { rir: 'SET', suggestedLoad: 'SET' } })) })) }], microcycles: [] }], ...mas });
const objetivo = (rir, carga = null) => ({ rir, suggestedLoad: carga });
const DE_8_A_10 = { repeticiones: [{ min: 8, max: 10 }, { min: 8, max: 10 }, { min: 8, max: 10 }] };
const tres = (o) => [o, o, o];
const lista = (ejecuciones, indicado = new Map()) => S.enLaLista({ ejecuciones, sesiones: L.loQueHizo(ejecuciones) }, indicado, 'RIR');
const con = (f) => ({ ...SIN_FILTROS, ...f });
const nota = (text) => ({ noteId: 'n', executionId: 'e', text, recordedAt: '2026-12-02T20:00:00.000Z' });
/** El día de una sola sesión, con lo indicado o sin haberlo leído. */
const delDia = (x, indicado) => {
  const [una] = lista([x], new Map(indicado ? [[PLAN, indicado]] : []));
  return Dia.ejerciciosDelDia(x, una.sesion, una.fila, D.identidadDeVersiones([x]));
};

test('cuántas series registró de las indicadas: una adicional no suma, y una frase no tiene series que contar', () => {
  const cuantas = (...e) => S.cuantasDeCuantas(lista([sesion('2026-12-02', e)])[0]);
  const s = serie(kg(50), 8);
  assert.equal(cuantas([SENTADILLA, [s, s, s]], [REMO, [s, s]]), '5 de 6 series');
  assert.equal(cuantas([SENTADILLA, [s, s, s, s]]), '3 de 3 series');
  assert.equal(cuantas([SENTADILLA, [s, s, s]], [CAMINATA, '15 minutos']), '3 de 3 series');
  assert.equal(S.cuantasDeCuantas(lista([sesion('2026-12-02', [[SENTADILLA, null]], { noPudo: 'Un viaje.' })])[0]), null);
  // Un cardio que no registró: el plan lo guarda como una serie, y no lo es.
  const conCardio = sesion('2026-12-02', [[SENTADILLA, [s, s, s]], [CAMINATA, null]]);
  conCardio.plannedSession.prescriptions[1] = { ...conCardio.plannedSession.prescriptions[1], sets: [{ setIndex: 1, repetitions: null, note: null }], professionalParameters: [{ label: 'Duración', value: 15, unit: 'min' }] };
  assert.ok(D.cardioDe(conCardio.plannedSession.prescriptions[1]));
  assert.equal(S.cuantasDeCuantas(lista([conCardio])[0]), '3 de 3 series');
});

test('lo que hizo en cada ejercicio, en su lugar de la fila; si no la hizo, no dice que falte', () => {
  const [x] = L.loQueHizo([sesion('2026-12-02', [[SENTADILLA, [serie(kg(67.5), 10), serie(kg(67.5), 9)]], [REMO, null], [CAMINATA, '15 minutos']])]);
  assert.deepEqual(x.ejercicios.map((e) => S.loQueDice(e, true)), [{ texto: `67,5${U}kg ×${U}10, 9`, falta: false }, { texto: 'sin registrar', falta: true }, { texto: '15 minutos', falta: false }]);
  assert.equal(S.loQueDice(x.ejercicios[1], false), null);
});

test('el nombre corto, salvo que dos queden iguales', () => {
  const de = (...nombres) => [...S.nombresCortos(nombres.map((nombre, i) => ({ clave: `${i}`, nombre }))).values()];
  assert.deepEqual(de('Sentadilla trasera con barra', 'Remo sentado en polea baja', 'Plancha'), ['Sentadilla trasera', 'Remo sentado', 'Plancha']);
  assert.deepEqual(de('Press de banca con barra', 'Press de banca con mancuernas'), ['Press de banca con barra', 'Press de banca con mancuernas']);
});

test('los filtros: fechas con sus bordes, versión, ejercicio y lo que escribió', () => {
  const s = [serie(kg(50), 8)];
  const todas = lista([
    sesion('2026-12-01', [[SENTADILLA, s]]),
    sesion('2026-12-03', [[SENTADILLA, s], [REMO, null]], { planId: OTRO_PLAN }),
    sesion('2026-12-05', [[REMO, null]], { noPudo: 'Un viaje.' }),
  ]);
  const dias = (f, notas = null) => S.lasQuePasan(todas, con(f), notas).map((x) => x.sesion.fecha.slice(-2));
  assert.deepEqual(dias({}), ['05', '03', '01']);
  assert.deepEqual(dias({ desde: '2026-12-01', hasta: '2026-12-03' }), ['03', '01']);
  assert.deepEqual(dias({ version: OTRO_PLAN }), ['03']);
  assert.deepEqual(dias({ con: `e:${REMO}` }), ['05'], 'el que no registró no lo hizo; en la que no pudo, es el que le tocaba');
  assert.deepEqual(dias({ que: 'no-pudo' }), ['05']);
  assert.deepEqual(dias({ que: 'sin-registrar' }), ['03', '01']);
  assert.deepEqual(dias({ que: 'nota' }, new Map([[todas[1].sesion.id, [nota('Bien.')]]])), ['03']);
  assert.deepEqual(dias({ que: 'nota' }), [], 'sin haberlas leído, ninguna se da por escrita');
});

test('distinto de lo indicado: por repeticiones o esfuerzo, no por la carga; y si no se leyó, se dice', () => {
  const p = plan([tres(objetivo(2, kg(40)))]);
  const de = (series) => [sesion('2026-12-02', [[SENTADILLA, series]], DE_8_A_10)];
  const distintas = (series, indicado) => S.lasQuePasan(lista(de(series), new Map(indicado)), con({ que: 'diferencias' }), null).length;
  assert.equal(distintas(tres(serie(kg(60), 9, 2)), [[PLAN, p]]), 0, 'más carga que la sugerida');
  assert.equal(distintas([serie(kg(40), 12, 2)], [[PLAN, p]]), 1);
  assert.equal(distintas([serie(kg(40), 9, 0)], [[PLAN, p]]), 1);
  const sinLeer = lista(de([serie(kg(40), 12, 2)]), new Map([[PLAN, null]]));
  assert.equal(S.deCuantasNoSeSabe(sinLeer, con({ que: 'diferencias' })), 1);
  assert.equal(S.deCuantasNoSeSabe(sinLeer, con({})), 0);
});

test('los filtros puestos se dicen y se sacan de a uno', () => {
  const lo = { ejercicios: [{ clave: `e:${REMO}`, exerciseId: REMO, nombre: 'Remo' }], numeroDe: new Map([[PLAN, 3]]) };
  const f = con({ desde: '2026-11-03', hasta: '2026-11-20', con: `e:${REMO}`, que: 'nota', version: PLAN });
  const puestos = S.losPuestos(f, lo, HOY);
  assert.deepEqual(puestos.map((p) => p.clave), ['fechas', 'con', 'que', 'version']);
  assert.match(puestos[0].texto, /^Del 3\s.* al 20\s/);
  assert.equal(puestos[3].texto, 'Versión 3 del plan');
  assert.deepEqual(puestos[0].sin, { ...f, desde: null, hasta: null });
  assert.deepEqual(puestos[1].sin, { ...f, con: null });
  assert.deepEqual(S.losPuestos(SIN_FILTROS, lo, HOY), []);
  assert.equal(S.losPuestos(con({ con: 'e:otro' }), lo, HOY)[0].texto, 'Un ejercicio que no está en estas sesiones');
  assert.deepEqual([S.fechasAlReves({ desde: '2026-12-02', hasta: '2026-12-01' }), S.fechasAlReves({ desde: '2026-12-02', hasta: '2026-12-02' })], [true, false]);
});

test('las últimas cuatro semanas incluyen hoy y el día 28 para atrás', () => {
  const s = [[SENTADILLA, [serie(kg(50), 8)]]];
  const de = (...x) => S.lasUltimasSemanas(L.loQueHizo(x), HOY);
  assert.deepEqual(de(sesion(HOY, s), sesion('2026-11-28', s), sesion('2026-11-27', s), sesion('2026-12-10', s, { noPudo: 'Un viaje.' })), { hechas: 2, noPudo: 1, ultima: HOY });
  assert.deepEqual(de(), { hechas: 0, noPudo: 0, ultima: null });
  assert.deepEqual([S.cuantasVeces(1), S.cuantasVeces(3)], ['una vez', 'tres veces']);
});

test('lo indicado: junto si las series son iguales, y por separado si no', () => {
  const x = sesion('2026-12-02', [[SENTADILLA, tres(serie(kg(40), 9, 2))]], DE_8_A_10);
  const conTope = sesion('2026-12-02', [[SENTADILLA, tres(serie(kg(40), 9, 2))]], { repeticiones: [{ value: 5 }, { min: 8, max: 10 }, { min: 8, max: 10 }] });
  assert.equal(delDia(x, plan([tres(objetivo(2))]))[0].indicado, 'Indicado: 3 series de 8 a 10, RIR 2.');
  const [top] = delDia(conTope, plan([[objetivo(1, kg(60)), objetivo(2), objetivo(2)]]));
  assert.equal(top.indicado, `Indicado: serie 1, 60${U}kg, 5 rep., RIR 1; series 2 y 3, 8–10 rep., RIR 2.`);
  assert.equal(delDia(x, null)[0].indicado, 'Indicado: 3 series de 8 a 10.', 'lo que quedó guardado con la sesión');
});

test('dónde se apartó, serie por serie; lo que coincide no se dice', () => {
  const p = plan([tres(objetivo(2))]);
  const de = (...series) => Dia.enQueSeAparto(delDia(sesion('2026-12-02', [[SENTADILLA, series]], DE_8_A_10), p)[0].comparado);
  assert.deepEqual(de(...tres(serie(kg(40), 9, 2))), []);
  assert.deepEqual(de(serie(kg(40), 12, 2), serie(kg(40), 9, 2), serie(kg(40), 7, 1)), ['Serie 1: repeticiones por encima.', 'Serie 3: repeticiones por debajo, RIR por debajo.']);
  assert.deepEqual(de(serie(kg(40), 12, 2), serie(kg(40), 12, 2), serie(kg(40), 9, 2)), ['Series 1 y 2: repeticiones por encima.']);
});

test('las aclaraciones: las que faltan, las de más y las corregidas', () => {
  const s = serie(kg(40), 9, 2);
  const de = (x) => Dia.lasAclaraciones(delDia(x, plan([tres(objetivo(2))]))[0].comparado);
  assert.deepEqual(de(sesion('2026-12-02', [[SENTADILLA, [s, s]]], DE_8_A_10)), ['Serie 3: sin registrar.']);
  assert.deepEqual(de(sesion('2026-12-02', [[SENTADILLA, [s, s, s, s]]], DE_8_A_10)), ['Serie 4: no estaba indicada.']);
  assert.deepEqual(de(sesion('2026-12-02', [[SENTADILLA, [s, s, s]]], { correccion: { motivo: 'Eran 50.', ejercicios: [[SENTADILLA, [s, s, serie(kg(50), 9, 2)]]] } })), ['Serie 3: corregida después.']);
  assert.deepEqual(de(sesion('2026-12-02', [[SENTADILLA, null], [REMO, [s]]])), [], 'si no registró ninguna, se dice una vez, aparte');
});

test('un día con otro ejercicio: lo comparado es el que hizo, y no se pierde ninguno', () => {
  const dia = delDia(sesion('2026-12-02', [[SENTADILLA, { otro: PRENSA, series: [serie(kg(100), 10)] }], [REMO, null], [CAMINATA, '15 minutos']]), null);
  assert.deepEqual(dia.map((e) => e.hecho.nombre), ['Prensa', 'Remo sentado en polea baja', 'Caminata']);
  assert.equal(dia[0].comparado.enLugarDe, 'Sentadilla trasera con barra');
});

test('las aproximaciones van aparte y no se numeran', () => {
  const [e] = delDia(sesion('2026-12-02', [[SENTADILLA, [serie(kg(20), 10, null, { setKind: 'WARM_UP' }), serie(kg(40), 9, 2)]]]), null);
  assert.deepEqual([e.aproximaciones.map((s) => s.load.value), e.hecho.series.map((s) => s.carga.value)], [[20], [40]]);
});

test('cuánto duró: con sus pausas; sin reloj no dice nada, y sin cierre lo dice', () => {
  const t = (state, ms, pausas = 0, quality = 'MEASURED') => ({ state, session: { elapsed: { ms, quality }, pauses: { ms: pausas, quality }, withoutPauses: { ms, quality } } });
  assert.equal(Dia.cuantoDuro(t('FINISHED', 3_130_000, 240_000)), 'Duró 52:10, con 04:00 de pausas');
  assert.equal(Dia.cuantoDuro(t('FINISHED', 3_130_000)), 'Duró 52:10');
  assert.equal(Dia.cuantoDuro(t('NOT_STARTED', null)), null);
  assert.match(Dia.cuantoDuro(t('LEFT_INCOMPLETE', null, 0, 'INCOMPLETE')), /no se sabe cuánto duró/);
});
