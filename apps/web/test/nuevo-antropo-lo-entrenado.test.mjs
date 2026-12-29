/**
 * Antropometría, en la versión nueva: lo que trabajó cada músculo, para verlo sobre su cuerpo en 3D (`ficha/antropometria/lo-entrenado.ts`).
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const L = await import('../src/app/nuevo/personas/ficha/antropometria/lo-entrenado.ts');
const { sumarDias } = await import('@be/domain');

const HOY = '2026-12-29';
const zona = (zoneId, role = 'PRIMARY') => ({ zoneId, role });
const ZONAS = new Map([
  ['press', [zona('pectoral'), zona('triceps', 'SECONDARY')]],
  ['sentadilla', [zona('cuadriceps'), zona('gluteos', 'SECONDARY')]],
  ['prensa', [zona('cuadriceps')]],
  ['caminata', []],
]);
const serie = (carga, reps, rir = 2, unidad = 'kg') => ({ numero: 1, carga, unidad: carga === null ? null : unidad, reps, rir, segundos: null, repsIndicadas: null });
const ejercicio = (id, series, mas = {}) => ({ id, nombre: id, enLugarDe: null, series, contado: null, delPlan: null, indicadas: series.length, rirIndicado: null, rm: null, ...mas });
let n = 0;
const sesion = (dia, ejercicios, mas = {}) => ({ id: `s${(n += 1)}`, dia, nombre: 'Día', como: 'hecha', contado: null, ejercicios, ...mas });
const lo = (sesiones, mas = {}) => L.loEntrenado({ sesiones, zonas: ZONAS, leidoDesde: '2025-12-30', hoy: HOY, ...mas });
const tres = (c = 50, r = 8, rir = 2) => [serie(c, r, rir), serie(c, r, rir), serie(c, r, rir)];

test('las directas y las indirectas van por separado, y por semana cuentan 1 y ½', () => {
  const m = lo([sesion('2026-12-01', [ejercicio('press', tres())]), sesion('2026-12-28', [ejercicio('press', tres())])]).mapa(HOY, 4);
  assert.deepEqual([m.desde, m.semanas, m.sesiones], ['2026-12-02', 4, 1]);
  assert.deepEqual(m.zonas, { pectoral: { directas: 3, indirectas: 0, porSemana: 0.75, nivel: 1 }, triceps: { directas: 0, indirectas: 3, porSemana: 0.375, nivel: 1 } });
  // De las cuatro, tres no tuvieron sesiones: se dividió igual por cuatro, y se dice.
  assert.equal(m.sinEntrenar, 3);
});

test('las semanas de antes de su primera sesión no bajan el promedio', () => {
  const dos = lo([sesion('2026-12-16', [ejercicio('press', tres())]), sesion('2026-12-28', [ejercicio('press', tres())])]);
  // Empezó hace 14 días: son dos semanas enteras, aunque se pidan doce.
  assert.deepEqual([dos.mapa(HOY, 12).semanas, dos.mapa(HOY, 12).zonas.pectoral.porSemana], [2, 3]);
  // Con menos de una semana, es la que va.
  assert.equal(lo([sesion('2026-12-28', [ejercicio('press', tres())])]).mapa(HOY, 4).semanas, 1);
});

test('de lo que no se leyó no se dice que no hizo nada', () => {
  const uno = lo([sesion('2026-12-01', [ejercicio('press', tres())])]);
  assert.equal(uno.mapa('2026-11-30', 4), null);
  assert.equal(uno.musculo('pectoral', '2026-11-30', 4), null);
  assert.equal(lo([]), null);
  assert.equal(lo([sesion('2026-12-01', [ejercicio('press', tres())], { como: 'no-realizada' })]), null);
  assert.equal(lo([sesion('2025-12-29', [ejercicio('press', tres())])]), null);
});

test('lo que contó con palabras y lo que no tiene músculos se dicen aparte', () => {
  const m = lo([
    sesion('2026-12-22', [ejercicio('press', tres()), ejercicio('caminata', [], { contado: '15 minutos' })]),
    sesion('2026-12-24', [ejercicio('press', [], { contado: 'hice las tres' })]),
    sesion('2026-12-26', [], { contado: 'hice todo' }),
    sesion('2026-12-27', [ejercicio('caminata', [serie(null, null)]), ejercicio('de-otro', [serie(10, 10)])]),
  ]).mapa(HOY, 4);
  // La caminata contada no cuenta: no trabaja ningún músculo que falte sumar.
  assert.equal(m.conPalabras, 2);
  assert.deepEqual(m.sinMusculos, ['caminata', 'de-otro']);
});

test('la ficha de un músculo: días, última vez, cerca del fallo y con qué lo trabajó', () => {
  const f = lo([
    sesion('2026-11-02', [ejercicio('prensa', tres(100))]),
    sesion('2026-12-22', [ejercicio('sentadilla', [serie(50, 8, 1), serie(50, 7, 0), serie(45, 10, 3)]), ejercicio('press', tres())]),
    sesion('2026-12-26', [ejercicio('sentadilla', [serie(50, 9, null)]), ejercicio('prensa', [serie(100, 10, 2), serie(110, 8, 2)])]),
  ]).musculo('cuadriceps', HOY, 4);
  assert.deepEqual([f.directas, f.indirectas, f.porSemana, f.diasPorSemana], [6, 0, 1.5, 0.5]);
  assert.deepEqual(f.ultima, { dia: '2026-12-26', hace: 3 });
  // La que no anotó el esfuerzo no entra en ninguna de las dos cuentas.
  assert.deepEqual(f.cerca, { series: 2, de: 5 });
  assert.deepEqual(
    f.ejercicios.map((e) => [e.id, e.directo, e.series, e.dias, e.mejor]),
    [
      ['sentadilla', true, 4, 2, '50 kg × 9'],
      ['prensa', true, 2, 1, '110 kg × 8'],
    ],
  );
  assert.deepEqual(f.ejercicios.map((e) => e.rm), [null, null]);
});

test('el que solo acompaña no pasa por directo', () => {
  const f = lo([sesion('2026-12-22', [ejercicio('press', tres())]), sesion('2026-12-24', [ejercicio('press', tres())])]).musculo('triceps', HOY, 1);
  assert.deepEqual([f.directas, f.indirectas, f.diasPorSemana, f.ultima], [0, 3, 0, null]);
  assert.equal(f.ejercicios[0].directo, false);
  assert.deepEqual(f.cerca, { series: 0, de: 0 });
});

test('el 1RM estimado va con la serie de la que sale y, si pasó tiempo, con el de antes', () => {
  const con = (dia, carga, reps, valor) => sesion(dia, [ejercicio('sentadilla', [serie(20, 5, 5), serie(carga, reps, 1)], { rm: { valor, unidad: 'kg' } })]);
  // 50 × (1 + 8/30) = 63,33 → 63,5; 50 × (1 + 7/30) = 61,67 → 61,5
  const f = lo([con('2026-10-12', 50, 6, 61.5), con('2026-12-14', 50, 6, 61.5), con('2026-12-28', 50, 7, 63.5)]);
  const [e] = f.musculo('cuadriceps', HOY, 1).ejercicios;
  assert.deepEqual(e.rm, {
    ultimo: { valor: 63.5, unidad: 'kg', dia: '2026-12-28', serie: '50 kg × 7', reserva: 1, ruido: 50 / 30 },
    antes: { valor: 61.5, unidad: 'kg', dia: '2026-10-12', serie: '50 kg × 6', reserva: 1, ruido: 50 / 30 },
  });
  // Mirando una fecha de antes no se ve lo que vino después.
  assert.equal(f.musculo('cuadriceps', '2026-12-15', 1).ejercicios[0].rm.ultimo.dia, '2026-12-14');
  const dosSemanas = lo([con('2026-12-14', 50, 6, 61.5), con('2026-12-28', 50, 7, 63.5)]);
  assert.equal(dosSemanas.musculo('cuadriceps', HOY, 1).ejercicios[0].rm.antes, null);
});

test('comparar: con pocas veces calla, y una diferencia chica o de azar no es diferencia', () => {
  const seis = (v) => Array(6).fill(v);
  assert.equal(L.comparar(seis(0).slice(1), seis(3)).que, 'pocas');
  assert.equal(L.comparar(seis(0), seis(0.4)).que, 'igual');
  assert.equal(L.comparar(seis(0), seis(1)).que, 'menos');
  assert.equal(L.comparar(seis(1), seis(0)).que, 'mas');
  // Una repetición de diferencia en promedio, con valores que van de −4 a 5: puede ser azar.
  assert.equal(L.comparar([-4, 4, -4, 4, -4, 4], [-3, 5, -3, 5, -3, 5]).que, 'igual');
  assert.deepEqual(L.comparar([1, 3], []), { que: 'pocas', uno: { veces: 2, media: 2 }, otro: { veces: 0, media: 0 } });
});

/** Una serie por sesión: qué día (contando desde el 1 de febrero), con qué carga, cuántas y cuántas le quedaban. */
const seguidas = (lista) => lista.map(([d, carga, reps, rir]) => sesion(sumarDias('2026-02-01', d), [ejercicio('prensa', [serie(carga, reps, rir)])]));

