/**
 * DL-208 · lo que la persona cargó en la app para sus profesionales, en la ficha de la web, sin React:
 *  - la figura de «Última toma» empieza en la del sexo declarado (Femenino → Mujer, Masculino → Hombre); sin decirlo, o
 *    con «Prefiero no decirlo», como antes: sin figura, y la elige el profesional;
 *  - el teléfono en el encabezado de la ficha: legible, «Escribir por WhatsApp» en otra pestaña (wa.me con los dígitos) y
 *    «Copiar el número»; sin teléfono, solo «Escribir por WhatsApp» eligiendo el contacto (2026-12-04);
 *  - el perfil de la persona sale de la lectura que la ficha y el marco del área ya hacen (API-DSH-03), y se vuelve a leer,
 *    sin pedidos de más, antes de armar un enlace de WhatsApp (crítica del 2026-12-04: el teléfono viejo).
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { enlaceDeWhatsApp, telefonoLegible } from '@be/domain';

const { figuraDelSexo } = await import('../src/app/pro/advisees/anthropometry/figura-del-sexo.ts');
const { telefonoALaVista } = await import('../src/lib/telefono-a-la-vista.ts');
const { enlaceParaElegirElContacto } = await import('../src/lib/recordatorio-por-whatsapp.ts');

const RAIZ = fileURLToPath(new URL('../src/app/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');
const DATOS = leer('pro/advisees/datos-de-la-persona.tsx');
const FICHA = leer('pro/advisees/workspace.tsx');
const MARCO = leer('pro/advisees/marco-del-area.tsx');
const RELECTURA = leer('pro/advisees/relectura-del-perfil.ts');
const WHATSAPP = leer('pro/advisees/recordatorio-por-whatsapp.tsx');
const SILUETA = leer('pro/advisees/anthropometry/silueta-de-las-tomas-en-pantalla.tsx');
const CSS = leer('globals.css');

test('DL-208 · la figura empieza en la del sexo declarado; sin decirlo, la de las ecuaciones de la toma (DL-245) y la regla del 2/12 (la última del navegador o la de la lámina)', () => {
  assert.equal(figuraDelSexo('FEMENINO'), 'MUJER');
  assert.equal(figuraDelSexo('MASCULINO'), 'HOMBRE');
  for (const sin of ['NO_INDICA', null, undefined]) assert.equal(figuraDelSexo(sin), null, String(sin));
  assert.match(SILUETA, /import \{ figuraDelSexo \} from '\.\/figura-del-sexo';/);
  assert.match(SILUETA, /const sexo: SexoDeLaLamina = elegida \?\? figuraDelSexo\(perfilDeLaPersona\?\.sex\) \?\? figuraDeLaToma \?\? antes \?\? FIGURA_POR_OMISION;/);
  assert.match(SILUETA, /No se guarda en la toma: es solo para mirar\./)
});

test('DL-208 · el teléfono en el encabezado: legible, WhatsApp en otra pestaña y copiar; sin teléfono, solo «Escribir por WhatsApp» eligiendo el contacto', () => {
  assert.equal(telefonoLegible('5491155550000'), '+54 9 11 5555-0000');
  assert.equal(enlaceDeWhatsApp('5491155550000'), 'https://wa.me/5491155550000');
  // Crítica de Dirección del 2026-12-04: sin teléfono no hay «sin dato», pero sí «Escribir por WhatsApp» con el saludo
  // escrito y sin número (el profesional elige el contacto). Solo si la persona de verdad no lo cargó y ya se leyó.
  assert.match(DATOS, /if \(!telefono\) \{\s*if \(!leido \|\| guardado\) return null;/);
  assert.match(DATOS, /data-escribir-por-whatsapp="elegir-contacto"/);
  assert.equal(enlaceParaElegirElContacto('Carolina R.'), `https://wa.me/?text=${encodeURIComponent('Hola, Carolina R.:')}`);
  assert.equal(enlaceParaElegirElContacto('Persona · d21da6'), `https://wa.me/?text=${encodeURIComponent('Hola:')}`, 'una referencia neutral no se saluda');
  assert.equal(enlaceParaElegirElContacto(null), `https://wa.me/?text=${encodeURIComponent('Hola:')}`);
  assert.match(DATOS, /href=\{enlaceDeWhatsApp\(telefono\)\} target="_blank" rel="noopener noreferrer"/);
  assert.match(DATOS, /se abre en otra pestaña/, 'el lector de pantalla sabe que abre otra pestaña');
  assert.match(DATOS, /navigator\.clipboard\.writeText\(`\+\$\{telefono\}`\)/, 'copia el número para marcar');
  assert.match(DATOS, /role="status"/, '«Número copiado» se anuncia');
  assert.doesNotMatch(DATOS, /localStorage|sessionStorage|console\./, 'el teléfono no se guarda ni se registra en el navegador');
  assert.match(FICHA, /<TelefonoDeLaPersona telefono=\{perfilDeLaPersona\?\.phone \?\? null\} nombre=\{nombre\} leido=\{perfilDeLaPersona !== null\} \/>/);
  assert.match(CSS, /\.marco-de-la-ficha__telefono \{/);
});

test('TB-05 · con «Ocultar nombres» no se ve nada del teléfono: ni el número, ni WhatsApp, ni «Copiar el número»', () => {
  assert.equal(telefonoALaVista('5491155550000', true), null, 'con los nombres ocultos, sin teléfono');
  assert.equal(telefonoALaVista('5491155550000', false), '5491155550000');
  assert.equal(telefonoALaVista(null, false), null);
  assert.equal(telefonoALaVista(undefined, false), null);
  // La ficha lo decide con la misma marca que oculta los nombres, antes de dibujar nada.
  assert.match(DATOS, /import \{ useNombresOcultos \} from '\.\.\/\.\.\/\.\.\/lib\/nombres-ocultos';/);
  assert.match(DATOS, /const telefono = telefonoALaVista\(guardado, nombresOcultos\);/);
  // Con los nombres ocultos no se dibuja nada, tampoco «Escribir por WhatsApp» sin número (auditoría del 2026-12-04).
  const antesDelNulo = DATOS.slice(0, DATOS.indexOf('if (nombresOcultos) return null;'));
  assert.ok(antesDelNulo.length > 0 && antesDelNulo.length < DATOS.indexOf('if (!telefono) {'), 'con los nombres ocultos, nada, antes de mirar el teléfono');
  assert.match(antesDelNulo, /const nombresOcultos = useNombresOcultos\(\);/);
  // Lo que se dibuja y se copia sale solo del teléfono filtrado: el guardado solo entra, pasa por el filtro y dice si existe.
  assert.equal((DATOS.match(/\bguardado\b/g) ?? []).length, 3, 'el teléfono guardado solo entra, pasa por el filtro y dice si la persona lo cargó');
});

test('DL-208 · el perfil de la persona sale de la lectura que ya se hace (API-DSH-03), en la ficha y en el marco del área', () => {
  // Optativo por una versión (la web y la API se publican por separado): sin él, la ficha sigue, como sin perfil.
  assert.match(FICHA, /const perfilDelResumen = panel\.tipo === 'listo' \? \(panel\.datos\.adviseeProfile \?\? null\) : null;/);
  assert.match(FICHA, /<ProveedorDelPerfilDeLaPersona value=\{perfilDeLaPersona\}>/);
  assert.match(MARCO, /if \(panel\?\.ok\) \{\s*setPerfilDeLaPersona\(panel\.datos\.data\.adviseeProfile \?\? null\);\s*anotarElPerfil\(\);\s*\}/);
  assert.match(MARCO, /<ProveedorDelPerfilDeLaPersona value=\{perfilDeLaPersona\}>/);
  assert.doesNotMatch(DATOS, /api\./, 'no pide nada: lee lo que ya se leyó');
});

test('Crítica del 2026-12-04 · «Avisale por WhatsApp» con el teléfono de ahora: el perfil se vuelve a leer antes de armar el enlace, sin pedidos de más', () => {
  // La relectura: una sola a la vez, nada si se leyó hace menos de PERFIL_FRESCO_MS, y con el período más corto.
  assert.match(RELECTURA, /export const PERFIL_FRESCO_MS = 5_000;/);
  assert.match(RELECTURA, /if \(!token \|\| !id \|\| enCamino\.current \|\| Date\.now\(\) - ultima\.current < PERFIL_FRESCO_MS\) return;/);
  assert.match(RELECTURA, /periodoEnInstantes\(\{ preset: null, desde: hoy, hasta: hoy \}\)/);
  // Lo que llega de otra persona se descarta; una falla de red no borra el teléfono que ya se tenía.
  assert.match(RELECTURA, /deQuien\.current !== id/);
  assert.match(RELECTURA, /else if \(r\.tipo === 'API' && r\.codigo === 'RESOURCE_NOT_FOUND'\) alLeerRef\.current\(null\);/);
  // La lectura entera del marco y de la ficha cuenta como fresca: al entrar al área no sale una relectura de más.
  assert.match(FICHA, /setPerfilReleido\(null\);\s*anotarElPerfil\(\);/);
  // El marco y la ficha ponen la relectura junto al perfil.
  assert.match(MARCO, /<ProveedorDeLaRelecturaDelPerfil value=\{relectura\.releer\}>/);
  assert.match(FICHA, /<ProveedorDeLaRelecturaDelPerfil value=\{relectura\.releer\}>/);
  // Al aparecer «Avisale por WhatsApp» (recién se activó el plan) y al acercarse a cualquier enlace de WhatsApp.
  assert.match(WHATSAPP, /useEffect\(\(\) => releer\(\), \[releer\]\);/);
  assert.match(WHATSAPP, /data-avisar-plan-nuevo=\{area\} onPointerEnter=\{releer\} onFocus=\{releer\}/);
  assert.match(WHATSAPP, /data-recordar-por-whatsapp onPointerEnter=\{releer\} onFocus=\{releer\}/);
  assert.match(DATOS, /data-escribir-por-whatsapp onPointerEnter=\{releer\} onFocus=\{releer\}/);
  assert.match(DATOS, /data-escribir-por-whatsapp="elegir-contacto" onPointerEnter=\{releer\} onFocus=\{releer\}/);
  // Al volver a la pestaña, la lectura en silencio del marco trae el perfil con todo lo demás.
  assert.match(MARCO, /document\.addEventListener\('visibilitychange', alVolver\)/);
});
