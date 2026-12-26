/**
 * La figura de BE donde no hay una foto de la persona: un solo lugar para cambiarla, dibujos que existen, y siempre con lo que pasó escrito.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const leer = (de) => readFileSync(new URL(`../src/app/nuevo/${de}`, import.meta.url), 'utf8');
const pieza = leer('piezas/figura-de-be.tsx');
const unaFoto = leer('personas/ficha/antropometria/una-foto.tsx');
const comparar = leer('personas/ficha/antropometria/comparar-fotos.tsx');

test('cada figura que se nombra está publicada', () => {
  const rutas = [...pieza.matchAll(/'(\/figura\/[^']+)'/g)].map((m) => m[1]);
  assert.ok(rutas.length >= 2);
  for (const r of rutas) assert.ok(existsSync(new URL(`../public${r}`, import.meta.url)), r);
});

test('si no se sabe cuál es la suya, o falta el dibujo de esa pose, no va ninguna figura', () => {
  assert.match(pieza, /sexo \? \(FIGURAS\[sexo\]\[pose\] \?\? null\) : null/);
  assert.match(unaFoto, /sexo=\{sabida \?\? figuraDelSexo\(tablero\.adviseeProfile\?\.sex\)\}/);
  // La que se usó antes en este navegador, o la de por defecto, no dicen nada de esta persona.
  assert.match(leer('personas/ficha/antropometria/usar-lo-leido.ts'), /const sabida = elegida \?\? figuraDelSexo\(declaro\) \?\? \(declaro === null \? deLosMetodos : null\);/);
});

test('la figura es un dibujo mudo, y al lado se escribe qué pasó con la foto', () => {
  assert.match(pieza, /alt=""/);
  assert.match(unaFoto, /\{retirada \? <EnLugarDeLaFoto pose=\{pose\} \/> : null\}/);
  assert.match(unaFoto, /<strong>\{retirada \? DICE\.fotoRetirada : 'No se pudo cargar'\}<\/strong>/);
  assert.match(comparar, /<EnLugarDeLaFoto pose=\{p\} \/><strong>No sacó esta<\/strong>/);
});
