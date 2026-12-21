/**
 * DL-243 (capa 2, el website; ratificada por Dirección el 2026-12-18) · «Invitar a una persona» a varias áreas a la vez,
 * con un solo enlace, QR y código. TEST-INVG-060 (las casillas y Antropometría acompañada) y TEST-INVG-061 («Tus
 * invitaciones» por grupo, anular un área y anular el grupo) y TEST-INVG-062 (las pendientes primero, todas, y «Ver
 * más» para las demás, pedido de la revisión de PCE). Las reglas puras del grupo las prueba el dominio
 * (`grupos-de-invitaciones.test.ts`, TEST-INVG-001 a 006); acá, lo del website.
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

const G = await import('../src/app/pro/invitaciones-por-grupo.ts');
const D = await import('@be/domain');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const INVITAR = sinComentarios(leer('app/pro/invitar-persona.tsx'));
const ESTILOS = leer('app/globals.css');

const ETIQUETA = { NUTRICION: 'Nutrición', ENTRENAMIENTO: 'Entrenamiento', ANTROPOMETRIA: 'Antropometría' };
const VENCE = '2026-12-25T15:00:00.000Z';
const inv = (invitationId, code, state, groupId, extra = {}) => ({
  invitationId,
  scope: { code, label: ETIQUETA[code] },
  purpose: 'Seguimiento',
  state,
  createdAt: '2026-12-18T15:00:00.000Z',
  expiresAt: VENCE,
  usedAt: null,
  revokedAt: null,
  relationshipRequestId: null,
  groupId,
  skippedAt: null,
  skipReason: null,
  ...extra,
});
const marcadasDe = (casillas) => casillas.filter((c) => c.marcada).map((c) => c.area);

test('TEST-INVG-060 · las áreas en casillas, todas marcadas de entrada, con lo que dice API-INV-07', () => {
  // El desplegable de un área se fue: casillas con su rótulo, una por área de API-INV-07.
  assert.doesNotMatch(INVITAR, /<select\b/);
  assert.match(INVITAR, /api\.areasParaInvitar\(token\)/);
  assert.match(INVITAR, /<fieldset[\s\S]*?<legend>\{COPY_INVITACION\.areas\}<\/legend>/);
  assert.match(INVITAR, /<label key=\{c\.area\} className=\{`casilla-de-metrica[^`]*`\}>\s*<input\s+type="checkbox"/);
  // Al abrir, todas marcadas (las de API-INV-07, no las tres del catálogo).
  assert.match(INVITAR, /setMarcadas\(disponibles\);/);
  assert.doesNotMatch(INVITAR, /ALCANCES\.map/);
  const todas = D.areasMarcadasAlInvitar(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
  assert.deepEqual(marcadasDe(todas), ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
  assert.deepEqual(marcadasDe(D.areasMarcadasAlInvitar(['NUTRICION'])), ['NUTRICION']);
  // Lo que se envía es lo marcado: siempre un grupo (API-INV-06), también de un área; nunca API-INV-01.
  assert.match(INVITAR, /const elegidas = casillas\.filter\(\(c\) => c\.marcada\)\.map\(\(c\) => c\.area\);/);
  assert.match(INVITAR, /api\.crearGrupoDeInvitaciones\(token, elegidas, intento\.actual\(\)\)/);
  assert.doesNotMatch(INVITAR, /api\.crearInvitacion\(/);
  // Sin nada marcado, el aviso va junto a las casillas y marcar un área lo corrige.
  assert.match(INVITAR, /if \(elegidas\.length === 0\) \{\n\s*setErrorDeArea\(COPY_INVITACION\.marcarUnArea\);/);
  assert.match(INVITAR, /className="campo__error" role="status"/);
});

test('TEST-INVG-060 · Antropometría viene marcada, se puede desmarcar y se apaga, con su explicación, sin Nutrición ni Entrenamiento', () => {
  const disponibles = ['NUTRICION', 'ANTROPOMETRIA'];
  // Marcada de entrada y se puede desmarcar.
  const deEntrada = D.areasMarcadasAlInvitar(disponibles);
  assert.deepEqual(deEntrada.find((c) => c.area === 'ANTROPOMETRIA'), { area: 'ANTROPOMETRIA', marcada: true, habilitada: true });
  assert.deepEqual(marcadasDe(D.areasMarcadasAlInvitar(disponibles, ['NUTRICION'])), ['NUTRICION']);
  // Sin Nutrición ni Entrenamiento: desmarcada y apagada.
  assert.deepEqual(D.areasMarcadasAlInvitar(disponibles, ['ANTROPOMETRIA']).find((c) => c.area === 'ANTROPOMETRIA'), { area: 'ANTROPOMETRIA', marcada: false, habilitada: false });
  // Al volver a marcar Nutrición, vuelve como estaba.
  assert.deepEqual(marcadasDe(D.areasMarcadasAlInvitar(disponibles, ['ANTROPOMETRIA', 'NUTRICION'])), ['NUTRICION', 'ANTROPOMETRIA']);
  // La casilla apagada lo dice: el texto, en un renglón vivo que está siempre (no corre los botones), y la casilla lo cita.
  assert.match(INVITAR, /disabled=\{!c\.habilitada \|\| creando\}/);
  assert.match(INVITAR, /aria-describedby=\{c\.area === 'ANTROPOMETRIA' && !c\.habilitada \? `\$\{id\}-antropometria` : undefined\}/);
  assert.match(INVITAR, /<p id=\{`\$\{id\}-antropometria`\} className="campo__ayuda" aria-live="polite" data-antropometria-acompaniada>\s*\{antropometriaApagada \? COPY_INVITACION\.antropometriaAcompaniada : null\}/);
  assert.equal(D.COPY_INVITACION.antropometriaAcompaniada, 'Antropometría va con Nutrición o Entrenamiento.');
  // El foco se ve en cada casilla (la de BE y su caja).
  assert.match(ESTILOS, /input\[type='checkbox'\]\.casilla-de-be:focus-visible \{\n\s*outline: 3px solid var\(--foco\);/);
  assert.match(ESTILOS, /\.casilla-de-metrica:has\(input:focus-visible\) \{\n\s*outline: 3px solid var\(--foco\);/);
});

test('TEST-INVG-060 · habilitado solo en Antropometría no invita: la web le dice que habilite Nutrición o Entrenamiento', () => {
  assert.equal(D.puedeInvitarConEstasAreas(['ANTROPOMETRIA']), false);
  assert.equal(D.puedeInvitarConEstasAreas([]), false);
  assert.equal(D.puedeInvitarConEstasAreas(['ENTRENAMIENTO', 'ANTROPOMETRIA']), true);
  assert.match(INVITAR, /const puedeInvitar = areas\.tipo === 'listo' && puedeInvitarConEstasAreas\(disponibles\);/);
  assert.match(INVITAR, /disponibles\.length === 0 \? COPY_INVITACION\.sinAreasParaInvitar : COPY_INVITACION\.soloAntropometria/);
  // Sin poder invitar, no hay casillas ni «Crear invitación» (sí «Volver» y el camino con el identificador).
  assert.match(INVITAR, /\{areas\.tipo === 'listo' && puedeInvitar \? \(\n\s*<fieldset/);
  assert.match(INVITAR, /\{puedeInvitar \? \(\n\s*<button type="submit"/);
  assert.match(D.COPY_INVITACION.soloAntropometria, /habilitá Nutrición o Entrenamiento/);
});

test('TEST-INVG-060 · un solo enlace, QR y código por grupo, y el mensaje para compartir nombra las áreas', () => {
  assert.match(INVITAR, /enlaceDeInvitacion\(window\.location\.origin, r\.datos\.data\.token\)/);
  assert.equal((INVITAR.match(/<CodigoQr /g) ?? []).length, 1);
  assert.match(INVITAR, /const areasCreadas = creada \? creada\.invitations\.map\(\(i\) => i\.scope\.label\) : \[\];/);
  assert.match(INVITAR, /COPY_INVITACION\.mensajeDeVariasAreas\(areasCreadas, creada\.enlace, creada\.code, vence\)/);
  assert.doesNotMatch(INVITAR, /COPY_INVITACION\.mensaje\(/);
  const mensaje = D.COPY_INVITACION.mensajeDeVariasAreas(['Nutrición', 'Entrenamiento', 'Antropometría'], 'https://be.example/invitacion#t=x', 'ABCD-EFGH', '25 de diciembre');
  assert.match(mensaje, /seguimiento de Nutrición, Entrenamiento y Antropometría en BE/);
  assert.equal(D.areasEnUnaFrase(['Nutrición', 'Antropometría']), 'Nutrición y Antropometría');
});

test('TEST-INVG-061 · «Tus invitaciones», un renglón por grupo con el estado de cada área', () => {
  const lista = [
    inv('a1', 'ANTROPOMETRIA', 'PENDING', 'g1'),
    inv('a2', 'NUTRICION', 'PENDING', 'g1'),
    inv('s1', 'ENTRENAMIENTO', 'USED', null),
    inv('b1', 'NUTRICION', 'USED', 'g2'),
    inv('b2', 'ENTRENAMIENTO', 'SKIPPED', 'g2', { skippedAt: VENCE, skipReason: 'VINCULO_VIGENTE' }),
  ];
  const renglones = G.agruparInvitaciones(lista);
  assert.deepEqual(
    renglones.map((r) => (r.tipo === 'grupo' ? [r.groupId, r.estado, r.invitaciones.map((i) => i.scope.code)] : ['suelta', r.invitacion.invitationId])),
    [
      ['g1', 'PENDING', ['NUTRICION', 'ANTROPOMETRIA']],
      ['suelta', 's1'],
      ['g2', 'USED', ['NUTRICION', 'ENTRENAMIENTO']],
    ],
  );
  // El estado del grupo sale de sus áreas.
  assert.equal(G.estadoDelGrupoEnLaLista([{ state: 'REVOKED' }, { state: 'PENDING' }]), 'PENDING');
  assert.equal(G.estadoDelGrupoEnLaLista([{ state: 'SKIPPED' }, { state: 'USED' }]), 'USED');
  assert.equal(G.estadoDelGrupoEnLaLista([{ state: 'REVOKED' }, { state: 'EXPIRED' }]), 'EXPIRED');
  assert.equal(G.estadoDelGrupoEnLaLista([{ state: 'REVOKED' }, { state: 'REVOKED' }]), 'REVOKED');
  // La pantalla: la frase de las áreas del grupo, cada área con su estado y la salteada con su motivo (solo el profesional).
  assert.match(INVITAR, /const renglones = lista\.tipo === 'listo' \? agruparInvitaciones\(lista\.items\) : \[\];/);
  assert.match(INVITAR, /areasEnUnaFrase\(delGrupo\.map\(\(i\) => i\.scope\.label\)\)/);
  assert.match(INVITAR, /\{i\.scope\.label\} · \{COPY_INVITACION\.estado\[i\.state\]\}/);
  assert.match(INVITAR, /i\.state === 'SKIPPED' && i\.skipReason \? ` · \$\{COPY_INVITACION\.motivoDelSalteo\[i\.skipReason\]\}` : ''/);
  assert.equal(D.COPY_INVITACION.estado.SKIPPED, 'Salteada');
});

test('TEST-INVG-061 · anular el grupo entero (INV-10) o un área sola (INV-03), con aviso antes de llevarse el grupo', () => {
  const grupo = [inv('n', 'NUTRICION', 'PENDING', 'g'), inv('e', 'ENTRENAMIENTO', 'PENDING', 'g'), inv('a', 'ANTROPOMETRIA', 'PENDING', 'g')];
  // Un área sola, solo si quedan otras pendientes.
  assert.equal(G.sePuedeAnularSoloEstaArea(grupo, 'n'), true);
  assert.equal(G.sePuedeAnularSoloEstaArea([grupo[0]], 'n'), false);
  assert.equal(G.sePuedeAnularSoloEstaArea([grupo[0], { ...grupo[1], state: 'REVOKED' }], 'n'), false);
  // Con Nutrición y Entrenamiento pendientes, anular una no se lleva nada; anular la última de las dos, sí.
  assert.equal(G.anularLaAreaAnulaElGrupo(grupo, 'n'), false);
  assert.equal(G.anularLaAreaAnulaElGrupo([grupo[0], { ...grupo[1], state: 'REVOKED' }, grupo[2]], 'n'), true);
  assert.equal(G.anularLaAreaAnulaElGrupo(grupo, 'a'), false);
  // Las llamadas: el grupo por API-INV-10, el área por API-INV-03, cada una con su clave.
  assert.match(INVITAR, /api\.anularGrupoDeInvitaciones\(token, groupId, `web-anular-grupo-\$\{groupId\}`\)/);
  assert.match(INVITAR, /api\.anularInvitacion\(token, invitacion\.invitationId, `web-anular-\$\{invitacion\.invitationId\}`\)/);
  // La confirmación: el texto de COPY_INVITACION, el foco en «No, dejarla» y «Sí, anular» al lado.
  assert.match(INVITAR, /if \(seLlevaElGrupo && !confirmado\) \{\n\s*setConfirmando\(invitacion\.invitationId\);/);
  assert.match(INVITAR, /\{COPY_INVITACION\.anularLaUltimaArea\}/);
  assert.match(INVITAR, /if \(confirmando\) document\.getElementById\(`\$\{id\}-no-anular`\)\?\.focus\(\);/);
  assert.match(INVITAR, /\{COPY_INVITACION\.anularSoloEstaArea\}/);
  // Lo que queda dicho después: el grupo entero, o el área sola (el enlace sigue para las demás).
  assert.match(INVITAR, /seLlevaElGrupo \? COPY_INVITACION\.anulada : COPY_INVITACION\.areaAnulada\(invitacion\.scope\.label\)/);
  assert.match(D.COPY_INVITACION.areaAnulada('Antropometría'), /^Anulaste Antropometría\. El enlace y el código siguen sirviendo/);
});

/**
 * Una API-INV-02 de mentira, con su orden (la más nueva primero), el filtro de estado y el cursor: anota cada pedido.
 */
