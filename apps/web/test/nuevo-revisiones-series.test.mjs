/**
 * Lo que pasaba mientras tanto, al lado de cada revisión (`app/nuevo/personas/ficha/revisiones/series.ts`): cuándo hay una media y
 * cuándo no, qué se dibuja, y un período al lado del anterior. Los puntos se comprueban contra el contrato.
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

const S = await import('../src/app/nuevo/personas/ficha/revisiones/series.ts');
const T = await import('../src/app/nuevo/personas/ficha/revisiones/tiempo.ts');
const D = await import('../../../packages/domain/dist/index.js');

const HOY = '2026-12-25';
const U = '\u00a0';
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
/** Un día con todo registrado; `mas` lo cambia. */
const punto = (date, value, mas = {}) =>
  D.PuntoAnaliticoSchema.parse({
    pointId: `p-${date}`,
    date,
    dateEnd: null,
    at: null,
    value,
    quality: 'COMPLETE',
    n: 4,
    segment: 'a',
    corrected: false,
    partialBucket: false,
    dataClass: null,
    method: null,
    planVersionIds: [id(1)],
    coverage: { records: 4, recordsWithQuantities: 4, recordsWithoutQuantities: 0, daysWithData: null, daysInBucket: null, planMeals: { daysKnown: 1, daysUndetermined: [], expected: 4, withPlanOption: 4, withDifferentMeal: 0, withoutRecord: 0 } },
    missing: [],
    detail: [],
    sources: [],
    sourcesTruncated: false,
    ...mas,
  });
const dias = (desde, cuantos, valor) => Array.from({ length: cuantos }, (_, i) => punto(D.sumarDias(desde, i), valor));
const enLinea = (...pares) => pares.map(([dia, valor, tramo = 'a']) => ({ dia, valor, tramo }));

test('una media sale de cuatro días con todo registrado o más: con menos no hay, y nunca es un cero', () => {
  const periodo = { desde: '2026-11-02', hasta: '2026-11-08' };
  assert.deepEqual(S.mediaDelPeriodo(dias('2026-11-02', 3, 1800), periodo, HOY), { media: null, con: 3 });
  assert.deepEqual(S.mediaDelPeriodo(dias('2026-11-02', 4, 1800), periodo, HOY), { media: 1800, con: 4 });
  const conUnoAMedias = [...dias('2026-11-02', 4, 1800), punto('2026-11-06', 200, { quality: 'PARTIAL' })];
  assert.equal(S.mediaDelPeriodo(conUnoAMedias, periodo, HOY).media, 1800, 'un día a medias no baja la media');
  assert.equal(S.mediaDelPeriodo(dias('2026-11-02', 4, 1800), periodo, '2026-11-05').media, null, 'hoy todavía no terminó');
});

test('los días con registros se cuentan sobre los del período, enteros o a medias', () => {
  const puntos = [punto('2026-11-02', 1800), punto('2026-11-03', 900, { quality: 'PARTIAL' }), punto('2026-11-20', 1800)];
  assert.deepEqual(S.diasConRegistros(puntos, { desde: '2026-11-01', hasta: '2026-11-10' }), { con: 2, de: 10 });
});

test('el ejercicio que va de entrada es el que nombra su objetivo; si no nombra ninguno, el de más sesiones', () => {
  const ejercicio = (n, name, sessions, loadUnits = ['kg']) => D.EjercicioDelPeriodoSchema.parse({ exerciseKey: `e:${id(n)}`, name, otherNames: [], homonym: false, sessions, setNumbers: [1, 2, 3], loadUnits, lastDate: '2026-12-01' });
  const todos = [ejercicio(1, 'Sentadilla trasera con barra', 40), ejercicio(2, 'Peso muerto rumano con barra', 30), ejercicio(3, 'Plancha', 50, [])];
  assert.deepEqual(S.losQueSeMiran(todos, 'Mejorar el Peso Muerto').map((e) => e.nombre), ['Peso muerto rumano con barra', 'Sentadilla trasera con barra']);
  assert.deepEqual(S.losQueSeMiran(todos, null).map((e) => e.nombre), ['Sentadilla trasera con barra', 'Peso muerto rumano con barra'], 'uno sin carga no se dibuja');
  const [primero] = S.losQueSeMiran(todos, null);
  assert.deepEqual([primero.exerciseId, primero.unidad], [id(1), 'kg']);
});

