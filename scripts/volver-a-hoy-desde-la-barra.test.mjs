// Pedido de Elián (12/12): estando en Nutrición o Entrenamiento, tocar otra vez su destino en la barra de abajo vuelve a
// «Hoy». Venir desde otra zona respeta dónde estaba la persona.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const leer = (ruta) => readFileSync(new URL(`../apps/mobile/src/${ruta}`, import.meta.url), 'utf8');

test('la barra pide «Hoy» solo cuando se toca la zona en la que ya se está', () => {
  const barra = leer('barra-de-zonas.tsx');
  assert.match(barra, /if \(elegida && esZonaConHoy\(z\.zona\)\) pedirHoy\(z\.zona\);\s+ir\(z\.ruta\);/);
});

test('Nutrición y Entrenamiento toman el pedido y eligen Hoy', () => {
  assert.match(leer('pantallas/nutricion.tsx'), /useAlPedirHoy\(\s+'nutricion',[\s\S]{0,80}setVista\('HOY'\)/);
  assert.match(leer('pantallas/entrenamiento.tsx'), /useAlPedirHoy\('entrenamiento', useCallback\(\(\) => setVista\('HOY'\)/);
});

test('el pedido queda pendiente hasta que la raíz lo toma (desde un detalle, la raíz recién se abre)', () => {
  const modulo = leer('volver-a-hoy.ts');
  assert.match(modulo, /pendientes\.add\(zona\)/);
  assert.match(modulo, /if \(!pendientes\.delete\(zona\)\) return;/);
  assert.match(modulo, /tomar\(\);\s+oyentes\.add\(tomar\)/);
});
