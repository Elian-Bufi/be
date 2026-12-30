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
  assert.deepEqual(m.zonas, { pectoral: { directas: 3, indirectas: 0, porSemana: 0.8, nivel: 1, conPalabras: 0 }, triceps: { directas: 0, indirectas: 3, porSemana: 0.4, nivel: 1, conPalabras: 0 } });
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
    sesion('2026-12-23', [ejercicio('press', tres()), ejercicio('caminata', [], { contado: '15 minutos' })]),
    sesion('2026-12-24', [ejercicio('press', [], { contado: 'hice las tres' })]),
    sesion('2026-12-26', [], { contado: 'hice todo' }),
    sesion('2026-12-27', [ejercicio('caminata', [serie(null, null)]), ejercicio('de-otro', [serie(10, 10)])]),
  ]).mapa(HOY, 4);
  // La caminata contada no se nombra: no trabaja ningún músculo que falte sumar.
  assert.deepEqual([m.contadas, m.conPalabras], [1, ['press']]);
  assert.deepEqual([m.zonas.pectoral.directas, m.zonas.pectoral.conPalabras], [3, 1]);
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
  assert.deepEqual([f.conPalabras, f.contadas, f.ejercicios[0].contado], [0, 0, null]);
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

test('lo que contó con palabras no es «no lo trabajó»', () => {
  const plancha = (dia, dice) => sesion(dia, [ejercicio('prensa', [], { contado: dice }), ejercicio('press', tres())]);
  const lo2 = lo([plancha('2026-12-10', '3 × 35 s'), plancha('2026-12-23', '3 × 40 s')]);
  assert.deepEqual(lo2.mapa(HOY, 1).zonas.cuadriceps, { directas: 0, indirectas: 0, porSemana: 0, nivel: 0, conPalabras: 1 });
  const f = lo2.musculo('cuadriceps', HOY, 4);
  // Empezó hace 20 días: son dos semanas enteras, y la primera sesión queda afuera.
  assert.deepEqual([f.directas, f.conPalabras, f.ultima.dia], [0, 1, '2026-12-23']);
  assert.deepEqual(f.ejercicios, [{ id: 'prensa', nombre: 'prensa', directo: true, series: 0, dias: 0, contado: { dice: '3 × 40 s', dias: 1 }, mejor: null, rm: null }]);
});

test('el color sale del número que se lee', () => {
  // 59 directas y 1 indirecta en 12 semanas son 4,958: se lee 5, y el color es el de 5.
  const lista = [sesion('2026-10-07', [ejercicio('press', tres())])];
  for (let i = 0; i < 56; i += 1) lista.push(sesion('2026-12-20', [ejercicio('press', [serie(50, 8)])]));
  const z = lo(lista).mapa(HOY, 12).zonas.pectoral;
  assert.deepEqual([z.directas, z.porSemana, z.nivel], [59, 4.9, 1]);
  const una = lo([...lista, sesion('2026-12-21', [ejercicio('press', [serie(50, 8)])])]).mapa(HOY, 12).zonas;
  assert.deepEqual([una.pectoral.porSemana, una.pectoral.nivel, una.triceps.porSemana], [5, 2, 2.5]);
  // Lo poco que hizo no se redondea a nada.
  assert.equal(lo([sesion('2026-10-07', [ejercicio('press', [serie(50, 8)])]), sesion('2026-12-20', [ejercicio('prensa', tres())])]).mapa(HOY, 12).zonas.triceps.porSemana, 0.1);
});

const filas = (grupo, uno, ys, desde = 0) => ys.map((y, i) => ({ grupo, dia: `${uno ? 'a' : 'b'}${desde + i}`, uno, y }));
const seis = (v) => Array(6).fill(v);

test('comparar: con pocas sesiones calla, y una diferencia chica o de azar no es diferencia', () => {
  const que = (a, b, minima) => L.comparar([...filas('x', true, a), ...filas('x', false, b)], minima).que;
  assert.equal(que(seis(0).slice(1), seis(3)), 'pocas');
  assert.equal(que(seis(0), seis(0.4)), 'igual');
  assert.equal(que(seis(0), seis(1)), 'menos');
  assert.equal(que(seis(1), seis(0)), 'mas');
  assert.equal(que(seis(0), seis(0.8), 1), 'igual');
  // Una repetición de diferencia en promedio, con valores que van de −4 a 5: puede ser azar.
  assert.equal(que([-4, 4, -4, 4, -4, 4], [-3, 5, -3, 5, -3, 5]), 'igual');
  assert.deepEqual(L.comparar([]), { que: 'pocas', diferencia: 0, uno: 0, otro: 0 });
});

test('comparar: solo adentro de cada grupo, y varios ejercicios del mismo día son una sesión', () => {
  // Uno siempre de un lado y otro siempre del otro: la diferencia es entre ejercicios, no entre descansos.
  assert.deepEqual(L.comparar([...filas('x', true, seis(5)), ...filas('y', false, seis(12))]), { que: 'pocas', diferencia: 0, uno: 6, otro: 6 });
  const elMismoDia = [0, 1, 2].flatMap((e) => [...filas(`x${e}`, true, [0, 0, 0]), ...filas(`x${e}`, false, [3, 3, 3])]);
  assert.deepEqual([L.comparar(elMismoDia).que, L.comparar(elMismoDia).uno], ['pocas', 3]);
  // Repartidos distinto en cada grupo, la diferencia sale entera: 2, y no menos.
  const c = L.comparar([...filas('x', true, [8]), ...filas('x', false, [10, 10, 10, 10, 10]), ...filas('y', true, [3, 3, 3, 3, 3], 10), ...filas('y', false, [5], 10)]);
  assert.deepEqual([c.que, Math.round(c.diferencia * 1000) / 1000, c.uno, c.otro], ['menos', -2, 6, 6]);
});

