/**
 * El informe de una revisión como se lee en su cajón (`app/nuevo/personas/ficha/revisiones/informe.ts`): qué se dibuja de cada hallazgo,
 * qué se dice en lugar de lo que no se puede dibujar y con qué medidas.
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

const I = await import('../src/app/nuevo/personas/ficha/revisiones/informe.ts');
const G = await import('../src/app/pro/advisees/informe/instantanea-reglas.ts');
const { claveDelGraficoDelInforme, valoresDeLosPuntos } = await import('@be/domain');

const KCAL = { kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null };
const PESO = { kind: 'CUSTOM', title: 'Peso', series: [{ metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: 'kg' }], mode: 'PANELS' };
const PERIODO = { start: '2026-12-01', end: '2026-12-14' };
const guardado = (graph, title, puntos) => ({ key: claveDelGraficoDelInforme(graph), title, period: PERIODO, series: [{ metricId: 'nutricion.energia', label: title, unit: 'kcal', values: valoresDeLosPuntos(puntos, PERIODO) }] });
const informe = (findings, chartData) => ({
  reviewId: 'r',
  area: 'NUTRITION',
  adviseeId: 'a',
  version: { number: 2, recordedAt: '2026-12-14T15:00:00Z', reason: 'Faltaba un día', previousNumber: 1 },
  period: { ...PERIODO, timeZone: 'America/Argentina/Buenos_Aires' },
  author: { name: 'Lic.', license: null },
  decision: { result: 'ADJUST', rationale: '', nextAction: { description: '', nextReviewAt: null } },
  findings,
  recap: {},
  progress: { physical: null, strength: null, consistency: null },
  dataAsOf: '2026-12-26',
  ...(chartData === undefined ? {} : { chartData }),
});
const conGraficos = (charts, signals = []) => ({ number: 1, title: 'Comió menos los fines de semana', explanation: 'Los sábados baja.\n\nEl domingo también.', evidence: { kind: 'CHARTS', period: PERIODO, charts }, signals });

test('un gráfico se dibuja con lo que quedó guardado; sin guardar o sin permiso, se dice y no se inventa', () => {
  const g = guardado(KCAL, 'Calorías por día', [['2026-12-01', 1800], ['2026-12-02', 1900]]);
  const i = I.elInforme(informe([conGraficos([{ graph: KCAL, availability: 'AVAILABLE' }, { graph: PESO, availability: 'AVAILABLE' }])], { dataAsOf: '2026-12-14', charts: [g] }));
  const [h] = i.hallazgos;
  assert.deepEqual(h.parrafos, ['Los sábados baja.', 'El domingo también.']);
  assert.equal(h.vio.tipo, 'graficos');
  assert.deepEqual(h.vio.graficos.map((x) => [x.como, x.titulo]), [['guardado', 'Calorías por día'], ['sin-guardar', 'Peso']]);
  assert.equal(h.vio.graficos[0].guardado, g);
  assert.equal(i.datosAl, '2026-12-14');
  assert.ok(I.conDibujosGuardados(i));
  assert.deepEqual([i.version, i.motivo], [2, 'Faltaba un día']);

  // El permiso de hoy manda, aunque el dibujo esté guardado.
  const sinPermiso = I.elInforme(informe([conGraficos([{ graph: KCAL, availability: 'UNAVAILABLE' }])], { dataAsOf: '2026-12-14', charts: [g] }));
  assert.deepEqual([sinPermiso.hallazgos[0].vio.graficos[0].como, sinPermiso.hallazgos[0].vio.graficos[0].guardado], ['no-se-ve', null]);
  assert.ok(!I.conDibujosGuardados(sinPermiso));

  // Un informe de antes, que no guardó ningún dibujo.
  const deAntes = I.elInforme(informe([conGraficos([{ graph: KCAL, availability: 'AVAILABLE' }])]));
  assert.deepEqual([deAntes.datosAl, deAntes.hallazgos[0].vio.graficos[0].como], [null, 'sin-guardar']);
  assert.match(I.EN_LUGAR_DEL_GRAFICO['sin-guardar'], /no guardó su dibujo/);
});

test('las señales: todas se dicen con su letra, y sobre el dibujo van las de un tramo o un día', () => {
  const senales = [
    { letter: 'A', kind: 'RANGE', start: '2026-12-05', end: '2026-12-06', label: 'El fin de semana' },
    { letter: 'B', kind: 'POINT', at: { kind: 'DAY', date: '2026-12-10' }, label: null, siteKey: null },
    { letter: 'C', kind: 'POINT', at: { kind: 'SESSION', sessionId: 's' }, label: null, siteKey: null },
  ];
  const [h] = I.elInforme(informe([conGraficos([{ graph: KCAL, availability: 'AVAILABLE' }], senales)])).hallazgos;
  assert.deepEqual(h.senales.map((s) => s.letra), ['A', 'B', 'C']);
  assert.match(h.senales[0].texto, /^El fin de semana · /);
  assert.deepEqual(h.sobreElDibujo, [
    { letra: 'A', tipo: 'TRAMO', desde: '2026-12-05', hasta: '2026-12-06' },
    { letra: 'B', tipo: 'PUNTO', desde: '2026-12-10', hasta: '2026-12-10' },
  ]);
});

test('dos tomas: cada medida con lo de antes, lo de ahora y el cambio; si una no se puede ver, ninguna fila', () => {
  const toma = (takeId, date, availability = 'AVAILABLE') => ({ takeId, date, availability });
  const figura = (compared) => ({
    number: 2,
    title: 'Bajó la cintura',
    explanation: '',
    evidence: { kind: 'FIGURE', currentTake: toma('t2', '2026-12-14'), comparedTake: compared, measures: [{ key: 'perimetro-cintura', current: { value: 80, unit: 'cm' }, compared: { value: 82.5, unit: 'cm' } }, { key: 'peso', current: { value: 70, unit: 'kg' }, compared: { value: 70, unit: 'kg' } }] },
    signals: [{ letter: 'A', kind: 'POINT', at: { kind: 'TAKE', takeId: 't2' }, label: null, siteKey: 'perimetro-cintura' }],
  });
  const [h] = I.elInforme(informe([figura(toma('t1', '2026-11-02'))])).hallazgos;
  assert.equal(h.vio.tipo, 'tomas');
  assert.deepEqual([h.vio.seVe, h.vio.antes, h.vio.ahora], [true, '2026-11-02', '2026-12-14']);
  assert.deepEqual(h.vio.filas.map((f) => [f.antes, f.ahora, f.sinCambio, f.letras.join('')]), [['82,5 cm', '80 cm', false, 'A'], ['70 kg', '70 kg', true, '']]);
  assert.deepEqual(h.sobreElDibujo, []);
  const [sin] = I.elInforme(informe([figura(toma('t1', null, 'UNAVAILABLE'))])).hallazgos;
  assert.deepEqual([sin.vio.seVe, sin.vio.filas.length], [false, 0]);
});

test('dos fotos: cada una como la da el informe, y una retirada no es lo mismo que una que no se puede ver', () => {
  const foto = (checkId, date, state) => ({ checkId, date, state, imagePath: null });
  const [h] = I.elInforme(informe([{ number: 3, title: 'De frente', explanation: 'Se nota.', evidence: { kind: 'PHOTOS', pose: 'FRONT', mode: 'CURTAIN', checkA: foto('c1', '2026-11-02', 'WITHDRAWN'), checkB: foto('c2', '2026-12-14', 'AVAILABLE') }, signals: [] }])).hallazgos;
  assert.equal(h.vio.tipo, 'fotos');
  assert.deepEqual([h.vio.pose, h.vio.como], ['FRONT', 'cortina']);
  assert.deepEqual(h.vio.lados.map((l) => [l.chequeoId, l.dia, l.como]), [['c1', '2026-11-02', 'retirada'], ['c2', '2026-12-14', 'se-ve']]);
  const [otro] = I.elInforme(informe([{ number: 3, title: 'De frente', explanation: '', evidence: { kind: 'PHOTOS', pose: 'FRONT', mode: 'SIDE_BY_SIDE', checkA: foto('c1', null, 'UNAVAILABLE'), checkB: foto('c2', null, 'UNAVAILABLE') }, signals: [] }])).hallazgos;
  assert.deepEqual([otro.vio.como, ...otro.vio.lados.map((l) => l.como)], ['lado', 'no-se-ve', 'no-se-ve']);
});

test('las medidas del dibujo: la letra no cambia con el ancho, y el dibujo entra en lo que hay', () => {
  const [angosto, ancho, sinMedir] = [I.medidasDelDibujo(318), I.medidasDelDibujo(496), I.medidasDelDibujo(0)];
  assert.deepEqual([angosto.ancho, ancho.ancho, sinMedir.ancho], [300, 480, I.ANCHO_SIN_MEDIR]);
  assert.deepEqual([angosto.letra, angosto.letraChica], [ancho.letra, ancho.letraChica]);
  assert.ok(angosto.letraChica >= 11, 'la letra más chica se lee');
  assert.equal(I.medidasDelDibujo(120).ancho, 260);
  for (const a of [261, 318, 495, 499, 500, 777]) assert.ok(I.medidasDelDibujo(a).ancho <= a, 'el dibujo nunca se achica para entrar');
  assert.ok(I.medidasDelDibujo(900, true).letra > ancho.letra, 'para presentar, más grande');

  // Con esas medidas, la cuenta de la presentación y el PDF deja todo adentro del dibujo.
  const g = guardado(KCAL, 'Calorías por día', [['2026-12-01', 1800], ['2026-12-02', 1900], ['2026-12-05', 1500], ['2026-12-14', 2100]]);
  for (const m of [angosto, ancho, I.medidasDelDibujo(900, true)]) {
    const geo = G.geometriaDeLaInstantanea(g, m, { senales: [{ tipo: 'TRAMO', desde: '2026-12-05', hasta: '2026-12-06' }], datosAl: '2026-12-14', revision: PERIODO });
    const [c] = geo.carriles;
    assert.ok(geo.izquierda >= m.margenIzquierdo && geo.derecha <= m.ancho, 'el trazo no pasa de los márgenes');
    for (const p of c.puntos) assert.ok(p.x >= geo.izquierda && p.x <= geo.derecha && p.y >= c.arriba - 1 && p.y <= c.abajo + 1, `el punto del ${p.fecha} queda adentro`);
    // Los días sin registro van en su tira, debajo de la base: no son un cero.
    assert.ok(c.huecos.length > 0 && c.yDeLaTira !== null && c.yDeLaTira > c.abajo, 'los días sin registro, debajo de la base');
    assert.ok(geo.alto > c.abajo, 'queda lugar para las fechas');
  }
});