test('el descanso se compara con la vez anterior, a la misma carga', () => {
  const lista = [];
  // Vuelve a los 2 días y puede dos menos; a los 5, dos más.
  for (let i = 0; i < 7; i += 1) lista.push([i * 7, 50, 10, 2], [i * 7 + 2, 50, 8, 2]);
  const { descanso } = lo(seguidas(lista)).musculo('cuadriceps', HOY, 1);
  assert.deepEqual(descanso, { que: 'menos', uno: { veces: 7, media: -2 }, otro: { veces: 6, media: 2 } });
  // Cambiar la carga corta la comparación: con otra carga no se sabe.
  const subiendo = lo(seguidas(lista.map(([d, , r, e], i) => [d, 50 + i, r, e]))).musculo('cuadriceps', HOY, 1);
  assert.deepEqual([subiendo.descanso.uno.veces, subiendo.descanso.otro.veces], [0, 0]);
});

test('después de llegar cerca del fallo se compara con la de antes de esa, no con esa', () => {
  // Una de cada tres es un mal día (podía 7 y no 12): contra ese día, la siguiente parecería mejor.
  const lista = [];
  for (let i = 0; i < 24; i += 1) lista.push([i * 3, 50, i % 3 === 1 ? 7 : 10, i % 3 === 1 ? 0 : 2]);
  const { esfuerzo } = lo(seguidas(lista)).musculo('cuadriceps', HOY, 1);
  assert.equal(esfuerzo.uno.media, 0);
  assert.ok(esfuerzo.uno.veces >= 6);
});

