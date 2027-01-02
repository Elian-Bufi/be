import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  alturaDelLatido, compararDias, cruza, electro, enMinutos, esMuyAlta, franjaDelSensor, glucosaDelDedo, LOS_QUE_CRUZAN, losQueCruzan, sumarDias, tandasDePresion, tiempoDelSensor, unDiaPromedio,
  type Cuenta, type LecturaDelSensor, type PermisoDeCruce, type TomaDelDedo, type TomaEnCasa,
} from './index';

function bien<T>(c: Cuenta<T>) {
  assert.ok(c.ok, c.ok ? '' : c.motivo);
  return c;
}
const falta = (c: Cuenta<unknown>): string => {
  assert.equal(c.ok, false);
  return c.ok ? '' : c.motivo;
};
const dedo = (valor: number, momento: TomaDelDedo['momento'] = 'antes-de-comer'): TomaDelDedo => ({ fecha: '2026-12-01', hora: '07:30', valor, momento });
/** `dias` días enteros, una lectura cada 15 minutos. */
const sensor = (dias: number, valor: (dia: number, minuto: number) => number): readonly LecturaDelSensor[] =>
  Array.from({ length: dias }, (_, d) => Array.from({ length: 96 }, (__, i) => ({ fecha: sumarDias('2026-12-01', d)!, minuto: i * 15, valor: valor(d, i * 15) }))).flat();

test('una hora que no existe no es una hora', () => {
  assert.deepEqual(['00:00', '07:30', '23:59', '24:00', '7:30', '12:60', ''].map(enMinutos), [0, 450, 1439, null, null, null, null]);
});

// ─── Por dedo ───
test('por dedo: los bordes de la guía, en las dos columnas', () => {
  const en = (v: number, meta: 'general' | 'vulnerable', m: TomaDelDedo['momento'] = 'antes-de-comer') => {
    const c = bien(glucosaDelDedo([dedo(v, m)], meta));
    return m === 'antes-de-comer' ? c.antes.enMeta : c.despues.enMeta;
  };
  assert.deepEqual([89, 90, 130, 131].map((v) => en(v, 'general')), [0, 1, 1, 0]);
  assert.deepEqual([70, 71, 149, 150].map((v) => en(v, 'vulnerable')), [0, 1, 1, 0]);
  assert.deepEqual([70, 179, 180].map((v) => en(v, 'general', 'dos-horas-despues')), [0, 1, 0]);
  assert.deepEqual([209, 210].map((v) => en(v, 'vulnerable', 'dos-horas-despues')), [1, 0]);
});
test('por dedo: 70 justo ya es baja, se haya tomado cuando se haya tomado', () => {
  assert.deepEqual(bien(glucosaDelDedo([dedo(70), dedo(71), dedo(66, 'otro')], null)).bajas.map((t) => t.valor), [70, 66]);
});
test('por dedo: sin meta elegida no dice cuántas entran, y no elige una', () => {
  const c = bien(glucosaDelDedo([dedo(100), dedo(120), dedo(140)], null));
  assert.deepEqual(c.antes, { cuantas: 3, mitad: 120, enMeta: null });
  assert.deepEqual(c.despues, { cuantas: 0, mitad: null, enMeta: null });
});
test('por dedo: lo que el aparato no puede dar no entra', () => {
  assert.match(falta(glucosaDelDedo([], 'general')), /ninguna/);
  assert.match(falta(glucosaDelDedo([dedo(5)], 'general')), /acepta de 20 a 600/);
  assert.match(falta(glucosaDelDedo([{ ...dedo(100), hora: '25:00' }], 'general')), /sin hora/);
  assert.match(falta(glucosaDelDedo([{ ...dedo(100), fecha: '2026-02-30' }], 'general')), /sin fecha/);
});

