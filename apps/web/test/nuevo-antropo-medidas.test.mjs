/**
 * Antropometría, en la versión nueva: qué se midió, cuánto cambió y cómo se dice (`ficha/antropometria/lectura.ts`), una toma abierta
 * (`lectura-de-la-toma.ts`), las fotos (`lectura-de-las-fotos.ts`) y dónde va cada medida en la figura (`figura.ts`). La muestra tiene
 * la forma de las lecturas reales: se comprueba contra sus contratos.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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

const L = await import('../src/app/nuevo/personas/ficha/antropometria/lectura.ts');
const T = await import('../src/app/nuevo/personas/ficha/antropometria/lectura-de-la-toma.ts');
const F = await import('../src/app/nuevo/personas/ficha/antropometria/lectura-de-las-fotos.ts');
const G = await import('../src/app/nuevo/personas/ficha/antropometria/figura.ts');
const D = await import('../../../packages/domain/dist/index.js');

const CARPETA = new URL('../src/app/nuevo/personas/ficha/antropometria/', import.meta.url);
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = readdirSync(CARPETA)
  .filter((a) => /\.tsx?$/.test(a))
  .map((a) => ({ archivo: a, codigo: sinComentarios(readFileSync(new URL(a, CARPETA), 'utf8').replace(/\r\n/g, '\n')) }));

// ─── Una muestra chica, con la forma que devuelve la API ──────────────────────────────────────

const HOY = '2026-12-25';
const ZONA = 'America/Argentina/Buenos_Aires';
/** El espacio que no se corta, entre un número y su unidad y en las fechas. */
const U = '\u00a0';
const suelto = (s) => s.replaceAll(U, ' ');
const PRO = 'f81ba43a-0957-40ef-9f22-2ea547cf11bb';
const PERSONA = '00000001-0000-4000-8000-000000000000';
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const PROTOCOLO = id(900);
const OTRO_PROTOCOLO = id(901);

const DIAS = ['2025-12-14', '2026-02-10', '2026-06-26', '2026-11-14', '2026-12-11'];
const [T1, T2, T3, T4, T5] = DIAS.map((_, i) => id(10 + i));
const DE = { [T1]: DIAS[0], [T2]: DIAS[1], [T3]: DIAS[2], [T4]: DIAS[3], [T5]: DIAS[4] };
const en = (toma) => `${DE[toma]}T12:00:00.000Z`;
/** Cada medida con su valor en cada toma; `null`, sin medir. */
const VALORES = {
  peso: [71.5, 69, 65, 63.5, 63.5],
  talla: [166, 166, 166, 166.1, 166.2],
  'perimetro-cintura': [84.3, 80, 77.1, 74.7, 74.7],
  'perimetro-muslo': [58, 57, 56, 54.8, 54.5],
  'pliegue-pantorrilla': [20, 18, null, 14, 13.5],
};
const UNIDAD = { peso: 'kg', talla: 'cm', 'pliegue-pantorrilla': 'mm' };
let n = 1000;
const punto = (toma, value, unit, mas = {}) => ({ occurredAt: en(toma), recordedAt: en(toma), value, unit, sourceEvaluationId: toma, sourceId: id((n += 1)), dataClass: 'MEASURED', comparabilityGroup: 'cmp-1', correctionState: 'EFFECTIVE', incomparableWithPrevious: [], ...mas });
const grupo = (unit, mas = {}) => ({ comparabilityGroup: 'cmp-1', protocolVersionId: PROTOCOLO, protocolName: 'ISAK, perfil restringido', methodVersionId: null, unit, ...mas });
const respuesta = (tomas, valores = VALORES, partialView = false) => ({
  adviseeId: PERSONA,
  period: { start: DE[tomas[0]], end: DE[tomas[tomas.length - 1]], timeZone: ZONA },
  metrics: Object.entries(valores).map(([metricCode, v]) => {
    const unit = UNIDAD[metricCode] ?? 'cm';
    return { metricCode, series: tomas.flatMap((t) => (v[Object.keys(DE).indexOf(t)] == null ? [] : [punto(t, v[Object.keys(DE).indexOf(t)], unit)])), gaps: [], comparability: { groups: [grupo(unit)] } };
  }),
  partialView,
  honesty: { interpolated: false, imputed: false, carriedForward: false },
});
const EVOLUCION = [respuesta([T1, T2]), respuesta([T3]), respuesta([T4, T5])];
const LISTA = [T5, T4, T3, T2, T1].map((evaluationId) => ({
  evaluationId,
  adviseeId: PERSONA,
  author: { identityId: PRO, displayName: 'Lic. Julieta Arce' },
  state: 'REGISTERED',
  summary: { measurementCount: 5, derivedResultCount: 0, metrics: Object.keys(VALORES).filter((m) => VALORES[m][Object.keys(DE).indexOf(evaluationId)] !== null), annulledCount: 0 },
  occurredAt: en(evaluationId),
  registeredAt: en(evaluationId),
}));
const TOMAS = L.lasTomas(LISTA, ZONA);
const MEDIDAS = L.lasMedidas(EVOLUCION, TOMAS);
const la = (clave, de = MEDIDAS) => de.find((m) => m.clave === clave);

