/**
 * Un ejercicio abierto (`entrenamiento/ejercicio.ts`): qué serie se toma como la más pesada, con qué se compara la última, lo que dice el
 * dibujo del año y qué se compara cuando repite una carga.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { kg, NOMBRE, PERSONA, PLAN, PLANCHA, REMO, SENTADILLA, CAMINATA, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const L = await import('../src/app/nuevo/personas/ficha/entrenamiento/lectura.ts');
const E = await import('../src/app/nuevo/personas/ficha/entrenamiento/ejercicio.ts');

const HOY = '2026-12-25';
const U = '\u00a0';
const DE_8_A_10 = { repeticiones: [{ min: 8, max: 10 }, { min: 8, max: 10 }, { min: 8, max: 10 }] };
const objetivo = (rir) => ({ rir, suggestedLoad: null });
const plan = (prescripciones) => ({ blocks: [{ sessions: [{ prescriptions: prescripciones.map((sets, i) => ({ prescriptionId: `p${i + 1}`, sets: sets.map((target, k) => ({ setIndex: k + 1, note: null, target, targetOrigin: { rir: 'SET', suggestedLoad: 'SET' } })) })) }], microcycles: [] }] });
const conPlan = new Map([[PLAN, plan([[objetivo(2), objetivo(2), objetivo(1)]])]]);
const claveDe = (id) => `e:${id}`;
const veces = (ejecuciones, id = SENTADILLA, indicado = new Map()) => E.lasVeces({ ejecuciones, sesiones: L.loQueHizo(ejecuciones), notacion: 'RIR' }, claveDe(id), indicado);

test('la más pesada es la de más carga y, a igual carga, la de más repeticiones; si empatan, la más nueva', () => {
  const v = veces([
    sesion('2026-10-05', [[SENTADILLA, [serie(kg(60), 12), serie(kg(70), 6)]]]),
    sesion('2026-11-02', [[SENTADILLA, [serie(kg(70), 8, 1), serie(kg(65), 15)]]]),
    sesion('2026-12-07', [[SENTADILLA, [serie(kg(70), 8, 2), serie(kg(60), 10, 2)]]]),
  ]);
  const mejor = E.laMejor(v, 'kg');
  assert.equal(E.comoSerie(mejor.serie), `70${U}kg × 8`);
  assert.equal(mejor.fecha, '2026-12-07');
});

test('cómo terminó es la última serie de la última sesión con series, contra lo que se le pedía a esa misma serie', () => {
  const v = veces([sesion('2026-12-07', [[SENTADILLA, [serie(kg(70), 10, 2), serie(kg(70), 9, 2), serie(kg(70), 7, 0)]]], DE_8_A_10), sesion('2026-12-14', [[SENTADILLA, 'La hice liviana']])], SENTADILLA, conPlan);
  const final = E.comoTermino(v);
  assert.equal(final.fecha, '2026-12-07');
  assert.equal(final.serie.numero, 3);
  assert.equal(E.enPalabrasLoPedido(final.serie.pedido, 'RIR'), '8 a 10 repeticiones, RIR 1');
  assert.equal(E.enPalabrasLoPedido(final.serie.pedido, 'RPE'), '8 a 10 repeticiones, RPE 9');
  assert.deepEqual(E.loUltimoQueEscribio(v), { texto: 'La hice liviana', fecha: '2026-12-14' });
});

test('si hizo este en lugar de otro, no se compara con lo que se pedía del otro', () => {
  const ejecuciones = [sesion('2026-12-01', [[REMO, [serie(kg(40), 10)]]], DE_8_A_10), sesion('2026-12-07', [[SENTADILLA, { otro: REMO, series: [serie(kg(40), 12, 2)] }]], DE_8_A_10)];
  const [ultima] = veces(ejecuciones, REMO, conPlan);
  assert.equal(ultima.sesion.fecha, '2026-12-07');
  assert.equal(ultima.partes[0].series[0].pedido, null);
  assert.equal(ultima.partes[0].del.hecho.enLugarDe, NOMBRE[SENTADILLA]);
});

test('una sesión que no pudo hacer, o donde no anotó nada de ese ejercicio, no es una vez que lo hizo', () => {
  const v = veces([sesion('2026-12-01', [[SENTADILLA, [serie(kg(60), 10)]]]), sesion('2026-12-03', [[SENTADILLA, null], [REMO, [serie(kg(40), 10)]]]), sesion('2026-12-05', [[SENTADILLA, null]], { noPudo: 'Viajaba' })]);
  assert.deepEqual(v.map((x) => x.sesion.fecha), ['2026-12-01']);
});

test('se ofrece mirar solo lo que tiene datos', () => {
  const mirar = (series, id, conFuerza = false) => {
    const v = veces([sesion('2026-12-01', [[id, series]])], id);
    return E.loQueSePuedeMirar(v, E.conQueSeMide(v), conFuerza);
  };
  assert.deepEqual(mirar([serie(kg(60), 10, 2)], SENTADILLA, true), ['carga', 'repeticiones', 'esfuerzo', 'fuerza']);
  assert.deepEqual(mirar([serie(kg(60), 10)], SENTADILLA), ['carga', 'repeticiones']);
  assert.deepEqual(mirar([serie(null, null, null, { durationSeconds: 35 })], PLANCHA), ['tiempo']);
  assert.deepEqual(mirar('Caminé media hora', CAMINATA), []);
});

test('el dibujo de la carga toma una serie por sesión, de la más vieja a la más nueva, y dice lo mismo que se ve', () => {
  const v = veces([sesion('2026-11-02', [[SENTADILLA, [serie(kg(60), 10, 2), serie(kg(65), 8, 1)]]]), sesion('2026-12-07', [[SENTADILLA, [serie(kg(70), 8)]]])]);
  const { dibujo, lugares, dice } = E.laCargaDelAnio(v, 'kg', 'RIR', HOY);
  assert.deepEqual(dibujo, { forma: 'linea', unidad: 'kg', puntos: [{ dia: '2026-11-02', valor: 65 }, { dia: '2026-12-07', valor: 70 }] });
  assert.equal(lugares[0].dice, `Lun 2 nov: 65${U}kg × 8, RIR 1.`);
  assert.equal(dice, `La más pesada de cada sesión: 65${U}kg el 2 nov, 70${U}kg el 7 dic.`);
});

test('las repeticiones y el esfuerzo van serie por serie contra lo indicado de cada una', () => {
  const v = veces([sesion('2026-12-07', [[SENTADILLA, [serie(kg(70), 10, 2), serie(kg(70), 9, 2), serie(kg(70), 7, 0)]]], DE_8_A_10)], SENTADILLA, conPlan);
  const reps = E.porSerieEnElAnio(v, 'repeticiones', 'RIR', HOY);
  assert.deepEqual(reps.dibujo.puntos[2], { dia: '2026-12-07', valor: 7, numero: 3, indicado: { min: 8, max: 10 } });
  assert.equal(reps.lugares[0].dice, 'Lun 7 dic: 10, 9 y 7 repeticiones (indicado: 8 a 10).');
  assert.match(reps.dice, /La franja es lo indicado/);
  // El indicado cambia de una serie a otra: no se dice uno solo.
  assert.equal(E.porSerieEnElAnio(v, 'esfuerzo', 'RIR', HOY).lugares[0].dice, 'Lun 7 dic: RIR 2, 2 y 0.');
  // En RPE se dibuja en su escala.
  const rpe = E.porSerieEnElAnio(v, 'esfuerzo', 'RPE', HOY);
  assert.deepEqual(rpe.dibujo.puntos.map((p) => [p.valor, p.indicado.min]), [[8, 8], [8, 8], [10, 9]]);
  // Sin lo indicado, no se habla de una franja.
  assert.equal(E.porSerieEnElAnio(veces([sesion('2026-12-07', [[SENTADILLA, [serie(kg(70), 10, 2)]]])]), 'esfuerzo', 'RIR', HOY).dice, 'Cada círculo es una serie.');
});

test('a igual carga: solo las que usó en más de una sesión, sin mezclar kilos con libras, de la usada hace menos a la que más', () => {
  const lb = (value) => ({ value, unit: 'lb' });
  const v = veces([
    sesion('2026-10-05', [[SENTADILLA, [serie(kg(60), 10, 2), serie(kg(60), 9, 1)]]]),
    sesion('2026-10-12', [[SENTADILLA, [serie(kg(65), 8), serie(lb(60), 12)]]]),
    sesion('2026-11-02', [[SENTADILLA, [serie(kg(60), 12, 2), serie(kg(65), 9), serie(kg(60), 11, 2)]]]),
    sesion('2026-12-07', [[SENTADILLA, [serie(kg(60), 13, 2), serie(kg(80), 3)]]]),
  ]);
  const cargas = E.conCadaCarga(v, 'RIR');
  assert.deepEqual(cargas.map((c) => [c.carga, c.sesiones]), [[`60${U}kg`, 3], [`65${U}kg`, 2]]);
  assert.deepEqual(cargas[0].primera, { fecha: '2026-10-05', cadaSerie: '10, 9', esfuerzo: 'RIR 2, 1' });
  assert.deepEqual(cargas[0].ultima, { fecha: '2026-12-07', cadaSerie: '13', esfuerzo: 'RIR 2' });
  assert.equal(cargas[1].primera.esfuerzo, null);
});

test('por tiempo y con carga: a igual carga gana la más larga, el tiempo se puede mirar en el año y se dice en cada serie', () => {
  const tiempo = (load, durationSeconds, rir = null) => serie(load, null, rir, { durationSeconds });
  const v = veces([sesion('2026-11-02', [[PLANCHA, [tiempo(kg(20), 30), tiempo(kg(20), null)]]]), sesion('2026-12-07', [[PLANCHA, [tiempo(kg(20), 60), tiempo(kg(20), 45)]]])], PLANCHA);
  assert.equal(E.conQueSeMide(v), 'kg');
  assert.equal(E.laMejor(v, 'kg').serie.segundos, 60);
  assert.deepEqual(E.loQueSePuedeMirar(v, 'kg', false), ['carga', 'tiempo']);
  assert.deepEqual(E.laCargaDelAnio(v, 's', 'RIR', HOY).dibujo, { forma: 'linea', unidad: null, puntos: [{ dia: '2026-11-02', valor: 30 }, { dia: '2026-12-07', valor: 60 }] });
  const [una] = E.conCadaCarga(v, 'RIR');
  assert.equal(una.primera.cadaSerie, '30 s, sin anotar'.replace('30 s', E.comoSerie({ carga: null, repeticiones: null, segundos: 30 })));
  assert.doesNotMatch(una.ultima.cadaSerie, /sin anotar/);
});

test('la fuerza se dice como estimación, con la serie de la que sale', () => {
  const punto = (date, value, load, source = 'EXECUTION') => ({ pointId: date, date, source, origin: { type: 'TRAINING_EXECUTION', id: 'x', prescriptionId: 'p1', setIndex: 1 }, writtenBy: { identityId: PERSONA }, estimate: { load: { value: load, unit: 'kg' }, completedRepetitions: 5, rir: 2, equivalentRepetitions: 7, band: 'CORE', value } });
  const { dibujo, lugares, dice } = E.laFuerzaDelAnio([punto('2026-12-07', 98.7, 80, 'OBSERVED'), punto('2026-11-02', 86.3, 70)], 'RIR', HOY);
  assert.deepEqual(dibujo.puntos.map((p) => p.dia), ['2026-11-02', '2026-12-07']);
  assert.match(lugares[0].dice, /^Lun 2 nov: ≈ .+, estimación con 70\u00a0kg × 5, RIR 2\.$/);
  assert.match(lugares[1].dice, /de una serie observada\.$/);
  assert.match(dice, /es una estimación/);
});

test('para la revisión: los últimos 92 días, si en ellos anotó alguna serie', () => {
  assert.deepEqual(E.elTramoParaLaRevision(veces([sesion('2026-12-07', [[SENTADILLA, [serie(kg(70), 8)]]])]), HOY), { start: '2026-09-25', end: HOY });
  assert.equal(E.elTramoParaLaRevision(veces([sesion('2026-08-07', [[SENTADILLA, [serie(kg(70), 8)]]])]), HOY), null);
  assert.equal(E.elTramoParaLaRevision(veces([sesion('2026-12-07', [[SENTADILLA, 'Liviana']])]), HOY), null);
});