test('las barras salen de cero; una línea, no; y una quieta va al medio', () => {
  assert.equal(S.escalaDeBarras([1500, null, 2000]).piso, 0);
  const e = S.escalaDeLinea([60, 70]);
  assert.ok(e.piso > 50 && e.piso < 60 && e.techo > 70);
  assert.equal(S.altoDe(S.escalaDeLinea([45, 45, 45]), 45), 50);
  assert.equal(S.altoDe({ piso: 0, techo: 100 }, 140), 100, 'nada se sale del dibujo');
});

test('la línea se corta donde cambia el tramo y entra por el borde con el punto de antes', () => {
  const puntos = enLinea(['2026-10-01', 40], ['2026-11-05', 42], ['2026-11-20', 44, 'b']);
  const eje = T.ejeDe({ desde: '2026-11-01', hasta: '2026-11-30' });
  const tramos = S.tramosDeLaLinea(puntos, eje, S.escalaDeLinea([40, 44]));
  assert.deepEqual(tramos.map((t) => t.puntos.map((p) => [p.dia, p.afuera])), [[['2026-10-01', true], ['2026-11-05', false]], [['2026-11-20', false]]]);
  assert.ok(tramos[0].puntos[0].en < 0);
  assert.deepEqual(S.tramosDeLaLinea(puntos, T.ejeDe({ desde: '2026-12-01', hasta: '2026-12-10' }), S.escalaDeLinea([40, 44])), [], 'sin puntos desde ahí no hay línea');
});

test('el alto de la línea en un día es el que se ve dibujado', () => {
  const eje = T.ejeDe({ desde: '2026-11-01', hasta: '2026-11-11' });
  const tramos = S.tramosDeLaLinea(enLinea(['2026-11-01', 0], ['2026-11-11', 10]), eje, { piso: 0, techo: 10 });
  assert.ok(Math.abs(S.altoEn(tramos, T.lugarDe(eje, '2026-11-06')) - 50) < 1e-9);
  assert.equal(S.altoEn(tramos, 200), 100, 'después del último, sigue ahí');
  assert.equal(S.altoEn([], 50), null);
});

test('de qué a qué: con uno solo, o igual, se dice una vez', () => {
  assert.equal(S.deQueAQue(enLinea(['2026-11-01', 40], ['2026-11-20', 42.5]), 'kg'), `de 40 a 42,5${U}kg`);
  assert.equal(S.deQueAQue(enLinea(['2026-11-01', 40], ['2026-11-20', 40]), 'kg'), `40${U}kg`);
  assert.equal(S.deQueAQue([], 'kg'), null);
});

test('un período al lado del anterior: lo que no hay dice qué falta, y no va en cero', () => {
  const ahora = { desde: '2026-11-08', hasta: '2026-12-08' };
  const antes = { desde: '2026-10-06', hasta: '2026-11-06' };
  const filas = S.comidasFrenteAFrente({ kcal: dias('2026-11-10', 10, 1900), macros: [{ metrica: 'PROTEIN', puntos: dias('2026-11-10', 10, 120) }], peso: enLinea(['2026-10-10', 64.2], ['2026-11-01', 63.9]) }, ahora, antes, HOY);
  assert.deepEqual(filas, [
    { nombre: 'Días con registros', ahora: '10 de 31', antes: '0 de 32', falta: 'Sin dato' },
    { nombre: 'Calorías por día, de media', ahora: `1.900${U}kcal`, antes: null, falta: S.SIN_MEDIA },
    { nombre: 'Proteínas por día, de media', ahora: `120${U}g`, antes: null, falta: S.SIN_MEDIA },
    { nombre: 'Peso en sus tomas', ahora: null, antes: `de 64,2 a 63,9${U}kg`, falta: 'Sin tomas' },
  ]);
  assert.equal(S.comidasFrenteAFrente({ kcal: [], macros: [], peso: null }, ahora, null, HOY).some((f) => f.nombre.startsWith('Peso')), false, 'si no se ve Antropometría, el peso ni se nombra');
});

