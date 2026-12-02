/**
 * WP-INVITACION (DL-136): la APK reconoce el enlace de una invitación (apps/mobile/src/enlace-de-invitacion.ts) en sus
 * dos formas, el esquema propio y el App Link del website, y nada más.
 *
 * Uso: node --test scripts/enlace-de-invitacion.test.mjs
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { enlaceDeInvitacion } from '@be/domain';

import { readFileSync } from 'node:fs';

const { destinoDelEnlaceParaAbrir, esEnlaceParaAbrir, invitacionDelEnlace } = await import('../apps/mobile/src/enlace-de-invitacion.ts');

const TOKEN = 'a'.repeat(21) + 'B-_' + 'c'.repeat(19);

test('el enlace del website (App Link) y el del esquema propio llevan a la misma invitación', () => {
  assert.equal(TOKEN.length, 43);
  const web = enlaceDeInvitacion('https://be-web.example', TOKEN);
  assert.equal(web, `https://be-web.example/invitacion#t=${TOKEN}`);
  assert.deepEqual(invitacionDelEnlace(web), { token: TOKEN });
  assert.deepEqual(invitacionDelEnlace(`https://be-web.example/invitacion/#t=${TOKEN}`), { token: TOKEN });
  assert.deepEqual(invitacionDelEnlace(`be://invitacion?t=${TOKEN}`), { token: TOKEN });
  assert.deepEqual(invitacionDelEnlace(`be://invitacion/?t=${encodeURIComponent(TOKEN)}`), { token: TOKEN });
});

test('el enlace /abrir del recordatorio se reconoce, y no es una invitación; la invitación sigue igual', () => {
  for (const url of ['https://be-web.example/abrir', 'https://be-web.example/abrir/', 'https://be-web.example/abrir?x=1', 'be://abrir', 'be://abrir/']) {
    assert.equal(esEnlaceParaAbrir(url), true, url);
    assert.equal(invitacionDelEnlace(url), null, url);
  }
  for (const url of [null, undefined, '', 'https://be-web.example/', 'https://be-web.example/abrirlo', 'http://be-web.example/abrir', `https://be-web.example/invitacion#t=${TOKEN}`, `be://invitacion?t=${TOKEN}`, 'be://novedades']) {
    assert.equal(esEnlaceParaAbrir(url), false, String(url));
  }
  // Decisión de hoy: /abrir/nutricion y /abrir/entrenamiento tienen su área; una subruta desconocida lleva a Inicio.
  assert.equal(esEnlaceParaAbrir('https://be-web.example/abrir/otra'), true);
  assert.equal(destinoDelEnlaceParaAbrir('https://be-web.example/abrir/otra'), 'inicio');
  assert.equal(invitacionDelEnlace('https://be-web.example/abrir/otra'), null);
  assert.equal(destinoDelEnlaceParaAbrir('https://be-web.example/abrir/nutricion'), 'nutricion');
  assert.equal(destinoDelEnlaceParaAbrir('be://abrir/entrenamiento'), 'entrenamiento');
  assert.deepEqual(invitacionDelEnlace(`https://be-web.example/invitacion#t=${TOKEN}`), { token: TOKEN });
});

test('App.tsx lleva /abrir a Inicio, y el intent filter verificado suma /abrir después de /invitacion', () => {
  const app = readFileSync(new URL('../apps/mobile/App.tsx', import.meta.url), 'utf8');
  // El enlace pasa por el pedido pendiente (enlaces-al-abrir.ts): con sesión navega; sin ella espera a la sesión. Ahí se mira
  // primero /abrir y después la invitación (lo prueba enlaces-al-abrir.test.ts con jest).
  assert.match(app, /const ruta = destinoPendiente\.recibir\(url, Boolean\(sesionActual\.current\)\);/);
  assert.match(app, /const pendiente = destinoPendiente\.alIniciarSesion\(\);/);
  const modulo = readFileSync(new URL('../apps/mobile/src/enlaces-al-abrir.ts', import.meta.url), 'utf8');
  assert.match(modulo, /const destino = destinoDelEnlaceParaAbrir\(url\);[\s\S]*const secreto = invitacionDelEnlace\(url\);/, 'primero /abrir, después la invitación');
  const config = readFileSync(new URL('../apps/mobile/app.config.ts', import.meta.url), 'utf8');
  const invitacion = config.indexOf("pathPrefix: '/invitacion'");
  const abrir = config.indexOf("pathPrefix: '/abrir'");
  assert.ok(invitacion > 0 && abrir > invitacion, '/abrir va en el mismo filtro, después de /invitacion');
  assert.equal(config.split('autoVerify: true').length - 1, 1, 'un solo intent filter verificado');
});

test('lo que no es una invitación con un token bien formado no abre nada', () => {
  for (const url of [
    null,
    undefined,
    '',
    'https://be-web.example/invitacion',
    'https://be-web.example/invitacion#t=corto',
    `https://be-web.example/pro#t=${TOKEN}`,
    `https://be-web.example/invitacion/otra#t=${TOKEN}`,
    'be://invitacion',
    'be://invitacion?t=',
    `be://novedades?t=${TOKEN}`,
    `http://be-web.example/invitacion#t=${TOKEN}`,
  ]) {
    assert.equal(invitacionDelEnlace(url), null, String(url));
  }
});