/** Una serie por sesión: qué día (contando desde el 1 de febrero), con qué carga, cuántas y cuántas le quedaban. */
const seguidas = (lista) => lista.map(([d, carga, reps, rir]) => sesion(sumarDias('2026-02-01', d), [ejercicio('prensa', [serie(carga, reps, rir)])]));

test('el descanso se compara a la misma carga, y la diferencia es la que hay', () => {
  const lista = [];
  // Vuelve a los 2 días y puede dos menos que a los 5: son dos, no cuatro.
  for (let i = 0; i < 7; i += 1) lista.push([i * 7, 50, 10, 2], [i * 7 + 2, 50, 8, 2]);
  const { descanso } = lo(seguidas(lista)).musculo('cuadriceps', HOY, 1);
  assert.deepEqual([descanso.que, descanso.uno, descanso.otro, Math.round(descanso.diferencia * 1000) / 1000], ['menos', 7, 6, -2]);
  // Cambiar la carga corta la comparación: con otra carga no se sabe.
  const subiendo = lo(seguidas(lista.map(([d, , r, e], i) => [d, 50 + i, r, e]))).musculo('cuadriceps', HOY, 1);
  assert.deepEqual([subiendo.descanso.que, subiendo.descanso.uno, subiendo.descanso.otro], ['pocas', 7, 6]);
});

test('después de llegar cerca del fallo se compara con la de antes de esa, no con esa', () => {
  // Una de cada tres es un mal día (podía 7 y no 12): contra ese día, la siguiente parecería mejor.
  const lista = [];
  for (let i = 0; i < 48; i += 1) lista.push([i * 3, 50, i % 3 === 1 ? 7 : 10, i % 3 === 1 ? 0 : 2]);
  const { esfuerzo } = lo(seguidas(lista)).musculo('cuadriceps', HOY, 1);
  assert.ok(esfuerzo.uno >= 6);
  assert.notEqual(esfuerzo.que, 'mas');
  // De la sesión que contó con palabras no se sabe si llegó: la siguiente no va en ningún lado.
  const contada = [...seguidas([[0, 50, 10, 2], [6, 50, 10, 2]]), sesion(sumarDias('2026-02-01', 3), [ejercicio('prensa', [], { contado: 'todo' })])];
  assert.deepEqual([lo(contada).musculo('cuadriceps', HOY, 1).esfuerzo.uno, lo(contada).musculo('cuadriceps', HOY, 1).esfuerzo.otro], [0, 0]);
});

test('en la misma sesión se compara lo que podía: guardarse en la primera no es cansarse', () => {
  const una = (d, [r1, e1], [r2, e2]) => sesion(sumarDias('2026-02-01', d), [ejercicio('prensa', [serie(30, 12, 5), serie(50, r1, e1), serie(50, 9, 1), serie(50, r2, e2)])]);
  const doce = (cerca, lejos) => Array.from({ length: 12 }, (_, i) => una(i * 3, ...(i % 2 ? cerca : lejos)));
  // Puede 12 en todas: arrancar con 9 y 3 en reserva, y terminar con 12 y 0, es lo mismo.
  assert.equal(lo(doce([[12, 0], [12, 0]], [[9, 3], [12, 0]])).musculo('cuadriceps', HOY, 1).enLaSesion.que, 'igual');
  const cansa = lo(doce([[12, 0], [9, 0]], [[9, 3], [12, 0]])).musculo('cuadriceps', HOY, 1).enLaSesion;
  assert.deepEqual([cansa.que, cansa.uno, cansa.otro, Math.round(cansa.diferencia)], ['menos', 6, 6, -3]);
});

test('en palabras: dice en cuántas sesiones se apoya, y no saca conclusiones', () => {
  const c = (que, uno, otro, diferencia = 0) => ({ que, diferencia, uno, otro });
  const [descanso, esfuerzo, sesiones] = L.enPalabras({ descanso: c('pocas', 1, 36), esfuerzo: c('menos', 26, 83, -1.02), enLaSesion: c('igual', 15, 105) });
  assert.equal(descanso.dice, 'Todavía no alcanza para comparar: 1 sesión volviendo a los 2 días o antes y 36 sesiones dejando 3 días o más. Hacen falta 6 de cada una con el mismo ejercicio y la misma carga.');
  assert.equal(esfuerzo.dice, 'La vez siguiente pudo 1 repetición menos que después de guardarse más. Son 26 sesiones después de llegar cerca del fallo y 83 sesiones después de guardarse más.');
  assert.equal(sesiones.dice, 'Sin diferencia clara: 15 sesiones con la primera serie cerca del fallo y 105 sesiones con la primera guardándose más.');
  for (const { titulo, dice } of [descanso, esfuerzo, sesiones]) assert.doesNotMatch(titulo + dice, /porque|causa|debería|conviene|recuper|volumen|cumpli|adheren/i);
  assert.deepEqual(L.enPalabras({ descanso: c('pocas', 0, 0), esfuerzo: c('pocas', 0, 0), enLaSesion: c('pocas', 0, 0) }), []);
});
