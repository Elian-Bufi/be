/**
 * Antropometría, en la versión nueva: dos tomas el mismo día (`ficha/antropometria/las-del-dia.ts`). La evolución trae una sola por día; de
 * esas se leen las tomas enteras, y lo que faltaba se suma con la forma de la evolución. Se comprueba contra los contratos.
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

const V = await import('../src/app/nuevo/personas/ficha/antropometria/las-del-dia.ts');
const L = await import('../src/app/nuevo/personas/ficha/antropometria/lectura.ts');
const D = await import('../../../packages/domain/dist/index.js');

const ZONA = 'America/Argentina/Buenos_Aires';
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [PERSONA, PROTOCOLO, METODO] = [id(1), id(900), id(950)];
const [PRIMERA, SEGUNDA] = [id(10), id(11)];
const EN = { [PRIMERA]: '2026-12-26T16:01:00.000Z', [SEGUNDA]: '2026-12-26T16:06:00.000Z' };

const medicion = (n, toma, metric, value, unit, mas = {}) => ({
  measurementId: id(n), evaluationId: toma, metric, magnitude: { value, unit }, origin: 'DIRECT_CAPTURE', dataClass: 'MEASURED',
  protocol: { protocolId: id(899), protocolVersionId: PROTOCOLO, protocolName: 'ISAK', methodId: null, methodVersionId: null, unit },
  preparationReference: null, condition: 'EFFECTIVE', annulment: null, corrections: [], effectiveMagnitude: { value, unit }, occurredAt: EN[toma], recordedAt: EN[toma], ...mas,
});
const corrida = (n, toma, metric, value, entrada, mas = {}) => ({ runId: id(n), evaluationId: toma, methodId: id(949), methodVersionId: METODO, metric, magnitude: { value, unit: 'kg/m²' }, inputs: [{ measurementId: entrada, metric: 'peso', magnitude: { value: 76, unit: 'kg' } }], supersedesRunId: null, recordedAt: EN[toma], ...mas });
const entera = (toma, measurements, derivedResults = []) => ({ evaluationId: toma, adviseeId: PERSONA, occurredAt: EN[toma], measurements, derivedResults });
/** Lo que trae la evolución: lo de la primera del día. */
const punto = (toma, value, unit, sourceId, dataClass = 'MEASURED') => ({ occurredAt: EN[toma], recordedAt: EN[toma], value, unit, sourceEvaluationId: toma, sourceId, dataClass, comparabilityGroup: 'cmp-1', correctionState: 'EFFECTIVE', incomparableWithPrevious: [] });
const serie = (metricCode, unit, p, methodVersionId = null) => ({ metricCode, series: [p], gaps: [], comparability: { groups: [{ comparabilityGroup: 'cmp-1', protocolVersionId: PROTOCOLO, protocolName: 'ISAK', methodVersionId, unit }] } });
const EVOLUCION = [{
  adviseeId: PERSONA, period: { start: '2026-12-01', end: '2026-12-26', timeZone: ZONA }, partialView: false, honesty: { interpolated: false, imputed: false, carriedForward: false },
  metrics: [serie('peso', 'kg', punto(PRIMERA, 77.2, 'kg', id(100))), serie('imc', 'kg/m²', punto(PRIMERA, 25, 'kg/m²', id(300), 'DERIVED'), METODO)],
}];
const LA_PRIMERA = entera(PRIMERA, [medicion(100, PRIMERA, 'peso', 77.2, 'kg')]);
const loDe = (r, metrica) => r?.metrics.find((m) => m.metricCode === metrica)?.series ?? [];

test('solo se leen enteras las que comparten el día, según la hora de la persona', () => {
  const t = (occurredAt) => ({ occurredAt });
  const [a, b, c] = [t('2026-12-26T02:30:00Z'), t('2026-12-26T16:00:00Z'), t('2026-12-25T18:00:00Z')];
  assert.deepEqual(V.lasQueCompartenElDia([a, b, c], ZONA), [a, c], 'las 2:30 en Londres son las 23:30 del 25 acá');
  assert.deepEqual(V.lasQueCompartenElDia([b, c], ZONA), []);
});

