// Registrar una evaluación: lo que dicen los campos, lo que falta y lo que se manda.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { CrearEvaluacionRequestSchema, loQueNecesitaElCalculo, seCita } from '@be/domain';

const HOOKS = `
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && context.parentURL && !/\\.(ts|tsx|mjs|js|json|css)$/.test(specifier)) {
    const candidata = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(candidata))) return next(candidata.href, context);
  }
  return next(specifier, context);
}`;
register(`data:text/javascript,${encodeURIComponent(HOOKS)}`);
const E = await import('../src/app/nuevo/personas/ficha/nutricion/evaluacion/anotar.ts');

const ZONA = 'America/Argentina/Buenos_Aires';
const AHORA = '2026-12-26T18:00:00.000Z';
const conQue = { zona: ZONA, ahora: AHORA, enPalabras: (d) => d };
const paraVer = { zona: ZONA, ahora: Date.parse(AHORA) };
const toma = { measuredOn: '2026-12-11', weightKg: 63.5, heightCm: 166.2, ageYears: 34 };
const datosCon = (cambiados = {}, t = toma) => loQueNecesitaElCalculo({ toma: t, candidatos: [], cambiados });
const con = (parte) => ({ ...E.NADA_ANOTADO, ...parte });

test('los campos arrancan con lo que ya se sabe, y lo escrito manda', () => {
  const [edad, sexo, peso] = datosCon();
  assert.equal(E.loQueDiceElCampo(peso, {}), '63,5');
  assert.equal(E.loQueDiceElCampo(edad, {}), '34');
  assert.equal(E.loQueDiceElCampo(sexo, {}), '');
  assert.equal(E.loQueDiceElCampo(datosCon({ sexo: 'FEMALE' })[1], {}), 'FEMALE');
  assert.equal(E.loQueDiceElCampo(peso, { peso: '64,' }), '64,');
});

test('lo que no se entiende frena; vaciar un dato, no', () => {
  const lugares = (a) => E.loQueLeFalta(a, datosCon(a.cambiados), paraVer).map((x) => x.lugar);
  assert.deepEqual(lugares(E.NADA_ANOTADO), []);
  assert.deepEqual(lugares(con({ cambiados: { peso: '900' } })), ['evaluacion-peso']);
  assert.deepEqual(lugares(con({ cambiados: { peso: '' } })), []);
  const uno = E.unDatoVacio([]);
  assert.deepEqual(lugares(con({ otros: [{ ...uno, fuente: 'CALCULATED' }] })), ['evaluacion-otro-1-concepto', 'evaluacion-otro-1-valor', 'evaluacion-otro-1-metodo']);
});

test('la hora se escribe y no puede ser de más tarde', () => {
  const falta = (cuando) => E.loQueLeFalta(con({ cuando }), [], paraVer).map((x) => x.texto);
  assert.deepEqual(falta({ dia: '2026-12-20', hora: '9.30' }), []);
  assert.equal(falta({ dia: '2026-12-20', hora: 'a la tarde' }).length, 1);
  assert.equal(falta({ dia: '2026-12-26', hora: '16:00' }).length, 1); // son las 15 en Buenos Aires
});

test('lo que se manda es lo que acepta BE, con de dónde salió cada dato', () => {
  const a = con({ cambiados: { peso: '64' }, otros: [{ clave: 1, concepto: ' Cintura ', valor: '82,5', unidad: 'cm', fuente: 'OBSERVED', metodo: 'no va' }], notas: ' Duerme poco. ', cuando: { dia: '2026-12-20', hora: '9:30' } });
  const e = E.laEvaluacionNueva(a, datosCon(a.cambiados), conQue);
  assert.equal(CrearEvaluacionRequestSchema.safeParse(e).success, true);
  assert.equal(e.occurredAt, '2026-12-20T12:30:00.000Z');
  assert.equal(e.professionalNotes, 'Duerme poco.');
  assert.deepEqual(e.assessment.entries.map((x) => [x.concept, x.value, x.unit, x.source]), [['Edad', 34, 'años', 'OBSERVED'], ['Peso', 64, 'kg', 'REPORTED'], ['Talla', 166.2, 'cm', 'OBSERVED'], ['Cintura', 82.5, 'cm', 'OBSERVED']]);
  assert.equal(e.assessment.entries[3].methodStatement, null);
  assert.match(e.evidenceReferences[1], /^Peso: cargado por el profesional, en lugar de 63,5 kg/);
  assert.equal('formResponseReferences' in e, false);
  assert.equal(E.laEvaluacionNueva(E.NADA_ANOTADO, datosCon({}, null), conQue), null);
});

