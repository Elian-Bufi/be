/**
 * DL-176 y DL-239 (pedidos del 2026-12-10) · los permisos del vínculo, juntos, en la web de la persona: la pantalla única,
 * justo después de aceptar al profesional (API-CMP-01 y 02), con las mismas reglas que la APK (las del dominio,
 * `permisos-del-vinculo.ts`, que prueba su propio archivo). Acá, lo del website: la dirección, el rechazo, que la pantalla
 * use las reglas del dominio y el camino de la web, y que las fotos queden solo en la APK.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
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

const R = await import('../src/app/account/relationships/consent/compartir-reglas.ts');
const D = await import('@be/domain');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = sinComentarios(leer('app/account/relationships/consent/consentimiento.tsx'));
const VINCULOS = sinComentarios(leer('app/account/relationships/vinculos.tsx'));
const API = sinComentarios(leer('lib/api.ts'));
const VINCULO = '6f1c1a4e-0000-4000-8000-0000000000b1';

test('CMP-WEB-01 · aceptar el vínculo lleva enseguida a la pantalla única, sin buscar un enlace', () => {
  assert.equal(R.direccionDeLaPantalla(VINCULO, true), `/account/relationships/consent?id=${VINCULO}&recien=1`);
  assert.match(VINCULOS, /if \(d\.tipo === 'aceptada'\) return router\.push\(direccionDeLaPantalla\(d\.vinculoId, true\)\);/);
  assert.doesNotMatch(VINCULOS, /COPY_VINCULO\.revisarConsentimiento/, 'ya no hay un enlace para buscar');
  // La pantalla lee API-CMP-01 con el vínculo y escribe con API-CMP-02; ya no otorga el B2 solo.
  assert.match(PANTALLA, /api\.loQueSePuedeCompartir\(token, id\)/);
  assert.match(PANTALLA, /api\.compartirLoElegido\(token, pedidoParaCompartir\(p, marcadas\), intento\.actual\(\)\)/);
  assert.doesNotMatch(PANTALLA, /otorgarConsentimiento/);
});

test('CMP-WEB-02 · la pantalla usa las reglas del dominio, las mismas que la APK', () => {
  for (const regla of ['marcadasAlAbrir', 'alternarCosa', 'pedidoParaCompartir', 'loQueNoCompartisPorAhora', 'lineaDeLoQueSeComparte', 'sinEsto', 'porQueNoSePuedeMarcar', 'avisoSinTrabajar', 'avisoDeAhoraNo']) {
    assert.match(PANTALLA, new RegExp(`\\b${regla}\\(`), regla);
  }
  // Sin una copia propia de las reglas en el website.
  const reglas = sinComentarios(leer('app/account/relationships/consent/compartir-reglas.ts'));
  assert.doesNotMatch(reglas, /function (marcadasAlEntrar|alternar|coherentes|pedidoDelToque|lineaDe)\b/);
  // El rechazo del toque, por su código.
  assert.equal(R.rechazoDelToque({ ok: false, tipo: 'API', status: 409, codigo: 'VERSION_CONFLICT', issues: [] }).actualizar, true);
  assert.equal(R.rechazoDelToque({ ok: false, tipo: 'API', status: 403, codigo: 'ACTION_FORBIDDEN', issues: [] }).privacidad, true);
  assert.equal(R.rechazoDelToque({ ok: false, tipo: 'RED' }).reintentar, true);
});

test('CMP-WEB-03 · lo mismo que la APK: «Sin esto» por casilla, «Lo que no compartís por ahora», el aviso y el paso de «Ahora no»', () => {
  assert.match(PANTALLA, /const debajo = marcada \? null : \(porQueNo \?\? sinEsto\(i\)\);/, 'debajo de cada casilla desmarcada');
  assert.match(PANTALLA, /\{C\.loQueNoCompartis\}/);
  assert.match(PANTALLA, /const avisoConLoMarcado = avisoSinTrabajar\(p\.items, marcadas, nombre, 'WEB'\);/);
  assert.match(PANTALLA, /const aviso = avisoDeAhoraNo\(p\.items, nombre, 'WEB'\);/);
  assert.equal(PANTALLA.match(/\{C\.sinTrabajar\.compartirLoQueFalta\}/g)?.length, 2, 'en «Ahora no» y en el aviso de lo hecho, como en la APK');
  assert.match(PANTALLA, /\{C\.ahoraNoAviso\.seguir\}/);
  // Los tres botones, a la vista.
  for (const b of ['data-aceptar-y-compartir', 'data-elegir-que-compartir', 'data-ahora-no']) assert.match(PANTALLA, new RegExp(b), b);
});

test('CMP-WEB-04 · el camino de la web: el vínculo o Privacidad, nunca «Quién ve qué»', () => {
  const web = D.caminosDe('WEB');
  assert.match(PANTALLA, /const CAMINOS = caminosDe\('WEB'\);/);
  assert.match(PANTALLA, /\{CAMINOS\.podesRetirar\}/);
  assert.match(PANTALLA, /\{CAMINOS\.listoDetalle\}/);
  assert.doesNotMatch(PANTALLA, /C\.podesRetirar|C\.listoDetalle|C\.irAQuienVeQue|C\.sinTrabajar\.camino/, 'los textos de la APK no se usan en la web');
  for (const t of Object.values(web)) assert.doesNotMatch(t, /Quién ve qué/, t);
  const items = [{ kind: 'HEALTH_DATA', key: 'HEALTH_DATA', given: false, since: null, offered: true, preselected: true, textId: 'a3' }];
  assert.equal(D.avisoDeAhoraNo(items, 'Lic. Paz', 'WEB')?.lineas.at(-1), web.caminoSinTrabajar);
});

test('CMP-WEB-05 · las fotos de tus comidas y las de chequeo, solo en la APK: el website no declara esas capacidades', () => {
  assert.doesNotMatch(API, /CAPACIDAD_EVIDENCIA_AL_COMPARTIR|CAPACIDAD_FOTOS_DE_CHEQUEO/);
  assert.equal(D.CAPACIDAD_EVIDENCIA_AL_COMPARTIR, 'sharing-visual-evidence-1');
  // Sin colores escritos a mano: todo con los tokens.
  assert.doesNotMatch(leer('app/account/relationships/consent/compartir.css'), /#[0-9a-f]{3,8}\b|rgb\(/i);
});