// ─── Por sensor ───
test('sensor: cada borde cae de un solo lado', () => {
  assert.deepEqual([53, 54, 69, 70, 180, 181, 250, 251].map(franjaDelSensor), ['muy-baja', 'baja', 'baja', 'en-rango', 'en-rango', 'alta', 'alta', 'muy-alta']);
});
test('sensor: las cinco partes suman cien y el promedio y la variación dan lo de la cuenta a mano', () => {
  // De cada cuatro lecturas: 60, 100, 100 y 200.
  const c = bien(tiempoDelSensor(sensor(14, (_, m) => [60, 100, 100, 200][(m / 15) % 4]!), 15, 'general'));
  assert.deepEqual(c.partes, { 'muy-baja': 0, baja: 25, 'en-rango': 50, alta: 25, 'muy-alta': 0 });
  assert.deepEqual([c.promedio, c.varia, c.datos, c.desde, c.hasta], [115, 45, 100, '2026-12-01', '2026-12-14']);
  assert.deepEqual(c.metas!.map((m) => [m.que, m.llega]), [['en-rango', false], ['debajo-de-70', false], ['debajo-de-54', true], ['arriba-de-180', false], ['arriba-de-250', true]]);
});
test('sensor: con menos de 70 de cada cien no hay porcentaje, y con 70 sí', () => {
  const todo = sensor(14, () => 120);
  const justo = Math.ceil(todo.length * 0.7);
  assert.ok(tiempoDelSensor(todo.slice(-justo), 15, null).ok);
  assert.match(falta(tiempoDelSensor(todo.slice(-justo + 1), 15, null)), /69 por ciento/);
  assert.match(falta(tiempoDelSensor([], 15, null)), /ninguna/);
});
test('sensor: una lectura repetida se cuenta una vez, y lo de antes de los 14 días no entra', () => {
  const todo = sensor(14, () => 120);
  assert.equal(bien(tiempoDelSensor([...todo, ...todo], 15, null)).datos, 100);
  const c = bien(tiempoDelSensor(sensor(20, (d) => (d < 6 ? 300 : 120)), 15, null));
  assert.equal(c.partes['en-rango'], 100);
});
test('sensor: la meta se mira sin redondear, y la de las personas mayores es otra', () => {
  const todo = sensor(14, () => 120).map((l, i) => (i < 403 ? { ...l, valor: 200 } : l));
  const c = bien(tiempoDelSensor(todo, 15, 'general'));
  assert.equal(c.partes['en-rango'], 70);
  assert.equal(c.metas![0]!.llega, true);
  const menos = bien(tiempoDelSensor(todo.map((l, i) => (i === 403 ? { ...l, valor: 200 } : l)), 15, 'general'));
  assert.deepEqual([menos.partes['en-rango'], menos.metas![0]!.llega], [69.9, false]);
  assert.deepEqual(bien(tiempoDelSensor(todo, 15, 'mayor')).metas!.map((m) => [m.que, m.de]), [['en-rango', 50], ['debajo-de-70', 1], ['arriba-de-250', 10]]);
  assert.equal(bien(tiempoDelSensor(todo, 15, null)).metas, null);
});
test('sensor: un «bajo» sin número cuenta como muy bajo; si no se sabe en qué franja cae, no se calcula', () => {
  const con = (l: Partial<LecturaDelSensor>) => tiempoDelSensor(sensor(14, () => 120).map((x, i) => (i ? x : { ...x, ...l })), 15, null);
  assert.equal(bien(con({ valor: 40, limite: '<' })).partes['muy-baja'], 0.1);
  assert.match(falta(con({ valor: 80, limite: '<' })), /no se sabe en qué franja/);
  assert.match(falta(con({ valor: 200, limite: '>' })), /no se sabe en qué franja/);
  assert.match(falta(con({ minuto: 1440 })), /sin hora/);
});
test('el día promedio: la mitad del medio, y un hueco donde hay pocos días', () => {
  const dia = unDiaPromedio(sensor(9, (d) => 100 + d * 10).filter((l) => !(l.minuto < 60 && l.fecha > '2026-12-04')));
  assert.equal(dia.length, 48);
  assert.deepEqual([dia[0], dia[1]], [null, null]);
  assert.deepEqual(dia[2], { minuto: 60, dias: 9, p5: 100, p25: 120, p50: 140, p75: 160, p95: 180 });
});
test('comparar días: hacen falta cuatro de cada lado, y una fecha sin lecturas no suma', () => {
  const l = sensor(8, (d) => (d < 4 ? 120 : 160));
  const los = (n: number) => Array.from({ length: n }, (_, i) => sumarDias('2026-12-01', i)!);
  const c = bien(compararDias(l, [...los(4), '2030-01-01']));
  assert.deepEqual([c.diasCon, c.diasSin, c.con[10]!.p50, c.sin[10]!.p50], [4, 4, 120, 160]);
  assert.match(c.noDice, /Que coincida no quiere decir/);
  assert.match(falta(compararDias(l, [...los(3), '2030-01-01'])), /Hay 3 y 5/);
});

// ─── Presión ───
test('la presión en casa se corta en tandas: con más de tres días sin medir empieza otra', () => {
  const t = (fecha: string, alta = 130): TomaEnCasa => ({ fecha, alta, baja: 80, momento: 'manana' });
  const van = tandasDePresion([t('2026-12-09'), t('2026-12-01'), t('2026-12-02'), t('2026-12-05', 140)]);
  assert.deepEqual(van.map((x) => [x.desde, x.hasta, x.tomas.length, x.cuenta.ok]), [['2026-12-01', '2026-12-05', 3, true], ['2026-12-09', '2026-12-09', 1, false]]);
  assert.deepEqual(tandasDePresion([]), []);
});
test('muy alta es más de 180 o más de 120: justo ahí no llega', () => {
  assert.deepEqual([[180, 120], [181, 90], [150, 121]].map(([alta, baja]) => esMuyAlta({ alta: alta!, baja: baja! })), [false, true, true]);
});