function apiDeMentira(todas) {
  const pedidos = [];
  const consultar = async (filtro) => {
    pedidos.push(filtro);
    const filtradas = filtro.state ? todas.filter((i) => i.state === filtro.state) : todas;
    const desde = filtro.cursor ? Number(filtro.cursor) : 0;
    const limite = Number(filtro.limit);
    const data = filtradas.slice(desde, desde + limite);
    const hasMore = desde + limite < filtradas.length;
    return { ok: true, datos: { data, page: { limit: limite, nextCursor: hasMore ? String(desde + limite) : null, hasMore } } };
  };
  return { consultar, pedidos };
}

test('TEST-INVG-062 · las pendientes se leen todas primero: las anuladas, usadas y vencidas no las dejan afuera', async () => {
  // 40 viejas que ya no esperan nada, más nuevas que la pendiente (un grupo de dos áreas, una anulada) y una suelta pendiente al fondo.
  const viejas = Array.from({ length: 40 }, (_, n) => inv(`v${n}`, 'NUTRICION', ['REVOKED', 'USED', 'EXPIRED'][n % 3], null));
  const todas = [...viejas, inv('p1', 'NUTRICION', 'PENDING', 'gp'), inv('p2', 'ANTROPOMETRIA', 'REVOKED', 'gp'), inv('p3', 'ENTRENAMIENTO', 'PENDING', null)];
  const { consultar, pedidos } = apiDeMentira(todas);
  const leida = await G.leerInvitaciones(consultar);
  assert.equal(leida.ok, true);
  // Primero, las pendientes (state=PENDING); después, las demás sin filtro, hasta completar 30.
  assert.deepEqual(pedidos[0], { state: 'PENDING', limit: '50' });
  assert.equal(pedidos[1].state, undefined);
  const ids = leida.items.map((i) => i.invitationId);
  assert.deepEqual(ids.slice(0, 2), ['p1', 'p3']);
  assert.equal(new Set(ids).size, ids.length, 'ninguna repetida');
  assert.ok(ids.length >= G.CUANTAS_SE_MUESTRAN);
  // Lo pendiente, arriba: el grupo con su área pendiente y la suelta pendiente, antes que lo demás.
  const renglones = G.agruparInvitaciones(leida.items);
  assert.deepEqual(renglones.slice(0, 2).map((r) => (r.tipo === 'grupo' ? r.groupId : r.invitacion.invitationId)), ['gp', 'p3']);
  assert.ok(renglones.slice(2).every((r) => (r.tipo === 'grupo' ? r.estado : r.invitacion.state) !== 'PENDING'));
  // Quedan más: «Ver más» sigue con las demás, sin repetir, hasta que no haya más.
  assert.ok(leida.siguiente);
  const mas = await G.leerMasInvitaciones(consultar, leida.items, leida.siguiente);
  assert.equal(mas.ok, true);
  assert.equal(mas.siguiente, null);
  const todasLasIds = mas.items.map((i) => i.invitationId);
  assert.equal(new Set(todasLasIds).size, todas.length);
  assert.equal(todasLasIds.length, todas.length);
  // El área anulada del grupo pendiente se junta con él aunque haya llegado después.
  const gp = G.agruparInvitaciones(mas.items).find((r) => r.tipo === 'grupo' && r.groupId === 'gp');
  assert.deepEqual(gp.invitaciones.map((i) => i.invitationId), ['p1', 'p2']);
  assert.equal(gp.estado, 'PENDING');
});

