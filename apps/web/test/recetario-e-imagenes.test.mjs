/**
 * WP-RECETARIO-E-IMAGENES (DL-191) · sin React: lo que las pantallas del recetario y de las imágenes tienen que hacer.
 * La lógica vive en el dominio (`recetario.ts`, `contratos-medios.ts`) y tiene sus pruebas allá (TEST-REC-030 a 036);
 * acá se fija que el website la use y lo que dice. TEST-REC-020 a 027.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (r) => readFileSync(new URL(`../src/${r}`, import.meta.url), 'utf8');
const MEDIOS = leer('lib/medios.ts');
const IMAGEN = leer('app/pro/recipes/imagen-de-receta.tsx');
const MIS_RECETAS = leer('app/pro/recipes/mis-recetas.tsx');
const RECETARIO = leer('app/pro/recipes/recetario-de-be.tsx');
const CAJON = leer('app/pro/recipes/receta-en-el-cajon.tsx');
const PROPONER = leer('app/pro/recipes/proponer-al-recetario.tsx');
const EDITOR_DE_RECETA = leer('app/pro/recipes/editor-de-receta.tsx');
const EDITOR_DEL_PLAN = leer('app/pro/advisees/nutrition/editor.tsx');
const ADMIN = leer('app/admin/recipes/propuestas-al-recetario.tsx');
// Desde el 30/11 las secciones de la consola están en la navegación de la barra (secciones.ts), no en el menú de la cuenta.
const SECCIONES = leer('app/admin/secciones.ts');
const MENU = leer('app/admin/menu-administrativo.tsx');
const ESTILOS = leer('app/globals.css');

test('TEST-REC-020 · antes de subir, el navegador achica la imagen a 1600 px en WebP (o JPEG) una sola vez, y sube eso', () => {
  assert.match(MEDIOS, /medidasAlAchicar\(ancho, alto\)/);
  assert.match(MEDIOS, /createImageBitmap\(archivo, \{ resizeWidth: medidas\.ancho, resizeHeight: medidas\.alto/);
  assert.match(MEDIOS, /codificar\('image\/webp'\)[\s\S]*codificar\('image\/jpeg'\)/);
  // Se achica al elegirla (`revisarImagen`), no al subir: el reintento con la misma clave sube los mismos bytes.
  assert.match(MEDIOS, /const achicada = await achicarAntesDeSubir\(archivo, medidas\.ancho, medidas\.alto\);/);
  assert.match(MEDIOS, /const contenido = imagen\.paraSubir\?\.contenido \?\? imagen\.archivo;/);
  // ABM del Recetario (2026-12-01): la intención la da quien llama (el profesional o Administración), con lo que se sube.
  assert.match(MEDIOS, /const intencion = await crearIntencion\(tipo, contenido\.size\);/);
  assert.equal(D.LIMITES_DE_MEDIO.ladoAlAchicarEnElCliente, 1600);
});

test('TEST-REC-021 · las listas piden la miniatura y el detalle la grande; el recetario trae la ruta firmada y no pide acceso', () => {
  assert.match(IMAGEN, /variante: variante \?\? \(chica \? 'thumbnail' : 'large'\)/);
  assert.match(IMAGEN, /rutas=\{guardada\.paths \?\? null\}/);
  assert.match(MEDIOS, /api\.accederAMedio\(token, medioId, variante \?\? undefined\)/);
  assert.match(MEDIOS, /if \(ruta\) return \{ acceso: SIN_ACCESO, dataUrl: await bajar\(ruta\) \};/);
  // La clave de la memoria de la pestaña lleva la variante: la miniatura no pisa a la grande.
  assert.match(MEDIOS, /\$\{token\}\|\$\{medioId\}\|\$\{variante \?\? 'guardada'\}/);
  assert.match(RECETARIO, /chica rutas=\{r\.image\?\.paths \?\? null\}/);
  assert.match(RECETARIO, /variante="large" rutas=\{r\.image\.paths \?\? null\}/);
  // «Mis recetas» y el cajón del plan usan las rutas que trae la lista (API-REC-02): no piden un acceso por miniatura, que
  // con muchas fotos llegaba al límite de consultas por minuto.
  assert.match(MIS_RECETAS, /sesionPerdida=\{sesionPerdida\} chica rutas=\{r\.image\?\.paths \?\? null\}/);
  assert.match(CAJON, /chica rutas=\{receta\.image\?\.paths \?\? null\}/);
});

test('TEST-REC-022 · «Recetas» tiene dos pestañas; el recetario se lee, se abre de solo lectura y se copia a Mis recetas', () => {
  assert.match(MIS_RECETAS, /clave: 'recetario', texto: COPY_RECETARIO\.recetarioDeBe/);
  assert.match(MIS_RECETAS, /<DetalleDelRecetario /);
  assert.match(MIS_RECETAS, /<RecetarioDeBe /);
  // La copia se abre en el editor y lo dice el aviso flotante, que no corre nada.
  assert.match(MIS_RECETAS, /setAviso\(COPY_RECETARIO\.copiada\(copia\.name\)\);/);
  assert.match(RECETARIO, /api\.recetarioDeBe\(token, \{ limit: '50'/);
  assert.match(RECETARIO, /api\.copiarRecetaDelRecetario\(token, origen\.recipeId, intento\.actual\(origen\.recipeId\)\)/);
  // Una receta del recetario no se edita en el editor de recetas.
  // ABM del Recetario (2026-12-01): de solo lectura para el profesional; Administración la edita con su fuente.
  assert.match(EDITOR_DE_RECETA, /if \(d\.origin === 'BE_RECIPE_BOOK' && !deAdministracion\) return setLectura\('del-recetario'\);/);
  assert.match(IMAGEN, /if \(receta\.origin === 'BE_RECIPE_BOOK' && !deAdministracion\) \{/);
});

test('TEST-REC-023 · en el cajón del plan: la miniatura de cada receta, cargar su imagen ahí mismo y el Recetario de BE', () => {
  // Pedido del 10/12: en el panel de recetas, cada tarjeta trae su foto y, si es propia, la carga ahí mismo.
  const elegir = leer('app/pro/advisees/nutrition/panel-de-recetas.tsx');
  assert.match(elegir, /<ImagenDeReceta token=\{token\} receta=\{r\} sesionPerdida=\{sesionPerdida\} onCambio=\{\(x\) => alCambiarLaFoto\(\{ \.\.\.x, usedInPlans: r\.usedInPlans \}\)\} \/>/);
  assert.match(elegir, /data-imagen-en-el-cajon=\{r\.recipeId\}/);
  assert.match(elegir, /<button type="button" aria-pressed=\{origen === 'recetario'\} onClick=\{\(\) => setOrigen\('recetario'\)\} data-origen-recetario>/);
  // El mismo recuadro de la imagen de siempre: la imagen es de la receta.
  assert.match(CAJON, /<ImagenDeReceta token=\{token\} receta=\{receta\} sesionPerdida=\{sesionPerdida\} onCambio=\{\(r\) => onCambio\(r\)\} \/>/);
  assert.match(CAJON, /COPY_RECETARIO\.laImagenEsDeLaReceta/);
  // La lista se lee para la pestaña abierta; de la otra, solo cuántas hay.
  assert.match(elegir, /\[clave, sesionPerdida, leer\]/);
});

test('TEST-REC-024 · proponer: la cesión de la foto entera, con su casilla; sin la casilla no se envía', () => {
  assert.match(PROPONER, /<p>\{CESION_DE_LA_FOTO\.texto\}<\/p>/);
  assert.match(PROPONER, /if \(conFoto && !acepto\) return setFalta\(true\);/);
  assert.match(PROPONER, /photoAssignment: conFoto \? \{ textVersion: CESION_DE_LA_FOTO\.version, accepted: true as const \} : null/);
  assert.match(PROPONER, /motivoParaNoProponer\(receta\)/);
  assert.match(EDITOR_DE_RECETA, /<ProponerAlRecetario/);
});

test('TEST-REC-025 · Administración ve el autor, las parecidas y la cesión, y suma o no; la navegación lleva a la consola', () => {
  assert.match(ADMIN, /apiAdministrativa\.propuestasAlRecetario\(token, \{ state: estado, limit: 50 \}\)/);
  assert.match(ADMIN, /apiAdministrativa\.decidirPropuesta\(sesion\.token, p\.proposalId/);
  assert.match(ADMIN, /C\.propuestaPor\(p\.proposedBy\.displayName\)/);
  assert.match(ADMIN, /data-parecidas/);
  assert.match(ADMIN, /C\.conCesion\(p\.photoAssignment\.textVersion/);
  // ABM del Recetario (2026-12-01): la sección es el Recetario de BE, con las propuestas como una de sus vistas.
  assert.match(SECCIONES, /href: '\/admin\/recipes', texto: COPY_RECETARIO\.recetarioDeBe/);
  assert.doesNotMatch(MENU, /\/admin\/recipes/, 'una sola entrada: la de la navegación');
});

test('TEST-REC-026 · RP-19: lo que aparece (un error, lo copiado, lo decidido) va en un renglón que ya ocupa su lugar', () => {
  // Desde el 10/12, «Copiar a Mis recetas» vive en /pro/recipes (el panel del plan solo agrega): el cajón ya no copia.
  for (const [nombre, fuente] of Object.entries({ RECETARIO, PROPONER, ADMIN })) assert.match(fuente, /recetario__lugar-del-aviso/, nombre);
  assert.match(ESTILOS, /\.recetario__lugar-del-aviso \{\n\s+min-height: 1\.5em;/);
  // El estado de la propuesta está siempre: proponer lo cambia sin agregar un renglón.
  assert.match(PROPONER, /data-estado-de-la-propuesta=\{ultima\?\.status \?\? 'NINGUNA'\}/);
});

test('TEST-REC-027 · las pantallas nuevas no dicen «cumplimiento», «adherencia», «racha», «puntaje», «asesorado» ni «estación»', () => {
  for (const [nombre, fuente] of Object.entries({ RECETARIO, CAJON, PROPONER, ADMIN })) {
    const textos = [...fuente.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(' ');
    assert.doesNotMatch(textos, /cumplimiento|adherencia|racha|puntaje|asesorad|estaci[oó]n/i, nombre);
    assert.doesNotMatch(textos, /\d\s?%/, `${nombre}: un «%» sin su base`);
  }
});
