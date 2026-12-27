// Fijar el objetivo de alguien: los macros en gramos o por kilo, el que sale por diferencia y lo que queda guardado del cálculo.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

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
const E = await import('../src/app/nuevo/personas/ficha/nutricion/objetivo/escribir.ts');
const { SIN_OBJETIVO_NUEVO, enNumeros } = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/objetivo.ts');
const { calculadorInicial } = await import('../src/app/pro/advisees/nutrition/calculador-del-objetivo.ts');

const KILOS = { peso: 70, magra: 50 };
const SIN_KILOS = { peso: null, magra: null };
const HOY = '2026-12-26';
const con = (o) => ({ ...SIN_OBJETIVO_NUEVO, ...o });
const macros = ({ proteinas, carbohidratos, grasas }) => [proteinas, carbohidratos, grasas];

test('los carbohidratos completan las calorías, y se recalculan al cambiar otro', () => {
  const f = E.paraEmpezar(con({ kcal: '2000', proteinas: '120', grasas: '60' }));
  assert.equal(f.diferencia, 'carbohidratos');
  assert.deepEqual(macros(E.enGramos(f, SIN_KILOS)), ['120', '245', '60']); // (2000 − 480 − 540) / 4
  assert.equal(E.enGramos(E.escribirUno(f, 'grasas', '80'), SIN_KILOS).carbohidratos, '200');
  assert.equal(E.enGramos(E.escribirUno(f, 'grasas', ''), SIN_KILOS).carbohidratos, '');
  assert.equal(E.enGramos(E.escribirUno(f, 'grasas', '300'), SIN_KILOS).carbohidratos, '0');
});

test('un objetivo cuyos gramos no dan justo las calorías se abre como se guardó', () => {
  const f = E.paraEmpezar(con({ kcal: '1950', proteinas: '120', carbohidratos: '240', grasas: '62' }));
  assert.equal(f.diferencia, 'ninguno');
  assert.deepEqual(macros(E.enGramos(f, KILOS)), ['120', '240', '62']);
});

test('pasar a kilos y volver no cambia un solo gramo', () => {
  for (const proteinas of ['119', '121', '137']) {
    const f = E.paraEmpezar(con({ kcal: '2000', proteinas, grasas: '61' }));
    const antes = macros(E.enGramos(f, KILOS));
    for (const en of ['peso', 'magra']) {
      const k = E.escribirEn(f, en, KILOS);
      assert.deepEqual(macros(E.enGramos(k, KILOS)), antes);
      assert.deepEqual(macros(E.enGramos(E.escribirEn(k, 'gramos', KILOS), KILOS)), antes);
    }
  }
});

test('por kilo manda lo escrito: con otro peso cambian los gramos', () => {
  const f = E.escribirUno(E.escribirEn(E.paraEmpezar(con({ kcal: '2000', proteinas: '120', grasas: '60' })), 'peso', KILOS), 'proteinas', '2');
  assert.equal(E.enGramos(f, KILOS).proteinas, '140');
  assert.equal(E.enGramos(f, { peso: 80, magra: 50 }).proteinas, '160');
  assert.equal(E.loQueDice(f, 'carbohidratos', KILOS), '3,21'); // (2000 − 560 − 540) / 4 = 225 g, en 70 kg
});

test('sin saber los kilos, lo escrito por kilo no se guarda como gramos', () => {
  const f = E.escribirUno(E.escribirEn(E.paraEmpezar(con({ kcal: '2000', proteinas: '120', grasas: '60' })), 'peso', KILOS), 'proteinas', '2');
  assert.equal(E.enGramos(f, SIN_KILOS).proteinas, '');
  assert.equal(E.escribirEn(f, 'magra', { peso: 70, magra: null }), f);
});

test('si se borra el peso, al volver a gramos queda lo que no se había tocado', () => {
  const k = E.escribirEn(E.paraEmpezar(con({ kcal: '2000', proteinas: '120', grasas: '60' })), 'peso', KILOS);
  assert.deepEqual(macros(E.enGramos(E.escribirEn(k, 'gramos', SIN_KILOS), SIN_KILOS)), ['120', '245', '60']);
  assert.equal(E.enGramos(E.escribirEn(E.escribirUno(k, 'proteinas', '2'), 'gramos', SIN_KILOS), SIN_KILOS).proteinas, '');
});

