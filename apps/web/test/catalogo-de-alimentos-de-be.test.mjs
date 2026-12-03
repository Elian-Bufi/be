/**
 * DL-215 (pedido de Dirección del 2026-12-02) · el catálogo de alimentos de BE en Administración, sin React, leyendo el
 * código y probando lo que no dibuja:
 *  - TEST-ABA-WEB-01: el alta manda lo cargado (al canon, con la fuente, sin los renglones vacíos) y el formulario dice lo
 *    que falta o está mal, en voseo, con el campo que lo tiene (los límites de los valores, la fuente, el país);
 *  - TEST-ABA-WEB-02: el cambio manda solo lo que cambió y lo que el origen deja cambiar, con la versión que se vio; los
 *    valores del canon van con su fuente; sin cambios no hay pedido;
 *  - TEST-ABA-WEB-03: la energía esperada en vivo y su aviso, y los avisos tempranos del nombre (repetido u otro nombre);
 *  - TEST-ABA-WEB-04: la pantalla: tres vistas en la dirección, la barra con «Mostrar» (Disponibles, Dados de baja, Todos),
 *    el origen y el grupo, la miniatura, el renglón de lo hecho, «Reintentar», «Ver más», la baja con su diálogo (nunca
 *    `confirm()`), volver a dar de alta con el nombre repetido, y el menú;
 *  - TEST-ABA-WEB-05: la revisión de las cargas a mano con las piezas comunes, y «Sumar al canon» con el nombre repetido.
 *
 * Mutaciones verificadas: mandar los valores de la tabla oficial en el cambio (`pedidoDeCambio`), no pedir la fuente al
 * cambiar los valores del canon y usar `confirm()` ponen en rojo su prueba.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

const D = await import('../../../packages/domain/dist/index.js');
const F = await import('../src/app/admin/foods/formulario-de-be.ts');
const S = await import('../src/app/admin/secciones.ts');
const C = D.COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION;
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const LISTA = leer('app/admin/foods/catalogo-de-alimentos.tsx');
const FORMULARIO = leer('app/admin/foods/formulario-del-alimento-de-be.tsx');
const CONSOLA = leer('app/admin/foods/alimentos-para-revisar.tsx');
const PARECIDOS = leer('app/admin/foods/parecidos.tsx');
const PAGINA = leer('app/admin/foods/page.tsx');
const idDe = (campo) => `f-${campo}`;

/** Un alimento como lo responde API-ALI-11. */
const CANON = {
  catalogItemId: '00000000-0000-4000-8000-000000000001',
  versionId: '00000000-0000-4000-8000-000000000002',
  version: 'v4',
  name: 'Avena instantánea',
  composition: { referenceAmount: '100g', energyKcal: 379, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5, fiberG: 10.1 },
  foodGroup: 'GRAINS',
  householdMeasures: [{ kind: 'CUP', amount: 90 }],
  alternativeNames: [{ nameId: 'n1', name: 'Instant oats', language: 'EN', region: null, origin: 'BE' }],
  available: true,
  origin: 'CANON',
  source: { citation: 'Rótulo del envase', external: null },
  editable: D.editableSegunElOrigen('CANON'),
  createdAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
};
const USDA = {
  ...CANON,
  catalogItemId: '00000000-0000-4000-8000-000000000003',
  name: 'Arroz blanco de grano largo, cocido',
  origin: 'OFFICIAL_TABLE',
  editable: D.editableSegunElOrigen('OFFICIAL_TABLE'),
  source: {
    citation: null,
    external: {
      provider: 'USDA_FDC_SR_LEGACY',
      externalId: '168878',
      receivedAt: '2026-10-05T00:00:00.000Z',
      license: { id: 'CC0-1.0', label: 'CC0 1.0 Universal (dominio público)', url: null, attribution: 'USDA Agricultural Research Service' },
    },
  },
};

