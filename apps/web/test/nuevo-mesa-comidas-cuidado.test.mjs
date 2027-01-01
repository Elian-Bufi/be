/**
 * Lo que lleva un plato de lo que la persona no puede o no come (`app/nuevo/mesa/comidas/cuidado.ts`): en la tarjeta, al elegir y
 * antes de activar.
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

const { cuidadosDelPlan, loQueSeCuida, NADA_QUE_CUIDAR, queCuidar, sinAvisos } = await import('../src/app/nuevo/mesa/comidas/cuidado.ts');

const formulario = (...answers) => [{ scope: 'NUTRICION', answeredAt: '2026-12-01T12:00:00.000Z', sections: [{ answers }] }];
const alergia = (text) => [{ fieldCode: 'nut_alergias', answer: { type: 'BOOLEAN', yes: true } }, { fieldCode: 'nut_alergias_cuales', answer: { type: 'TEXT', text } }];
const noCome = (...n) => ({ fieldCode: 'nut_alimentos_no', answer: { type: 'FOODS', foods: n.map((name) => ({ name, reason: null })) } });
const es = (name, group = null) => ({ name, group });

test('la alergia se dice primero y como seria; lo que no come, por su nombre', () => {
  const c = loQueSeCuida(formulario(...alergia('Maní'), noCome('Pollo', 'Brócoli')), []);
  assert.deepEqual(queCuidar([es('Mantequilla de maní'), es('Pechuga de pollo, cocida', 'MEAT')], c), { texto: 'Alergia: tiene maní. No come pollo', serio: true });
  assert.deepEqual(queCuidar([es('Pechuga de pollo, cocida', 'MEAT')], c), { texto: 'No come pollo', serio: false });
  assert.equal(queCuidar([es('Arroz blanco')], c), null);
});

test('celiaquía: el pan tiene gluten; lo que lo puede tener no se dice como si lo tuviera', () => {
  const c = loQueSeCuida(formulario({ fieldCode: 'nut_intolerancias', answer: { type: 'MULTI_CHOICE', options: ['celiaquia'] } }), []);
  const pan = queCuidar([es('Pan integral de trigo')], c);
  assert.equal(pan.serio, true);
  assert.match(pan.texto, /^Para evitar: tiene gluten/);
});

test('lo de su estilo no se repite por su nombre', () => {
  const c = loQueSeCuida(formulario(noCome('Pollo', 'Pescado')), ['MEAT', 'FISH']);
  assert.equal(queCuidar([es('Pechuga de pollo', 'MEAT')], c).texto, 'Tiene carne');
});

test('un nombre de varias palabras tiene que estar entero, y en plural es el mismo', () => {
  const c = loQueSeCuida(formulario(noCome('Carne vacuna', 'Lentejas')), []);
  assert.equal(queCuidar([es('Carne de cerdo')], c), null);
  assert.equal(queCuidar([es('Carne picada vacuna')], c).texto, 'No come carne vacuna');
  assert.equal(queCuidar([es('Lenteja, cocida')], c).texto, 'No come lentejas');
});

test('no contestar no es no tener', () => {
  assert.equal(loQueSeCuida(formulario(noCome('Pollo')), []).evita, null);
  assert.deepEqual(loQueSeCuida(formulario({ fieldCode: 'nut_alergias', answer: { type: 'BOOLEAN', yes: false } }), []).evita, []);
  assert.equal(queCuidar([es('Maní')], NADA_QUE_CUIDAR), null);
});

test('en el plan entero: los de una alergia primero, cada uno con su lugar, y lo que no se pudo leer se cuenta', () => {
  const plato = (label, ...ids) => ({ label, items: ids.map((catalogItemId) => ({ catalogItemId })) });
  const e = ['Entreno', 'Descanso'].map((label) => ({ label, meals: [{ label: 'Cena', options: [plato('Pollo al horno', 'pollo'), plato('Salteado', 'mani'), plato('Otro', 'x')] }] }));
  const c = loQueSeCuida(formulario(...alergia('Maní'), noCome('Pollo')), []);
  const r = cuidadosDelPlan(e, { pollo: 'Pechuga de pollo', mani: 'Maní tostado' }, (o) => o.items, () => null, c);
  assert.deepEqual(r.platos.map((p) => [p.donde, p.opcion]), [
    ['Entreno, Cena, Salteado', { i: 0, j: 0, k: 1 }],
    ['Descanso, Cena, Salteado', { i: 1, j: 0, k: 1 }],
    ['Entreno, Cena, Pollo al horno', { i: 0, j: 0, k: 0 }],
    ['Descanso, Cena, Pollo al horno', { i: 1, j: 0, k: 0 }],
  ]);
  assert.equal(r.sinLeer, 2);
});

test('sin una respuesta no se dice que el plan se comparó con ella', () => {
  const de = (mas) => sinAvisos({ ...NADA_QUE_CUIDAR, ...mas });
  assert.deepEqual(de({}), { texto: 'El plan no se pudo comparar con nada: preguntale antes de activarlo.', comparo: false });
  assert.deepEqual(de({ evita: [] }), { texto: 'No nombró nada que tenga que evitar.', comparo: false });
  for (const mas of [{ noCome: ['Pescado'] }, { afuera: ['MEAT'] }]) assert.deepEqual(de(mas), { texto: 'Ningún nombre del plan coincide con lo que contestó.', comparo: true });
});