test('el día que termina una revisión y empieza la otra se cuenta una sola vez', () => {
  const ahora = { desde: '2026-12-27', hasta: '2027-01-01' };
  const antes = { desde: '2026-12-14', hasta: '2026-12-27' };
  const sesiones = ['2026-12-20', '2026-12-27', '2026-12-29', '2026-12-31'].map((dia) => ({ dia, hecha: true }));
  const [hechas] = S.sesionesFrenteAFrente({ sesiones, carga: null, ejercicio: null }, ahora, antes);
  assert.deepEqual([hechas.ahora, hechas.antes], ['3', '1']);
  const [dias_] = S.comidasFrenteAFrente({ kcal: dias('2026-12-14', 19, 1900), macros: [], peso: null }, ahora, antes, '2027-01-01');
  assert.deepEqual([dias_.ahora, dias_.antes], ['6 de 6', '13 de 13']);
  assert.deepEqual(T.sinPisarse(antes, ahora), { desde: '2026-12-14', hasta: '2026-12-26' });
  assert.deepEqual(T.sinPisarse({ desde: '2026-12-01', hasta: '2026-12-26' }, ahora), { desde: '2026-12-01', hasta: '2026-12-26' }, 'si no se tocan, queda como estaba');
  assert.equal(T.sinPisarse({ desde: '2026-12-27', hasta: '2026-12-27' }, ahora), null);
  assert.equal(T.sinPisarse(null, ahora), null);
});

test('las sesiones que se anotaron como no realizadas van aparte, y solo si hay', () => {
  const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };
  const sesiones = [
    { dia: '2026-11-02', hecha: true },
    { dia: '2026-11-04', hecha: false },
    { dia: '2026-10-04', hecha: true },
  ];
  assert.deepEqual(S.sesionesFrenteAFrente({ sesiones, carga: null, ejercicio: null }, periodo, null), [
    { nombre: 'Sesiones hechas', ahora: '1', antes: null, falta: 'Sin dato' },
    { nombre: 'Anotadas como no realizadas', ahora: '1', antes: null, falta: 'Sin dato' },
  ]);
  assert.equal(S.sesionesFrenteAFrente({ sesiones: sesiones.slice(0, 1), carga: null, ejercicio: null }, periodo, null).length, 1);
});

test('cada día va con lo suyo: un subtotal, y hoy, no se dicen como enteros', () => {
  const semana = { desde: '2026-12-21', hasta: '2026-12-27' };
  const puntos = [punto('2026-12-20', 1500), punto('2026-12-21', 1830), punto('2026-12-22', null, { quality: 'PARTIAL' }), punto('2026-12-23', 900, { quality: 'PARTIAL' }), punto('2026-12-25', 640)];
  const dias = S.losDias(puntos, semana, HOY);
  assert.deepEqual(dias, [
    { dia: '2026-12-21', valor: 1830, entero: true },
    { dia: '2026-12-23', valor: 900, entero: false },
    { dia: '2026-12-25', valor: 640, entero: false },
  ]);
  assert.equal(S.losDiasEnPalabras(dias, semana, 'ENERGY'), `lun${U}1.830, mié al menos${U}900 y vie al menos${U}640${U}kcal`);
  assert.equal(S.losDiasEnPalabras(dias.slice(0, 1), semana, 'PROTEIN'), `lun${U}1.830${U}g`);
  assert.equal(S.losDiasEnPalabras(dias, { desde: '2026-12-14', hasta: '2026-12-20' }, 'ENERGY'), '', 'una semana sin días no dice nada');
  assert.deepEqual(S.puntosDe(dias, T.ejeDe({ desde: '2026-12-22', hasta: '2026-12-25' }), { piso: 0, techo: 1800 }).map((p) => [p.dia, p.alto]), [['2026-12-23', 50], ['2026-12-25', (640 / 1800) * 100]], 'los de afuera del dibujo no van');
});

test('un dibujo se dice con palabras', () => {
  const en = ['sesión', 'sesiones'];
  assert.equal(S.lineaEnPalabras(enLinea(['2026-01-05', 40], ['2026-11-30', 50]), 'kg', HOY, en), `De 40 kg el 5${U}ene a 50 kg el 30${U}nov, en 2 sesiones.`);
  assert.equal(S.lineaEnPalabras(enLinea(['2026-10-23', 45], ['2026-11-06', 45]), 'kg', HOY, en), `Siempre 45 kg, en 2 sesiones, del 23${U}oct al 6${U}nov.`);
  assert.equal(S.lineaEnPalabras([], 'kg', HOY, en), 'Sin datos en ese tiempo.');
  const semanas = S.lasSemanas(dias('2026-11-02', 11, 1900), 'ENERGY', { desde: '2026-11-02', hasta: '2026-11-22' }, HOY);
  assert.equal(S.semanasEnPalabras(semanas, 'ENERGY'), `2 de 3 semanas con media, en 1.900${U}kcal por día.`);
  assert.equal(S.semanasEnPalabras(semanas.slice(2), 'ENERGY'), 'La semana del período no llega a cuatro días con todo registrado.');
});