test('TEST-ABA-WEB-01 · el alta manda lo cargado al canon, y el formulario dice lo que falta con su campo', () => {
  const vacio = F.borradorDe(null);
  assert.equal(vacio.base, '100g');
  assert.deepEqual(vacio.otros, []);
  const faltan = F.problemasDelBorrador(vacio, idDe);
  assert.deepEqual(faltan.find((p) => p.campo === 'f-nombre'), { campo: 'f-nombre', texto: C.validacion.faltaElNombre });
  assert.deepEqual(faltan.find((p) => p.campo === 'f-fuente'), { campo: 'f-fuente', texto: C.validacion.faltaLaFuente });
  assert.deepEqual(faltan.find((p) => p.campo === 'f-kcal'), { campo: 'f-kcal', texto: 'Falta el valor cada 100 g.' });

  const b = {
    ...vacio,
    nombre: '  Leche de almendras ',
    base: '100ml',
    kcal: '15',
    p: '0,6',
    c: '0,3',
    g: '1,2',
    fibra: '',
    grupo: 'DRINKS',
    medidas: { CUP: '240', UNIT: '' },
    otros: [
      { clave: 'a', nombre: 'Almond milk', idioma: 'EN', region: '' },
      { clave: 'b', nombre: '  ', idioma: 'ES', region: 'AR' },
    ],
    fuente: ' Rótulo del envase, 2026 ',
  };
  assert.deepEqual(F.problemasDelBorrador(b, idDe), []);
  const pedido = F.pedidoDeAlta(b);
  assert.deepEqual(pedido, {
    name: 'Leche de almendras',
    composition: { referenceAmount: '100ml', energyKcal: 15, proteinG: 0.6, carbohydrateG: 0.3, fatG: 1.2 },
    source: 'Rótulo del envase, 2026',
    group: 'DRINKS',
    householdMeasures: [{ kind: 'CUP', amount: 240 }],
    alternativeNames: [{ name: 'Almond milk', language: 'EN' }],
  });
  assert.equal(D.CrearAlimentoDeBeRequestSchema.safeParse(pedido).success, true, 'lo que sale es un pedido válido del contrato');

  // Los límites del dominio, en voseo y en su campo: un macro de más, la suma de más, la fibra mayor que los carbohidratos.
  const mal = { ...b, base: '100g', p: '101', c: '5', g: '1', fibra: '9', otros: [{ clave: 'x', nombre: 'leche de ALMENDRAS', idioma: 'ES', region: '' }, { clave: 'y', nombre: 'Otro', idioma: 'ES', region: 'ARG' }] };
  const problemas = F.problemasDelBorrador(mal, idDe);
  assert.deepEqual(problemas.find((p) => p.campo === 'f-p'), { campo: 'f-p', texto: 'No puede pasar de 100 g cada 100 g.' });
  assert.deepEqual(problemas.find((p) => p.campo === 'f-valores'), { campo: 'f-valores', texto: 'Proteínas, carbohidratos y grasas no pueden sumar más de 101 g cada 100 g.' });
  assert.deepEqual(problemas.find((p) => p.campo === 'f-fibra'), { campo: 'f-fibra', texto: C.validacion.fibraMayor });
  assert.ok(problemas.some((p) => p.campo === 'f-region-y' && p.texto === C.validacion.regionInvalida));
  assert.ok(problemas.some((p) => p.campo === 'f-otro-x' && p.texto === C.validacion.alternativoRepetido));
});