test('la muestra tiene la forma de las lecturas reales', () => {
  for (const data of EVOLUCION) {
    const r = D.EvolucionResponseSchema.safeParse({ data });
    assert.deepEqual(r.error?.issues.map((x) => `${x.path.join('.')}: ${x.message}`) ?? [], []);
  }
  for (const t of LISTA) assert.equal(typeof t.evaluationId, 'string');
});

// ─── Las medidas ──────────────────────────────────────────────────────────────────────────────

test('los tramos se juntan por lo que son, no por el nombre del grupo', () => {
  assert.deepEqual(TOMAS.map((t) => t.dia), DIAS, 'de la más vieja a la más nueva');
  assert.equal(la('peso').puntos.length, 5, 'los tres tramos, una sola serie');
  assert.equal(la('peso').deOtraManera.length, 0);
  assert.deepEqual(MEDIDAS.map((m) => m.clave), ['peso', 'talla', 'perimetro-cintura', 'perimetro-muslo', 'pliegue-pantorrilla'], 'lo que más se mira, primero en su familia');
  // Los tres dicen `cmp-1`, y el del medio es de otro protocolo: se ve y no se resta.
  const conOtro = EVOLUCION.map((r, i) => (i !== 1 ? r : { ...r, metrics: r.metrics.map((m) => ({ ...m, comparability: { groups: m.comparability.groups.map((g) => ({ ...g, protocolVersionId: OTRO_PROTOCOLO })) } })) }));
  const cintura = la('perimetro-cintura', L.lasMedidas(conOtro, TOMAS));
  assert.deepEqual(cintura.puntos.map((p) => p.toma), [T1, T2, T4, T5]);
  assert.deepEqual(cintura.deOtraManera.map((p) => p.toma), [T3]);
  assert.equal(L.enLaToma(cintura, T3).tipo, 'de-otra-manera');
  assert.equal(L.deATomas([cintura], T1, T3)[0].cambio, null);
  assert.equal(L.sinResta(L.deATomas([cintura], T1, T3)[0]), 'de otra manera');
});

test('mirando una toma vieja, manda cómo se tomó esa: las de antes también se comparan entre ellas', () => {
  const cambiada = (r) => ({ ...r, metrics: r.metrics.map((m) => ({ ...m, comparability: { groups: m.comparability.groups.map((g) => ({ ...g, protocolVersionId: OTRO_PROTOCOLO, protocolName: 'ISAK, perfil completo' })) } })) });
  // Las dos primeras, con el perfil completo; desde la tercera, el restringido.
  const medidas = L.lasMedidas([cambiada(EVOLUCION[0]), EVOLUCION[1], EVOLUCION[2]], TOMAS);
  const cintura = la('perimetro-cintura', medidas);
  assert.deepEqual([cintura.puntos.map((p) => p.toma), cintura.manera], [[T3, T4, T5], 'ISAK, perfil restringido · cm']);
  const desdeLaVieja = L.vistaDesde(cintura, T2);
  assert.deepEqual([desdeLaVieja.puntos.map((p) => p.toma), desdeLaVieja.manera], [[T1, T2], 'ISAK, perfil completo · cm']);
  assert.deepEqual([...new Set(desdeLaVieja.deOtraManera.map((p) => p.manera))], ['ISAK, perfil restringido · cm']);
  assert.equal(L.vistaDesde(cintura, T5), cintura, 'la de siempre, sin rehacerla');
  assert.equal(L.deATomas([cintura], T1, T2)[0].cambio.delta, -4.3, 'dos viejas, tomadas igual');
  const deLaVieja = T.losRenglones(medidas.map((m) => L.vistaDesde(m, T2)), T2, null).find((r) => r.clave === 'perimetro-cintura');
  assert.deepEqual([deLaVieja.desdeLaAnterior.delta, deLaVieja.deOtraManera], [-4.3, false]);
  // La primera de la manera nueva: hay de antes, y no se restan.
  const primera = T.losRenglones(medidas.map((m) => L.vistaDesde(m, T3)), T3, null).find((r) => r.clave === 'perimetro-cintura');
  assert.deepEqual([primera.desdeLaAnterior, primera.deOtraManera], [null, true]);
});

