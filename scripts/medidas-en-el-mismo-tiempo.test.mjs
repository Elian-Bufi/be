/**
 * «Mi evolución» de la APK, la segunda parte de la propuesta de Antropometría del 2026-12-02 (A3 y A4), sin teléfono:
 *  1. Progreso: cuatro medidas sobre el mismo eje desde la primera toma del período, cada una con su escala, su primer
 *     valor y la línea que une solo tomas comparables seguidas (`medidas-en-el-mismo-tiempo.ts`).
 *  2. Indicadores: la composición de Kerr de una toma y sus líneas en el tiempo (`composicion-en-el-telefono.ts`).
 * Cada prueba dice la mutación que la tiene que hacer fallar.
 */
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const require = createRequire(import.meta.url);
const d = require('../packages/domain/dist/index.js');
const M = await import('../apps/mobile/src/medidas-en-el-mismo-tiempo.ts');
const C = await import('../apps/mobile/src/composicion-en-el-telefono.ts');

const ZONA = 'America/Argentina/Buenos_Aires';
const grupo = (comparabilityGroup, unit, extra = {}) => ({ comparabilityGroup, protocolVersionId: 'isak', protocolName: 'ISAK restringido', methodVersionId: null, unit, ...extra });
const G_PESO = grupo('cmp-1', 'kg');
const G_CINTURA = grupo('cmp-2', 'cm');
const G_CINTURA_OTRO = grupo('cmp-9', 'cm', { protocolVersionId: 'otro', protocolName: 'Otro protocolo' });
const G_SUMA = grupo('cmp-3', 'mm', { methodVersionId: 'suma-6' });
const G_GRASA = grupo('cmp-4', '%', { methodVersionId: 'dw' });
// Las masas de Kerr, con los métodos del catálogo: la piel de mujeres dice de qué sexo son las ecuaciones.
const KERR = {
  'masa-adiposa-kerr': grupo('cmp-5', 'kg', { methodVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f2f' }),
  'masa-muscular-kerr': grupo('cmp-6', 'kg', { methodVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f30' }),
  'masa-osea-kerr': grupo('cmp-7', 'kg', { methodVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f31' }),
  'masa-residual-kerr': grupo('cmp-8', 'kg', { methodVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f32' }),
  'masa-piel-kerr': grupo('cmp-10', 'kg', { methodVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f2e' }),
};
let n = 0;
const punto = (evaluacion, dia, value, g, dataClass = 'MEASURED') => ({
  occurredAt: `${dia}T13:00:00.000Z`,
  recordedAt: `${dia}T13:05:00.000Z`,
  value,
  unit: g.unit,
  sourceEvaluationId: evaluacion,
  sourceId: `origen-${++n}`,
  dataClass,
  comparabilityGroup: g.comparabilityGroup,
  correctionState: 'EFFECTIVE',
  incomparableWithPrevious: [],
});
const serie = (metricCode, series, groups) => ({ metricCode, series, gaps: [], comparability: { groups } });
const datos = (metrics) =>
  d.EvolucionResponseSchema.parse({
    data: { adviseeId: 'a', period: { start: '2026-09-01', end: '2026-11-29', timeZone: ZONA }, metrics, partialView: false, honesty: { interpolated: false, imputed: false, carriedForward: false } },
  }).data;

const FECHAS = ['2026-09-06', '2026-10-04', '2026-11-01', '2026-11-28'];
const tomas = (valores, g, dataClass) => valores.flatMap((v, i) => (v === null ? [] : [punto(`ev-${i + 1}`, FECHAS[i], v, g, dataClass)]));
const masas = { 'masa-adiposa-kerr': [21, null, 20, 19.6], 'masa-muscular-kerr': [25.9, null, 26, 26.4], 'masa-osea-kerr': [8.1, null, 8.1, 8.1], 'masa-residual-kerr': [7.5, null, 7.4, 7.4], 'masa-piel-kerr': [2.7, null, 2.7, 2.7] };
/** Cuatro tomas: la cintura no se midió el 4 oct y el 1 nov se midió con otro protocolo; el 4 oct no hubo pliegues. */
const CUATRO = datos([
  serie('peso', tomas([65.9, 65, 64.6, 64.2], G_PESO), [G_PESO]),
  serie('perimetro-cintura', [...tomas([80.4, null, null, 78.4], G_CINTURA), punto('ev-3', FECHAS[2], 79, G_CINTURA_OTRO)], [G_CINTURA, G_CINTURA_OTRO]),
  serie('suma-6-pliegues-isak', tomas([119.5, null, 108.6, 105.2], G_SUMA, 'DERIVED'), [G_SUMA]),
  serie('grasa-durnin-womersley', tomas([28.3, null, 26.9, 26.5], G_GRASA, 'DERIVED'), [G_GRASA]),
  ...Object.entries(masas).map(([m, v]) => serie(m, tomas(v, KERR[m], 'DERIVED'), [KERR[m]])),
]);

// ─── 1. Progreso: varias medidas en el mismo tiempo ─────────────────────────────────────────────────────────────

test('A3 · las cuatro filas, en orden, sobre el mismo eje de las tomas del período (mutación: posiciones por índice y no por fecha)', () => {
  const m = M.medidasEnElMismoTiempo(CUATRO);
  assert.deepEqual(
    m.filas.map((f) => f.metrica),
    ['peso', 'perimetro-cintura', 'suma-6-pliegues-isak', 'grasa-durnin-womersley'],
  );
  assert.equal(m.tomas.length, 4);
  // 6 sep, 4 oct, 1 nov y 28 nov: 28, 56 y 83 días desde la primera. El lugar sigue a la fecha, no al orden.
  assert.deepEqual(m.posiciones.map((p) => Math.round(p * 83)), [0, 28, 56, 83]);
  assert.equal(M.fraseDeLasTomas(m.tomas), '4 tomas desde el 6 sept. La última, el 28 nov.');
});

test('A3 · un faltante es un hueco, no un cero ni el valor anterior, y la línea se corta ahí; otro protocolo tampoco se une (mutación: unir saltando el hueco)', () => {
  const cintura = M.medidasEnElMismoTiempo(CUATRO).filas.find((f) => f.metrica === 'perimetro-cintura');
  // El 4 oct no se midió y el 1 nov se midió con otro protocolo: los dos son huecos en este grupo.
  assert.deepEqual(cintura.valores, [80.4, null, null, 78.4]);
  assert.deepEqual(cintura.tramos, [], 'ninguna toma seguida con valor: no hay línea');
  const peso = M.medidasEnElMismoTiempo(CUATRO).filas.find((f) => f.metrica === 'peso');
  assert.deepEqual(peso.tramos, [[0, 1], [1, 2], [2, 3]]);
  const suma = M.medidasEnElMismoTiempo(CUATRO).filas.find((f) => f.metrica === 'suma-6-pliegues-isak');
  assert.deepEqual(suma.tramos, [[2, 3]], 'la línea se corta en la toma sin pliegues');
  assert.deepEqual(M.tramosConValor([1, null, 2, 3, null]), [[2, 3]]);
});

test('A3 · cada fila con su primer valor, el último y la resta desde el primero, con su signo; un % en puntos (mutación: «−2,6 %» en la grasa)', () => {
  const [peso, cintura, , grasa] = M.medidasEnElMismoTiempo(CUATRO).filas;
  assert.deepEqual(peso.primera, { indice: 0, valor: 65.9, fecha: '2026-09-06' });
  assert.deepEqual(peso.ultima, { indice: 3, valor: 64.2, fecha: '2026-11-28' });
  assert.equal(M.textoDesdeLaPrimera(peso), '−1,7 kg desde el 6 sept');
  assert.equal(M.textoDesdeLaPrimera(cintura), '−2 cm desde el 6 sept');
  assert.equal(M.textoDesdeLaPrimera(grasa), '−1,8 puntos desde el 6 sept');
  assert.equal(grasa.metodo, d.nombreDeMetodo('dw'), 'el método, si lo tiene el catálogo');
  assert.equal(M.diferenciaConUnidad(1, '%'), '+1 punto');
  assert.equal(M.diferenciaConUnidad(0, 'cm'), '0 cm');
});

test('A3 · la lectura de TalkBack: el valor, desde cuándo y dónde falta la medida, sin calificar (mutación: decir «bajó bien»)', () => {
  const m = M.medidasEnElMismoTiempo(CUATRO);
  const cintura = m.filas[1];
  assert.equal(M.lecturaDeLaFila(cintura, m.tomas), 'Perímetro de cintura, 78,4 cm el 28 nov. Desde el 6 sept, cuando era 80,4 cm: −2 cm. 2 de 4 tomas con la medida; sin ella el 4 oct y 1 nov.'.replace('Perímetro de cintura', d.nombreDeMetrica('perimetro-cintura')));
  for (const f of m.filas) assert.doesNotMatch(M.lecturaDeLaFila(f, m.tomas), /bien|mal|mejor|peor|cumpl|meta/i);
});

test('A3 · el dibujo: cada fila con su escala, los puntos sobre el eje común y líneas solo en los tramos (mutación: forzar el cero)', () => {
  const m = M.medidasEnElMismoTiempo(CUATRO);
  const caja = { ancho: 140, alto: 50, izquierda: 30, derecha: 8, arriba: 6, abajo: 6 };
  const peso = M.dibujarLaFila(m.filas[0], m.posiciones, caja);
  assert.ok(peso.dominio.desde > 50, `la escala del peso no arranca en cero (${peso.dominio.desde})`);
  assert.equal(peso.puntos.length, 4);
  assert.equal(peso.lineas.length, 3);
  assert.equal(peso.puntos[0].x, 30);
  assert.equal(peso.puntos[3].x, 132);
  const cintura = M.dibujarLaFila(m.filas[1], m.posiciones, caja);
  assert.deepEqual(cintura.puntos.map((p) => p.x), [30, 132], 'la misma x para la misma toma en todas las filas');
  assert.equal(cintura.lineas.length, 0);
  for (const p of [...peso.puntos, ...cintura.puntos]) assert.ok(p.y >= 6 && p.y <= 44, 'adentro de la caja');
});

test('A3 · sin la medida en el período, la fila no va; con una sola toma, sin resta (mutación: una fila vacía)', () => {
  const solo = datos([serie('peso', tomas([70, null, null, null], G_PESO), [G_PESO])]);
  const m = M.medidasEnElMismoTiempo(solo);
  assert.equal(m.filas.length, 1);
  assert.deepEqual(m.posiciones, [0.5]);
  assert.equal(m.filas[0].desdeLaPrimera, null);
  assert.equal(M.textoDesdeLaPrimera(m.filas[0]), 'Una sola toma con esta medida');
  assert.equal(M.fraseDeLasTomas(m.tomas), 'Una toma, el 6 sept.');
});

// ─── 2. Indicadores: la composición ─────────────────────────────────────────────────────────────────────────────

test('A4 · la composición de la toma: las cinco masas en tres partes, el total es su suma y los % suman 100 (mutación: el % del peso medido)', () => {
  const toma = d.tomaDe(CUATRO, 'ev-4');
  const c = C.composicionDeLaToma(toma);
  assert.equal(c.total, 64.2);
  assert.deepEqual(
    c.masas.map((x) => [x.parte, x.kg, x.porcentaje]),
    [
      ['ADIPOSA', 19.6, 31],
      ['MUSCULAR', 26.4, 41],
      ['RESTO', 18.2, 28],
    ],
  );
  assert.equal(C.fraseDelTotal(c), '64,2 kg en cinco masas, por el método de Kerr.');
  assert.deepEqual(C.porcentajesQueSuman100([1, 1, 1]), [34, 33, 33]);
  assert.equal(C.porcentajesQueSuman100([19.6, 26.4, 18.2]).reduce((s, v) => s + v, 0), 100);
});

test('A4 · la línea de origen dice «por tu perfil» solo cuando las ecuaciones coinciden con el sexo del perfil (mutación: decirlo siempre)', () => {
  const c = C.composicionDeLaToma(d.tomaDe(CUATRO, 'ev-4'));
  assert.equal(c.ecuaciones, 'MUJERES');
  assert.equal(C.lineaDeOrigen(c.ecuaciones, 'FEMENINO'), 'Ecuaciones de mujeres, por tu perfil.');
  assert.equal(C.lineaDeOrigen(c.ecuaciones, 'MASCULINO'), 'Ecuaciones de mujeres.');
  assert.equal(C.lineaDeOrigen(c.ecuaciones, 'NO_INDICA'), 'Ecuaciones de mujeres.');
  assert.equal(C.lineaDeOrigen(c.ecuaciones, null), 'Ecuaciones de mujeres.');
  assert.equal(C.lineaDeOrigen('HOMBRES', 'MASCULINO'), 'Ecuaciones de hombres, por tu perfil.');
  assert.equal(C.lineaDeOrigen(null, 'FEMENINO'), null);
  assert.match(C.lecturaDeLaComposicion(c, '28 nov', 'Ecuaciones de mujeres, por tu perfil.'), /^Composición del 28 nov\. 64,2 kg en cinco masas, por el método de Kerr\. Ecuaciones de mujeres, por tu perfil\. Adiposa, 19,6 kg, 31 %\./);
});

test('A4 · sin las cinco masas no hay composición: una barra con una parte de menos diría otro total (mutación: sumar las que haya)', () => {
  assert.equal(C.composicionDeLaToma(d.tomaDe(CUATRO, 'ev-2')), null, 'el 4 oct no hubo pliegues');
  const sinPiel = datos(Object.entries(masas).filter(([m]) => m !== 'masa-piel-kerr').map(([m, v]) => serie(m, tomas(v, KERR[m], 'DERIVED'), [KERR[m]])));
  assert.equal(C.composicionDeLaToma(d.tomaDe(sinPiel, 'ev-4')), null);
});

test('A4 · las masas en el tiempo: adiposa y muscular, cada una con su escala, cortadas en la toma sin composición (mutación: un eje de 0 a 68 kg)', () => {
  const m = M.masasEnElTiempo(CUATRO);
  assert.deepEqual(m.filas.map((f) => f.nombre), ['Adiposa', 'Muscular']);
  assert.deepEqual(m.filas[0].valores, [21, null, 20, 19.6]);
  assert.deepEqual(m.filas[0].tramos, [[2, 3]]);
  const caja = { ancho: 190, alto: 46, izquierda: 30, derecha: 8, arriba: 6, abajo: 6 };
  const adiposa = M.dibujarLaFila(m.filas[0], m.posiciones, caja);
  const muscular = M.dibujarLaFila(m.filas[1], m.posiciones, caja);
  assert.notDeepEqual(adiposa.dominio, muscular.dominio, 'cada línea con su escala');
  assert.ok(adiposa.dominio.desde > 0 && adiposa.dominio.hasta < 30, `la adiposa no se lee en 0 a 68 kg (${JSON.stringify(adiposa.dominio)})`);
  assert.equal(M.textoDesdeLaPrimera(m.filas[1]), '+0,5 kg desde el 6 sept');
});
