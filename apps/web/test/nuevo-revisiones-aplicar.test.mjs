/** Aplicar una revisión hecha, desde su cajón (`personas/ficha/revisiones/aplicar.tsx`): lo que no se puede perder. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const RAIZ = join(import.meta.dirname, '../src');
const codigo = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const APLICAR = codigo('app/nuevo/personas/ficha/revisiones/aplicar.tsx');

test('qué hace el botón y por qué no se pudo lo dice el mismo módulo de siempre', () => {
  for (const f of ['queHaceElBoton', 'porQueNoSeAplica', 'textoDeLaAplicacion']) assert.match(APLICAR, new RegExp(`${f}\\(`), f);
  for (const salida of ['abrirElBorrador', 'usarElBorrador', 'irAlPlan', 'actualizar']) assert.ok(APLICAR.includes(`COPY_APLICAR.${salida}`), salida);
});

test('cerrar el seguimiento pregunta una vez más, y se puede decir que no', () => {
  assert.match(APLICAR, /if \(resultado === 'FINALIZE' && !preguntando\) return setPreguntando\(true\);/);
  assert.match(APLICAR, /Ahora no/);
});

test('un segundo toque no aplica dos veces: el botón espera hasta que se vuelve a leer', () => {
  assert.match(APLICAR, /setYendo\(true\);/);
  assert.match(APLICAR, /siNoEspera\(aplicando, \(\) => alTocar\(\)\)/);
});

test('un corte repite el mismo pedido con la misma clave, aunque se cierre la ventana', () => {
  const datos = codigo('app/nuevo/datos/guardar-revisiones.ts');
  assert.match(datos, /claves\.get\(que\) \?\? nuevaClaveDeIdempotencia\(\)/);
  assert.match(datos, /if \(!esIncierto\(r\)\) claves\.delete\(que\)/);
  assert.match(datos, /alSalirDeLaSesion\(\(\) => claves\.clear\(\)\)/);
});

test('después de aplicarla se vuelve a leer lo suyo y la cabeza de la ficha', () => {
  const pagina = codigo('app/nuevo/personas/ficha/revisiones/revisiones.tsx');
  assert.match(pagina, /leido\.releerEnSilencio\(\);\s*ficha\.releer\(\);/);
});
