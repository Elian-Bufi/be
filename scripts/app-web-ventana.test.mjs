/**
 * La app web ocupa la ventana justa (aviso 224 de PCE, 21/12): en el Android de Elián la página medía 512×1024 en un
 * teléfono de 412 y Chrome la alejaba (Inicio a media pantalla, «Tu foto» cortada). La causa era el grano del fondo,
 * que se pasa del borde. Esto fija el arreglo:
 *  1. en la web, el fondo va recortado y con el alto de la ventana; en Android, igual que antes (la pantalla entera);
 *  2. index.html: html y body al alto visible (100dvh) y nada se desplaza fuera de #root.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const FONDO = leer('apps/mobile/src/fondo-de-la-app.tsx');
const INDICE = leer('apps/mobile/public/index.html');

test('el fondo de la app: en la web, recortado y con el alto de la ventana; en Android, la pantalla entera', () => {
  assert.match(FONDO, /const alto = Platform\.OS === 'web' \? height : Math\.max\(height, Dimensions\.get\('screen'\)\.height\);/);
  assert.match(FONDO, /Platform\.OS === 'web' \? estilos\.recortado : null/);
  assert.match(FONDO, /recortado: \{ overflow: 'hidden' \}/);
});

test('index.html: el alto visible del navegador y nada se desplaza fuera de la app', () => {
  assert.match(INDICE, /@supports \(height: 100dvh\)\s*\{\s*html,\s*body\s*\{\s*height: 100dvh;/);
  assert.match(INDICE, /html,\s*body\s*\{\s*overflow: hidden;/);
  assert.match(INDICE, /#root\s*\{[^}]*overflow: hidden;/);
});
