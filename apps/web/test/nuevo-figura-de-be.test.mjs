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

test('el cuerpo de los músculos está entero en las dos figuras', async () => {
  const { ZONAS_MUSCULARES } = await import('@be/domain');
  for (const figura of ['m', 'f'])
    for (const [vista, lado] of [['ANTERIOR', 'front'], ['POSTERIOR', 'back']]) {
      const esta = (nombre) => assert.ok(existsSync(new URL(`../public/zonas/${nombre}`, import.meta.url)), nombre);
      esta(`be-body-${figura}-${lado}.webp`);
      for (const { zoneId } of ZONAS_MUSCULARES.filter((z) => z.anatomicalViews.includes(vista))) esta(`be-mask-${figura}-${lado}-${zoneId}.png`);
    }
});

test('la figura de una persona vale para toda su ficha y su mesa, y no se deduce si prefirió no decirlo', () => {
  const suya = leer('personas/figura-de-la-persona.ts');
  assert.match(suya, /const haceFalta = tablero !== null && elegida === null && declaro === null && toma !== null;/);
  assert.match(suya, /if \(!haceFalta\) return figuraDelSexo\(declaro\);/);
  for (const donde of ['personas/ficha/marco-de-la-ficha.tsx', 'mesa/entrenamiento/de-una-persona.tsx']) assert.match(leer(donde), /<ConLaFigura sexo=\{figura\}>/);
  // Mientras no se sabe, el cuerpo guarda su lugar: no aparece con una y cambia a la otra.
  assert.match(leer('piezas/cuerpo.tsx'), /if \(!figura\) return <span className=\{`be-cuerpo__vista/);
});

test('las columnas de los dibujos terminan en punta, con una sola receta', () => {
  const receta = leer('nuevo.css');
  assert.match(receta, /\.be-en-punta \{[^}]*var\(--arriba, 30%\)[^}]*var\(--abajo, 12%\)/);
  assert.match(receta, /\.be-columna-en-punta stop \{[^}]*stop-opacity: var\(--arriba, 0\.3\)/);
  for (const donde of ['personas/ficha/general/dibujo-de-antropometria.tsx', 'personas/ficha/general/dibujo-de-entrenamiento.tsx', 'personas/ficha/general/como-se-lee.tsx', 'personas/ficha/general/tira.tsx', 'personas/ficha/antropometria/columnas.tsx']) assert.match(leer(donde), /<ColumnaEnPunta /, donde);
  for (const donde of ['personas/ficha/entrenamiento/trabajo-y-esfuerzo.tsx', 'mesa/entrenamiento/franja-en-pantalla.tsx', 'personas/ficha/antropometria/calculos.tsx', 'plantillas/comidas/instrumentos.tsx']) assert.match(leer(donde), /className="be-en-punta"/, donde);
});