test('una respuesta se cita una sola vez, y tocarla de nuevo la saca', () => {
  const c = { formResponseId: 'f', fieldCode: 'nut_alergias', expectedVersion: 'v1' };
  const una = E.citarOSacar([], c);
  assert.equal(E.estaCitada(una, { ...c, expectedVersion: 'v2' }), true);
  assert.deepEqual(E.citarOSacar(una, c), []);
  assert.equal(E.citarOSacar(una, { ...c, fieldCode: 'nut_estilo' }).length, 2);
});

test('una evaluación con fecha pasada usa solo lo que se sabía ese día', () => {
  const tomas = [{ measuredOn: '2026-02-28', weightKg: 75.2 }, { measuredOn: '2026-12-05', weightKg: 77.4 }];
  assert.equal(E.laTomaHasta(tomas, '2026-03-10').weightKg, 75.2);
  assert.equal(E.laTomaHasta(tomas, '2026-12-05').weightKg, 77.4);
  assert.equal(E.laTomaHasta(tomas, '2026-01-01'), null);
  // Las 23 del 10 en Buenos Aires ya son el 11 en UTC: sigue siendo ese día.
  const f = (fecha) => ({ origen: { fecha } });
  assert.deepEqual(E.lasQueYaEstaban([f('2026-03-11T02:00:00.000Z'), f('2026-03-11T12:00:00.000Z')], '2026-03-10', ZONA).length, 1);
});

test('una respuesta de después no se cita: queda elegida y vuelve con la fecha', () => {
  const r = (formResponseId, answeredAt) => ({ form: { formResponseId, answeredAt } });
  const c = (formResponseId) => ({ formResponseId, fieldCode: 'nut_alergias', expectedVersion: 'v1' });
  const respondidos = [r('marzo', '2026-03-11T02:00:00.000Z'), r('diciembre', '2026-12-02T12:00:00.000Z')];
  const citadas = [c('marzo'), c('diciembre'), c('ya-no-esta')];
  assert.deepEqual(E.lasCitasDeEseDia(citadas, respondidos, '2026-03-10', ZONA), [c('marzo')]);
  assert.deepEqual(E.lasCitasDeEseDia(citadas, respondidos, '2026-12-26', ZONA), [c('marzo'), c('diciembre')]);
});

test('la conducta alimentaria no se ofrece para citar y queda tapada: BE no acepta esa cita', async () => {
  const { readFile } = await import('node:fs/promises');
  const pantalla = await readFile(new URL('../src/app/nuevo/personas/ficha/nutricion/evaluacion/lo-que-conto.tsx', import.meta.url), 'utf8');
  assert.equal(seCita('nut_tca'), false);
  const tapa = pantalla.indexOf('if (!seCita(x.fieldCode)) return <Renglon');
  assert.ok(tapa > 0 && tapa < pantalla.indexOf('citar?.(x)'));
  assert.match(pantalla, /seCita\(c\.fieldCode\) \? c : \{ \.\.\.c, pregunta: null, antes: null, ahora: null \}/);
});

test('cada dato dice cómo se sabe, con el método si se calculó', () => {
  assert.equal(E.comoSeSabe({ source: 'REPORTED' }), 'Lo contó');
  assert.equal(E.comoSeSabe({ source: 'CALCULATED', methodStatement: ' suma de 7 pliegues ' }), 'Lo calculé: suma de 7 pliegues');
  assert.equal(E.comoSeSabe({ source: 'OBSERVED', methodStatement: null }), 'Lo medí');
});

test('las evaluaciones, de la última hacia atrás, y cada valor con su unidad', () => {
  const e = (evaluationId, occurredAt) => ({ evaluationId, occurredAt });
  const todas = [e('a', '2026-01-01T00:00:00Z'), e('b', '2026-06-01T00:00:00Z')];
  assert.equal(E.laUltima(todas).evaluationId, 'b');
  assert.equal(E.laUltima([]), null);
  assert.equal(E.elValor({ value: 63.5, unit: 'kg' }), '63,5 kg');
  assert.equal(E.elValor({ value: 'Moderado', unit: null }), 'Moderado');
});
