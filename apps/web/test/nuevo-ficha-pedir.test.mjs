/**
 * Pedirle información en la ficha nueva (`app/nuevo/personas/ficha/pedir`): qué formularios se pueden pedir, con cuál se empieza, qué
 * preguntas van y qué se le manda a la API.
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
const { alternarObligatoria, alternarPregunta, asiLeLlega, conCualSeEmpieza, cuerpoDelPedido, enMinuscula, loQuePaso, losQueSePuedenPedir, marcarVarias, mismasPreguntas } = await import(
  '../src/app/nuevo/personas/ficha/pedir/pedido.ts'
);

const plantilla = (templateId, domain, status = 'SELECTABLE') => ({ templateId, key: templateId, name: templateId, purpose: '', domain, status, latestVersionId: `${templateId}-v`, fieldCount: 3, effectiveSince: null });
const HABITOS = plantilla('habitos', null);
const NUT = plantilla('nut', 'NUTRICION');
const ENT = plantilla('ent', 'ENTRENAMIENTO');
const pedido = (templateId, status, createdAt) => ({ formRequestId: `${templateId}-${createdAt}`, templateId, status, createdAt });
const campo = (fieldCode, mas = {}) => ({ fieldCode, label: `¿${fieldCode}?`, dataType: 'BOOLEAN', showIf: null, requiredByDefault: false, ...mas });
const SECCIONES = [
  { sectionCode: 'a', title: 'A', intro: null, fields: [campo('uno'), campo('dos', { showIf: { fieldCode: 'uno', anyOf: [true] } })] },
  { sectionCode: 'b', title: 'B', intro: null, fields: [campo('tres'), campo('cuatro')] },
];

describe('Qué formularios se le pueden pedir', () => {
  it('los de las áreas que se ven, primero; los de cualquier área, al final; los retirados, no', () => {
    const catalogo = [HABITOS, ENT, plantilla('viejo', 'NUTRICION', 'RETIRED'), NUT];
    assert.deepEqual(losQueSePuedenPedir(catalogo, ['NUTRICION', 'ENTRENAMIENTO']).map((p) => p.templateId), ['nut', 'ent', 'habitos']);
    assert.deepEqual(losQueSePuedenPedir(catalogo, ['ANTROPOMETRIA']).map((p) => p.templateId), ['habitos']);
    assert.deepEqual(losQueSePuedenPedir(catalogo, []), []);
  });
  it('dice lo último que pasó: si uno espera, ese, aunque haya otro más nuevo respondido', () => {
    const pedidos = [pedido('nut', 'PENDING', '2026-10-01'), pedido('nut', 'RESPONDED', '2026-11-01'), pedido('ent', 'RESPONDED', '2026-09-01')];
    assert.deepEqual(loQuePaso(NUT, pedidos), { espera: true, pedido: pedidos[0] });
    assert.deepEqual(loQuePaso(ENT, pedidos), { espera: false, pedido: pedidos[2] });
    assert.equal(loQuePaso(HABITOS, pedidos), null);
  });
  it('empieza por el del área desde la que se abrió; si no, por el primero sin pedir', () => {
    const todos = [NUT, ENT, HABITOS];
    assert.equal(conCualSeEmpieza(todos, 'ENTRENAMIENTO', []), ENT);
    assert.equal(conCualSeEmpieza(todos, null, [pedido('nut', 'RESPONDED', '1')]), ENT);
    assert.equal(conCualSeEmpieza(todos, null, [pedido('nut', 'RESPONDED', '1'), pedido('ent', 'PENDING', '1'), pedido('habitos', 'PENDING', '1')]), NUT);
    assert.equal(conCualSeEmpieza([], null, []), null);
  });
});

describe('Qué preguntas van', () => {
  it('una obligatoria siempre está pedida', () => {
    const conUna = alternarObligatoria({ pedidas: [], obligatorias: [] }, 'uno');
    assert.deepEqual(conUna, { pedidas: ['uno'], obligatorias: ['uno'] });
    assert.deepEqual(alternarPregunta(conUna, 'uno'), { pedidas: [], obligatorias: [] });
    assert.deepEqual(alternarObligatoria(conUna, 'uno'), { pedidas: ['uno'], obligatorias: [] });
  });
  it('marca y desmarca las que se ven sin tocar las otras', () => {
    const p = { pedidas: ['uno', 'tres'], obligatorias: ['tres'] };
    assert.deepEqual(marcarVarias(p, ['uno', 'dos'], true).pedidas, ['uno', 'tres', 'dos']);
    assert.deepEqual(marcarVarias(p, ['tres'], false), { pedidas: ['uno'], obligatorias: [] });
  });
  it('sabe si son las mismas, en cualquier orden', () => {
    assert.equal(mismasPreguntas({ pedidas: ['a', 'b'], obligatorias: [] }, { pedidas: ['b', 'a'], obligatorias: [] }), true);
    assert.equal(mismasPreguntas({ pedidas: ['a'], obligatorias: ['a'] }, { pedidas: ['a'], obligatorias: [] }), false);
  });
  it('manda los códigos en el orden del formulario y el «para qué» sin espacios de más', () => {
    assert.deepEqual(cuerpoDelPedido({ templateVersionId: 'v', sections: SECCIONES }, 'NUTRICION', '  Armar tu plan ', { pedidas: ['cuatro', 'uno'], obligatorias: ['cuatro', 'suelta'] }), {
      templateVersionId: 'v',
      purpose: 'Armar tu plan',
      scope: 'NUTRICION',
      requestedFieldCodes: ['uno', 'cuatro'],
      requiredFieldCodes: ['cuatro'],
    });
  });
  it('muestra las primeras que va a ver, no las que dependen de otra respuesta', () => {
    assert.deepEqual(asiLeLlega(SECCIONES, ['uno', 'dos', 'tres', 'cuatro']), { primeras: ['¿uno?', '¿tres?'], quedan: 2 });
    assert.deepEqual(asiLeLlega(SECCIONES, []), { primeras: [], quedan: 0 });
  });
  it('mete el «para qué» en una frase', () => assert.equal(enMinuscula('Planificar tu entrenamiento'), 'planificar tu entrenamiento'));
});