test('TEST-INVG-062 · las pendientes se paginan hasta el tope; con 30 o más, las demás esperan a «Ver más» desde el principio', async () => {
  const pendientes = Array.from({ length: 120 }, (_, n) => inv(`p${n}`, 'NUTRICION', 'PENDING', null));
  const todas = [...pendientes, inv('u1', 'NUTRICION', 'USED', null)];
  const { consultar, pedidos } = apiDeMentira(todas);
  const leida = await G.leerInvitaciones(consultar);
  assert.equal(leida.items.length, 120);
  assert.deepEqual(pedidos.map((p) => [p.state, p.cursor]), [['PENDING', undefined], ['PENDING', '50'], ['PENDING', '100']]);
  assert.deepEqual(leida.siguiente, {});
  const mas = await G.leerMasInvitaciones(consultar, leida.items, leida.siguiente);
  assert.deepEqual(mas.items.slice(120).map((i) => i.invitationId), ['u1']);
  assert.equal(mas.siguiente, null);
  // El tope: más de 200 pendientes no se leen de una vez.
  const muchas = apiDeMentira(Array.from({ length: 260 }, (_, n) => inv(`m${n}`, 'NUTRICION', 'PENDING', null)));
  assert.equal((await G.leerInvitaciones(muchas.consultar)).items.length, G.TOPE_DE_PENDIENTES);
  // Una falla de la API llega tal cual, para que la pantalla vea si se perdió la sesión.
  const falla = { ok: false, tipo: 'RED' };
  assert.equal(await G.leerInvitaciones(async () => falla), falla);
});

