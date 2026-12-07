/**
 * «Para la revisión» (DL-220 y DL-221), después de la revisión de código de #367, y lo que la pestaña olvida al salir de
 * la sesión (también la revisión de #363, por las fotos de perfil):
 * - BR-01: cada gráfico guarda el período con que se eligió; cambiar el período y sumar otro no pisa el del primero.
 * - BR-02: al salir de la sesión, o al entrar otra cuenta, se vacían todas las bandejas.
 * - BR-03: cuando el acceso a la persona, o a un área, deja de estar disponible, se vacía lo de esa persona o esa área.
 * - BR-04: las fotos de perfil recordadas se olvidan al salir de la sesión y, las propias, al cambiarlas.
 * La lógica se prueba sin React; las pantallas, leyendo el componente, como el resto de las pruebas del website.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';

// Los módulos importan a sus vecinos sin extensión, como los resuelve Next; y `@be/domain` es el de este repositorio.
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

const B = await import('../src/app/pro/advisees/resumen-del-area/bandeja.ts');
const S = await import('../src/lib/al-salir-de-la-sesion.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const DOCE = { start: '2026-09-07', end: '2026-12-03' };
const CUATRO = { start: '2026-11-02', end: '2026-12-03' };
const ANA = 'ana';
const BETO = 'beto';

test('BR-01 · cada gráfico viaja con su período: cambiar de 4 a 12 semanas y sumar otro no pisa el del primero', () => {
  B.vaciarTodasLasBandejas();
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_MACROS_PER_DAY', CUATRO);
  B.notaEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_MACROS_PER_DAY', 'Las cuatro semanas del cambio de horario');
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_WEEK_BY_WEEK', DOCE);
  const graficos = B.graficosDeLaBandeja(ANA, 'NUTRICION');
  assert.deepEqual(
    graficos.map((g) => [g.chart, g.period]),
    [
      ['NUTRITION_MACROS_PER_DAY', CUATRO],
      ['NUTRITION_WEEK_BY_WEEK', DOCE],
    ],
  );
  assert.equal(graficos[0].note, 'Las cuatro semanas del cambio de horario');
  // Sacar uno no toca el período del otro, y volver a sumarlo toma el período de ese momento.
  B.sacarDeLaBandeja(ANA, 'NUTRICION', 'NUTRITION_MACROS_PER_DAY');
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_MACROS_PER_DAY', DOCE);
  assert.deepEqual(
    B.graficosDeLaBandeja(ANA, 'NUTRICION').map((g) => [g.chart, g.period]),
    [
      ['NUTRITION_WEEK_BY_WEEK', DOCE],
      ['NUTRITION_MACROS_PER_DAY', DOCE],
    ],
  );
  // La bandeja ya no tiene un período general que se reescriba: lo tiene cada elegido.
  assert.equal('periodo' in B.leerLaBandeja(ANA, 'NUTRICION'), false);
  B.vaciarTodasLasBandejas();
});

test('BR-01 · la pantalla: «Sacar» no depende de un período general, y la bandeja y el formulario dicen el período de cada uno', () => {
  const marco = leer('app/pro/advisees/resumen-del-area/marco-del-resumen.tsx');
  // Desde el pedido del 2026-12-04, cada elegido se reconoce por su clave (la de un gráfico del Resumen es su código).
  assert.match(marco, /const clave = claveDelElegido\(e\);/);
  assert.match(marco, /onClick=\{\(\) => sacarDeLaBandeja\(asesoradoId, area, clave\)\}/);
  assert.doesNotMatch(marco, /bandeja\.periodo/);
  assert.match(marco, /e\.period\.start !== periodoActual\.start \|\| e\.period\.end !== periodoActual\.end \? <span className="tenue"> · \{rangoCivil\(e\.period\.start, e\.period\.end\)\}<\/span>/);
  const adjuntos = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  assert.match(adjuntos, /Con el período con que lo elegiste: \{rangoCivil\(elegido\.period\.start, elegido\.period\.end\)\}\./);
  assert.match(adjuntos, /<ElGrafico grafico=\{c\} periodo=\{elegido\.period\}/);
});

test('BR-02 · al salir de la sesión (o al entrar otra cuenta) se vacían todas las bandejas', () => {
  B.vaciarTodasLasBandejas();
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_WEEK_BY_WEEK', DOCE);
  B.notaEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_WEEK_BY_WEEK', 'Una nota con datos de salud');
  B.alternarEnLaBandeja(BETO, 'ENTRENAMIENTO', 'TRAINING_WEEK_BY_WEEK', DOCE);
  // La sesión de Administración no es la del profesional: no le vacía su bandeja.
  S.vaciarLoDeLaSesion('administracion');
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 1);
  S.vaciarLoDeLaSesion('comun');
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 0);
  assert.equal(B.leerLaBandeja(BETO, 'ENTRENAMIENTO').elegidos.length, 0);
  assert.deepEqual(B.graficosDeLaBandeja(ANA, 'NUTRICION'), []);
});

test('BR-02 · una limpieza que falla no frena a las demás', () => {
  B.vaciarTodasLasBandejas();
  const desanotar = S.alSalirDeLaSesion(() => {
    throw new Error('falla');
  });
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_WEEK_BY_WEEK', DOCE);
  try {
    S.vaciarLoDeLaSesion('comun');
  } finally {
    desanotar();
  }
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 0);
});

test('BR-02 · las sesiones avisan cuando terminan o cambian de cuenta', () => {
  const sesion = leer('lib/sesion.tsx');
  assert.match(sesion, /const identidadActual = estado\.tipo === 'con-sesion' \? estado\.identidadId : null;/);
  assert.match(sesion, /if \(antes !== null && antes !== identidadActual\) vaciarLoDeLaSesion\('comun'\);/);
  const administrativa = leer('lib/sesion-administrativa.tsx');
  assert.match(administrativa, /if \(antes !== null && antes !== identidadActual\) vaciarLoDeLaSesion\('administracion'\);/);
  assert.match(leer('app/pro/advisees/resumen-del-area/bandeja.ts'), /\nalSalirDeLaSesion\(vaciarTodasLasBandejas\);\n/);
});

test('BR-03 · sin acceso a la persona se vacía todo lo suyo; sin acceso a un área, solo lo de esa área', () => {
  B.vaciarTodasLasBandejas();
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_WEEK_BY_WEEK', DOCE);
  B.alternarEnLaBandeja(ANA, 'ENTRENAMIENTO', 'TRAINING_WEEK_BY_WEEK', DOCE);
  B.alternarEnLaBandeja(BETO, 'NUTRICION', 'NUTRITION_WEEK_BY_WEEK', DOCE);
  // Con las dos áreas disponibles, nada cambia.
  B.vaciarSegunElAcceso(ANA, { nutrition: { available: true }, training: { available: true } });
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 1);
  assert.equal(B.leerLaBandeja(ANA, 'ENTRENAMIENTO').elegidos.length, 1);
  // Se retiró el acceso a Entrenamiento: se va lo de Entrenamiento, queda lo de Nutrición.
  B.vaciarSegunElAcceso(ANA, { nutrition: { available: true }, training: { available: false } });
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 1);
  assert.equal(B.leerLaBandeja(ANA, 'ENTRENAMIENTO').elegidos.length, 0);
  // La persona entera no está disponible (el 404 de acceso): se va todo lo de ella, y lo de otra persona queda.
  B.vaciarSegunElAcceso(ANA, 'nada');
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 0);
  assert.equal(B.leerLaBandeja(BETO, 'NUTRICION').elegidos.length, 1);
  B.vaciarTodasLasBandejas();
});

test('BR-03 · la ficha y el marco del área vacían según lo que respondió la API, nunca por una falla de red', () => {
  const marco = leer('app/pro/advisees/marco-del-area.tsx');
  assert.match(marco, /if \(dominios\) vaciarSegunElAcceso\(id, dominios\);\n\s*else if \(panel && !panel\.ok && panel\.tipo === 'API' && panel\.codigo === 'RESOURCE_NOT_FOUND'\) vaciarSegunElAcceso\(id, 'nada'\);/);
  assert.match(marco, /if \(retirado && \(alcance === 'NUTRICION' \|\| alcance === 'ENTRENAMIENTO'\)\) vaciarLaBandeja\(id, alcance\);/);
  const ficha = leer('app/pro/advisees/workspace.tsx');
  assert.match(ficha, /if \(respuesta\?\.ok\) vaciarSegunElAcceso\(id, respuesta\.datos\.data\.domains\);\n\s*else if \(respuesta && nuevo\.tipo === 'no-disponible'\) vaciarSegunElAcceso\(id, 'nada'\);/);
});

test('BR-04 · las fotos de perfil: se olvidan todas al salir de la sesión, y la propia (ruta y bytes) al cambiarla', () => {
  const fotos = leer('lib/fotos-de-perfil.tsx');
  assert.match(fotos, /\nalSalirDeLaSesion\(olvidarTodasLasFotos, \['comun', 'administracion'\]\);\n/);
  const todas = /export function olvidarTodasLasFotos\(\) \{([\s\S]*?)\n\}/.exec(fotos)?.[1] ?? '';
  for (const paso of ['generacion++;', 'pendientes.clear();', 'pidiendo.clear();', 'porIdentidad.clear();', 'imagenes.clear();', 'bajando.clear();', 'avisar();']) assert.ok(todas.includes(paso), paso);
  // Lo que estaba en camino de la sesión anterior ya no se anota.
  assert.match(fotos, /const deEsta = generacion;\n\s*const r = await fuente\.pedir\(ids\)[^\n]*\n\s*if \(deEsta !== generacion\) return;/);
  assert.match(fotos, /if \(deEsta === generacion\) recordarImagen\(clave, dataUrl\);/);
  // Al cambiar la propia, también los bytes de la anterior.
  assert.match(fotos, /if \(entrada\.foto\) for \(const tamano of \['thumbnail', 'medium'\] as const\) imagenes\.delete\(`\$\{entrada\.foto\.mediaId\}\|\$\{tamano\}`\);/);
  const tarjeta = leer('components/foto-de-perfil.tsx');
  assert.equal((tarjeta.match(/olvidarFotoDePerfil\(identidad\);/g) ?? []).length, 2);
});