test('las fechas que no cierran se dicen, y las que cierran no', () => {
  const sobre = (desde, elDeHoyDesde, evaluacionDel) => E.sobreLasFechas({ desde, elDeHoyDesde, evaluacionDel, enPalabras: (d) => d });
  assert.deepEqual(sobre('2026-12-26', '2026-12-01', '2026-12-26'), []);
  assert.deepEqual(sobre('2026-12-26', null, null), []);
  const dos = sobre('2026-11-01', '2026-12-01', '2026-12-05');
  assert.equal(dos.length, 2);
  assert.match(dos[0], /rige desde el 2026-12-01/);
  assert.match(dos[1], /evaluación del 2026-12-05/);
});

test('un reparto se guarda con los tres macros, y el de igual nombre se reconoce sin tildes ni mayúsculas', () => {
  const r = E.elRepartoEscrito({ proteinas: '147', carbohidratos: '205', grasas: '62,5' });
  assert.deepEqual(r, { protein: { value: 147, unit: 'g/day' }, carbohydrate: { value: 205, unit: 'g/day' }, fat: { value: 62.5, unit: 'g/day' } });
  for (const o of [{ proteinas: '', carbohidratos: '205', grasas: '62' }, { proteinas: 'x', carbohidratos: '205', grasas: '62' }, { proteinas: '0', carbohidratos: '0', grasas: '0' }]) assert.equal(E.elRepartoEscrito(o), null);
  assert.equal(E.esElMismoReparto(r, { ...r, fat: { value: 62, unit: 'g/day' } }), false);
  const todos = [{ name: 'Déficit suave' }, { name: 'Mantener' }];
  assert.equal(E.elDeEseNombre(todos, ' deficit  SUAVE '), todos[0]);
  assert.equal(E.elDeEseNombre(todos, ''), null);
  assert.equal(E.losGramosEnTexto({ proteinas: '147', carbohidratos: '205', grasas: '62,5' }), '147 g de proteínas, 205 g de carbohidratos y 62,5 g de grasas');
  assert.equal(E.losGramosEnTexto({ proteinas: '', carbohidratos: ' ', grasas: '' }), null);
});

test('al elegir otro que se complete, el anterior queda con el número que se veía', () => {
  const f = E.paraEmpezar(con({ kcal: '2000', proteinas: '120', grasas: '60' }));
  const g = E.porDiferencia(f, 'grasas', KILOS);
  assert.deepEqual(macros(E.enGramos(g, KILOS)), ['120', '245', '60']);
  assert.equal(E.enGramos(E.escribirUno(g, 'carbohidratos', '200'), KILOS).grasas, '80');
});

test('el cálculo se guarda con los macros por kilo solo si se escribieron así y la cuenta los admite', () => {
  const v = { ...calculadorInicial([], HOY), peso: '70', talla: '170', edad: '30', sexo: 'FEMALE', factor: '1,55', ajuste: 'mantener' };
  const f = E.paraEmpezar(con({ kcal: '2000', proteinas: '120', grasas: '60' }));
  assert.equal(E.conSusMacros(v, f, HOY).conMacros, false);
  const k = E.escribirUno(E.escribirUno(E.escribirEn(f, 'peso', KILOS), 'proteinas', '1,8'), 'grasas', '0,9');
  const guardado = E.conSusMacros(v, k, HOY);
  assert.deepEqual([guardado.conMacros, guardado.base, guardado.proteinaPorKg, guardado.grasaPorKg], [true, 'BODY_WEIGHT', '1,8', '0,9']);
  assert.equal(E.conSusMacros(v, E.escribirUno(k, 'proteinas', '4'), HOY).conMacros, false);
});

test('los anteriores: el de hoy primero, y cada uno dice lo que indicaba', () => {
  const o = (versionId, effectiveFrom) => ({ versionId, effectiveFrom });
  assert.deepEqual(E.deNuevoAViejo([o('a', '2026-08-01T00:00:00Z'), o('b', '2026-10-01T00:00:00Z'), o('c', '2026-09-01T00:00:00Z')], 'c').map((x) => x.versionId), ['c', 'b', 'a']);
  const g = (value) => ({ value, unit: 'g/day' });
  const uno = { estimatedEnergyRequirement: { value: 1950, unit: 'kcal/day' }, macronutrientDistribution: { protein: g(120), carbohydrate: g(228), fat: g(62) } };
  assert.deepEqual(E.loQueIndica(uno), { kcal: '1.950 kcal', macros: '120 g de proteínas, 228 g de carbohidratos y 62 g de grasas' });
  assert.deepEqual(enNumeros(uno), { kcal: '1950', proteinas: '120', carbohidratos: '228', grasas: '62' });
});