test('en la misma sesión: de la primera a la última con la carga más alta', () => {
  const una = (d, rir, ultima) => sesion(sumarDias('2026-02-01', d), [ejercicio('prensa', [serie(30, 12, 5), serie(50, 10, rir), serie(50, 9, 1), serie(50, ultima, 0)])]);
  const lista = [];
  for (let i = 0; i < 12; i += 1) lista.push(una(i * 3, i % 2 ? 0 : 3, i % 2 ? 7 : 10));
  assert.deepEqual(lo(lista).musculo('cuadriceps', HOY, 1).enLaSesion, { que: 'menos', uno: { veces: 6, media: -3 }, otro: { veces: 6, media: 0 } });
});

test('en palabras: dice cuántas veces se apoya, y no saca conclusiones', () => {
  const c = (que, a, b, x = 0, y = 0) => ({ que, uno: { veces: a, media: x }, otro: { veces: b, media: y } });
  const [descanso, esfuerzo, sesiones] = L.enPalabras({ descanso: c('pocas', 1, 36), esfuerzo: c('menos', 26, 83, -0.9, 0.12), enLaSesion: c('igual', 15, 105) });
  assert.equal(descanso.dice, 'Todavía no alcanza para comparar: 1 vez volviendo a los 2 días o antes y 36 veces dejando 3 días o más. Hacen falta 6 de cada una.');
  assert.equal(esfuerzo.dice, 'La vez siguiente pudo 1 repetición menos que después de guardarse más. Son 26 veces después de llegar cerca del fallo y 83 veces después de guardarse más.');
  assert.equal(sesiones.dice, 'Sin diferencia clara entre las 15 veces con la primera serie cerca del fallo y las 105 veces con la primera guardándose más.');
  for (const { titulo, dice } of [descanso, esfuerzo, sesiones]) assert.doesNotMatch(titulo + dice, /porque|causa|debería|conviene|recuper|volumen|cumpli|adheren/i);
  assert.deepEqual(L.enPalabras({ descanso: c('pocas', 0, 0), esfuerzo: c('pocas', 0, 0), enLaSesion: c('pocas', 0, 0) }), []);
});