test('lo que falta se dice, y no es un cero', () => {
  const pliegue = la('pliegue-pantorrilla');
  assert.deepEqual(L.enLaToma(pliegue, T3), { tipo: 'falta', porQue: 'sin-medir' });
  assert.equal(L.faltaEnElMedio(TOMAS, pliegue.puntos[1], pliegue.puntos[2]), true, 'el tramo va punteado');
  assert.equal(L.faltaEnElMedio(TOMAS, pliegue.puntos[2], pliegue.puntos[3]), false);
  // Está en la toma y no tiene valor en la evolución: se anuló.
  const conAnulada = TOMAS.map((t) => (t.id === T3 ? { ...t, metricas: new Set([...t.metricas, 'pliegue-pantorrilla']) } : t));
  assert.equal(L.enLaToma(la('pliegue-pantorrilla', L.lasMedidas(EVOLUCION, conAnulada)), T3).porQue, 'anulada');
  const gemela = { ...TOMAS[4], id: id(77), en: '2026-12-11T18:00:00.000Z' };
  assert.equal(L.faltaEnElMedio([...TOMAS, { ...gemela, dia: DIAS[3], en: '2026-11-14T18:00:00.000Z' }], la('peso').puntos[3], la('peso').puntos[4]), false, 'otra del mismo día no corta la línea');
});

test('si hubo dos el mismo día, cada una dice su hora; con una sola alcanza el día', () => {
  const [ultima] = LISTA;
  const conDos = L.lasTomas([{ ...ultima, evaluationId: id(77), occurredAt: '2026-12-11T18:05:00.000Z' }, ...LISTA], ZONA);
  assert.deepEqual(conDos.map((t) => t.hora), [null, null, null, null, '09:00', '15:05']);
  assert.equal(suelto(L.cuandoFue(conDos[5], HOY)), `${suelto(L.cuandoFue(TOMAS[4], HOY))}, 15:05`);
  assert.deepEqual(L.unaPorDia(conDos, (t) => t.dia).map((t) => t.id), [T1, T2, T3, T4, id(77)], 'la fecha se escribe una vez, en la última');
});

test('una toma solo de peso no es la que abre la figura', () => {
  const soloPeso = { ...TOMAS[4], id: id(78), en: '2026-12-20T12:00:00.000Z', dia: '2026-12-20', metricas: new Set(['peso']) };
  const conAlgo = L.conAlgoDe([...TOMAS, soloPeso], MEDIDAS.filter((m) => m.familia === 'perimetros'));
  assert.equal(conAlgo[conAlgo.length - 1].id, T5);
  assert.deepEqual(L.conAlgoDe([soloPeso], MEDIDAS), []);
});

test('una diferencia es una resta: con su signo, sus decimales y sin restos', () => {
  const peso = L.cambio(la('peso'));
  assert.deepEqual([peso.delta, peso.dias], [-8, 362]);
  assert.equal(L.laResta(la('peso'), peso.delta), '−8,0');
  assert.equal(L.laRestaDicha(la('peso'), peso.delta), `8,0${U}kg menos`);
  assert.equal(L.cambio(la('perimetro-cintura')).delta, -9.6, 'sin 9,599999');
  assert.equal(L.cambio(la('peso'), '2026-11-01').delta, 0);
  assert.equal(L.laResta(la('peso'), 0), 'igual');
  assert.equal(L.laRestaDicha({ decimales: 1, unidad: '%' }, -6.1), `6,1${U}puntos menos`, 'lo que ya es un porcentaje se resta en puntos');
  assert.equal(L.cambio(la('peso'), '2026-12-01'), null, 'con una sola no hay resta');
  assert.equal(L.elValor(la('perimetro-muslo'), 58), '58,0', 'con los decimales de su serie');
  // La flecha no dice si está bien: un solo tono, el de lo que acompaña.
  const css = readFileSync(new URL('antropometria.css', CARPETA), 'utf8');
  const suyas = [...css.matchAll(/\.be-antropo-cambio[^{]*> svg \{([^}]*)\}/g)].map((m) => m[1]);
  assert.deepEqual(suyas.flatMap((s) => [...s.matchAll(/color: ([^;]+);/g)].map((m) => m[1])), ['var(--tenue)']);
});

test('la frase dice lo que pasó, en el mismo tiempo, y no por qué', () => {
  const dicha = (medidas, desde) => L.laFrase(medidas, desde, HOY).map((p) => p.texto).join('');
  assert.equal(dicha(MEDIDAS, null), `En un año, el peso pasó de 71,5 a 63,5${U}kg y la cintura, de 84,3 a 74,7${U}cm.`);
  assert.equal(dicha(MEDIDAS, '2026-11-01'), `En 4 semanas, el peso quedó en 63,5${U}kg y la cintura quedó en 74,7${U}cm.`);
  const una = L.lasMedidas([respuesta([T5])], TOMAS);
  assert.equal(suelto(dicha(una, null)), 'El 11 dic, el peso dio 63,5 kg. Con otra toma se ve cuánto cambió.');
  assert.equal(dicha([], null), '');
});