test('TEST-ABA-WEB-02 · el cambio manda solo lo que cambió y lo que el origen deja cambiar, con la versión que se vio', () => {
  const b = F.borradorDe(CANON);
  assert.equal(b.fibra, '10,1', 'los valores con coma, como los escribe la persona');
  assert.equal(F.pedidoDeCambio(CANON, b), null, 'sin cambios no hay pedido');
  assert.equal(F.pedidoDeCambio(CANON, { ...b, nombre: ' Avena instantánea ', otros: [...b.otros].reverse() }), null);
  assert.deepEqual(F.pedidoDeCambio(CANON, { ...b, nombre: 'Avena instantánea fortificada' }), { expectedVersion: 'v4', name: 'Avena instantánea fortificada' });
  // Los valores del canon van con su fuente: sin ella, el formulario la pide.
  const conValores = { ...b, kcal: '380', fuente: '' };
  assert.deepEqual(F.problemasDelBorrador(conValores, idDe, CANON), [{ campo: 'f-fuente', texto: C.validacion.faltaLaFuente }]);
  assert.deepEqual(F.pedidoDeCambio(CANON, { ...b, kcal: '380' }), {
    expectedVersion: 'v4',
    composition: { referenceAmount: '100g', energyKcal: 380, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5, fiberG: 10.1 },
    source: 'Rótulo del envase',
  });
  // Solo la fuente, el grupo, las medidas o los otros nombres.
  assert.deepEqual(F.pedidoDeCambio(CANON, { ...b, fuente: 'Tabla de composición, 2025' }), { expectedVersion: 'v4', source: 'Tabla de composición, 2025' });
  assert.deepEqual(F.pedidoDeCambio(CANON, { ...b, grupo: 'OTHER' }), { expectedVersion: 'v4', group: 'OTHER' });
  assert.deepEqual(F.pedidoDeCambio(CANON, { ...b, medidas: {} }), { expectedVersion: 'v4', householdMeasures: [] }, 'una lista vacía las quita');
  assert.deepEqual(F.pedidoDeCambio(CANON, { ...b, otros: [] }), { expectedVersion: 'v4', alternativeNames: [] });
  // El grupo no se quita: se cambia por «Otros».
  assert.deepEqual(F.problemasDelBorrador({ ...b, grupo: '' }, idDe, CANON), [{ campo: 'f-grupo', texto: C.formulario.grupoNoSeQuita }]);
  // La tabla oficial: el nombre sí; los valores y la fuente, nunca (aunque estén escritos distinto).
  const usda = F.borradorDe(USDA);
  assert.equal(usda.fuente, '');
  assert.deepEqual(F.pedidoDeCambio(USDA, { ...usda, nombre: 'Arroz blanco cocido', kcal: '999', fuente: 'Otra' }), { expectedVersion: 'v4', name: 'Arroz blanco cocido' });
  assert.deepEqual(F.problemasDelBorrador({ ...usda, kcal: '' }, idDe, USDA), [], 'lo que no se edita no se marca');
  // «Crear uno del canon a partir de este»: los valores y la fuente sugerida con su FDC; sin los otros nombres.
  const desde = F.borradorDesde(USDA);
  assert.equal(desde.fuente, 'A partir de USDA FoodData Central · SR Legacy, FDC 168878');
  assert.deepEqual(desde.otros, []);
  assert.equal(desde.kcal, '379');
  // La demostración: nada que mandar.
  const demo = { ...CANON, origin: 'DEMO', editable: D.editableSegunElOrigen('DEMO') };
  assert.equal(F.pedidoDeCambio(demo, { ...F.borradorDe(demo), nombre: 'Otro', grupo: 'OTHER' }), null);
  // La clave de cada envío: la misma para lo mismo, otra para otra cosa, y siempre una que la API acepta.
  const una = F.claveDelEnvio('admin-6f1d1f1e-3b1c-4c9e-9a51-0d2b6d1c9f00', { expectedVersion: 'v4', name: 'X' });
  assert.equal(F.claveDelEnvio('admin-6f1d1f1e-3b1c-4c9e-9a51-0d2b6d1c9f00', { expectedVersion: 'v4', name: 'X' }), una);
  assert.notEqual(F.claveDelEnvio('admin-6f1d1f1e-3b1c-4c9e-9a51-0d2b6d1c9f00', { expectedVersion: 'v4', name: 'Y' }), una);
  assert.match(una, /^[A-Za-z0-9._:-]{8,128}$/);
});

test('TEST-ABA-WEB-03 · la energía esperada en vivo, su aviso que se confirma, y los avisos tempranos del nombre', () => {
  const b = F.borradorDe(CANON);
  assert.equal(F.energiaEsperadaDelBorrador(b), 362);
  assert.equal(F.energiaRaraEnElBorrador(b), false);
  assert.equal(F.energiaRaraEnElBorrador({ ...b, kcal: '700' }), true);
  assert.equal(F.energiaEsperadaDelBorrador({ ...b, p: '' }), null, 'mientras falte un valor, no hay cuenta');
  assert.equal(C.formulario.energiaRara(362), 'Con estos valores, la energía esperada ronda las 362 kcal. Revisalo, o guardalo igual si la fuente lo dice así.');
  assert.match(FORMULARIO, /if \(rara && !confirmada && \(visto === null \|\| cambiaronLosValores\(visto, b\)\)\) return setEnergiaAConfirmar\(true\);/);
  assert.match(FORMULARIO, /onClick=\{\(\) => void guardar\(null, true\)\} data-guardar-igual/);
  // El nombre repetido (sin tildes ni mayúsculas) y el que es otro nombre de uno de la lista.
  assert.equal(F.nombreYaEnLaLista('AVENA instantanea', [CANON], null), true);
  assert.equal(F.nombreYaEnLaLista('Avena instantánea', [CANON], CANON.catalogItemId), false);
  assert.equal(F.nombreYaEnLaLista('Avena instantánea', [{ ...CANON, available: false }], null), false, 'uno dado de baja no choca');
  assert.equal(F.esOtroNombreDe('instant OATS', [CANON], null), 'Avena instantánea');
  assert.equal(F.valoresEnUnRenglon(CANON.composition), 'Cada 100 g: 379 kcal · P 13,2 g · C 67,7 g · G 6,5 g · fibra 10,1 g');
  assert.equal(F.valoresEnUnRenglon({ ...CANON.composition, fiberG: undefined }).endsWith('fibra sin dato'), true, 'la fibra que no se sabe es «sin dato», nunca cero');
});

