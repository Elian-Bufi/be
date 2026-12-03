/**
 * El ABM del Recetario de BE en la consola de Administración (pedido de Dirección del 2026-12-01) · sin React, leyendo el
 * código y probando lo que no dibuja:
 *  - TEST-ADM-RCT-01: `/admin/recipes` tiene dos vistas, el recetario (por omisión) y las propuestas (`?vista=propuestas`);
 *    la navegación la nombra «Recetario de BE» y la tarjeta de «Lo pendiente» sigue llevando a las propuestas;
 *  - TEST-ADM-RCT-02: el recetario de Administración reusa el editor del profesional («Mis recetas») con la fuente de
 *    Administración, en lugar de escribir otro: el mismo buscador de alimentos, el mismo cálculo y la misma foto;
 *  - TEST-ADM-RCT-03: la fuente de Administración llama a sus operaciones (API-RCT-07 a 12 y los verificados de API-ALI-07)
 *    y nunca a las del profesional; el editor no propone ni retira la imagen en Administración;
 *  - TEST-ADM-RCT-04: «Dar de baja» pide confirmación en la página (el diálogo de BE, nunca `confirm()`), con un motivo
 *    opcional, contra la versión vista; «Volver a dar de alta» y la historia, a la vista; sin cambios pendientes del editor;
 *  - TEST-ADM-RCT-05: los textos en español rioplatense, sin códigos de la API a la vista; el cliente de la consola llama
 *    a las siete rutas del contrato.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const S = await import('../src/app/admin/secciones.ts');
const L = await import('../src/app/admin/lo-pendiente.ts');
const PAGINA = leer('app/admin/recipes/page.tsx');
const VISTAS = leer('app/admin/recipes/recetas-de-administracion.tsx');
const RECETARIO = leer('app/admin/recipes/recetario-administrado.tsx');
const FUENTE = leer('app/pro/recipes/fuente-del-editor.ts');
const EDITOR = leer('app/pro/recipes/editor-de-receta.tsx');
const IMAGEN = leer('app/pro/recipes/imagen-de-receta.tsx');
const PENDIENTE = leer('app/admin/lo-pendiente-en-pantalla.tsx');
const C = D.COPY_RECETARIO_ADMINISTRADO;

test('TEST-ADM-RCT-01 · /admin/recipes: el recetario por omisión y las propuestas en su vista; la navegación y «Lo pendiente»', () => {
  assert.match(PAGINA, /<Suspense fallback=\{null\}>\s*<RecetasDeAdministracion \/>/, 'la vista sale de la dirección: con Suspense');
  assert.match(VISTAS, /export function vistaDe\(valor: string \| null\): VistaDelRecetario \{\n\s*return valor === 'propuestas' \? 'propuestas' : 'recetario';/);
  assert.match(VISTAS, /<PropuestasAlRecetario \/>/);
  assert.match(VISTAS, /<RecetarioAdministrado \/>/);
  assert.match(VISTAS, /aria-pressed=\{vista === v\}/, 'la vista elegida se anuncia');
  const seccion = S.gruposDeAdministracion(false).flatMap((g) => g.secciones).find((s) => s.clave === 'recetario');
  assert.equal(seccion.href, '/admin/recipes');
  assert.equal(seccion.texto, D.COPY_RECETARIO.recetarioDeBe);
  const tarjeta = L.PENDIENTES_DEL_INICIO.find((p) => p.clave === 'recetario');
  assert.equal(tarjeta.consulta, '?vista=propuestas', 'la tarjeta de las propuestas lleva a las propuestas');
  assert.match(PENDIENTE, /\$\{pendiente\.consulta \?\? ''\}/);
});

test('TEST-ADM-RCT-02 · reusa el editor del profesional, con la fuente de Administración', () => {
  assert.match(RECETARIO, /import \{ EditorDeReceta \} from '\.\.\/\.\.\/pro\/recipes\/editor-de-receta';/);
  assert.match(RECETARIO, /fuenteDeAdministracion\(apiAdministrativa, token, \(\) => actual\.current\)/);
  assert.match(RECETARIO, /<EditorDeReceta[\s\S]*?fuente=\{fuente\}/);
  // Un solo editor: la consola no arma otro formulario de ingredientes ni otro cálculo.
  assert.doesNotMatch(RECETARIO, /preparationState|calcularRecetaDelRecetario|buscarVerificados/);
  // El editor usa la fuente para todo: leer, calcular, guardar y buscar alimentos.
  for (const llamada of ['f.consultar(', 'f.calcular(', 'f.editar(', 'f.crear(', 'fuente.buscarAlimentos(']) assert.ok(EDITOR.includes(llamada), llamada);
  assert.doesNotMatch(EDITOR, /api\.(consultarReceta|calcularReceta|editarReceta|crearReceta|buscarEnCatalogo)\(/, 'nada del profesional fijo en el editor');
  assert.match(EDITOR, /const f = useMemo\(\(\) => fuente \?\? fuenteDelProfesional\(token\), \[fuente, token\]\);/, 'sin fuente, «Mis recetas» como siempre');
});

test('TEST-ADM-RCT-03 · la fuente de Administración usa sus operaciones; en Administración no se propone ni se retira la imagen', () => {
  const administracion = FUENTE.slice(FUENTE.indexOf('export function fuenteDeAdministracion'));
  for (const metodo of ['calcularRecetaDelRecetario', 'crearRecetaDelRecetario', 'versionarRecetaDelRecetario', 'buscarVerificados', 'intencionDeFotoDelRecetario', 'fotoDeRecetaDelRecetario']) {
    assert.ok(administracion.includes(`cliente.${metodo}(`), metodo);
  }
  assert.doesNotMatch(administracion, /\bapi\.(?!subirMedio)/, 'ninguna operación del profesional en la fuente de Administración');
  assert.match(administracion, /quien: 'ADMINISTRACION'/);
  assert.match(EDITOR, /if \(d\.origin === 'BE_RECIPE_BOOK' && !deAdministracion\) return setLectura\('del-recetario'\);/);
  assert.match(EDITOR, /\{cargada && !enElPlan && !deAdministracion \? \(\n\s*<ProponerAlRecetario/);
  // DL-212: Administración también la quita, con su fuente (API-RCT-13); sin retirarImagen, la fuente no la ofrece.
  assert.match(IMAGEN, /\{guardada && \(!deAdministracion \|\| fuente\?\.retirarImagen\) \? \(/);
  assert.match(IMAGEN, /fuente\?\.retirarImagen\s*\? await fuente\.retirarImagen\(receta\.recipeId, receta\.version, intentoDeRetiro\.actual\(\)\)\s*: await api\.retirarImagenDeReceta\(/);
  assert.ok(administracion.includes('cliente.quitarFotoDeRecetaDelRecetario('), 'quitar la foto con API-RCT-13');
  assert.doesNotMatch(FUENTE.slice(FUENTE.indexOf('export function fuenteDelProfesional'), FUENTE.indexOf('export function fuenteDeAdministracion')), /retirarImagen/, 'la del profesional no cambia');
  assert.match(IMAGEN, /if \(receta\.origin === 'BE_RECIPE_BOOK' && !deAdministracion\) \{/);
  // La foto de la receta nueva o guardada sube por la intención de Administración (API-RCT-11) y se asocia con API-RCT-09.
  assert.match(IMAGEN, /subir: \(clave\) => fuente\.subirImagen\(elegida, \{ procedencia, autoria: declarada \}, clave\)/);
  // Con la procedencia y la autoría, como la del profesional.
  assert.match(IMAGEN, /COPY_RECETAS\.procedenciaDeLaImagen/);
});

test('TEST-ADM-RCT-04 · «Dar de baja» con confirmación en la página y motivo opcional; «Volver a dar de alta»; la historia', () => {
  assert.doesNotMatch(RECETARIO, /\b(window\.)?confirm\(/, 'nunca confirm()');
  assert.match(RECETARIO, /<DialogoDeConfirmacion[\s\S]*?titulo=\{C\.darDeBajaPregunta\(receta\.name\)\}[\s\S]*?peligro[\s\S]*?onConfirmar=\{\(\) => void cambiar\('WITHDRAW'\)\}/);
  assert.match(RECETARIO, /<Campo id=\{`\$\{id\}-motivo`\} etiqueta=\{C\.motivoDeLaBaja\}/);
  assert.match(RECETARIO, /\{ decision, expectedVersion: receta\.version, \.\.\.\(decision === 'WITHDRAW' && motivo\.trim\(\) \? \{ reason: motivo\.trim\(\) \} : \{\}\) \}/);
  assert.match(RECETARIO, /onClick=\{\(\) => void cambiar\('RESTORE'\)\} data-volver-a-dar-de-alta/);
  assert.match(RECETARIO, /disabled=\{enviando \|\| bloqueada\}/, 'con cambios sin guardar en el editor, no se cambia la disponibilidad');
  assert.match(RECETARIO, /bloqueada=\{sucio\}/);
  // DL-212: la historia común del catálogo, con las bajas y las vueltas y la foto.
  assert.match(RECETARIO, /<HistoriaDelCatalogo cambios=\{historiaDeLaReceta\(receta\)\}/);
  assert.match(RECETARIO, /r\.availabilityHistory\.map/);
  assert.match(RECETARIO, /r\.imageHistory \?\? \[\]\)\.map/);
  // El filtro «Disponibles» / «Dadas de baja» / «Todas» (DL-212) y el buscador, en la barra común del catálogo.
  assert.deepEqual(C.filtro, { AVAILABLE: 'Disponibles', WITHDRAWN: 'Dadas de baja', ALL: 'Todas' });
  assert.match(RECETARIO, /<BarraDelCatalogo[\s\S]*?opciones=\{OPCIONES\}/);
  assert.match(leer('app/admin/catalogo/barra-del-catalogo.tsx'), /role="search"/);
  assert.match(RECETARIO, /apiAdministrativa\.recetario\(token, \{ availability: filtro/);
});

test('TEST-ADM-RCT-05 · textos en rioplatense, sin códigos a la vista; el cliente llama a las siete rutas del contrato', () => {
  // Los textos (los valores; las claves son los códigos con que se eligen), con las funciones ya aplicadas.
  const valores = (o) => Object.values(o).flatMap((v) => (typeof v === 'function' ? [v('R001', '1/12/2026', 'Admin', null)] : typeof v === 'object' ? valores(v) : [v]));
  const textos = valores(C).join('\n');
  assert.doesNotMatch(textos, /AVAILABLE|WITHDRAWN|SEED|PROPOSAL|ADMINISTRATION|API-|RCT/, 'ningún código de la API en lo que se lee');
  assert.match(C.darDeBajaExplica, /No se borra nada/);
  assert.equal(C.origen.SEED('R001'), 'De la semilla de BE · R001');
  assert.equal(C.dadaDeBaja('Guiso'), '«Guiso» quedó dada de baja. Los profesionales ya no la ven en el recetario.');
  // El cliente de la consola: cada método con su ruta (las mismas del contrato).
  const pedidos = [];
  const cliente = D.crearClienteAdministrativo({
    baseUrl: '/api/v1',
    fetch: async (url, init) => {
      pedidos.push(`${init.method} ${url} ${init.headers['Idempotency-Key'] ? 'con-clave' : 'sin-clave'}`);
      return new Response('{}', { status: 500 });
    },
  });
  return Promise.all([
    cliente.recetario('tk', {}),
    cliente.crearRecetaDelRecetario('tk', {}, 'k1'),
    cliente.versionarRecetaDelRecetario('tk', 'r1', {}, 'k2'),
    cliente.fotoDeRecetaDelRecetario('tk', 'r1', {}, 'k3'),
    cliente.disponibilidadDeRecetaDelRecetario('tk', 'r1', {}, 'k4'),
    cliente.intencionDeFotoDelRecetario('tk', {}, 'k5'),
    cliente.calcularRecetaDelRecetario('tk', {}),
    cliente.quitarFotoDeRecetaDelRecetario('tk', 'r1', {}, 'k6'),
  ]).then(() => {
    const { OPERACIONES } = createRequire(import.meta.url)('../../../packages/domain/dist/openapi.js');
    const rutas = OPERACIONES.filter((o) => /^API-RCT-(0[6-9]|1[0-3])$/.test(o.id)).map((o) => `POST /api/v1${o.ruta.replace('{recipeId}', 'r1')} ${o.idempotencia ? 'con-clave' : 'sin-clave'}`);
    assert.equal(rutas.length, 8);
    assert.deepEqual([...pedidos].sort(), [...rutas].sort());
  });
});

test('TEST-ADM-RCT-06 (DL-212) · el nombre repetido, la versión vieja y el autor de cada versión, dichos en palabras', () => {
  // Volver a dar de alta con el nombre ocupado y la versión vieja no son «ya estaba así».
  assert.match(RECETARIO, /if \(res\.codigo === 'VERSION_CONFLICT'\) return C\.cambioEnOtraPestana;/);
  assert.match(RECETARIO, /i\.code === 'NAME_ALREADY_IN_RECIPE_BOOK'\)\) return C\.nombreRepetidoAlReactivar;/);
  assert.match(EDITOR, /i\.code === 'NAME_ALREADY_IN_RECIPE_BOOK'\)\) return setFallo\(COPY_RECETARIO_ADMINISTRADO\.nombreRepetido\)/);
  assert.notEqual(C.cambioEnOtraPestana, C.yaEstaba);
  for (const texto of [C.nombreRepetido, C.nombreRepetidoAlReactivar, C.cambioEnOtraPestana, C.quitarFotoExplica]) assert.doesNotMatch(texto, /\b(usted|puede|tiene)\b/i, `en voseo: ${texto}`);
  // Cada versión dice quién la escribió (solo en Administración: la del profesional no trae `author`).
  assert.match(EDITOR, /autorDeLaVersion\(v\) \? ` · \$\{autorDeLaVersion\(v\)\}` : ''/);
  assert.match(FUENTE, /if \(!author\) return null;/);
  // La lista: la fila común del catálogo, los dos vacíos y la falla con «Reintentar».
  assert.match(RECETARIO, /<div className="ejercicios-de-todos__cabecera">\s*<MiniaturaDeReceta receta=\{receta\} \/>/);
  assert.match(RECETARIO, /<EstadoDeLaLista[\s\S]*?vacio=\{C\.ningunaSinBuscar\[filtro\]\}[\s\S]*?vacioConBusqueda=\{C\.sinRecetas\[filtro\]\}[\s\S]*?alReintentar=/);
  assert.equal(C.sinRecetas.ALL, 'No hay recetas con ese nombre.');
});