test('TEST-INVG-062 · la pantalla lee así y muestra «Ver más» mientras queden', () => {
  assert.match(INVITAR, /leerInvitaciones\(\(filtro\) => api\.consultarInvitaciones\(token, filtro\)\)/);
  assert.match(INVITAR, /leerMasInvitaciones\(\(filtro\) => api\.consultarInvitaciones\(token, filtro\), items, siguiente\)/);
  assert.match(INVITAR, /\{lista\.tipo === 'listo' && lista\.siguiente \? \(\n\s*<div className="invitar__ver-mas">\n\s*<button type="button" className="boton boton--secundario"/);
  assert.match(INVITAR, /lista\.mas === 'cargando' \? COPY_INVITACION\.cargandoMas : COPY_INVITACION\.verMas/);
  assert.equal(D.COPY_INVITACION.verMas, 'Ver más');
});

test('DL-243 · reglas de la pantalla: acciones como botones, avisos vivos y los textos de BE', () => {
  // Toda acción es un botón primario o secundario: ni texto con forma de enlace ni botones discretos.
  assert.doesNotMatch(INVITAR, /boton--discreto|boton--enlace/);
  for (const [, clases] of INVITAR.matchAll(/<button[^>]*?className="([^"]+)"/g)) assert.match(clases, /\bboton\b.*\bboton--(primario|secundario)\b/, clases);
  // El aviso de lo anulado se anuncia (Aviso «info» es role="status").
  assert.match(INVITAR, /<Aviso tipo="info">\s*<p>\{aviso\}<\/p>/);
  // Sin colores sueltos en los estilos nuevos.
  const nuevos = ESTILOS.slice(ESTILOS.indexOf('.invitar__renglon {'), ESTILOS.indexOf('/* ─── Notas de coordinación'));
  assert.doesNotMatch(nuevos, /#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i);
  // Los textos nuevos, sin las palabras que BE no usa.
  const textos = JSON.stringify(D.COPY_INVITACION) + D.COPY_INVITACION.areaAnulada('Nutrición');
  for (const prohibida of [/cumplimiento/i, /adherencia/i, /volumen/i, /ubica, no califica/i]) assert.doesNotMatch(textos, prohibida);
});
