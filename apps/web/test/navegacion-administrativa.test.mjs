/**
 * La navegación de la consola de Administración (Dirección, 30/11: Elián no encontraba «Recuperar el acceso», tapado en
 * el menú «Cuenta» y solo con el segundo factor vigente) · sin React, leyendo el código y probando lo que no dibuja:
 *  - TEST-ADM-NAV-01: la navegación lista todas las secciones de la consola, agrupadas, siempre a la vista con la sesión,
 *    con la actual marcada (`aria-current`); el menú de la cuenta ya no las repite;
 *  - TEST-ADM-NAV-02: sin el segundo factor vigente no se abre ninguna (no son enlaces), la barra dice qué hacer con el
 *    enlace al paso, y el inicio no pide nada;
 *  - TEST-ADM-NAV-03: lo pendiente del inicio nunca dice 0 si la lectura falló: «No se pudo leer» y «Reintentar»;
 *  - TEST-ADM-NAV-04: «Incorporar un profesional» desde la barra abre el formulario de la lista.
 *
 * Mutaciones verificadas: abrir las secciones con cualquier estado del segundo factor (`seccionesAbiertas`), devolver la
 * cuenta parcial cuando falla la segunda página (`contarDeAPaginas`) y sacar una pantalla de los grupos ponen en rojo su
 * prueba.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const S = await import('../src/app/admin/secciones.ts');
const L = await import('../src/app/admin/lo-pendiente.ts');
const NAV = leer('app/admin/navegacion-administrativa.tsx');
const ENCABEZADO = leer('app/admin/encabezado-administrativo.tsx');
const MENU = leer('app/admin/menu-administrativo.tsx');
const PENDIENTE = leer('app/admin/lo-pendiente-en-pantalla.tsx');
const INICIO = leer('app/admin/page.tsx');
const ACCESO = leer('app/admin/acceso.tsx');
const PUERTA = leer('app/admin/puerta.tsx');
const INCORPORAR = leer('app/admin/incorporar.tsx');
const INCIDENCIAS = leer('app/admin/incidents/incidencias.tsx');
const PROPUESTAS = leer('app/admin/recipes/propuestas-al-recetario.tsx');

/** Las pantallas de la consola: cada carpeta de `app/admin` con su `page.tsx`, como ruta. */
const PANTALLAS = [
  '/admin',
  ...readdirSync(new URL('../src/app/admin/', import.meta.url), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(new URL(`../src/app/admin/${e.name}/page.tsx`, import.meta.url)))
    .map((e) => `/admin/${e.name}`),
];

