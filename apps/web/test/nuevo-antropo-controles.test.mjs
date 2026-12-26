/**
 * Antropometría, en la versión nueva: lo que se controla de un número antes de guardarlo (`ficha/antropometria/controles.ts`), al
 * cargar una toma y al corregir una medida.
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

const C = await import('../src/app/nuevo/personas/ficha/antropometria/controles.ts');
const suelto = (s) => s.replaceAll('\u00a0', ' ');

test('un valor se lee con coma o con punto, y lo que se puede leer de dos maneras se pregunta', () => {
  assert.deepEqual(C.leerValor('63,5'), { valor: 63.5 });
  assert.deepEqual(C.leerValor(' 63.5 '), { valor: 63.5 });
  assert.match(C.leerValor('1.850').falta, /punto de miles/);
  assert.match(C.leerValor('63,5 kg').falta, /Escribí un número/);
  assert.equal(C.leerValor('').falta, 'Escribí el valor.');
  assert.equal(C.leerValor('0').falta, 'Tiene que ser más que cero.');
  assert.equal(C.leerValor('-3').falta, 'Tiene que ser más que cero.');
});

test('se pregunta por lo que se aleja mucho de la vez pasada, y por nada más', () => {
  assert.equal(C.seAleja(700, 63.5), true);
  assert.equal(C.seAleja(6.35, 63.5), true);
  assert.equal(C.seAleja(80, 63.5), false);
  assert.equal(C.seAleja(700, null), false, 'sin una anterior no hay con qué comparar');
  assert.equal(suelto(C.loPregunta(700, 'kg', 63.5)), '¿700 kg? La vez pasada fueron 63,5.');
  assert.equal(suelto(C.conSuUnidad(26, 'adimensional')), '26', 'lo que no lleva unidad va solo');
});

test('la edad se pregunta si no puede ser, y no porque en el medio cumplió años', () => {
  const esperada = { edad: 31, deLaToma: '30 oct' };
  assert.equal(C.loPreguntoDeLaEdad(31, esperada), null);
  assert.equal(C.loPreguntoDeLaEdad(32, esperada), null, 'pudo cumplir entre las dos');
  assert.equal(suelto(C.loPreguntoDeLaEdad(13, esperada)), '¿13 años? Por la que se anotó el 30 oct, tendría 31 o 32.');
  assert.match(C.loPreguntoDeLaEdad(33, esperada), /tendría 31 o 32/);
  assert.match(C.loPreguntoDeLaEdad(310, esperada), /no sobre ni falte una cifra/);
  assert.match(C.loPreguntoDeLaEdad(3, null), /no sobre ni falte una cifra/);
  assert.equal(C.loPreguntoDeLaEdad(45, null), null, 'sin una anterior, una edad posible no se pregunta');
});

test('para corregir hacen falta otro valor y el motivo', () => {
  assert.deepEqual(C.loQueSeCorrige(79, '78,4', 'Se escribió mal'), { valor: 78.4, faltaElValor: null, faltaElMotivo: null });
  assert.deepEqual(C.loQueSeCorrige(79, '79', 'Se escribió mal'), { valor: null, faltaElValor: 'Es el valor que ya tiene.', faltaElMotivo: null });
  assert.match(C.loQueSeCorrige(79, '78,4', '   ').faltaElMotivo, /queda en su historia/);
  assert.equal(C.loQueSeCorrige(null, '78,4', 'x').valor, 78.4, 'sin un valor que valga, cualquiera sirve');
});

test('los motivos de siempre no juzgan a nadie', () => {
  for (const m of [...C.MOTIVOS.corregir, ...C.MOTIVOS.anular]) assert.doesNotMatch(m, /culpa|error tuyo|descuid/i, m);
});