test('los plazos se cuentan desde la última toma, y solo aparecen si dicen algo distinto', () => {
  assert.deepEqual(L.desdesQueHay(TOMAS), ['3m', '6m', 'todo'], 'con un año justo, «Un año» es lo mismo que «Desde la primera»');
  assert.equal(L.desdePorOmision(TOMAS), 'todo');
  const conVieja = [{ dia: '2025-08-01' }, ...TOMAS];
  assert.equal(L.desdePorOmision(conVieja), '1a');
  assert.deepEqual(L.desdesQueHay([TOMAS[4]]), ['todo']);
});

test('unas fechas propias: valen si hay una toma adentro, y se ve lo que se veía entonces', () => {
  const rango = { desde: '2026-01-15', hasta: '2026-07-01' };
  assert.deepEqual(L.elTiempo(TOMAS, { desde: '3m', rango }), { plazo: null, ...rango }, 'mandan sobre el plazo');
  assert.equal(L.elTiempo(TOMAS, { desde: '3m', rango: { desde: '2020-01-01', hasta: '2020-02-01' } }).plazo, '3m', 'sin ninguna adentro, no');
  assert.deepEqual(L.elTiempo(TOMAS, { desde: null, rango: null }), { plazo: 'todo', desde: null, hasta: null });
  assert.deepEqual(TOMAS.filter((t) => L.enElTiempo(rango, t.dia)).map((t) => t.id), [T2, T3]);
  const deEntonces = L.hastaElDia(MEDIDAS, rango.hasta);
  assert.deepEqual(la('peso', deEntonces).puntos.map((p) => p.valor), [71.5, 69, 65], 'lo de después no está');
  assert.equal(la('pliegue-pantorrilla', deEntonces).puntos.length, 2);
  assert.equal(L.hastaElDia(MEDIDAS, null), MEDIDAS);
  assert.equal(L.hastaElDia(MEDIDAS, '2020-01-01').length, 0);
  const dicha = (r) => suelto(L.laFrase(L.hastaElDia(MEDIDAS, r.hasta), r.desde, HOY, r.hasta).map((p) => p.texto).join(''));
  assert.equal(dicha(rango), 'Del 10 feb al 26 jun, el peso pasó de 69,0 a 65,0 kg y la cintura, de 80,0 a 77,1 cm.', 'las fechas son las de las tomas');
  assert.equal(dicha({ desde: '2026-06-01', hasta: '2026-07-01' }), 'El 26 jun, el peso dio 65,0 kg. En esas fechas no hay otra con que compararlo.');
  assert.equal(suelto(L.lasQueCaen(2, rango, HOY)), 'Del 15 ene al 1 jul hay 2 tomas.');
  assert.equal(suelto(L.lasQueCaen(0, { desde: '2020-01-05', hasta: '2020-01-05' }, HOY)), 'El 5 ene 2020 no hay ninguna toma.');
});

test('las que abren: cuatro, y la elegida en el cuerpo entra', () => {
  assert.deepEqual(L.lasPrimeras(MEDIDAS, null).map((m) => m.clave), ['peso', 'perimetro-cintura', 'perimetro-muslo', 'pliegue-pantorrilla'], 'la talla no');
  const muchas = ['peso', 'perimetro-cintura', 'perimetro-cadera', 'perimetro-muslo', 'perimetro-pantorrilla'].map((clave) => ({ ...la('peso'), clave, familia: L.familiaDe(clave) }));
  assert.deepEqual(L.lasPrimeras(muchas, 'perimetro-pantorrilla').map((m) => m.clave), ['peso', 'perimetro-cintura', 'perimetro-cadera', 'perimetro-pantorrilla']);
});

test('los nombres se distinguen: hay un perímetro y un pliegue de la pantorrilla', () => {
  assert.equal(L.comoSeLlama('perimetro-pantorrilla').nombre, 'Pantorrilla');
  assert.match(L.comoSeLlama('pliegue-pantorrilla').nombre, /^Pliegue /);
  assert.equal(L.enSuFamilia(la('pliegue-pantorrilla')), 'Pantorrilla');
  const todas = Object.keys(D.FAMILIA_DE_METRICA).map((c) => L.comoSeLlama(c).nombre);
  assert.deepEqual(todas.filter((x, i) => todas.indexOf(x) !== i), [], 'ninguna se llama igual que otra');
});

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

