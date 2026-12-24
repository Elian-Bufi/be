/**
 * Los conteos del período y `counts: 'matching'` (DL-249).
 *
 * Con `counts: 'matching'`, la línea de tiempo cuenta solo lo que pasa los filtros, y `periodCounts` deja de ser la cuenta del
 * período entero. Las pantallas que muestran esos conteos tienen que pedirla sin el parámetro: si alguien lo suma ahí, los números
 * quedan mal y nada da error. Esto lo avisa.
 *
 * Se prueba leyendo el componente, como el resto de las pruebas del website. Uso: npm run test -w @be/web.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const RAIZ = fileURLToPath(new URL('../src/', import.meta.url)).replaceAll('\\', '/');
/** Sin comentarios: lo que se explica no cuenta como código. */
const codigo = (archivo) =>
  readFileSync(RAIZ + archivo, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
const SEGUIMIENTO = 'app/pro/advisees/seguimiento/';

/** Cada pedido a la línea de tiempo, entero: desde el nombre hasta que se cierra su paréntesis. */
const pedidos = (texto) =>
  [...texto.matchAll(/\blineaDeTiempo\(/g)].map(({ index }) => {
    let abiertos = 0;
    for (let i = texto.indexOf('(', index); i < texto.length; i++) {
      if (texto[i] === '(') abiertos++;
      else if (texto[i] === ')' && --abiertos === 0) return texto.slice(index, i + 1);
    }
    return texto.slice(index);
  });

test('solo tres pantallas leen los conteos del período: una nueva tiene que sumarse acá y pedirlos enteros', () => {
  const leen = readdirSync(RAIZ, { recursive: true })
    .map((a) => String(a).replaceAll('\\', '/'))
    .filter((a) => /\.tsx?$/.test(a) && /\bperiodCounts\b/.test(codigo(a)))
    .sort();
  assert.deepEqual(
    leen,
    ['informacion.tsx', 'linea-de-tiempo.tsx', 'resumen.tsx'].map((a) => SEGUIMIENTO + a),
  );
});

test('«Información para revisar» y «Línea de tiempo» nunca piden contar solo lo que pasa los filtros', () => {
  for (const archivo of ['informacion.tsx', 'linea-de-tiempo.tsx']) {
    const texto = codigo(SEGUIMIENTO + archivo);
    assert.ok(pedidos(texto).length > 0, `${archivo}: no encontré ningún pedido a la línea de tiempo`);
    assert.doesNotMatch(texto, /\bcounts\s*:/, `${archivo}: muestra los conteos del período, así que va sin «counts»`);
  }
});

test('el Resumen pide los conteos del período sin el parámetro; solo las novedades de cada área lo usan', () => {
  const [delPeriodo, deNovedades, ...otros] = pedidos(codigo(SEGUIMIENTO + 'resumen.tsx'));
  assert.equal(otros.length, 0, 'hay un pedido nuevo en el Resumen: fijate si muestra los conteos del período');
  assert.match(delPeriodo, /periodStart: periodo\.desde, periodEnd: periodo\.hasta/);
  assert.doesNotMatch(delPeriodo, /\bcounts\b/, 'el pedido del período entero va sin «counts»');
  assert.match(deNovedades, /counts: 'matching'/);
});
