/**
 * Antropometría, en la versión nueva: la mesa de la lámina (`ficha/antropometria/lamina.ts`). Qué dice su dirección, de qué tomas se
 * arma, qué puede llevar cada hoja y qué queda al quitar algo.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const L = await import('../src/app/nuevo/personas/ficha/antropometria/lamina.ts');
const { componerMedicion, diametrosDeLaToma } = await import('../../../packages/domain/dist/index.js');

const toma = (id, dia) => ({ id, dia, en: `${dia}T15:00:00.000Z`, autor: 'x', metricas: new Set() });
const TOMAS = Array.from({ length: 10 }, (_, i) => toma(`t${i}`, `2026-0${1 + (i % 9)}-1${i % 9}`)).sort((a, b) => a.en.localeCompare(b.en));
const valor = (n, unidad = 'cm') => ({ valor: n, unidad, grupo: `p|${unidad}`, clase: 'MEASURED' });
const UNA = new Map([
  ['peso', valor(63.5, 'kg')],
  ['talla', valor(165)],
  ['perimetro-cuello', valor(32)],
  ['perimetro-cintura', valor(74.7)],
  ['perimetro-muslo', valor(54)],
  ['perimetro-muslo-gluteo', valor(58.2)],
  ['pliegue-triceps', valor(14, 'mm')],
  ['diametro-humero', valor(6.1)],
]);
const abrir = (texto) => L.leerArmando(new URLSearchParams(texto));

test('la dirección guarda lo que se arma, y al cerrar queda lo que había debajo', () => {
  const debajo = 'id=p1&vista=tomas&forma=numeros&toma=t3';
  const a = { ...abrir(debajo), de: 't2', varias: ['t1', 't4'], encuadre: 'TREN_INFERIOR' };
  const href = L.hrefDeArmando(a, 'pliegues');
  const [, busca] = href.split('?');
  assert.deepEqual(abrir(busca), a);
  assert.equal(new URLSearchParams(busca).get('lamina'), 'pliegues');
  const cerrada = new URLSearchParams(L.hrefDeArmando(a, null).split('?')[1]);
  assert.deepEqual([...cerrada.keys()].sort(), ['forma', 'id', 'toma', 'vista']);
});

test('una dirección inventada no rompe nada: se arma la última toma, entera, en la primera hoja', () => {
  const a = abrir('id=p1&lamina=cualquiera&de=no-esta&encuadre=raro&varias=');
  assert.deepEqual([a.varias, a.encuadre, L.laHoja('cualquiera'), L.laHoja(null)], [null, 'ENTERO', 'circunferencias', 'circunferencias']);
  assert.deepEqual(L.laTomaElegida(TOMAS, a.de), { toma: TOMAS.at(-1), noEsta: true });
  assert.deepEqual(L.laTomaElegida(TOMAS, null), { toma: TOMAS.at(-1), noEsta: false });
  assert.deepEqual(L.laTomaElegida(TOMAS, TOMAS[2].id), { toma: TOMAS[2], noEsta: false });
  assert.deepEqual(L.lasElegidas(TOMAS, abrir('varias=x,y').varias), []);
});

test('con varias tomas: sin elegir van las cuatro últimas; elegidas, por fecha y hasta ocho; y puede no quedar ninguna', () => {
  assert.deepEqual(L.lasElegidas(TOMAS, 'ultimas'), TOMAS.slice(-4));
  assert.deepEqual(L.lasElegidas(TOMAS, [TOMAS[5].id, TOMAS[1].id]), [TOMAS[1], TOMAS[5]]);
  assert.equal(L.lasElegidas(TOMAS, TOMAS.map((t) => t.id)).length, 8);
  assert.deepEqual(L.conOSinEsa(TOMAS.slice(-2), TOMAS.at(-1).id), [TOMAS.at(-2).id]);
  assert.deepEqual(L.conOSinEsa(TOMAS.slice(-1), TOMAS[0].id), [TOMAS.at(-1).id, TOMAS[0].id]);
  const ninguna = L.hrefDeArmando({ ...abrir('id=p1'), varias: [] }, 'pliegues');
  assert.deepEqual(abrir(ninguna.split('?')[1]).varias, [], 'sacarlas todas no vuelve a poner las últimas');
});

test('cada hoja ofrece lo que se midió y va en ella, y nada más', () => {
  const claves = (...como) => L.lasPartes(...como).map((p) => p.clave);
  assert.deepEqual(claves('circunferencias', 'ENTERO', [UNA], false), ['perimetro-cuello', 'perimetro-cintura', 'perimetro-muslo', 'diametros']);
  assert.deepEqual(claves('circunferencias', 'TREN_INFERIOR', [UNA], false), ['perimetro-muslo', 'diametros']);
  assert.deepEqual(claves('pliegues', 'ENTERO', [UNA], false), ['pliegue-triceps']);
  // Con varias tomas no hay bloque de diámetros, y arriba va la franja: lo que esté en alguna de las tomas.
  assert.deepEqual(claves('circunferencias', 'TREN_SUPERIOR', [new Map(), UNA], true), ['perimetro-cuello', 'perimetro-cintura', 'peso', 'talla']);
  assert.deepEqual(claves('pliegues', 'TREN_SUPERIOR', [UNA], true), ['pliegue-triceps', 'peso']);
});

test('lo que no se quita queda igual, y lo que se quita se va del todo', () => {
  assert.equal(L.sinLasQuitadas(UNA, new Set()), UNA, 'sin quitar nada es lo mismo que se leyó');
  const [cuello, , , diametros] = L.lasPartes('circunferencias', 'ENTERO', [UNA], false);
  const quitadas = L.ponerOQuitar(L.ponerOQuitar(new Set(), cuello.claves, false), diametros.claves, false);
  const quedan = L.sinLasQuitadas(UNA, quitadas);
  assert.deepEqual(componerMedicion('MUJER', 'ENTERO', 'PERIMETROS', quedan).sitios.map((s) => s.clave), ['perimetro-cintura', 'perimetro-muslo']);
  assert.deepEqual(diametrosDeLaToma(quedan), [], 'el bloque se va entero: un guion diría que no se midió');
  assert.deepEqual([...L.ponerOQuitar(quitadas, diametros.claves, true)], ['perimetro-cuello']);
});

const resultado = (metodo, categoria, cambio = {}) => ({ corridaId: `${metodo}-${cambio.registradoEn ?? ''}`, metrica: 'x', nombre: 'Un índice', metodo, version: '1.0', categoria, valor: { valor: 20.1, unidad: '%', grupo: `${metodo}|%`, clase: 'DERIVED', decimales: 1 }, registradoEn: '2026-01-01', ...cambio });

test('lo calculado va por tema, y lo que se quita en una toma sigue quitado en la otra', () => {
  const secciones = L.lasSecciones(UNA, [resultado('Uno', 'GRASA_CORPORAL'), resultado('Dos', 'GRASA_CORPORAL'), resultado('Dos', 'GRASA_CORPORAL', { registradoEn: '2026-02-02' }), resultado('Suelto', null)], (en) => `el ${en}`);
  assert.deepEqual(secciones.map((s) => s.filas.length), [2, 3, 1]);
  const [dos, otroDos, uno] = secciones[1].filas;
  assert.equal(uno.detalle, null, 'el tema ya dice qué es');
  assert.match(dos.detalle, /1\.0 · el 2026-01-01/);
  assert.match(otroDos.detalle, /el 2026-02-02/);
  assert.notEqual(dos.clave, otroDos.clave);
  assert.equal(secciones[2].filas[0].detalle, 'Un índice');
  assert.equal(uno.clave, 'Uno|%', 'la clave es el método, no el cálculo de esa toma');
  const quedan = L.sinLasFilas(secciones, new Set(['peso', 'talla', 'Uno|%']));
  assert.deepEqual(quedan.map((s) => s.filas.length), [2, 1], 'un tema sin nada no deja su título');
  assert.equal(L.lasFilas(secciones).length, 6);
});

test('lo que no entra en la hoja de lo calculado se dice, y quitando otras entra', () => {
  const muchos = Array.from({ length: 70 }, (_, i) => resultado(`Método ${String(i).padStart(2, '0')}`, 'GRASA_CORPORAL'));
  const secciones = L.lasSecciones(UNA, muchos, String);
  const fuera = L.lasQueNoEntran(secciones);
  assert.ok(fuera.length > 0 && fuera.every((f) => f.startsWith('Método')));
  const quedan = L.sinLasFilas(secciones, new Set(muchos.slice(0, 60).map((m) => m.valor.grupo)));
  assert.deepEqual(L.lasQueNoEntran(quedan), []);
});

test('en el tiempo van las primeras seis si no se eligió, y nunca más de ocho', () => {
  const todas = Array.from({ length: 12 }, (_, i) => ({ clave: `s${i}`, nombre: `Serie ${i}`, metodo: null }));
  assert.equal(L.lasSeries(todas, null).length, 6);
  assert.equal(L.lasSeries(todas, todas.map((s) => s.clave)).length, 8);
  assert.deepEqual(L.lasSeries(todas, ['s9', 's2', 'no-esta']).map((s) => s.clave), ['s2', 's9']);
  assert.deepEqual(L.lasSeries(todas, []), []);
});

test('lo que se midió y no tiene lugar en ninguna hoja se dice con su valor', () => {
  const dice = L.sinLugar(UNA);
  assert.equal(dice.length, 1);
  assert.match(dice[0], /glúteo.*58,2 cm$/i);
});

test('el dibujo es el de siempre, y ningún enlace lleva ya a armarla en la versión anterior', () => {
  const leer = (archivo) => readFileSync(new URL(`../src/app/nuevo/personas/ficha/antropometria/${archivo}`, import.meta.url), 'utf8');
  assert.match(leer('hojas-de-la-lamina.tsx'), /from '[./]+\/pro\/advisees\/anthropometry\/lamina-dibujo'/);
  assert.match(leer('armar-lamina.tsx'), /descargarLamina\(svg\.current, archivo\)/);
  for (const archivo of ['como-viene.tsx', 'tomas.tsx', 'toma-abierta.tsx']) {
    assert.match(leer(archivo), /leido\.armarLaLamina\(/, archivo);
    assert.doesNotMatch(leer(archivo), /SE_ABRE_EN_LA_ANTERIOR/, archivo);
  }
});

test('el rótulo de una línea del eje dice dónde está la línea', async () => {
  const { marcaDelEje } = await import('../src/app/pro/advisees/anthropometry/marca-del-eje.ts');
  // Cintura sobre talla: el eje va de 0,21 a 0,63 y el punto de 0,42 cae sobre la línea del medio.
  assert.deepEqual([0.21, 0.42, 0.63].map((v) => marcaDelEje(v, 0.42)), ['0,21', '0,42', '0,63']);
  // Pliegues desde cero: la línea del medio está en 12,5 y en 7,5, no en 13 ni en 8.
  assert.deepEqual([0, 12.5, 25].map((v) => marcaDelEje(v, 25)), ['0', '12,5', '25']);
  assert.equal(marcaDelEje(7.5, 15), '7,5');
  // Lo que ya es redondo no gana decimales, y lo que casi lo es (menos de un 1 % del alto) tampoco.
  assert.deepEqual([60, 80, 100].map((v) => marcaDelEje(v, 40)), ['60', '80', '100']);
  assert.equal(marcaDelEje(75.3, 40), '75');
  assert.equal(marcaDelEje(75.36, 5), '75,4');
  assert.equal(marcaDelEje(75.3361, 1.2), '75,34', 'nunca más de dos');
});