test('la dirección guarda lo que se mira, y lo inventado no rompe nada', () => {
  const leida = (q) => L.leerMirando(new URLSearchParams(q));
  const mirando = leida(`id=${PERSONA}&vista=tomas&forma=cuerpo&familia=pliegues&medida=peso&mirada=${T4}&contra=${T2}`);
  const ida = L.hrefDeMirando(mirando, T5);
  assert.deepEqual(L.leerMirando(new URL(ida, 'http://be').searchParams), mirando, 'ida y vuelta');
  assert.equal(new URL(ida, 'http://be').searchParams.get('toma'), T5);
  const inventada = leida('vista=cualquiera&forma=x&familia=y&desde=z&como=w&pose=q');
  assert.deepEqual([inventada.vista, inventada.forma, inventada.familia, inventada.desde, inventada.como, inventada.pose], ['como-viene', 'tiempo', null, null, 'lado', null]);
  const conFechas = leida(`id=${PERSONA}&desde=2026-10-18&hasta=2026-04-04`);
  assert.deepEqual([conFechas.desde, conFechas.rango], [null, { desde: '2026-04-04', hasta: '2026-10-18' }], 'al revés se dan vuelta');
  assert.deepEqual(L.leerMirando(new URL(L.hrefDeMirando(conFechas), 'http://be').searchParams), conFechas);
  for (const q of ['desde=2026-02-30&hasta=2026-04-04', 'desde=2026-04-04', 'desde=3m&hasta=2026-04-04', 'hasta=x']) assert.equal(leida(q).rango, null, q);
  const enFotos = leida(`id=${PERSONA}&vista=fotos&como=cortina&pose=SIDE&antes=a&despues=b`);
  assert.deepEqual(L.leerMirando(new URL(L.hrefDeMirando(enFotos), 'http://be').searchParams), enFotos);
});

// ─── Una toma abierta ─────────────────────────────────────────────────────────────────────────

const medicion = (metric, value, mas = {}) => {
  const magnitude = { value, unit: UNIDAD[metric] ?? 'cm' };
  return { measurementId: id((n += 1)), evaluationId: T5, metric, magnitude, effectiveMagnitude: magnitude, origin: 'DIRECT_CAPTURE', dataClass: 'MEASURED', protocol: { protocolName: 'ISAK, perfil restringido' }, preparationReference: null, condition: 'EFFECTIVE', annulment: null, corrections: [], recordedAt: en(T5), ...mas };
};
const CINTURA = medicion('perimetro-cintura', 74.7);
const DETALLE = {
  evaluationId: T5,
  adviseeId: PERSONA,
  author: { identityId: PRO, displayName: 'Lic. Julieta Arce' },
  state: 'REGISTERED',
  context: null,
  version: 1,
  measurements: [medicion('pliegue-pantorrilla', 13.5), CINTURA, medicion('peso', 63.5)],
  derivedResults: [
    { runId: id(501), methodName: 'Cintura sobre talla', metric: 'indice-cintura-talla', magnitude: { value: 0.46, unit: '1' }, inputs: [{ measurementId: CINTURA.measurementId, metric: 'perimetro-cintura', magnitude: { value: 75, unit: 'cm' } }], supersedesRunId: null },
    { runId: id(502), methodName: 'Cintura sobre talla', metric: 'indice-cintura-talla', magnitude: { value: 0.45, unit: '1' }, inputs: [{ measurementId: CINTURA.measurementId, metric: 'perimetro-cintura', magnitude: CINTURA.magnitude }], supersedesRunId: id(501) },
  ],
  occurredAt: en(T5),
  recordedAt: en(T5),
  registeredAt: en(T5),
};

test('los renglones de una toma: antes de que llegue el detalle ya están, y después mandan los suyos', () => {
  const antes = T.losRenglones(MEDIDAS, T5, null);
  assert.deepEqual(antes.map((r) => [r.nombre, r.valor]), [['Peso', '63,5'], ['Talla', '166,2'], ['Cintura', '74,7'], ['Muslo', '54,5'], ['Pliegue de la pantorrilla', '13,5']].map(([a, b], i) => [antes[i].nombre, b]));
  const despues = T.losRenglones(MEDIDAS, T5, DETALLE);
  assert.deepEqual(despues.map((r) => r.clave), ['peso', 'perimetro-cintura', 'pliegue-pantorrilla'], 'por familia');
  const cintura = despues[1];
  assert.equal(cintura.desdeLaAnterior.delta, 0);
  assert.equal(cintura.desdeLaPrimera.delta, -9.6);
  assert.equal(suelto(T.conLaDel(la('perimetro-cintura'), cintura.desdeLaPrimera, HOY)), '9,6 cm menos que la del 14 dic 2025');
  // La misma medida dos veces: van las dos.
  const dos = T.losRenglones(MEDIDAS, T5, { ...DETALLE, measurements: [...DETALLE.measurements, medicion('perimetro-cintura', 74.95)] });
  assert.deepEqual(dos.filter((r) => r.clave === 'perimetro-cintura').map((r) => r.valor), ['74,7', '74,95'], 'y sin redondear ninguna');
});

