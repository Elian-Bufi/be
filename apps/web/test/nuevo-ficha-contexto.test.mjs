/**
 * El contexto de la ficha nueva (`app/nuevo/personas/ficha/contexto`): qué va primero de lo que respondió, de dónde sale, qué cambió de
 * un formulario al siguiente, qué pedidos se miran y qué dice una nota del equipo.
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
const FICHA = '../src/app/nuevo/personas/ficha';
const { areaDeEntrada, conCadaMotivoUnaVez, diceLaFuente, esDeLaFuente, losQueSeMiran, paraTenerPresente, queCambio } = await import(`${FICHA}/contexto/respuestas.ts`);
const { deUnaNota } = await import(`${FICHA}/nota/nota.ts`);

const dia = (iso) => iso.slice(0, 10);
const FORMATO = { fecha: dia, hora: (iso) => iso.slice(11, 16) };
const opcion = (fieldCode, label, option, text) => ({ fieldCode, label, category: 'ALIMENTACION', dataType: 'CHOICE', answer: { type: 'CHOICE', option, otherText: null }, text });
const texto = (fieldCode, label, t) => ({ fieldCode, label, category: 'OBJETIVOS', dataType: 'TEXT', answer: { type: 'TEXT', text: t }, text: t });
const formulario = (mas = {}, answers = []) => ({
  formRequestId: 'r1',
  formResponseId: 'f1',
  scope: 'NUTRICION',
  templateKey: 'FRM-NUTRICION-INICIO',
  templateName: 'Cómo comés hoy',
  purpose: 'Para el plan',
  requestedAt: '2026-11-30T12:00:00.000Z',
  answeredAt: '2026-12-01T12:00:00.000Z',
  version: 'v1',
  rectified: false,
  transcribedConfirmedAt: null,
  sections: [{ code: 's1', title: 'Tu alimentación', answers }],
  ...mas,
});

describe('Lo que conviene tener presente', () => {
  const f = formulario({}, [opcion('nut_alergias', '¿Tenés alguna alergia?', 'no', 'No'), texto('nut_objetivo_propio', 'Contalo en tus palabras', 'Comer sin apuro.')]);
  it('separa lo que busca, en sus palabras, y no lo repite en los renglones', () => {
    const lo = paraTenerPresente('nutricion', { formularios: [f], habitos: null, cuerpo: null }, FORMATO);
    assert.equal(lo.enSusPalabras?.respuesta, 'Comer sin apuro.');
    assert.equal(lo.grupos.some((g) => g.datos.some((d) => d.respuesta === 'Comer sin apuro.')), false);
  });
  it('dice de dónde sale una sola vez', () => {
    const lo = paraTenerPresente('nutricion', { formularios: [f], habitos: null, cuerpo: null }, FORMATO);
    assert.equal(diceLaFuente(lo.fuente, dia), 'En «Cómo comés hoy», el 2026-12-01');
    assert.equal(esDeLaFuente(lo.enSusPalabras, lo.fuente), true);
    assert.equal(esDeLaFuente({ fuente: { ...lo.fuente, nombre: 'Otro' } }, lo.fuente), false);
  });
  it('sin respuestas no inventa nada', () => {
    assert.deepEqual(paraTenerPresente('entrenamiento', { formularios: [], habitos: null, cuerpo: null }, FORMATO), { enSusPalabras: null, grupos: [], fuente: null });
  });
  it('empieza por el área que se mira; en General, por la primera que se ve', () => {
    assert.equal(areaDeEntrada('entrenamiento', ['nutricion', 'entrenamiento']), 'entrenamiento');
    assert.equal(areaDeEntrada(null, ['antropometria', 'entrenamiento']), 'entrenamiento');
    assert.equal(areaDeEntrada('nutricion', []), null);
  });
});

describe('Lo que no come: cada motivo se dice una vez', () => {
  const alimentos = (foods, text) => formulario({}, [{ fieldCode: 'nut_no_come', label: '¿Qué no comés?', category: 'HABITOS_Y_CONTEXTO', dataType: 'FOODS', answer: { type: 'FOODS', foods }, text }]);
  const como = (foods, text) => conCadaMotivoUnaVez(alimentos(foods, text)).sections[0].answers[0].text;
  it('junta los de un mismo motivo, con el nombre que ya traía', () => {
    assert.equal(
      como([{ name: 'Carne vacuna', reason: 'por_eleccion' }, { name: 'Leche (entera)', reason: 'me_cae_mal' }, { name: 'Pollo', reason: 'por_eleccion' }], 'Carne vacuna (Por elección), Leche (entera) (Me cae mal), Pollo (Por elección)'),
      'Por elección: carne vacuna, pollo; Me cae mal: leche (entera)',
    );
  });
  it('lo que no dice por qué va primero, y una marca o una sigla no cambian', () => {
    assert.equal(como([{ name: 'Coca-Cola', reason: 'no' }, { name: 'Maní', reason: null }], 'Coca-Cola (No me gusta), Maní'), 'Maní; No me gusta: Coca-Cola');
  });
  it('sin motivos, o con un texto que no se entiende, queda como vino', () => {
    assert.equal(como([{ name: 'Maní', reason: null }, { name: 'Pollo', reason: null }], 'Maní, Pollo'), 'Maní, Pollo');
    assert.equal(como([{ name: 'Maní', reason: 'x' }], 'Otra cosa'), 'Otra cosa');
    const otro = formulario({}, [texto('a', 'Contalo', 'Nada (por ahora)')]);
    assert.deepEqual(conCadaMotivoUnaVez(otro), otro);
  });
});

describe('Qué cambió de un formulario al siguiente', () => {
  const antes = formulario({ formResponseId: 'f1' }, [opcion('a', '¿Cocinás?', 'si', 'Sí'), opcion('b', '¿Quién compra?', 'yo', 'Yo'), opcion('nut_tca', 'Pregunta delicada', 'no', 'No')]);
  const ahora = formulario({ formResponseId: 'f2', answeredAt: '2026-12-10T12:00:00.000Z' }, [opcion('a', '¿Cocinás?', 'no', 'No'), opcion('b', '¿Quién compra?', 'yo', 'Yo'), opcion('c', '¿Comés afuera?', 'si', 'Sí'), opcion('nut_tca', 'Pregunta delicada', 'si', 'Sí')]);
  it('compara el último con el anterior, en cualquier orden que vengan', () => {
    const [f] = queCambio([ahora, antes]);
    assert.deepEqual([f.de, f.a], [antes.answeredAt, ahora.answeredAt]);
    assert.deepEqual(f.cambios, [
      { clave: 'a', pregunta: '¿Cocinás?', antes: 'Sí', ahora: 'No' },
      { clave: 'c', pregunta: '¿Comés afuera?', antes: null, ahora: 'Sí' },
    ]);
  });
  it('lo delicado no va en la comparación', () => {
    assert.equal(queCambio([antes, ahora])[0].cambios.some((c) => /delicada|alimentaria/i.test(c.pregunta)), false);
  });
  it('con uno solo de cada uno no hay nada que comparar', () => {
    assert.deepEqual(queCambio([antes, formulario({ templateKey: 'OTRO' })]), []);
  });
});

describe('Los pedidos y las notas', () => {
  it('separa los que esperan de los respondidos', () => {
    const s = [{ status: 'PENDING' }, { status: 'RESPONDED' }, { status: 'RESPONDED' }];
    assert.deepEqual(['todas', 'sin-responder', 'respondidas'].map((c) => losQueSeMiran(s, c).length), [3, 1, 2]);
  });
  it('una nota del equipo dice su finalidad, su texto y su área', () => {
    const e = { title: 'Nota de coordinación · Pedido de coordinación', domain: 'TRAINING', details: [{ label: 'Nota', value: 'Hola' }, { label: 'Desde', value: 'Entrenamiento' }] };
    assert.deepEqual(deUnaNota(e), { finalidad: 'Pedido de coordinación', texto: 'Hola', desde: 'Entrenamiento', para: null, area: 'entrenamiento' });
    const para = (value) => deUnaNota({ ...e, details: [{ label: 'Para', value }] }).para;
    assert.equal(para('Todos los profesionales que la acompañan: Lic. Paz y Prof. Acosta'), 'Lic. Paz y Prof. Acosta');
    assert.equal(para('Lic. Paz'), 'Lic. Paz');
  });
});
