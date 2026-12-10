/**
 * DL-176 (pedido de Elián del 2026-12-10) · los permisos del vínculo juntos en la web de la persona: la pantalla única de
 * consentimiento, justo después de aceptar al profesional (API-CMP-01 y 02). Las reglas, sin React (`compartir-reglas.ts`);
 * la pantalla y Vínculos, leyendo los componentes, como el resto de las pruebas del website.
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

const PRO = { identityId: '6f1c1a4e-0000-4000-8000-0000000000a1', displayName: 'Lic. Sofía Paz' };
const OTRO = { identityId: '6f1c1a4e-0000-4000-8000-0000000000a2', displayName: 'Prof. Ruiz' };
const VINCULO = '6f1c1a4e-0000-4000-8000-0000000000b1';
const base = (key, extra = {}) => ({ key, given: false, since: null, offered: true, preselected: true, textId: `texto-${key.split(':')[0].toLowerCase()}`, ...extra });
const propuesta = (items) => ({ relationshipId: VINCULO, version: 'p1abc', items, texts: [] });
const A3 = (extra) => ({ kind: 'HEALTH_DATA', ...base('HEALTH_DATA', extra) });
const B2 = { kind: 'AREA_CONSENT', ...base(`AREA_CONSENT:${VINCULO}`), relationshipId: VINCULO, professional: PRO, scope: { code: 'NUTRICION', label: 'Nutrición' }, profileNotice: 'Aviso del perfil.' };
const RES = (extra) => ({ kind: 'SUMMARY', ...base(`SUMMARY:${PRO.identityId}:ENTRENAMIENTO`, extra), recipient: PRO, area: 'ENTRENAMIENTO', level: 'SUMMARY_AND_PLAN', givenLevel: null, from: [OTRO] });

test('CMP-WEB-01 · al entrar viene marcado lo que la API preselecciona, coherente con el A3', () => {
  const items = [A3(), B2, RES()];
  assert.deepEqual([...R.marcadasAlEntrar(items)], ['HEALTH_DATA', B2.key, RES().key]);
  // Lo retirado antes no vuelve marcado (CMP-D3: la API lo manda sin preselección).
  assert.deepEqual([...R.marcadasAlEntrar([A3(), B2, RES({ preselected: false })])], ['HEALTH_DATA', B2.key]);
  // Lo que pide el A3, solo con el A3: sin el A3 dado ni marcado, lo de otras áreas no queda marcado.
  assert.deepEqual([...R.marcadasAlEntrar([A3({ preselected: false }), B2, RES()])], [B2.key]);
  // Desmarcar el A3 desmarca lo que lo pide; la autorización del área no lo pide.
  const sinA3 = R.alternar(items, R.marcadasAlEntrar(items), 'HEALTH_DATA');
  assert.deepEqual([...sinA3], [B2.key]);
  assert.equal(R.sePuedeMarcar(items, sinA3, RES().key), false);
  // Con el A3 ya dado, sí.
  assert.equal(R.sePuedeMarcar([A3({ given: true, offered: false }), B2, RES()], new Set(), RES().key), true);
});

test('CMP-WEB-02 · un toque manda la versión que se vio, los textos de lo marcado y las claves', () => {
  const p = propuesta([A3(), B2, RES()]);
  const marcadas = new Set([B2.key, 'HEALTH_DATA']);
  const pedido = R.pedidoDelToque(p, marcadas);
  assert.deepEqual(pedido, { relationshipId: VINCULO, expectedVersion: 'p1abc', acceptedTextIds: ['texto-health_data', 'texto-area_consent'], choices: ['HEALTH_DATA', B2.key] });
  assert.equal(D.CompartirLoElegidoRequestSchema.safeParse(pedido).success, true, 'el pedido cumple el contrato de API-CMP-02');
  // Si el A3 queda sin dar, después de compartir se dice el último paso (Privacidad).
  assert.equal(R.faltaElA3(p, new Set([B2.key])), true);
  assert.equal(R.faltaElA3(p, marcadas), false);
});

test('CMP-WEB-03 · cada cosa en una línea: qué, de quién, para quién y para qué; nunca «todos tus datos»', () => {
  assert.equal(R.lineaDe(B2), 'Tus datos de Nutrición, para Lic. Sofía Paz: para acompañamiento nutricional.');
  assert.match(R.lineaDe(RES()), /^El resumen y el plan vigente de Entrenamiento \(de Prof\. Ruiz\), para Lic\. Sofía Paz\.$/);
  for (const t of [R.lineaDe(A3()), R.lineaDe(B2), R.lineaDe(RES())]) assert.doesNotMatch(t, /todos tus datos/i);
  assert.equal(R.textoDelBoton(false), 'Aceptar y compartir');
  assert.equal(R.textoDelBoton(true), 'Aceptar y compartir lo elegido');
  // Un rechazo por algo que cambió pide actualizar; uno por el A3, ir a Privacidad; uno sin respuesta, reintentar.
  assert.equal(R.rechazoDelToque({ ok: false, tipo: 'API', status: 409, codigo: 'VERSION_CONFLICT', issues: [] }).actualizar, true);
  assert.equal(R.rechazoDelToque({ ok: false, tipo: 'API', status: 403, codigo: 'ACTION_FORBIDDEN', issues: [] }).privacidad, true);
  assert.equal(R.rechazoDelToque({ ok: false, tipo: 'RED' }).reintentar, true);
});

test('CMP-WEB-04 · aceptar el vínculo lleva enseguida a la pantalla única, sin buscar un enlace', () => {
  assert.equal(R.direccionDeLaPantalla(VINCULO, true), `/account/relationships/consent?id=${VINCULO}&recien=1`);
  assert.match(VINCULOS, /if \(d\.tipo === 'aceptada'\) return router\.push\(direccionDeLaPantalla\(d\.vinculoId, true\)\);/);
  assert.doesNotMatch(VINCULOS, /COPY_VINCULO\.revisarConsentimiento/, 'ya no hay un enlace para buscar');
  // La pantalla lee API-CMP-01 con el vínculo y escribe con API-CMP-02; ya no otorga el B2 solo.
  assert.match(PANTALLA, /api\.loQueSePuedeCompartir\(token, id\)/);
  assert.match(PANTALLA, /api\.compartirLoElegido\(token, pedidoDelToque\(p, marcadas\), intento\.actual\(\)\)/);
  assert.doesNotMatch(PANTALLA, /otorgarConsentimiento/);
  // Los tres botones, a la vista; «Ahora no» no escribe nada (vuelve al vínculo).
  assert.match(PANTALLA, /data-aceptar-y-compartir/);
  assert.match(PANTALLA, /data-elegir-que-compartir/);
  assert.match(PANTALLA, /className="boton boton--secundario" href=\{enlaceAlVinculo\} aria-disabled=\{enviando \? true : undefined\} data-ahora-no/);
  // Sin colores escritos a mano: todo con los tokens.
  assert.doesNotMatch(leer('app/account/relationships/consent/compartir.css'), /#[0-9a-f]{3,8}\b|rgb\(/i);
});