// ─── Electrocardiograma ───
const NORMAL = { latidos: 72, pr: 160, qrs: 90, qt: 390 };
test('electro: los tramos cubren el latido entero, sin huecos y con las medidas del informe', () => {
  const e = bien(electro(NORMAL));
  assert.equal(Math.round(e.duraUnLatido), 833);
  e.tramos.forEach((t, i) => assert.equal(t.desde, i ? e.tramos[i - 1]!.hasta : 0, t.parte));
  assert.equal(e.tramos.at(-1)!.hasta, e.duraUnLatido);
  const de = (p: string) => e.tramos.find((t) => t.parte === p)!;
  assert.deepEqual([de('qrs').desde, de('qrs').hasta - de('qrs').desde, de('t').hasta - de('qrs').desde], [160, 90, 390]);
});
test('electro: dónde cae cada medida, con la franja en que las fuentes no coinciden', () => {
  const l = (m: Partial<typeof NORMAL>) => bien(electro({ ...NORMAL, ...m })).lugares;
  assert.deepEqual(l({}), { latidos: 'dentro', pr: 'dentro', qrs: 'dentro' });
  assert.deepEqual([99, 100, 119, 120, 200, 201].map((pr) => l({ pr }).pr), ['por-debajo', 'segun-la-fuente', 'segun-la-fuente', 'dentro', 'dentro', 'por-encima']);
  assert.deepEqual([100, 101, 119, 120].map((qrs) => l({ qrs }).qrs), ['dentro', 'segun-la-fuente', 'segun-la-fuente', 'por-encima']);
  assert.deepEqual([59, 60, 90, 91, 100, 101].map((latidos) => l({ latidos }).latidos), ['por-debajo', 'dentro', 'dentro', 'segun-la-fuente', 'segun-la-fuente', 'por-encima']);
});
test('electro: unas medidas que no entran en un latido no se dibujan', () => {
  assert.match(falta(electro({ ...NORMAL, latidos: 150 })), /no entran en un mismo latido/);
  assert.match(falta(electro({ ...NORMAL, qt: NaN })), /falta el número/);
});
test('electro: el dibujo es plano en las pausas y su punta está adentro del QRS', () => {
  const { tramos, duraUnLatido } = bien(electro(NORMAL));
  const medio = (p: string) => { const t = tramos.find((x) => x.parte === p)!; return alturaDelLatido(tramos, (t.desde + t.hasta) / 2); };
  assert.deepEqual(['pausa', 'meseta', 'descanso'].map(medio), [0, 0, 0]);
  assert.ok(medio('p') > 0.1 && medio('t') > medio('p'));
  const alturas = Array.from({ length: Math.round(duraUnLatido) }, (_, ms) => alturaDelLatido(tramos, ms));
  const punta = alturas.indexOf(Math.max(...alturas));
  assert.ok(punta > 160 && punta < 250 && Math.max(...alturas) <= 1);
});

// ─── El puente ───
const SI: PermisoDeCruce = { dato: 'presion', desde: '2026-11-01', hasta: null, retirado: null };
test('el puente: sin permiso no cruza nada, y el permiso de un dato no abre otro', () => {
  for (const d of LOS_QUE_CRUZAN) assert.equal(cruza([], d, '2026-12-01', '2026-12-31'), false, d);
  assert.deepEqual(LOS_QUE_CRUZAN.filter((d) => cruza([SI], d, '2026-12-01', '2026-12-31')), ['presion']);
});
test('el puente: lo de antes de decir que sí no pasa, ni lo de después de vencer; si lo retira, no se ve nada', () => {
  const pasan = (p: Partial<PermisoDeCruce>) => ['2026-10-31', '2026-11-01', '2026-12-09', '2026-12-10', '2026-12-11'].filter((f) => cruza([{ ...SI, ...p }], 'presion', f, '2026-12-31'));
  assert.deepEqual(pasan({}), ['2026-11-01', '2026-12-09', '2026-12-10', '2026-12-11']);
  for (const retirado of ['2026-12-10', '2026-12-31']) assert.deepEqual(pasan({ retirado }), [], 'tampoco lo que ya había llegado');
  const otraVez = [{ ...SI, retirado: '2026-11-20' }, { ...SI, desde: '2026-12-10' }];
  assert.deepEqual(['2026-11-05', '2026-12-09', '2026-12-10'].filter((f) => cruza(otraVez, 'presion', f, '2026-12-31')), ['2026-12-10'], 'volver a decir que sí no trae lo de antes');
  assert.deepEqual(pasan({ hasta: '2026-12-10' }), ['2026-11-01', '2026-12-09', '2026-12-10']);
});
test('el puente: lo que no se entiende no pasa', () => {
  for (const mal of [{ desde: 'ayer' }, { hasta: '' }, { retirado: 'sí' }] as readonly Partial<PermisoDeCruce>[]) assert.equal(cruza([{ ...SI, ...mal }], 'presion', '2026-12-01', '2026-12-31'), false);
  assert.equal(cruza([SI], 'toString', '2026-12-01', '2026-12-31'), false);
  assert.equal(cruza([SI], 'presion', '2027-01-05', '2026-12-31'), false, 'una fecha que todavía no llegó');
  assert.deepEqual(losQueCruzan([SI], 'presion', [{ fecha: '2026-10-01' }, { fecha: '2026-12-01' }], '2026-12-31'), [{ fecha: '2026-12-01' }]);
});