test('TEST-ABA-WEB-04 · la pantalla: las tres vistas, la barra, la miniatura, los estados, la baja con su diálogo y el menú', () => {
  // La página, con la puerta administrativa y la vista en la dirección (Suspense, como el Recetario de BE).
  assert.match(PAGINA, /<PuertaAdministrativa>[\s\S]*<Suspense fallback=\{null\}>\s*<ConsolaDeAlimentos \/>/);
  assert.match(PAGINA, /COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION\.titulo/);
  assert.match(CONSOLA, /export function vistaDeAlimentos\(valor: string \| null\): VistaDeAlimentos \{\n\s*return valor === 'parecidos' \|\| valor === 'cargas' \? valor : 'catalogo';/);
  assert.match(CONSOLA, /vista === 'catalogo' \? \(\s*<CatalogoDeAlimentos buscarInicial=\{buscarEnElCatalogo\} \/>/);
  assert.deepEqual(C.vistas, { catalogo: 'Catálogo de BE', parecidos: 'Parecidos', cargas: 'Cargas a mano' });
  // La barra: el buscador, «Mostrar» con los tres estados, el origen, el grupo y «Nuevo alimento».
  assert.match(LISTA, /\(\['AVAILABLE', 'RETIRED', 'ALL'\] as const\)\.map/);
  assert.deepEqual(C.estados, { AVAILABLE: 'Disponibles', RETIRED: 'Dados de baja', ALL: 'Todos' });
  assert.match(LISTA, /ORIGENES_DE_ALIMENTO_DE_BE\.map/);
  assert.match(LISTA, /GRUPOS_DE_ALIMENTO\.map/);
  assert.match(LISTA, /className="filtros-de-administracion"/);
  assert.match(LISTA, /className="buscador-administrativo"/);
  // La miniatura de los catálogos de Administración, con el ícono del grupo; el renglón fijo de lo hecho.
  assert.match(LISTA, /<span className="miniatura-administrativa" aria-hidden="true" data-miniatura-del-alimento>\s*<Icono nombre=\{iconoDelAlimento\(a\.foodGroup\)\}/);
  assert.match(LISTA, /<p className="nota recetario__lugar-del-aviso" role="status" data-alimento-hecho>/);
  // Los estados: cargando, el error con «Reintentar» y los dos vacíos.
  assert.match(LISTA, /<p aria-busy="true">\{C\.cargando\}<\/p>/);
  assert.match(LISTA, /<div role="alert" data-catalogo-con-error>[\s\S]*?onClick=\{\(\) => void leer\(\)\} data-reintentar>/);
  assert.match(LISTA, /\{conFiltros \? C\.ningunoConBusqueda : C\.ninguno\[estado\]\}/);
  assert.match(LISTA, /\{C\.verMas\}/);
  // Después del alta, el formulario queda abierto en edición (la lección de los ejercicios).
  assert.match(FORMULARIO, /if \(r\.ok\) return alGuardar\(r\.datos\.data, C\.hecho\.creado\(r\.datos\.data\.name\), false\);/);
  assert.match(LISTA, /setAbierto\(cerrar \? null : a\.catalogItemId\);/);
  // «Dar de baja» pregunta en un diálogo de la página, con su explicación, las equivalencias y el motivo; nunca confirm().
  for (const fuente of [LISTA, FORMULARIO, CONSOLA]) assert.doesNotMatch(fuente.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), /\bconfirm\(/);
  assert.match(FORMULARIO, /<DialogoDeConfirmacion[\s\S]*?titulo=\{C\.baja\.pregunta\(visto\.name\)\}[\s\S]*?peligro[\s\S]*?<p>\{C\.baja\.explicacion\}<\/p>[\s\S]*?C\.baja\.equivalentes\(visto\.equivalentOf\)[\s\S]*?data-motivo-de-la-baja/);
  assert.match(FORMULARIO, /decision: 'RETIRE' as const, \.\.\.\(motivo\.trim\(\) \? \{ reason: motivo\.trim\(\) \} : \{\}\)/);
  // Volver a dar de alta, y lo que dice si otro disponible tiene su nombre.
  assert.match(LISTA, /decision: 'REINSTATE' as const/);
  assert.match(LISTA, /i\.code === 'NAME_ALREADY_IN_CATALOG'\)\) return setFallo\(C\.errores\.nombreRepetidoAlReactivar\)/);
  // La versión vieja ofrece volver a leer (API-ALI-11); el nombre repetido va a su campo.
  assert.match(FORMULARIO, /r\.codigo === 'VERSION_CONFLICT'\) \{\s*setConflicto\(true\);/);
  assert.match(FORMULARIO, /apiAdministrativa\.alimentoDeBe\(token, visto\.catalogItemId\)/);
  assert.match(FORMULARIO, /i\.code === 'NAME_ALREADY_IN_CATALOG'/);
  // La historia y lo que lo usa, con el nombre de quien (o BE) y cuándo.
  assert.match(FORMULARIO, /\{cambioDelAlimentoEnPalabras\(h\)\} <span className="nota">· \{C\.historia\.quien\(h\.by\)\} · \{dia\(h\.at\)\}<\/span>/);
  assert.match(FORMULARIO, /C\.loUsan\.receta\(u\.name, u\.current, u\.available\)/);
  // Los valores de la tabla oficial, de solo lectura, con su fuente y «Crear uno del canon a partir de este».
  assert.match(FORMULARIO, /readOnly=\{!puede\.composition\}/);
  assert.match(FORMULARIO, /data-fuente-de-solo-lectura/);
  assert.match(FORMULARIO, /\{F\.crearDelCanon\}/);
  // El estilo propio va en su archivo, importado desde el componente: nadie toca globals.css.
  assert.match(LISTA, /import '\.\/catalogo-de-alimentos\.css';/);
  assert.ok(existsSync(new URL('../src/app/admin/foods/catalogo-de-alimentos.css', import.meta.url)));
  // El menú: «Alimentos», en «Catálogo de BE», con su nota.
  const catalogo = S.gruposDeAdministracion(false).find((g) => g.clave === 'catalogo');
  const seccion = catalogo.secciones.find((s) => s.clave === 'alimentos');
  assert.deepEqual([seccion.href, seccion.texto, seccion.nota], ['/admin/foods', 'Alimentos', C.menuNota]);
});

