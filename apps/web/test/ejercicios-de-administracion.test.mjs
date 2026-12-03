/**
 * DL-207 (pedido de Dirección del 2026-12-01) · los ejercicios del catálogo de todos en Administración, sin React, leyendo
 * el código y probando lo que no dibuja:
 *  - TEST-CEJ-WEB-01: el alta manda lo cargado (sin los renglones vacíos, el país en mayúsculas, sin clasificación ni zonas
 *    si no se eligieron) y el formulario dice lo que falta o está mal, con el campo que lo tiene;
 *  - TEST-CEJ-WEB-02: el cambio manda solo lo que cambió, con la versión que se vio; sin cambios, no hay pedido;
 *  - TEST-CEJ-WEB-03: la pantalla: «Dar de baja» pregunta en un diálogo de la página (nunca `confirm()`), lo dado de baja se
 *    vuelve a dar de alta, la versión vieja ofrece volver a leer, y la sección está en la navegación;
 *  - TEST-CEJ-WEB-04: la clave de cada envío: la misma para lo mismo, otra para otra cosa, y siempre una que la API acepta;
 *  - TEST-CEJ-WEB-05 (2/12): la imagen guardada se descarga por su ruta firmada y se muestra como data URL (ningún `<img>`
 *    con la URL de la API, que la CSP bloquea), y cada fila de los ejercicios y del Recetario de BE tiene su miniatura.
 *
 * Mutaciones verificadas: mandar siempre la lista completa en el cambio (`pedidoDeCambio`), mandar los renglones vacíos
 * (`otrosNombresDelBorrador`) y usar `confirm()` ponen en rojo su prueba.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const F = await import('../src/app/admin/exercises/formulario.ts');
const S = await import('../src/app/admin/secciones.ts');
const PANTALLA = leer('app/admin/exercises/ejercicios-de-todos.tsx');
const PAGINA = leer('app/admin/exercises/page.tsx');
const idDe = (campo) => `f-${campo}`;

/** Un ejercicio como lo responde API-CEJ-02. */
const EJERCICIO = {
  exerciseId: '00000000-0000-4000-8000-000000000001',
  versionId: '00000000-0000-4000-8000-000000000002',
  version: 'v4',
  name: 'Remo con barra',
  available: true,
  origin: 'ADMINISTRATION',
  alternativeNames: [
    { nameId: 'n1', name: 'Barbell row', language: 'EN', region: null, origin: 'BE' },
    { nameId: 'n2', name: 'Remo inclinado', language: 'ES', region: 'AR', origin: 'BE' },
  ],
  classification: { muscleGroup: 'BACK', equipment: ['BARBELL'], movementPattern: 'PULL', joints: 'MULTI' },
  muscleZones: [{ zoneId: 'dorsal', role: 'PRIMARY' }],
  image: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

test('TEST-CEJ-WEB-01 · el alta manda lo cargado, y el formulario dice lo que falta con su campo', () => {
  const vacio = F.borradorDe(null);
  assert.equal(vacio.nombre, '');
  assert.deepEqual(vacio.otros, []);
  assert.deepEqual(vacio.clasificacion, D.CLASIFICACION_VACIA);
  assert.equal(Object.keys(vacio.zonas).length, 17, 'las 17 zonas del catálogo, ninguna elegida');
  assert.deepEqual(F.problemasDelBorrador(vacio, idDe), [{ campo: 'f-nombre', texto: D.COPY_EJERCICIOS_EN_ADMINISTRACION.formulario.faltaElNombre }]);

  const b = {
    ...vacio,
    nombre: '  Press Arnold ',
    otros: [
      { clave: 'a', nombre: 'Arnold press', idioma: 'EN', region: '' },
      { clave: 'b', nombre: '   ', idioma: 'ES', region: 'AR' },
      { clave: 'c', nombre: 'Press Arnold sentado', idioma: 'ES', region: 'ar' },
    ],
    zonas: { ...vacio.zonas, triceps: 'SECONDARY', deltoides: 'PRIMARY' },
  };
  assert.deepEqual(F.problemasDelBorrador(b, idDe), []);
  // Sin clasificación elegida no viaja; las zonas, en el orden del catálogo; el renglón vacío, no.
  assert.deepEqual(F.pedidoDeAlta(b), {
    name: 'Press Arnold',
    alternativeNames: [
      { name: 'Arnold press', language: 'EN' },
      { name: 'Press Arnold sentado', language: 'ES', region: 'AR' },
    ],
    muscleZones: [
      { zoneId: 'deltoides', role: 'PRIMARY' },
      { zoneId: 'triceps', role: 'SECONDARY' },
    ],
  });
  assert.equal(D.CrearEjercicioDeTodosRequestSchema.safeParse(F.pedidoDeAlta(b)).success, true, 'lo que sale es un pedido válido del contrato');
  // Un país que no es de dos letras y un otro nombre igual al nombre: cada uno con su campo.
  const mal = { ...b, otros: [{ clave: 'x', nombre: 'press arnold', idioma: 'ES', region: '' }, { clave: 'y', nombre: 'Otro', idioma: 'ES', region: 'ARG' }] };
  assert.deepEqual(
    F.problemasDelBorrador(mal, idDe).map((p) => p.campo),
    ['f-region-y', 'f-otro-x'],
  );
});

test('TEST-CEJ-WEB-02 · el cambio manda solo lo que cambió, con la versión que se vio', () => {
  const b = F.borradorDe(EJERCICIO);
  assert.equal(F.pedidoDeCambio(EJERCICIO, b), null, 'sin cambios no hay pedido');
  // Los mismos otros nombres en otro orden, o el nombre con espacios en los bordes, no son un cambio.
  assert.equal(F.pedidoDeCambio(EJERCICIO, { ...b, nombre: ' Remo con barra ', otros: [...b.otros].reverse() }), null);
  // Solo el nombre.
  assert.deepEqual(F.pedidoDeCambio(EJERCICIO, { ...b, nombre: 'Remo Pendlay' }), { expectedVersion: 'v4', name: 'Remo Pendlay' });
  // Quitar un otro nombre manda la lista completa que queda (la API retira el que falta).
  assert.deepEqual(F.pedidoDeCambio(EJERCICIO, { ...b, otros: b.otros.slice(0, 1) }), { expectedVersion: 'v4', alternativeNames: [{ name: 'Barbell row', language: 'EN' }] });
  // Las zonas y la clasificación, cada una cuando cambia.
  const conZonas = F.pedidoDeCambio(EJERCICIO, { ...b, zonas: { ...b.zonas, biceps: 'SECONDARY' } });
  assert.deepEqual(conZonas, { expectedVersion: 'v4', muscleZones: [{ zoneId: 'dorsal', role: 'PRIMARY' }, { zoneId: 'biceps', role: 'SECONDARY' }] });
  const conEquipo = F.pedidoDeCambio(EJERCICIO, { ...b, clasificacion: { ...b.clasificacion, equipment: ['BARBELL', 'BENCH'] } });
  assert.deepEqual(Object.keys(conEquipo), ['expectedVersion', 'classification']);
  assert.equal(D.CambiarEjercicioDeTodosRequestSchema.safeParse(conEquipo).success, true);
  // El aviso temprano de un nombre que ya está en la lista (sin tildes ni mayúsculas), salvo el propio.
  assert.equal(F.nombreYaEnLaLista('REMO CON BARRA', [EJERCICIO], null), true);
  assert.equal(F.nombreYaEnLaLista('Remo con barra', [EJERCICIO], EJERCICIO.exerciseId), false);
  assert.equal(F.nombreYaEnLaLista('Remo con barra', [{ ...EJERCICIO, available: false }], null), false, 'uno dado de baja no choca');
});

test('TEST-CEJ-WEB-03 · la pantalla: la baja con su diálogo, el alta de nuevo, la versión vieja y la navegación', () => {
  // La página, con la puerta administrativa (nada se muestra sin la sesión y el segundo factor).
  assert.match(PAGINA, /<PuertaAdministrativa>/);
  assert.match(PAGINA, /<EjerciciosDeTodosEnAdministracion \/>/);
  // «Dar de baja» pregunta en un diálogo de la página, con su explicación; nunca confirm().
  const codigo = PANTALLA.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(codigo, /\bconfirm\(/);
  assert.match(PANTALLA, /<DialogoDeConfirmacion[\s\S]*?titulo=\{C\.baja\.pregunta\(visto\.name\)\}[\s\S]*?peligro[\s\S]*?<p>\{C\.baja\.explicacion\}<\/p>/);
  assert.match(PANTALLA, /decision: 'RETIRE' as const/);
  assert.match(PANTALLA, /decision: 'REINSTATE' as const/);
  assert.match(D.COPY_EJERCICIOS_EN_ADMINISTRACION.baja.explicacion, /siguen mostrando/);
  // Lo dado de baja no se edita: se vuelve a dar de alta.
  assert.match(PANTALLA, /e\.available \? \(\s*<button ref=\{editar\}/);
  assert.match(PANTALLA, /\{enviando \? C\.formulario\.guardando : C\.baja\.reactivar\}/);
  // La versión vieja: lo dice y ofrece volver a leerlo (API-CEJ-02); el nombre repetido va a su campo.
  assert.match(PANTALLA, /r\.codigo === 'VERSION_CONFLICT'\) \{\s*setConflicto\(true\);/);
  assert.match(PANTALLA, /apiAdministrativa\.ejercicioDeTodos\(token, visto\.exerciseId\)/);
  assert.match(PANTALLA, /i\.code === 'NAME_ALREADY_IN_CATALOG'/);
  // Las zonas con la figura de siempre y los nombres de las 17; la clasificación con los nombres del dominio.
  assert.match(PANTALLA, /<FiguraDeZonas zonas=\{zonas\}/);
  assert.match(PANTALLA, /ZONAS_MUSCULARES\.map/);
  assert.match(PANTALLA, /NOMBRE_DEL_GRUPO_MUSCULAR/);
  // La imagen: se sube con la cuenta administradora (API-CEJ-06 y API-MED-02) y se asocia contra la versión (API-CEJ-07),
  // sin licencia por defecto; quitarla pregunta en la página. Va fuera del formulario: Enter en sus campos no lo envía.
  const IMAGEN = leer('app/admin/exercises/imagen-del-ejercicio.tsx');
  assert.match(IMAGEN, /apiAdministrativa\.intencionDeImagenDeEjercicioDeTodos\([\s\S]*?api\.subirMedio\([\s\S]*?apiAdministrativa\.imagenDeEjercicioDeTodos\(token, ejercicio\.exerciseId, pedido/);
  assert.match(IMAGEN, /useState<TipoDeLicencia>\(''\)/);
  assert.match(IMAGEN, /<DialogoDeConfirmacion[\s\S]*?onConfirmar=\{\(\) => void quitar\(\)\}/);
  assert.match(PANTALLA, /<\/form>\s*\{\/\* La imagen va fuera del formulario/);
  // La sección, en «Catálogo de BE», con su pantalla.
  const catalogo = S.gruposDeAdministracion(false).find((g) => g.clave === 'catalogo');
  const seccion = catalogo.secciones.find((s) => s.clave === 'ejercicios');
  assert.deepEqual([seccion.href, seccion.texto, seccion.nota], ['/admin/exercises', 'Ejercicios', D.COPY_EJERCICIOS_EN_ADMINISTRACION.menuNota]);
  assert.ok(existsSync(new URL('../src/app/admin/exercises/page.tsx', import.meta.url)));
  assert.deepEqual(S.seccionActual(S.gruposDeAdministracion(false), '/admin/exercises'), { clave: 'ejercicios', grupo: 'catalogo', como: 'page' });
  // El vocabulario de Administración: dar de baja, no eliminar ni borrar.
  const textos = JSON.stringify(D.COPY_EJERCICIOS_EN_ADMINISTRACION);
  assert.doesNotMatch(textos, /[Ee]liminar|Borrar/);
});

test('TEST-CEJ-WEB-05 · la imagen se ve: se descarga por su ruta firmada (la CSP no deja la URL de la API en un <img>) y cada fila tiene su miniatura', async () => {
  const { readdirSync, statSync } = await import('node:fs');
  // La causa del 2/12: un <img> con la URL de la API. La CSP del website (render.yaml) admite imágenes de `self` y `data:`
  // solamente, así que quedaba el recuadro vacío con el texto alternativo. Ninguna pantalla vuelve a hacerlo.
  const raiz = new URL('../src/', import.meta.url);
  const fuentes = [];
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = new URL(nombre, dir);
      if (statSync(ruta).isDirectory()) recorrer(new URL(`${nombre}/`, dir));
      else if (/\.tsx?$/.test(nombre)) fuentes.push([ruta.pathname, readFileSync(ruta, 'utf8')]);
    }
  };
  recorrer(raiz);
  const conUrlDeLaApi = fuentes.filter(([, c]) => /<img\b[^>]*\bsrc=\{\s*api\.urlDe\(/.test(c)).map(([r]) => r);
  assert.deepEqual(conUrlDeLaApi, [], 'ningún <img> con la URL de la API');
  const CSP = readFileSync(new URL('../../../render.yaml', import.meta.url), 'utf8');
  assert.match(CSP, /img-src 'self' data:;/, 'la CSP que obliga a descargar y mostrar como data URL');

  // El detalle y la miniatura, por la ruta firmada que trajo la API, descargada y mostrada como data URL.
  const IMAGEN = leer('app/admin/exercises/imagen-del-ejercicio.tsx');
  assert.match(IMAGEN, /<ImagenFirmadaDelEjercicio medioId=\{imagen\.mediaId\} ruta=\{ejercicio\.imagePath\}/);
  assert.match(IMAGEN, /useImagenDeRutaFirmada\(medioId, ruta\)[\s\S]*?src=\{estado\.dataUrl\}/);
  // La miniatura de la fila: pedida recién a la vista, con la imagen entera sobre blanco; sin imagen, la mancuerna atenuada.
  assert.match(IMAGEN, /useALaVista<HTMLSpanElement>\(imagen !== null\)[\s\S]*?useImagenDeRutaFirmada\(imagen\?\.mediaId \?\? null, ejercicio\.imagePath, aLaVista\)/);
  assert.match(IMAGEN, /<Icono nombre="entrenamiento" tamano=\{20\} \/>/);
  assert.match(PANTALLA, /<div className="ejercicios-de-todos__cabecera">\s*<MiniaturaDelEjercicio ejercicio=\{e\} \/>/);
  const MEDIOS = leer('lib/medios.ts');
  assert.match(MEDIOS, /export function useImagenDeRutaFirmada[\s\S]*?if \(!activa\) return;[\s\S]*?descargaCompartida\(clave, '', medioId, null, ruta\)/);
  assert.match(MEDIOS, /new IntersectionObserver\([\s\S]*?rootMargin: '200px'/);
  const ESTILOS = leer('app/globals.css');
  assert.match(ESTILOS, /\.miniatura-administrativa \{[^}]*width: 3\.5rem;[^}]*height: 3\.5rem;/);
  assert.match(ESTILOS, /\.miniatura-administrativa img \{[^}]*object-fit: contain;/);
  assert.match(ESTILOS, /\.miniatura-administrativa:has\(img\) \{[^}]*background: var\(--imagen-fondo\);/);
  assert.match(leer('app/tokens.css'), /--imagen-fondo: #ffffff;/);
  // El Recetario de BE en Administración: la misma miniatura, con la variante chica de sus rutas firmadas.
  const RECETARIO = leer('app/admin/recipes/recetario-administrado.tsx');
  assert.match(RECETARIO, /<div className="ejercicios-de-todos__cabecera">\s*<MiniaturaDeReceta receta=\{receta\} \/>/);
  assert.match(RECETARIO, /useImagenDeMedio\('', medioId, sinSesionQuePerder, \{ recordar: true, variante: 'thumbnail', rutas \}\)/);
  assert.match(RECETARIO, /className="miniatura-administrativa miniatura-administrativa--foto"/);

  // Lo que responde un cambio (sin la ruta) conserva la de la fila si la imagen es la misma; si cambió o se quitó, no.
  const imagen = { mediaId: '00000000-0000-4000-8000-0000000000aa', provenance: 'AI_GENERATED', authorship: 'BE', altText: 'x', license: { kind: 'NO_EXTERNAL_LICENSE', usage: 'BE' }, technicalReview: 'PENDING_PROFESSIONAL_REVIEW', imageVersion: 1, associatedAt: '2026-12-02T11:13:00.000Z' };
  const fila = { ...EJERCICIO, image: imagen, imagePath: '/media/content/abc.def' };
  const respuesta = { ...EJERCICIO, version: 'v5', image: imagen };
  assert.equal(F.conLaRutaDeAntes(respuesta, fila).imagePath, '/media/content/abc.def');
  assert.equal(F.conLaRutaDeAntes({ ...respuesta, image: { ...imagen, mediaId: '00000000-0000-4000-8000-0000000000bb' } }, fila).imagePath, undefined, 'otra imagen: sin la ruta vieja');
  assert.equal(F.conLaRutaDeAntes({ ...respuesta, image: null }, fila).imagePath, undefined);
  assert.equal(F.conLaRutaDeAntes({ ...respuesta, imagePath: '/media/content/nueva.x' }, fila).imagePath, '/media/content/nueva.x', 'la que trae la respuesta manda');
});

test('TEST-CEJ-WEB-04 · la clave de cada envío: la misma para lo mismo, otra para otra cosa', () => {
  const base = 'admin-6f1d1f1e-3b1c-4c9e-9a51-0d2b6d1c9f00';
  const pedido = { expectedVersion: 'v4', name: 'Remo Pendlay' };
  const una = F.claveDelEnvio(base, pedido);
  assert.equal(F.claveDelEnvio(base, { ...pedido }), una);
  assert.notEqual(F.claveDelEnvio(base, { ...pedido, name: 'Remo Yates' }), una);
  assert.match(una, /^[A-Za-z0-9._:-]{8,128}$/, 'el formato que acepta la API');
});

test('TEST-CEJ-WEB-06 (DL-212) · la barra común con «Todos», el alta que sigue abierta para la imagen, la historia y el nombre ocupado al reactivar', () => {
  const C = D.COPY_EJERCICIOS_EN_ADMINISTRACION;
  // La barra común del catálogo: el buscador, «Mostrar» con los tres estados y el alta.
  assert.match(PANTALLA, /type Filtro = 'AVAILABLE' \| 'RETIRED' \| 'ALL';/);
  assert.match(PANTALLA, /\{ valor: 'ALL', texto: C\.todos \}/);
  assert.equal(C.todos, 'Todos');
  assert.match(PANTALLA, /<BarraDelCatalogo[\s\S]*?opciones=\{OPCIONES\}/);
  assert.match(PANTALLA, /export const sigueEnElFiltro = \(filtro: Filtro, e: Pick<EjercicioDeAdministracion, 'available'>\): boolean => filtro === 'ALL' \|\| \(filtro === 'AVAILABLE'\) === e\.available;/);
  // La falla de la lista ofrece «Reintentar», y los dos vacíos se distinguen.
  assert.match(PANTALLA, /<EstadoDeLaLista[\s\S]*?vacioConBusqueda=\{C\.ninguno\}[\s\S]*?alReintentar=\{\(\) => void leer\(\)\}/);
  const KIT = leer('app/admin/catalogo/barra-del-catalogo.tsx');
  assert.match(KIT, /<ErrorConReintento mensaje=\{COPY_DEL_CATALOGO\.noSeLeyo\} onReintentar=\{alReintentar\} \/>/);
  assert.match(KIT, /aria-busy="true"/);
  assert.match(KIT, /import '\.\/catalogo\.css';/, 'su propio CSS: nadie toca globals.css');
  // El alta deja el formulario abierto, ya en edición (se vuelve a armar con el creado: lee la imagen y la historia).
  assert.match(PANTALLA, /key=\{recienCreado\?\.exerciseId \?\? 'nuevo'\}/);
  assert.match(PANTALLA, /setRecienCreado\(e\);\s*actualizar\(e, C\.hecho\.creado\(e\.name\), true\);/);
  // La historia: qué, quién y cuándo, con el componente común.
  assert.match(PANTALLA, /<HistoriaDelCatalogo cambios=\{historiaEnPalabras\(visto\)\}/);
  for (const k of ['CREATED', 'RENAMED', 'RETIRED', 'REINSTATED', 'CLASSIFIED', 'ZONES', 'IMAGE_ADDED', 'IMAGE_REMOVED', 'ALTERNATIVE_NAME_ADDED', 'ALTERNATIVE_NAME_REMOVED']) assert.ok(C.historia.cambio[k], k);
  assert.ok(D.EjercicioDeAdministracionSchema.safeParse({ ...EJERCICIO, history: [{ change: 'RENAMED', detail: 'Remo', actor: 'ADMINISTRATION', administratorName: 'Ana', recordedAt: '2026-12-02T10:00:00.000Z' }] }).success);
  // Volver a dar de alta con el nombre de otro disponible lo dice (lo pendiente de la revisión de #354).
  assert.match(PANTALLA, /r\.issues\?\.some\(\(i\) => i\.code === 'NAME_ALREADY_IN_CATALOG'\)\) return C\.errores\.nombreRepetidoAlReactivar;/);
  assert.match(C.errores.nombreRepetidoAlReactivar, /cambiale el nombre/);
  assert.ok(D.ConsultarEjerciciosDeTodosRequestSchema.safeParse({ state: 'ALL' }).success);
});