test('una medida anulada queda a la vista y no se compara; una corregida lo dice', () => {
  const quien = { identityId: PRO, displayName: 'Lic. Julieta Arce' };
  const anulada = medicion('peso', 63.5, { condition: 'ANNULLED', annulment: { annulmentId: id(601), reason: 'Con campera', author: quien, recordedAt: '2026-12-12T12:00:00.000Z' } });
  const [r] = T.losRenglones(MEDIDAS, T5, { ...DETALLE, measurements: [anulada] });
  assert.deepEqual([r.anulada, r.valor, r.desdeLaAnterior, r.marcas.map((m) => m.clase)], [true, '63,5', null, ['anulado']]);
  const historia = T.suHistoria(anulada, PRO, HOY, ZONA);
  assert.deepEqual(historia.map((s) => [s.motivo, s.rige]), [['Con campera', false], [null, false]]);
  assert.match(historia[0].que, /^La anulaste vos/);
  assert.match(T.suHistoria(anulada, id(5), HOY, ZONA)[0].que, /^La anuló Lic\. Julieta Arce/);
  assert.equal(T.suHistoria(CINTURA, PRO, HOY, ZONA)[0].que, 'Es el valor que se tomó. Sin correcciones.');
});

test('los cálculos de una toma: el que otro reemplazó no se cuenta, y dice con qué se hizo', () => {
  assert.equal(T.losQueLaUsan(DETALLE, CINTURA.measurementId).length, 1);
  assert.deepEqual(T.conQueSeCalculo(DETALLE, 'indice-cintura-talla').datos.map((d) => d.valor), ['74,7 cm']);
  const conSuNombre = { ...DETALLE, derivedResults: DETALLE.derivedResults.map((r) => ({ ...r, methodName: L.comoSeLlama(r.metric).nombre })) };
  assert.deepEqual([T.losQueLaUsan(DETALLE, CINTURA.measurementId)[0].metodo, T.losQueLaUsan(conSuNombre, CINTURA.measurementId)[0].metodo], ['Cintura sobre talla', null], 'el nombre no se dice dos veces');
  assert.equal(T.conQueSeCalculo(DETALLE, 'imc'), null);
  const conMetodo = (metric, methodName) => T.conQueSeCalculo({ ...DETALLE, derivedResults: [{ ...DETALLE.derivedResults[1], metric, methodName, supersedesRunId: null }] }, metric).metodo;
  assert.deepEqual(
    [conMetodo('masa-grasa-durnin-womersley', 'Masa grasa (Durnin y Womersley), hombres'), conMetodo('suma-6-pliegues-isak', 'Suma de 6 pliegues (ISAK)'), conMetodo('grasa-durnin-womersley', 'Durnin y Womersley, hombres · Siri'), conMetodo('imc', 'Índice de masa corporal (IMC)')],
    ['Durnin y Womersley, hombres', 'ISAK', 'Durnin y Womersley, hombres · Siri', null],
    'el método, sin repetir qué calcula',
  );
  assert.deepEqual([T.lasVecinas(TOMAS, T1).antes, T.lasVecinas(TOMAS, T1).despues.id, T.lasVecinas(TOMAS, T5).despues], [null, T2, null]);
});

test('un cálculo hecho con una medida que se anuló o se corrigió no vale, y se dice cuál', () => {
  const con = (cintura) => ({ ...DETALLE, measurements: DETALLE.measurements.map((m) => (m === CINTURA ? { ...CINTURA, ...cintura } : m)) });
  const nombre = L.comoSeLlama('indice-cintura-talla').nombre;
  assert.deepEqual(T.losSinEfecto(DETALLE), [], 'ninguno: el que se reemplazó no cuenta');
  for (const d of [con({ condition: 'ANNULLED' }), con({ effectiveMagnitude: { value: 74.1, unit: 'cm' } })]) {
    assert.deepEqual([T.losSinEfecto(d), T.losQueLaUsan(d, CINTURA.measurementId), T.conQueSeCalculo(d, 'indice-cintura-talla')], [[nombre], [], null]);
  }
  const rehecho = con({ effectiveMagnitude: { value: 74.1, unit: 'cm' } });
  const nuevo = { ...DETALLE.derivedResults[1], runId: id(503), supersedesRunId: id(502), inputs: [{ ...DETALLE.derivedResults[1].inputs[0], magnitude: { value: 74.1, unit: 'cm' } }] };
  assert.deepEqual(T.losSinEfecto({ ...rehecho, derivedResults: [...DETALLE.derivedResults, nuevo] }), [], 'se corrigió y se volvió a hacer');
});

// ─── La figura ────────────────────────────────────────────────────────────────────────────────