test('TEST-ABA-WEB-05 · la revisión de las cargas a mano con las piezas comunes, y «Sumar al canon» con el nombre repetido', () => {
  // La lista de las cargas a mano: el renglón fijo en lugar del Aviso que corría la lista, «Reintentar», «Ver más» y la miniatura.
  assert.doesNotMatch(CONSOLA, /<Aviso tipo="info" enfocar>/);
  assert.match(CONSOLA, /<p className="nota recetario__lugar-del-aviso" role="status" data-decision-hecha>/);
  assert.match(CONSOLA, /\{CC\.reintentar\}/);
  assert.match(CONSOLA, /\{CC\.verMas\}/);
  assert.doesNotMatch(CONSOLA, /Cargar más/);
  assert.match(CONSOLA, /<span className="miniatura-administrativa" aria-hidden="true">\s*<Icono nombre=\{iconoDelAlimento\(a\.foodGroup\)\} tamano=\{24\} \/>/);
  assert.equal(D.COPY_REVISION_DE_ALIMENTOS.vistas.TODOS, 'Cargas a mano');
  // «Sumar al canon»: el nombre repetido va a su campo, y lo hecho ofrece abrirlo en el catálogo.
  assert.match(PARECIDOS, /i\.code === 'NAME_ALREADY_IN_CATALOG'\)\) return setErrores\(\{ nombre: CC\.errores\.nombreRepetido \}\)/);
  assert.match(CONSOLA, /data-abrir-en-el-catalogo>\s*\{CC\.hecho\.abrirEnElCatalogo\}/);
  assert.match(PARECIDOS, /\{CC\.reintentar\}/);
});
