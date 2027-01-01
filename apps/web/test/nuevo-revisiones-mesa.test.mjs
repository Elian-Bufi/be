/**
 * Preparar una revisión (`app/nuevo/personas/ficha/revisiones/mesa/`): el período de entrada, lo que se vio con su tramo, qué falta, lo que
 * se registra (contra el contrato de verdad), las bandas con su gráfico y la dirección.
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

const R = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/reglas.ts');
const B = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/bandas.ts');
const Dir = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/direccion.ts');
const { idLocalDe } = await import('../src/app/pro/advisees/informe/armado-reglas.ts');
const D = await import('../../../packages/domain/dist/index.js');

const HOY = '2026-12-25';
const ID = '11111111-1111-4111-8111-111111111111';
const OTRO = '22222222-2222-4222-8222-222222222222';
const PERIODO = { desde: '2026-12-14', hasta: HOY };
const KCAL = B.graficoDeLaBanda('ENERGY', null);
const SENTADILLA = { clave: `e:${ID}`, exerciseId: ID, nombre: 'Sentadilla con barra', sesiones: 30, unidad: 'kg' };
const CARGA = B.graficoDeLaBanda('carga', SENTADILLA);
const escrito = (v, titulo, explicacion) => ({ ...v, title: titulo, explanation: explicacion });
const conDos = () => {
  const uno = escrito(R.vistoEn([KCAL], PERIODO, { desde: '2026-12-16', hasta: '2026-12-20' }), 'Fin de semana', 'El finde comiste más liviano.');
  const dos = escrito(R.vistoEn([CARGA], PERIODO, { desde: '2026-12-18', hasta: '2026-12-18' }), 'La carga', 'Subiste la carga.');
  return R.sumarVisto(R.sumarVisto(R.enBlanco(PERIODO), uno), dos);
};
const completa = () => ({ ...conDos(), resultado: 'ADJUST', porQue: ' Porque sí. ', sigue: 'Sumar 10 g de proteínas', cuando: { tipo: 'EN_SEMANAS', semanas: 4 } });
const PARA = { area: 'nutricion', zona: 'America/Argentina/Buenos_Aires', hoy: HOY, conInforme: true, registros: [], objetivo: null, instantanea: null };

test('el período de entrada: desde la última; sin ninguna, desde que empezó, y nunca más de 92 días', () => {
  assert.deepEqual(R.periodoDeEntrada([{ instante: '2026-11-10T15:00:00.000Z' }, { instante: '2026-12-14T15:00:00.000Z' }], '2026-01-05', HOY), PERIODO);
  assert.deepEqual(R.periodoDeEntrada([], '2026-12-02', HOY), { desde: '2026-12-02', hasta: HOY });
  assert.equal(R.periodoDeEntrada([], '2026-01-05', HOY).desde, D.sumarDias(HOY, -91));
  assert.equal(R.periodoDeEntrada([], null, HOY).desde, '2026-11-28');
});

test('por qué un período no sirve', () => {
  assert.equal(R.porQueNoEsUnPeriodo(PERIODO, HOY), null);
  assert.match(R.porQueNoEsUnPeriodo({ desde: '2026-12-20', hasta: '2026-12-10' }, HOY), /antes de empezar/);
  assert.match(R.porQueNoEsUnPeriodo({ desde: '2026-12-20', hasta: '2026-12-26' }, HOY), /después de hoy/);
  assert.match(R.porQueNoEsUnPeriodo({ desde: '2026-09-01', hasta: HOY }, HOY), /hasta 92 días/);
  assert.match(R.porQueNoEsUnPeriodo({ desde: '', hasta: HOY }, HOY), /las dos fechas/);
});

test('lo marcado queda como señal, con el gráfico que lo muestra entero', () => {
  const [uno, dos] = conDos().vistos;
  assert.deepEqual(uno.signals, [{ kind: 'RANGE', start: '2026-12-16', end: '2026-12-20', label: null }]);
  assert.deepEqual(dos.signals, [{ kind: 'POINT', at: { kind: 'DAY', date: '2026-12-18' }, label: null }]);
  assert.deepEqual(uno.evidence.period, { start: '2026-12-14', end: HOY });
  // Un tramo de antes de la revisión estira el gráfico, y con otro tramo vuelve a su lugar.
  const antes = R.conSenales(uno, PERIODO, [R.laSenal({ desde: '2026-11-01', hasta: '2026-11-05' })]);
  assert.deepEqual(antes.evidence.period, { start: '2026-11-01', end: HOY });
  assert.deepEqual(R.conSenales(antes, PERIODO, []).evidence.period, { start: '2026-12-14', end: HOY });
  // Con un tope, y con lo marcado adentro.
  const viejo = R.losDiasDelGrafico(PERIODO, [{ desde: '2025-06-01', hasta: '2025-06-10' }]);
  assert.equal(D.diasEntreFechas(viejo.start, viejo.end) + 1, D.DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO);
  // Dos muy separados: el último entra siempre.
  const [lejos, cerca] = [{ desde: '2025-01-01', hasta: '2025-01-05' }, { desde: '2026-12-01', hasta: '2026-12-05' }];
  const separados = R.losDiasDelGrafico(PERIODO, [lejos, cerca]);
  assert.ok(separados.start <= cerca.desde && separados.end >= cerca.hasta && separados.end <= HOY);
  assert.ok(D.diasEntreFechas(separados.start, separados.end) + 1 <= D.DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO);
  // Uno que solo no entra: se dice antes de sumarlo.
  const justo = { desde: D.sumarDias(HOY, 1 - D.DIAS_MAXIMOS_DEL_GRAFICO_ADJUNTO), hasta: HOY };
  assert.deepEqual([R.noEntraEnUnGrafico(justo), R.noEntraEnUnGrafico({ ...justo, desde: D.sumarDias(justo.desde, -1) })], [false, true]);
});

test('con otro período, cada gráfico se acomoda y las señales quedan', () => {
  const e = R.conPeriodo(conDos(), { desde: '2026-12-17', hasta: HOY });
  assert.deepEqual(e.vistos.map((v) => v.evidence.period.start), ['2026-12-16', '2026-12-17']);
  assert.equal(e.vistos[0].signals[0].start, '2026-12-16');
});

test('las letras van corridas en toda la revisión', () => {
  const { vistos } = conDos();
  assert.deepEqual(R.loMarcado(vistos).map((m) => [m.letra, m.dias.desde, m.visto]), [
    ['A', '2026-12-16', idLocalDe(vistos[0])],
    ['B', '2026-12-18', idLocalDe(vistos[1])],
  ]);
});

test('al sacar o mover uno, el resumen en imágenes sigue nombrando al suyo', () => {
  const e = { ...conDos(), recap: { ...D.RECAP_POR_DEFECTO, items: [{ kind: 'FINDING', finding: 2 }] } };
  const [a, b] = e.vistos.map(idLocalDe);
  assert.equal(R.moverVisto(e, b, -1).recap.items[0].finding, 1);
  assert.equal(R.sacarVisto(e, a).recap.items[0].finding, 1);
  assert.deepEqual(R.sacarVisto(e, b).recap.items, []);
  assert.deepEqual(R.reponerVisto(R.sacarVisto(e, a), e.vistos[0], 0).vistos.map(idLocalDe), [a, b]);
});

test('entran hasta seis', () => {
  let e = R.enBlanco(PERIODO);
  for (let i = 0; i < 9; i++) e = R.sumarVisto(e, R.vistoEn([KCAL], PERIODO, null));
  assert.equal(e.vistos.length, 6);
});

test('lo marcado en la ficha entra con su frase; lo que no es un gráfico de estos queda donde estaba', () => {
  const de = (note, mas = {}) => ({ chart: 'ANALYSIS', graph: KCAL, titulo: 'Calorías', period: { start: '2026-12-01', end: '2026-12-10' }, note, ...mas });
  const { escrito: e, entraron } = R.deLoMarcadoEnLaFicha([de('Comió menos'), { chart: 'WEIGHT', period: { start: '2026-12-01', end: '2026-12-10' }, note: 'x' }, de('y'.repeat(120))], R.enBlanco(PERIODO));
  assert.equal(entraron.length, 2);
  assert.deepEqual([e.vistos[0].title, e.vistos[0].explanation], ['Comió menos', '']);
  assert.deepEqual([e.vistos[1].title, e.vistos[1].explanation.length], ['', 120]);
  assert.deepEqual(e.vistos[0].evidence.period, { start: '2026-12-01', end: '2026-12-10' });
});

test('el borrador entra en el contrato, a medio escribir y completo, y vuelve igual', () => {
  for (const e of [R.enBlanco(PERIODO), conDos(), completa()]) {
    const cuerpo = R.paraGuardar(e, HOY);
    D.GuardarBorradorDeInformeRequestSchema.parse({ expectedVersion: 0, ...cuerpo });
    assert.equal(R.huella(R.paraGuardar(R.deLoGuardado(JSON.parse(JSON.stringify(cuerpo))), HOY)), R.huella(cuerpo));
  }
});

test('qué falta, en el orden de la pantalla', () => {
  const con = { conInforme: true, delObjetivo: [{ lugar: 'mesa-objetivo-kcal', texto: 'Faltan las calorías.' }], hoy: HOY };
  assert.deepEqual(R.loQueFalta(R.enBlanco(PERIODO), con).map((f) => f.lugar), [R.LUGAR.vistos, R.LUGAR.resultado, R.LUGAR.porQue, R.LUGAR.sigue]);
  assert.deepEqual(R.loQueFalta(completa(), con), []);
  assert.deepEqual(R.loQueFalta({ ...completa(), cuando: { tipo: 'NADA' } }, con).map((f) => f.lugar), [R.LUGAR.cuando]);
  // Al cerrar el seguimiento no hay próxima.
  assert.deepEqual(R.loQueFalta({ ...completa(), resultado: 'FINALIZE', cuando: { tipo: 'NADA' } }, con), []);
  assert.deepEqual(R.loQueFalta(completa(), { ...con, conInforme: false }).map((f) => f.lugar), [R.LUGAR.registros]);
  // Lo del objetivo cuenta solo si se decidió cambiarlo.
  assert.deepEqual(R.loQueFalta({ ...completa(), resultado: 'CHANGE_OBJECTIVE' }, con).map((f) => f.lugar), ['mesa-objetivo-kcal']);
  const sinContar = R.cambiarVisto(completa(), idLocalDe(completa().vistos[0]), (v) => v);
  assert.equal(R.loQueFalta(sinContar, con).length, 0);
  const e = completa();
  const vacia = R.cambiarVisto(e, idLocalDe(e.vistos[1]), (v) => ({ ...v, explanation: ' ' }));
  assert.match(R.loQueFalta(vacia, con)[0].texto, /la 2/);
});

test('ningún texto de lo que falta usa palabras que no van en pantalla', () => {
  const todo = R.loQueFalta({ ...conDos(), vistos: conDos().vistos.map((v) => ({ ...v, title: '', explanation: '', evidence: null })) }, { conInforme: false, delObjetivo: [], hoy: HOY });
  for (const { texto } of todo) assert.doesNotMatch(texto, /hallazgo|evidencia|señal|fundamento/i);
});

test('lo que se registra entra en el contrato de cada área, con y sin el informe', () => {
  const con = R.cuerpoDelRegistro(completa(), PARA);
  D.RegistrarRevisionRequestSchema.parse(con);
  assert.deepEqual([con.interpretation, con.rationale, con.nextAction.nextReviewAt, con.report.findings.length], ['', 'Porque sí.', '2027-01-22', 2]);
  D.RegistrarRevisionDeEntrenamientoRequestSchema.parse(R.cuerpoDelRegistro(completa(), { ...PARA, area: 'entrenamiento' }));
  const sin = R.cuerpoDelRegistro(completa(), { ...PARA, conInforme: false, registros: [{ type: 'EXECUTION', id: OTRO }] });
  D.RegistrarRevisionRequestSchema.parse(sin);
  assert.equal(sin.report, undefined);
  assert.match(sin.interpretation, /Fin de semana/);
  // Solo el gráfico de esta área: el de la carga es de Entrenamiento.
  assert.equal(sin.attachedCharts.length, 1);
});

test('cerrar el seguimiento no lleva fecha, aunque se haya elegido antes', () => {
  assert.equal(R.cuerpoDelRegistro({ ...completa(), resultado: 'FINALIZE' }, PARA).nextAction.nextReviewAt, undefined);
  assert.equal(R.paraGuardar({ ...completa(), resultado: 'FINALIZE' }, HOY).decision.nextAction.nextReviewAt, null);
});

test('cada banda tiene su gráfico y del gráfico se vuelve a la banda', () => {
  for (const b of ['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT', 'peso', 'carga', 'repeticiones', 'rir']) {
    const g = B.graficoDeLaBanda(b, SENTADILLA);
    D.GraficoDelEnfoqueSchema.parse(g);
    assert.deepEqual(B.bandasDelGrafico(g), B.esDelEjercicio(b) ? { bandas: ['carga', 'repeticiones', 'rir'], ejercicio: { clave: SENTADILLA.clave, unidad: 'kg' } } : { bandas: [b], ejercicio: null });
  }
  assert.equal(B.graficoDeLaBanda('carga', null), null);
  assert.equal(B.bandasDelGrafico({ kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: null, bodyMetric: null }), null);
});

test('las tres del ejercicio son un solo gráfico, sin serie fija: el que dibuja el informe', () => {
  assert.deepEqual(CARGA, { kind: 'SUGGESTED', chartId: 'entrenamiento.carga-repeticiones-y-rir', exercise: { kind: 'FIXED', exerciseKey: SENTADILLA.clave, unit: 'kg', setIndex: null }, bodyMetric: null });
  assert.deepEqual(B.graficoDeLaBanda('rir', SENTADILLA), CARGA);
  // Uno guardado con una serie fija no es el de la mesa: se dice su nombre y no se dibuja otra cosa.
  assert.equal(B.bandasDelGrafico({ ...CARGA, exercise: { ...CARGA.exercise, setIndex: 1 } }), null);
  assert.equal(B.bandasDelGrafico({ kind: 'CUSTOM', title: 'Carga', series: [{ metricId: 'entrenamiento.carga', exerciseKey: SENTADILLA.clave, setIndex: 1, unit: 'kg' }], mode: 'PANELS' }), null);
});

test('en qué se vio: la medida, o el ejercicio por su nombre', () => {
  const comoSeLlama = (clave) => (clave === SENTADILLA.clave ? SENTADILLA.nombre : null);
  assert.equal(B.enQueMedidas([CARGA], comoSeLlama), SENTADILLA.nombre);
  assert.equal(B.enQueMedidas([KCAL, B.graficoDeLaBanda('peso', null), CARGA], comoSeLlama), `Calorías, Peso y ${SENTADILLA.nombre}`);
  assert.equal(B.enQueMedidas([], comoSeLlama), '');
  // De un ejercicio sin sesiones en lo que se leyó no se sabe el nombre.
  assert.equal(B.enQueMedidas([CARGA], () => null), 'Carga, repeticiones y RIR');
});

test('todo gráfico sugerido que BE conoce tiene su nombre', () => {
  for (const g of D.GRAFICOS_SUGERIDOS) assert.notEqual(B.nombreDelGrafico({ kind: 'SUGGESTED', chartId: g.id, exercise: null, bodyMetric: null }), 'Un gráfico', g.id);
});

test('qué bandas se ven según el área y las comidas', () => {
  const con = { conPeso: true, conEjercicio: true };
  assert.deepEqual(B.lasBandas('nutricion', 'kcal', con), ['ENERGY', 'peso']);
  assert.deepEqual(B.lasBandas('nutricion', 'macros', { ...con, conPeso: false }), ['PROTEIN', 'CARBOHYDRATE', 'FAT']);
  assert.deepEqual(B.lasBandas('entrenamiento', 'kcal', con), ['carga', 'repeticiones', 'rir']);
  assert.deepEqual(B.lasBandas('las-dos', 'grasas', con), ['FAT', 'peso', 'carga', 'repeticiones', 'rir']);
});

test('la dirección guarda qué se mira y nunca lo que se escribe', () => {
  const leer = (q) => Dir.leerLaMesa(new URLSearchParams(q));
  const m = leer('id=p1&vista=revisiones&area=nutricion&preparar=nutricion&ve=las-dos&comidas=macros&cuanto=8');
  assert.deepEqual([m.preparar, m.ve, m.comidas, m.cuanto], ['nutricion', 'las-dos', 'macros', '8']);
  const href = Dir.hrefDeLaMesaDeRevision(m);
  const deNuevo = leer(href.split('?')[1]);
  assert.deepEqual({ ...deNuevo, pagina: null }, { ...m, pagina: null });
  // Cerrarla deja la página como estaba; registrar abre la que quedó.
  assert.doesNotMatch(Dir.hrefDeLaMesaDeRevision({ ...m, preparar: null }), /preparar|ve=|comidas|cuanto/);
  assert.match(Dir.hrefDeLaMesaDeRevision({ ...m, preparar: null, revision: ID }), new RegExp(`revision=${ID}`));
  assert.deepEqual([leer('preparar=cualquiera').preparar, leer('').ve, leer('comidas=x').comidas], [null, null, 'kcal']);
});

test('las versiones del plan del mismo día van en una sola marca', () => {
  const v = (area, dia, numero) => ({ area, dia, numero });
  assert.deepEqual(B.versionesPorDia([v('NUTRICION', '2027-01-01', 1), v('ENTRENAMIENTO', '2027-01-01', 1)]), [{ dia: '2027-01-01', area: null, texto: 'los dos planes' }]);
  assert.deepEqual(B.versionesPorDia([v('ENTRENAMIENTO', '2027-01-01', 2), v('ENTRENAMIENTO', '2027-01-01', 1), v('ENTRENAMIENTO', '2027-01-09', 3)]), [
    { dia: '2027-01-01', area: 'ENTRENAMIENTO', texto: 'plan v1 y v2' },
    { dia: '2027-01-09', area: 'ENTRENAMIENTO', texto: 'plan v3' },
  ]);
  assert.equal(B.versionesPorDia([v('NUTRICION', '2027-01-01', null)])[0].texto, 'plan');
});

test('los rótulos de los planes no se pisan entre sí, ni con las revisiones, ni se salen', () => {
  const caja = { ancho: 760, rem: 16 };
  const lado = (rotulos, circulos = [], c = caja) => B.ladoDeLosRotulos(rotulos.map(([en, texto]) => ({ en, texto })), circulos, c);
  assert.deepEqual(lado([[10, 'plan v1'], [50, 'plan v2']]), ['afuera', 'afuera']);
  assert.deepEqual(lado([[97, 'plan v4']]), ['adentro'], 'contra el borde, hacia adentro');
  // Dos en la misma semana: se lee uno, entero. Antes se escribían los dos, uno arriba del otro.
  assert.deepEqual(lado([[95, 'los dos planes'], [99.5, 'los dos planes']]), ['adentro', null]);
  assert.deepEqual(lado([[50, 'plan v1']], [55]), ['adentro'], 'del otro lado del círculo de una revisión');
  assert.deepEqual(lado([[50, 'plan v1']], [45, 55]), [null], 'entre dos revisiones no entra');
  assert.deepEqual(lado([[50, 'plan v1']], [50]), ['afuera'], 'la revisión de ese mismo día no molesta');
  assert.deepEqual(lado([[50, 'plan v1']], [], { ancho: 0, rem: 16 }), [null], 'sin medir, todavía nada');
});