test('cada medida de un lugar del cuerpo está en una sola zona, y sus rótulos no se pisan', () => {
  const enZonas = G.ZONAS.flatMap((z) => z.medidas);
  assert.equal(new Set(enZonas).size, enZonas.length);
  const delCuerpo = Object.keys(D.FAMILIA_DE_METRICA).filter((c) => ['perimetros', 'pliegues', 'diametros'].includes(L.familiaDe(c)));
  assert.deepEqual(delCuerpo.filter((c) => !enZonas.includes(c)), [], 'todas tienen dónde verse');
  assert.equal(G.zonaDe('peso'), null);
  const caja = { ancho: 470, alto: 480, deCostado: 136, deAlto: 44 };
  for (const sexo of ['HOMBRE', 'MUJER']) {
    for (const familia of ['perimetros', 'pliegues']) {
      const claves = delCuerpo.filter((c) => L.familiaDe(c) === familia);
      const { rotulos } = G.conRotulos(sexo, claves.slice(0, 16), caja);
      for (const lado of ['izquierda', 'derecha']) {
        const suyos = rotulos.filter((r) => r.lado === lado).sort((a, b) => a.arriba - b.arriba);
        suyos.slice(1).forEach((r, i) => assert.ok(r.arriba - suyos[i].arriba >= caja.deAlto - 0.01, `${sexo} ${r.clave} pisa a ${suyos[i].clave}`));
        for (const r of suyos) assert.ok(r.arriba >= -0.01 && r.arriba + caja.deAlto <= caja.alto + 0.01, `${r.clave} se sale`);
      }
    }
  }
});

test('en una caja angosta la figura se achica: el cuerpo no entra en las columnas de los rótulos', () => {
  for (const sexo of ['HOMBRE', 'MUJER']) {
    const figura = D.FIGURAS_DE_LA_LAMINA[sexo].ENTERO;
    const cuerpoDe = (caja) => {
      const { imagen } = G.conRotulos(sexo, ['perimetro-cintura', 'perimetro-cadera', 'perimetro-brazo-relajado'], caja);
      const centro = imagen.x + (imagen.ancho * figura.cuerpo.centroX) / 100;
      const medio = (imagen.ancho * figura.cuerpo.ancho) / 200;
      const arriba = imagen.y + (imagen.alto * figura.cuerpo.arriba) / 100;
      return { desde: centro - medio, hasta: centro + medio, arriba, abajo: arriba + (imagen.alto * figura.cuerpo.alto) / 100 };
    };
    // El teléfono: 350 de ancho con columnas de 112, y 280 con columnas de 89,6.
    for (const caja of [{ ancho: 350, alto: 532, deCostado: 112, deAlto: 44 }, { ancho: 280, alto: 352, deCostado: 89.6, deAlto: 44 }]) {
      const c = cuerpoDe(caja);
      assert.ok(c.desde >= caja.deCostado && c.hasta <= caja.ancho - caja.deCostado, `${sexo} a ${caja.ancho}: el cuerpo va de ${c.desde.toFixed(1)} a ${c.hasta.toFixed(1)}`);
      assert.ok(c.arriba >= 0 && c.abajo <= caja.alto, `${sexo} a ${caja.ancho}: entra en el alto`);
      assert.ok(Math.abs(c.arriba - (caja.alto - c.abajo)) < 0.5, 'queda centrada en el alto');
    }
    // En el escritorio sobra lugar: sigue ocupando todo el alto.
    const ancha = { ancho: 470, alto: 480, deCostado: 136, deAlto: 44 };
    const c = cuerpoDe(ancha);
    assert.ok(Math.abs(c.abajo - c.arriba - ancha.alto * 0.97) < 0.5, `${sexo}: a lo ancho no se achica`);
  }
});

// ─── Las fotos ────────────────────────────────────────────────────────────────────────────────

const chequeo = (cual, fecha, poses = ['FRONT', 'SIDE', 'BACK']) => ({ id: cual, fecha, fotos: poses.map((pose) => ({ pose, fotoId: `${cual}-${pose}` })) });
const CHEQUEOS = [chequeo('a', '2026-01-10'), chequeo('b', '2026-04-10', ['FRONT']), chequeo('c', '2026-07-10'), chequeo('d', '2026-12-14')];
const PEDIDO = { como: 'lado', pose: null, antes: null, despues: null };

test('qué dos fotos se comparan: la primera con la última, y lo que pide la dirección si existe', () => {
  const par = (p) => ((x) => [x.pose, x.antes?.id ?? null, x.despues?.id ?? null])(F.loQueSeCompara(CHEQUEOS, { ...PEDIDO, ...p }));
  assert.deepEqual(par({}), ['FRONT', 'a', 'd']);
  assert.deepEqual(par({ antes: 'c', despues: 'b' }), ['FRONT', 'b', 'c'], 'antes es la más vieja');
  assert.deepEqual(par({ pose: 'SIDE', antes: 'b', despues: 'c' }), ['SIDE', 'a', 'd'], 'ese chequeo no tiene perfil');
  assert.deepEqual(par({ como: 'poses', antes: 'b', despues: 'c' }), ['FRONT', 'b', 'c'], 'con las tres a la vista, entra igual');
  assert.deepEqual(par({ antes: 'x', despues: 'y' }), ['FRONT', 'a', 'd']);
  const conUnaDeFrente = [chequeo('a', '2026-01-10', ['SIDE']), chequeo('b', '2026-04-10')];
  assert.equal(F.loQueSeCompara(conUnaDeFrente, PEDIDO).pose, 'SIDE', 'abre por una que se pueda comparar');
  const sola = F.loQueSeCompara([CHEQUEOS[0]], PEDIDO);
  assert.deepEqual([sola.antes, sola.despues.id], [null, 'a']);
  const comparo = F.loQueSeCompara(CHEQUEOS, { ...PEDIDO, antes: 'b', despues: 'c' });
  assert.deepEqual(F.alCambiarUna(comparo, 'antes', 'd'), { antes: 'c', despues: 'd' }, 'si se cruzan, se dan vuelta');
  assert.deepEqual(F.alCambiarUna(comparo, 'antes', 'c'), { antes: 'b', despues: 'c' }, 'nunca la misma dos veces');
  assert.deepEqual(F.alElegirUna(comparo, 'a'), { antes: 'a', despues: 'c' });
  const [a, , c, d] = CHEQUEOS;
  assert.deepEqual([F.elParDe(CHEQUEOS, c), F.elParDe([d, c, a], a)], [{ antes: 'a', despues: 'c' }, { antes: 'a', despues: 'd' }], 'desde una toma: contra el primero, y el primero contra el último');
});