test('TEST-ADM-NAV-01 · la navegación lista todas las secciones, agrupadas y a la vista, con la actual marcada', () => {
  const grupos = S.gruposDeAdministracion(false);
  assert.deepEqual(
    grupos.map((g) => g.titulo),
    ['Personas y acceso', 'Profesionales', 'Catálogo de BE', 'Tu acceso'],
  );
  const porGrupo = Object.fromEntries(grupos.map((g) => [g.clave, g.secciones.map((s) => s.href)]));
  assert.deepEqual(porGrupo, {
    personas: ['/admin/access', '/admin/rights', '/admin/incidents'],
    profesionales: ['/admin', '/admin#pedidos-para-ser-profesional', '/admin#incorporar'],
    catalogo: ['/admin/foods', '/admin/recipes', '/admin/training-templates', '/admin/exercises'],
    acceso: ['/admin/security'],
  });
  // Ninguna pantalla queda sin camino: cada una es una sección o parte de una (la ficha es de «Profesionales»).
  assert.ok(PANTALLAS.length >= 9, `se recorren las pantallas (${PANTALLAS.join(', ')})`);
  const caminos = grupos.flatMap((g) => g.secciones.flatMap((s) => [s.href.split('#')[0], ...(s.tambien ?? [])]));
  for (const p of PANTALLAS) assert.ok(caminos.includes(p), `${p} tiene su lugar en la navegación`);
  // Cada sección tiene nombre, nota e ícono; los nombres salen de cada pantalla cuando los tiene.
  for (const s of grupos.flatMap((g) => g.secciones)) assert.ok(s.texto.trim() && s.nota.trim() && s.icono, s.clave);
  const nombre = (clave) => grupos.flatMap((g) => g.secciones).find((s) => s.clave === clave)?.texto;
  assert.equal(nombre('incidencias'), D.COPY_INCIDENCIAS.administracion.titulo);
  assert.equal(nombre('alimentos'), D.COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION.menu);
  assert.equal(nombre('recetario'), D.COPY_RECETARIO.recetarioDeBe);
  assert.equal(nombre('plantillas'), D.COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION.menu);
  assert.equal(nombre('ejercicios'), D.COPY_EJERCICIOS_EN_ADMINISTRACION.menu);
  assert.equal(nombre('incorporar'), D.COPY_ADMINISTRACION.incorporacion.abrir);
  assert.equal(nombre('pedidos-profesionales'), D.COPY_PEDIDOS_PARA_SER_PROFESIONAL.titulo);
  assert.equal(nombre('seguridad'), D.COPY_ADMINISTRACION.consola.seguridad);
  // Restablecer el segundo factor de un profesional sigue la misma regla que /admin/access (DL-177): hoy no se ofrece.
  assert.equal(D.SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO, false);
  assert.deepEqual(
    S.gruposDeAdministracion(true)[0].secciones.map((s) => s.texto),
    ['Recuperar el acceso', D.COPY_RESTABLECER_SEGUNDO_FACTOR.titulo, 'Pedidos de derechos', 'Incidencias'],
  );
  assert.match(NAV, /const GRUPOS = gruposDeAdministracion\(SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO\);/);
  assert.match(leer('app/admin/access/page.tsx'), /\{SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO \? <RestablecerSegundoFactor \/> : null\}/);

  // La sección actual: su pantalla es `page`; la ficha de un profesional, `location` de «Profesionales».
  assert.deepEqual(S.seccionActual(grupos, '/admin'), { clave: 'profesionales', grupo: 'profesionales', como: 'page' });
  assert.deepEqual(S.seccionActual(grupos, '/admin/professional'), { clave: 'profesionales', grupo: 'profesionales', como: 'location' });
  assert.deepEqual(S.seccionActual(grupos, '/admin/access/'), { clave: 'recuperar', grupo: 'personas', como: 'page' });
  assert.deepEqual(S.seccionActual(grupos, '/admin/security'), { clave: 'seguridad', grupo: 'acceso', como: 'page' });
  assert.equal(S.seccionActual(grupos, '/pro'), null);
  assert.equal((NAV.match(/aria-current=\{como\}/g) ?? []).length, 2, 'el enlace directo y las opciones de los grupos');
  assert.match(NAV, /aria-current=\{actual\?\.grupo === g\.clave \? 'true' : undefined\}/, 'el grupo de la sección actual');

  // Siempre a la vista con la sesión abierta (no solo con el segundo factor), con la clase de la barra del website.
  assert.match(ENCABEZADO, /<NavegacionAdministrativa \/>\n\s*<MenuAdministrativo \/>\n\s*<AvisoDeSeccionesCerradas \/>/);
  assert.doesNotMatch(ENCABEZADO, /vigente \?/);
  assert.match(NAV, /if \(!sesion\) return null;/);
  assert.match(NAV, /className="navegacion navegacion-administrativa"/);
  // Con el teclado: los grupos son botones que dicen si están abiertos; Escape cierra y devuelve el foco al botón.
  assert.match(NAV, /aria-expanded=\{estaAbierto\}\n\s*aria-controls=\{panel\}/);
  assert.match(NAV, /if \(e\.key !== 'Escape'\) return;\n\s*botones\.current\.get\(abierto\)\?\.focus\(\);/);
  // En angosto, un solo botón, «Secciones», con todos los grupos.
  assert.match(NAV, /aria-expanded=\{abierto === 'todo'\}/);
  const estilos = leer('app/globals.css');
  assert.match(estilos, /@media \(max-width: 69\.99rem\) \{\n\s*\.navegacion-administrativa__grupos \{\n\s*display: none !important;/);

  // El menú de la cuenta queda con quién es, Seguridad, la apariencia y «Cerrar sesión»: sin las secciones.
  assert.doesNotMatch(MENU, /\/admin\/(access|rights|incidents|foods|recipes|training-templates)/);
  assert.match(MENU, /<Link href="\/admin\/security" className="menu-de-cuenta__opcion">/);
  assert.match(MENU, /<legend>Apariencia<\/legend>/);
  assert.match(MENU, /COPY_ADMINISTRACION\.sesion\.cerrar/);
});

test('TEST-ADM-NAV-02 · sin el segundo factor vigente no se abre ninguna sección, y la barra dice qué hacer', () => {
  assert.equal(S.seccionesAbiertas('VERIFIED'), true);
  for (const estado of ['REQUIRED', 'ENROLLMENT_REQUIRED', 'NOT_REQUIRED', null, undefined]) assert.equal(S.seccionesAbiertas(estado), false, String(estado));
  assert.match(NAV, /const abiertas = seccionesAbiertas\(sesion\.segundoFactor\.state\);/);
  // Cada enlace de la navegación está en la rama `abiertas`; la otra es un texto con `aria-disabled`, sin dirección.
  const enlaces = [...NAV.matchAll(/<Link\b/g)];
  assert.equal(enlaces.length, 2);
  for (const m of enlaces) assert.match(NAV.slice(Math.max(0, m.index - 60), m.index), /\{abiertas \? \(\s*$/, 'un enlace solo con las secciones abiertas');
  assert.equal((NAV.match(/aria-disabled="true"/g) ?? []).length, 2);
  for (const m of NAV.matchAll(/<span [^>]*aria-disabled="true">/g)) assert.doesNotMatch(m[0], /href/);
  assert.match(NAV, /N\.seAbreConElSegundoFactor/);
  // El aviso, con el enlace al paso que la puerta muestra en el contenido (el código, la configuración o los códigos).
  assert.equal(S.COPY_NAVEGACION_ADMINISTRATIVA.cerrada, 'Las secciones se abren cuando completás el segundo factor.');
  assert.match(NAV, /if \(!sesion \|\| seccionesAbiertas\(sesion\.segundoFactor\.state\)\) return null;/);
  assert.match(NAV, /href=\{`#\$\{ID_DEL_PASO_DEL_ACCESO\}`\}/);
  assert.equal((ACCESO.match(/id=\{(incorporacion \? )?ID_DEL_PASO_DEL_ACCESO/g) ?? []).length, 3, 'el código, la configuración y los códigos por guardar');
  // La puerta sigue igual: ningún dato antes del segundo factor.
  assert.match(PUERTA, /if \(sesion\.segundoFactor\.state === 'ENROLLMENT_REQUIRED'\) return <ConfiguracionDelAutenticador modo="incorporacion" \/>;/);
  assert.match(PUERTA, /if \(sesion\.segundoFactor\.state === 'REQUIRED'\) return <PasoDelSegundoFactor \/>;/);
  // El inicio no pide nada sin el segundo factor: ni se dibuja, ni lee.
  assert.match(INICIO, /<PuertaAdministrativa>\n\s*<LoPendiente \/>\n\s*<ListaDeProfesionales \/>/);
  assert.match(PENDIENTE, /if \(!sesion \|\| !seccionesAbiertas\(sesion\.segundoFactor\.state\)\) return null;/);
  assert.match(PENDIENTE, /const token = sesion && seccionesAbiertas\(sesion\.segundoFactor\.state\) \? sesion\.token : null;/);
  assert.match(PENDIENTE, /useEffect\(\(\) => \{\n\s*if \(!token\) return;/);
});

test('TEST-ADM-NAV-03 · lo pendiente del inicio: una lectura que falla dice «No se pudo leer», nunca 0', async () => {
  const pagina = (n, siguiente) => ({ ok: true, datos: { data: Array.from({ length: n }, (_, i) => ({ i })), page: { limit: 50, nextCursor: siguiente, hasMore: siguiente !== null } } });
  const falla = { ok: false, tipo: 'RED' };
  // Una sola página.
  assert.deepEqual(await L.contarDeAPaginas(async () => pagina(3, null)), { tipo: 'lista', n: 3, completa: true });
  assert.deepEqual(await L.contarDeAPaginas(async () => pagina(0, null)), { tipo: 'lista', n: 0, completa: true });
  // Varias, con el cursor de la anterior.
  const cursores = [];
  const tres = await L.contarDeAPaginas(async (c) => {
    cursores.push(c);
    return cursores.length < 3 ? pagina(50, `c${cursores.length}`) : pagina(7, null);
  });
  assert.deepEqual(tres, { tipo: 'lista', n: 107, completa: true });
  assert.deepEqual(cursores, [undefined, 'c1', 'c2']);
  // Más de lo que se lee: lo leído, y que hay más.
  const muchas = await L.contarDeAPaginas(async () => pagina(50, 'otra'));
  assert.deepEqual(muchas, { tipo: 'lista', n: 200, completa: false });
  assert.equal(L.cifraDeLoPendiente(muchas), '200+');
  // Una falla, en la primera o en la segunda página: falla, nunca la cuenta parcial.
  assert.equal((await L.contarDeAPaginas(async () => falla)).tipo, 'falla');
  let n = 0;
  const aMedias = await L.contarDeAPaginas(async () => (++n === 1 ? pagina(50, 'c1') : falla));
  assert.equal(aMedias.tipo, 'falla');
  assert.equal(aMedias.respuesta, falla, 'con la respuesta, para que la consola vea si la sesión se cerró');
  // La cifra: nunca 0 sin lectura.
  assert.equal(L.cifraDeLoPendiente({ tipo: 'falla' }), '—');
  assert.equal(L.cifraDeLoPendiente({ tipo: 'cargando' }), '—');
  assert.equal(L.cifraDeLoPendiente({ tipo: 'lista', n: 0, completa: true }), '0');
  assert.equal(L.cifraDeLoPendiente({ tipo: 'lista', n: 1234, completa: true }), D.numero(1234));
  // La tarjeta: con la falla, el texto y «Reintentar» en lugar de la cifra; la sesión que se cerró la atiende la consola.
  assert.equal(L.COPY_LO_PENDIENTE.noSePudo, 'No se pudo leer');
  assert.equal(L.COPY_LO_PENDIENTE.reintentar, 'Reintentar');
  assert.match(PENDIENTE, /\{cuenta\.tipo === 'falla' \? \(\n\s*<p id=\{cifra\} className="tarjeta-pendiente__falla">[\s\S]*?\{P\.noSePudo\}[\s\S]*?\) : \(\n\s*<p id=\{cifra\} className="tarjeta-pendiente__cifra cifra">\n\s*\{cifraDeLoPendiente\(cuenta\)\}/);
  assert.match(PENDIENTE, /if \(revisar\(r\.respuesta\)\) return;\n\s*setCuenta\(\{ tipo: 'falla' \}\);/);
  assert.match(PENDIENTE, /onClick=\{\(\) => setVuelta\(\(n\) => n \+ 1\)\}>\n\s*<Icono nombre="actualizar" tamano=\{18\} \/>\n\s*\{P\.reintentar\}/);
  // Las seis, cada una con su sección y el mismo filtro que su pantalla abre por omisión (DL-210 sumó los pedidos para ser
  // profesional, que son todos los que esperan).
  assert.deepEqual(
    L.PENDIENTES_DEL_INICIO.map((p) => [p.clave, p.seccion]),
    [
      ['pedidos', 'pedidos'],
      ['incidencias', 'incidencias'],
      ['profesionales', 'profesionales'],
      ['pedidos-profesionales', 'pedidos-profesionales'],
      ['alimentos', 'alimentos'],
      ['recetario', 'recetario'],
    ],
  );
  assert.equal(L.PENDIENTES_DEL_INICIO.find((p) => p.clave === 'pedidos-profesionales')?.nombre, 'Pedidos para ser profesional');
  assert.match(PENDIENTE, /pedidosParaSerProfesional\(token, \{ limit: DE_A/);
  assert.match(PENDIENTE, /pedidosDeDerechos\(token, \{ state: 'RECEIVED', limit: DE_A/);
  assert.match(PENDIENTE, /incidencias\(token, \{ states: \['OPEN', 'IN_PROGRESS'\], limit: DE_A/);
  assert.match(INCIDENCIAS, /f === 'PENDIENTES' \? \['OPEN', 'IN_PROGRESS'\]/, 'las pendientes de la pantalla de incidencias');
  assert.match(PENDIENTE, /alimentosParaRevisar\(token, \{ state: 'PENDING', limit: DE_A/);
  assert.match(PENDIENTE, /propuestasAlRecetario\(token, \{ state: 'PENDING', limit: DE_A/);
  assert.match(PROPUESTAS, /useState<EstadoDePropuesta>\('PENDING'\)/, 'la pantalla de propuestas abre con las que esperan');
  assert.match(PENDIENTE, /consultarProfesionales\(token, \{ situation: 'PENDING_REVIEW', limit: 1 \}\)[\s\S]*?n: r\.datos\.totals\.matching/);
});

test('TEST-ADM-NAV-04 · «Incorporar un profesional» desde la barra abre el formulario de la lista y lleva el foco a su título', () => {
  assert.equal(S.ID_DE_INCORPORAR, 'incorporar');
  assert.match(NAV, /if \(s\.clave === 'incorporar'\) pedirIncorporar\(\);/);
  assert.match(INCORPORAR, /if \(tomarElPedidoDeIncorporar\(\)\) abrir\(\);\n\s*return alPedirIncorporar\(abrir\);/);
  assert.match(INCORPORAR, /<section id=\{ID_DE_INCORPORAR\} className="panel incorporar-profesional"/);
  assert.match(INCORPORAR, /<h2 id=\{`\$\{id\}-titulo`\} ref=\{titulo\} tabIndex=\{-1\}>/);
  assert.match(INCORPORAR, /titulo\.current\?\.focus\(\{ preventScroll: true \}\);/);
});

test('DL-222 · «Cuentas por área» en el inicio de Profesionales: la definición a la vista, las tres áreas y solo cuentas', () => {
  const cuentas = leer('app/admin/cuentas-por-area.tsx');
  assert.match(leer('app/admin/lista.tsx'), /<CuentasPorArea \/>/);
  assert.match(cuentas, /apiAdministrativa\.cuentasPorArea\(token\)/);
  assert.match(cuentas, /<p className="nota">\{C\.definicion\}<\/p>/);
  // Un área que no vino no es un cero.
  assert.match(cuentas, /\{fila \? numero\(fila\.people, 0\) : '—'\}/);
  const C = D.COPY_ADMINISTRACION.cuentasPorArea;
  assert.match(C.definicion, /vínculo activo/);
  assert.match(C.definicion, /habilitación vigente/);
  assert.equal(C.sinRepetir(1, 2), 'Sin repetir, en al menos un área: 1 persona y 2 profesionales.');
  assert.deepEqual(D.terminosProhibidosDeAdministracionEn(Object.values(C).filter((x) => typeof x === 'string').join(' ')), []);
});