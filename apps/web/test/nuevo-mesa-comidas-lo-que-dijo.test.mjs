// Lo que contestó y sirve para armar cada comida.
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

const L = await import('../src/app/nuevo/mesa/comidas/lo-que-dijo.ts');

const formulario = (respuestas) => [{ sections: [{ answers: Object.entries(respuestas).map(([fieldCode, answer]) => ({ fieldCode, answer, text: '' })) }] }];
const opcion = (option) => ({ type: 'CHOICE', option });

test('de cada comida, lo suyo', () => {
  const d = L.loQueDijo(formulario({ nut_saltea: { type: 'MULTI_CHOICE', options: ['desayuno', 'cena'] }, nut_saltea_por_que: opcion('sin_tiempo'), nut_mas_hambre: opcion('noche') }));
  assert.equal(L.dijoDeLaComida('Desayuno', d), 'Suele saltear esta comida: no tiene tiempo.');
  assert.equal(L.dijoDeLaComida('Cena', d), 'Suele saltear esta comida: no tiene tiempo. Es cuando más hambre tiene.');
  assert.equal(L.dijoDeLaComida('Almuerzo', d), null);
  assert.equal(L.dijoDeLaComida('Escena', d), null, 'por la palabra entera');
});

test('un motivo delicado no queda a la vista, y sin contestar no se dice nada', () => {
  const d = L.loQueDijo(formulario({ nut_saltea: { type: 'MULTI_CHOICE', options: ['cena'] }, nut_saltea_por_que: opcion('para_comer_menos'), nut_mas_hambre: opcion('parecido') }));
  assert.equal(L.dijoDeLaComida('Cena', d), 'Suele saltear esta comida.');
  assert.equal(L.dijoDeLaComida('Cena', L.loQueDijo([])), null);
  assert.equal(L.dijoDeLaComida('Cena', L.loQueDijo(formulario({ nut_saltea: { type: 'MULTI_CHOICE', options: ['no'] } }))), null);
});

test('de un plato, lo que lleva de lo que le gusta', () => {
  const d = { ...L.NADA_DICHO, leGusta: ['Lentejas', 'Huevo', 'Pescado'] };
  assert.equal(L.leGustaLoQueLleva([{ name: 'Lentejas cocidas', group: 'LEGUMES' }, { name: 'Huevo entero', group: 'EGGS' }], d), 'Le gustan: lentejas, huevo');
  assert.equal(L.leGustaLoQueLleva([{ name: 'Merluza, filet', group: 'FISH' }], d), 'Le gusta: pescado');
  assert.equal(L.leGustaLoQueLleva([{ name: 'Arroz blanco', group: 'GRAINS' }], d), null);
});