test('una foto va con la toma más cercana, hasta una semana', () => {
  assert.equal(F.suToma(TOMAS, CHEQUEOS[3]).id, T5, 'tres días después');
  assert.equal(F.suToma(TOMAS, CHEQUEOS[2]), null, 'a dos semanas no es de esos días');
  assert.equal(F.suToma([], CHEQUEOS[3]), null);
});

test('la serie entra de a tandas, y termina en la última', () => {
  const ver = (cuantas, corridas) => F.lasQueEntran(['a', 'b', 'c', 'd', 'e'], cuantas, corridas);
  assert.deepEqual(ver(3, 0), { visibles: ['c', 'd', 'e'], desde: 2, hayAntes: true, hayDespues: false });
  assert.deepEqual(ver(3, 9).visibles, ['a', 'b', 'c']);
  assert.deepEqual(ver(9, 0).visibles.length, 5);
});

test('ampliada se corre sin que se le vea el borde, y entera no se mueve', () => {
  assert.deepEqual(F.correr(F.ENTERA, 20, -20), F.ENTERA);
  const dos = F.ampliar(F.ENTERA, 2);
  assert.deepEqual(F.correr(dos, 90, -90), { cuanto: 2, x: 25, y: -25 });
  assert.equal(F.ampliar(dos, 9).cuanto, F.HASTA_CUANTO);
  assert.deepEqual(F.ampliar(F.correr(dos, 90, 0), 0.1), F.ENTERA, 'al alejar, vuelve al medio');
  // Lo que se señala queda donde estaba: a 30 a la derecha del medio y 20 arriba, antes y después de acercar.
  const enPantalla = (a, x, y) => [(x + a.x) * a.cuanto, (y + a.y) * a.cuanto];
  assert.deepEqual(enPantalla(F.ampliarAhi(F.ENTERA, 2, 30, -20), 30, -20), [30, -20]);
  const otraVez = F.ampliarAhi(F.ampliarAhi(F.ENTERA, 2, 30, -20), 1.5, 30, -20);
  enPantalla(otraVez, 30, -20).forEach((n, i) => assert.ok(Math.abs(n - [30, -20][i]) < 1e-9));
});

// ─── Lo que la pantalla no puede perder ───────────────────────────────────────────────────────

test('ningún texto califica: las palabras que el área no usa', () => {
  const textos = PANTALLA.map((p) => p.codigo).join('\n').toLowerCase();
  for (const palabra of D.TERMINOS_PROHIBIDOS_DE_ANTROPOMETRIA) assert.ok(!textos.includes(palabra.toLowerCase()), palabra);
});

test('cada foto que se pide queda registrada: ninguna pantalla las pide de más', () => {
  const fotos = PANTALLA.find((p) => p.archivo === 'fotos.tsx').codigo;
  assert.match(fotos, /como === 'tiempo' \? enLaSerie/, 'en la serie, solo las que están a la vista');
  assert.match(PANTALLA.find((p) => p.archivo === 'toma-abierta.tsx').codigo, /seVio \? chequeo\.fotos/, 'en la toma, recién cuando se ven');
});

test('ningún efecto devuelve lo que devuelve correr la página: en Chrome es una promesa, y al irse se caía todo', () => {
  for (const { archivo, codigo } of PANTALLA) assert.doesNotMatch(codigo, /use(?:Layout)?Effect\(\(\) => [^{\n]*scroll/, archivo);
});

test('la persona elige compartir sus fotos: sin fotos no se dice por qué', () => {
  const fotos = PANTALLA.find((p) => p.archivo === 'fotos.tsx').codigo;
  assert.match(fotos, /DICE\.sinCompartir/);
  assert.doesNotMatch(fotos, /no (te )?las comparte|no compartió/i);
});
