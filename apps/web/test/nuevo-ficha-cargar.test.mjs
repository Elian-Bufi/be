/**
 * Cargar un formulario con la persona (`app/nuevo/personas/ficha/cargar`): los temas, lo necesario para planificar, lo que contestó la vez
 * pasada, las horas escritas de cualquier forma y lo que se escribió y no se entiende.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      const DOMINIO = ${JSON.stringify(pathToFileURL(resolve(aqui, '../../../packages/domain/dist/index.js')).href)};
      export async function resolve(s, c, n) {
        if (s === '@be/domain') return { url: DOMINIO, shortCircuit: true };
        try {
          return await n(s, c);
        } catch (e) {
          if (s.startsWith('.') && !s.endsWith('.ts')) return n(s + '.ts', c);
          throw e;
        }
      }`),
);
const { claveDeLoEscrito, comoSeRecuerda, conLoEscrito, cuantasFaltan, elQueSigue, lasNecesarias, lasQueNoSeEntienden, leerHora, loDeLaVezPasada, losTemas, sinElRenglon, unSoloDia, vaAlCostado } = await import(
  '../src/app/nuevo/personas/ficha/cargar/cargar.ts'
);

const campo = (fieldCode, dataType = 'BOOLEAN', mas = {}) => ({ fieldCode, label: `¿${fieldCode}?`, category: 'OTROS', dataType, helpText: null, purpose: null, showIf: null, requiredByDefault: false, ...mas });
const eleccion = (fieldCode, etiquetas, mas = {}) => campo(fieldCode, 'CHOICE', { options: etiquetas.map((label) => ({ code: label.toLowerCase(), label })), otherOption: null, ...mas });
const SECCIONES = [
  { sectionCode: 'salud', title: 'Salud', intro: null, fields: [campo('cronica'), campo('cual', 'TEXT', { maxLength: 50, multiline: false, showIf: { fieldCode: 'cronica', anyOf: [true] } })] },
  { sectionCode: 'gustos', title: 'Gustos', intro: 'Lo que te gusta.', fields: [campo('gusta', 'TEXT', { maxLength: 50, multiline: false }), eleccion('lugar', ['Casa', 'Gimnasio'])] },
];
const TODAS = ['cronica', 'cual', 'gusta', 'lugar'];
const solicitud = (requiredFieldCodes = []) => ({ requestedFieldCodes: TODAS, requiredFieldCodes });
const si = (fieldCode) => ({ fieldCode, answer: { type: 'BOOLEAN', yes: true } });
const no = (fieldCode) => ({ fieldCode, answer: { type: 'BOOLEAN', yes: false } });
const texto = (fieldCode, text) => ({ fieldCode, answer: { type: 'TEXT', text } });

describe('Los temas y lo necesario', () => {
  it('una pregunta que depende de otra aparece recién con esa respuesta', () => {
    assert.deepEqual(losTemas(SECCIONES, solicitud(), [], null).map((t) => t.preguntas), [['cronica'], ['gusta', 'lugar']]);
    assert.deepEqual(losTemas(SECCIONES, solicitud(), [si('cronica')], null)[0].preguntas, ['cronica', 'cual']);
  });
  it('«Lo necesario» son las obligatorias; si no hay ninguna, todas', () => {
    assert.deepEqual([...lasNecesarias({ key: 'OTRO', sections: SECCIONES }, solicitud(['cronica', 'cual']), [])], ['cronica']);
    assert.deepEqual([...lasNecesarias({ key: 'OTRO', sections: SECCIONES }, solicitud(), [])], ['cronica', 'gusta', 'lugar']);
  });
  it('un tema sin nada necesario no se muestra', () => {
    assert.deepEqual(losTemas(SECCIONES, solicitud(['cronica']), [], new Set(['cronica'])).map((t) => t.codigo), ['salud']);
  });
  it('cuenta lo que falta y lleva al que sigue; del último vuelve al primero incompleto', () => {
    const respuestas = [no('cronica')];
    const temas = losTemas(SECCIONES, solicitud(), respuestas, null);
    assert.equal(cuantasFaltan(['cronica', 'gusta', 'lugar'], respuestas), 2);
    assert.equal(elQueSigue(temas, 'salud', respuestas)?.codigo, 'gustos');
    assert.equal(elQueSigue(temas, 'gustos', respuestas), null);
    assert.equal(elQueSigue(temas, 'gustos', [])?.codigo, 'salud');
  });
});

describe('Lo de la vez pasada', () => {
  const formulario = (answeredAt, answers) => ({
    formRequestId: 'r',
    formResponseId: `f-${answeredAt}`,
    scope: 'ENTRENAMIENTO',
    templateKey: 'OTRO',
    templateName: 'Otro',
    purpose: '',
    requestedAt: answeredAt,
    answeredAt,
    version: '1',
    rectified: false,
    transcribedConfirmedAt: null,
    sections: [{ code: 's', title: 'S', answers: answers.map(({ fieldCode, answer }) => ({ fieldCode, label: fieldCode, category: 'OTROS', dataType: answer.type, answer, text: '' })) }],
  });
  const lugar = (option) => ({ fieldCode: 'lugar', answer: { type: 'CHOICE', option, otherText: null } });
  it('toma la más nueva de cada una', () => {
    const antes = loDeLaVezPasada([formulario('2026-01-01', [texto('gusta', 'Correr'), si('cronica')]), formulario('2026-05-01', [texto('gusta', 'Nadar')])], SECCIONES);
    assert.deepEqual(antes.get('gusta'), { valor: { type: 'TEXT', text: 'Nadar' }, dia: '2026-05-01' });
    assert.equal(antes.get('cronica').dia, '2026-01-01');
    assert.equal(unSoloDia(antes, ['gusta'], (i) => i), '2026-05-01');
    assert.equal(unSoloDia(antes, ['gusta', 'cronica'], (i) => i), null);
  });
  it('una opción que ya no está no se ofrece', () => {
    assert.equal(loDeLaVezPasada([formulario('2026-01-01', [lugar('plaza')])], SECCIONES).has('lugar'), false);
    assert.equal(loDeLaVezPasada([formulario('2026-01-01', [lugar('casa')])], SECCIONES).has('lugar'), true);
  });
  it('dice cómo se recuerda cada tipo', () => {
    assert.deepEqual(['BOOLEAN', 'CHOICE', 'MULTI_CHOICE', 'MATRIX', 'FOODS', 'TEXT', 'LIST'].map((dataType) => comoSeRecuerda({ dataType })), ['punto', 'punto', 'punto', 'puntos', 'puntos', 'escrito', 'escrito']);
  });
});

describe('Lo que se escribe', () => {
  it('entiende una hora escrita de varias formas y no inventa', () => {
    const casos = { 7: '07:00', '7:30': '07:30', '7.30': '07:30', '0730': '07:30', '23 hs': '23:00', '7h': '07:00', ' 07:05 ': '07:05', 24: null, '7:60': null, '7:3': null, 'a la mañana': null, '': null };
    for (const [escrito, hora] of Object.entries(casos)) assert.equal(leerHora(escrito), hora, escrito);
  });
  it('guarda lo que no se entiende por pregunta y por renglón, y lo saca cuando se entiende', () => {
    const clave = claveDeLoEscrito('meds', '1.dosis');
    const e = conLoEscrito({}, clave, '5,');
    assert.deepEqual(e, { 'meds#1.dosis': '5,' });
    assert.deepEqual(conLoEscrito(e, clave, null), {});
  });
  it('al quitar un renglón, lo de los de abajo sube con ellos', () => {
    assert.deepEqual(sinElRenglon({ 'meds#0.x': 'a', 'meds#1.x': 'b', 'meds#2.x': 'c', otra: 'd' }, 'meds', 1), { 'meds#0.x': 'a', 'meds#1.x': 'c', otra: 'd' });
  });
  it('lo escrito en una pregunta que dejó de verse no traba el envío', () => {
    assert.deepEqual(lasQueNoSeEntienden({ cual: 'x' }, SECCIONES, [si('cronica')]), ['cual']);
    assert.deepEqual(lasQueNoSeEntienden({ cual: 'x' }, SECCIONES, [no('cronica')]), []);
  });
  it('las opciones cortas van al lado de la pregunta', () => {
    assert.equal(vaAlCostado(eleccion('apto', ['Sí', 'No', 'No sé'])), true);
    assert.equal(vaAlCostado(eleccion('donde', ['En mi casa', 'En un gimnasio'])), false);
    assert.equal(vaAlCostado(campo('t', 'TEXT')), false);
  });
});