test('se suma lo que la evolución no trajo, con su misma forma, y nada dos veces', () => {
  const falta = V.loQueNoTrajo(EVOLUCION, [LA_PRIMERA, entera(SEGUNDA, [medicion(200, SEGUNDA, 'peso', 76.4, 'kg'), medicion(201, SEGUNDA, 'perimetro-cintura', 84, 'cm')])], ZONA);
  const r = D.EvolucionResponseSchema.safeParse({ data: falta });
  assert.deepEqual(r.error?.issues.map((x) => `${x.path.join('.')}: ${x.message}`) ?? [], []);
  assert.deepEqual(loDe(falta, 'peso').map((p) => [p.sourceEvaluationId, p.value]), [[SEGUNDA, 76.4]]);
  assert.equal(loDe(falta, 'perimetro-cintura').length, 1);
  assert.equal(V.loQueNoTrajo(EVOLUCION, [LA_PRIMERA], ZONA), null);
  assert.equal(V.loQueNoTrajo(EVOLUCION, [], ZONA), null);
});

test('el último peso es el de la última toma, y las dos se comparan entre ellas', () => {
  const enteras = [LA_PRIMERA, entera(SEGUNDA, [medicion(200, SEGUNDA, 'peso', 76.4, 'kg')])];
  const lista = [SEGUNDA, PRIMERA].map((evaluationId) => ({ evaluationId, occurredAt: EN[evaluationId], author: { displayName: '' }, summary: { metrics: ['peso'] } }));
  const peso = L.lasMedidas([...EVOLUCION, V.loQueNoTrajo(EVOLUCION, enteras, ZONA)], L.lasTomas(lista, ZONA)).find((m) => m.clave === 'peso');
  assert.deepEqual(peso.puntos.map((p) => [p.valor, p.hora]), [[77.2, '13:01'], [76.4, '13:06']]);
  assert.equal(L.cambio(peso).delta, -0.8);
});

test('una anulada no va, y una corregida va con el valor que rige', () => {
  const anulada = medicion(200, SEGUNDA, 'peso', 76.4, 'kg', { condition: 'ANNULLED', effectiveMagnitude: null });
  assert.equal(V.loQueNoTrajo(EVOLUCION, [LA_PRIMERA, entera(SEGUNDA, [anulada])], ZONA), null);
  const corregida = medicion(200, SEGUNDA, 'peso', 764, 'kg', { corrections: [{}], effectiveMagnitude: { value: 76.4, unit: 'kg' } });
  const [p] = loDe(V.loQueNoTrajo(EVOLUCION, [LA_PRIMERA, entera(SEGUNDA, [corregida])], ZONA), 'peso');
  assert.deepEqual([p.value, p.correctionState], [76.4, 'CORRECTED']);
});

test('de los cálculos va el que vale: ni el reemplazado, ni el de una medida anulada, ni uno que no se sigue', () => {
  const peso = medicion(200, SEGUNDA, 'peso', 76.4, 'kg');
  const con = (...corridas) => V.loQueNoTrajo(EVOLUCION, [LA_PRIMERA, entera(SEGUNDA, [peso], corridas)], ZONA);
  assert.deepEqual(loDe(con(corrida(400, SEGUNDA, 'imc', 99, id(200)), corrida(401, SEGUNDA, 'imc', 24.7, id(200), { supersedesRunId: id(400) })), 'imc').map((p) => p.value), [24.7]);
  assert.deepEqual(loDe(con(corrida(400, SEGUNDA, 'gasto-en-reposo', 1500, id(200))), 'gasto-en-reposo'), []);
  assert.deepEqual(loDe(con(corrida(400, SEGUNDA, 'imc', 24.7, id(777))), 'imc'), [], 'lo que usó no está o se anuló');
});
