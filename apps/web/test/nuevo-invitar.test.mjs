/**
 * Invitar a alguien, pedir un vínculo y lo que se mandó, en la versión nueva: qué se marca, cómo se dice cada invitación y qué quiere
 * decir cada respuesta (`app/nuevo/invitar/lectura.ts`), y lo que las ventanas no pueden perder.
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

const I = await import('../src/app/nuevo/invitar/lectura.ts');
const D = await import('../../../packages/domain/dist/index.js');
const codigoDe = (ruta) =>
  readFileSync(new URL(`../src/app/nuevo/${ruta}`, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const FINALIDAD = { NUTRICION: 'ACOMPANAMIENTO_NUTRICIONAL', ENTRENAMIENTO: 'PLANIFICACION_DEL_ENTRENAMIENTO', ANTROPOMETRIA: 'EVALUACION_ANTROPOMETRICA' };
const alcance = (code) => ({ code, label: D.ETIQUETA_DE_ALCANCE[code] });
let n = 0;
/** Un área de una invitación, comprobada contra su contrato. */
const parte = (code, state = 'PENDING', { grupo = null, vence = '2027-01-03T17:30:00.000Z', pedido = null, motivo = null } = {}) =>
  D.InvitacionEnLaListaSchema.parse({
    invitationId: id((n += 1)),
    scope: alcance(code),
    purpose: FINALIDAD[code],
    state,
    createdAt: '2026-12-27T17:30:00.000Z',
    expiresAt: vence,
    usedAt: state === 'USED' ? '2026-12-28T12:00:00.000Z' : null,
    revokedAt: state === 'REVOKED' ? '2026-12-28T12:00:00.000Z' : null,
    relationshipRequestId: pedido,
    groupId: grupo,
    skippedAt: state === 'SKIPPED' ? '2026-12-28T12:00:00.000Z' : null,
    skipReason: motivo,
  });
const TODAS = ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'];

test('vienen marcadas las que hay, y sin Nutrición ni Entrenamiento se va Antropometría con ellas', () => {
  assert.deepEqual(I.lasMarcadas(TODAS, TODAS), TODAS);
  const sinNutricion = I.alTocarUna(TODAS, TODAS, 'NUTRICION');
  assert.deepEqual(sinNutricion, ['ENTRENAMIENTO', 'ANTROPOMETRIA']);
  assert.deepEqual(I.alTocarUna(TODAS, sinNutricion, 'ENTRENAMIENTO'), []);
  assert.deepEqual(I.alTocarUna(TODAS, [], 'ANTROPOMETRIA'), []);
  assert.deepEqual(I.alTocarUna(TODAS, ['ENTRENAMIENTO'], 'NUTRICION'), ['NUTRICION', 'ENTRENAMIENTO']);
});

test('si la cuenta no puede invitar, se dice por qué', () => {
  assert.equal(I.porQueNoInvita(TODAS), null);
  assert.equal(I.porQueNoInvita([]), D.COPY_INVITACION.sinAreasParaInvitar);
  assert.equal(I.porQueNoInvita(['ANTROPOMETRIA']), D.COPY_INVITACION.soloAntropometria);
  for (const a of TODAS) assert.ok(I.QUE_COMPARTE[a]);
});

test('una invitación de varias áreas es un renglón solo, y primero va la que vence antes', () => {
  const G = id(500);
  const items = [parte('NUTRICION', 'PENDING', { grupo: G }), parte('ENTRENAMIENTO', 'PENDING', { grupo: G }), parte('NUTRICION', 'PENDING', { vence: '2026-12-29T12:00:00.000Z' }), parte('ENTRENAMIENTO', 'EXPIRED')];
  const esperan = I.lasQueEsperan(items);
  assert.deepEqual(esperan.map(I.deQueEs), ['Nutrición', 'Nutrición y Entrenamiento']);
  assert.deepEqual(esperan.map((i) => i.groupId), [null, G]);
  assert.deepEqual(I.lasQueYaPasaron(items).map(I.deQueEs), ['Entrenamiento']);
});

test('de una con un área sacada, quedan las otras: «Mandar otra» pide esas y no más', () => {
  const G = id(501);
  const [una] = I.lasQueEsperan([parte('NUTRICION', 'PENDING', { grupo: G }), parte('ENTRENAMIENTO', 'REVOKED', { grupo: G }), parte('ANTROPOMETRIA', 'PENDING', { grupo: G })]);
  assert.equal(I.deQueEs(una), 'Nutrición y Antropometría');
  assert.deepEqual(I.susAreas(una), ['NUTRICION', 'ANTROPOMETRIA']);
});

test('cuándo vence se dice con el día y la hora de acá', () => {
  assert.equal(I.elDiaYLaHora('2027-01-03T17:30:00.000Z'), 'el 3 de enero a las 14:30');
  assert.equal(I.elDia('2027-01-04T02:00:00.000Z'), '3 de enero');
});

test('en qué terminó cada una: quién la usó, si se venció o si se anuló, y qué área no entró', () => {
  const PEDIDO = id(700);
  const G = id(502);
  const solicitud = D.SolicitudDeVinculoSchema.parse({
    relationshipRequestId: PEDIDO,
    version: 'v1',
    professional: { identityId: id(1), displayName: 'Quien mira' },
    advisee: { identityId: id(2), displayName: 'Ana R.' },
    scope: alcance('NUTRICION'),
    purpose: FINALIDAD.NUTRICION,
    state: 'ACEPTADA',
    initiatedBy: 'PROFESSIONAL',
    createdAt: '2026-12-28T12:00:00.000Z',
    expiresAt: null,
  });
  const [usada] = I.lasQueYaPasaron([parte('NUTRICION', 'USED', { grupo: G, pedido: PEDIDO }), parte('ENTRENAMIENTO', 'SKIPPED', { grupo: G, motivo: Object.keys(D.COPY_INVITACION.motivoDelSalteo)[0] })]);
  const nombre = (a) => a.displayName;
  assert.equal(I.enQueTermino(usada, [solicitud], nombre), 'La usó Ana R.');
  // Con la lista de pedidos cortada, no se inventa quién.
  assert.equal(I.enQueTermino(usada, [], nombre), 'Ya la usaron');
  assert.equal(I.loQueNoEntro(usada).length, 1);
  assert.match(I.loQueNoEntro(usada)[0], /^Entrenamiento no entró: ./);
  const [vencida] = I.lasQueYaPasaron([parte('NUTRICION', 'EXPIRED')]);
  assert.equal(I.enQueTermino(vencida, [], nombre), 'Venció el 3 de enero a las 14:30, sin usarse');
  const [anulada] = I.lasQueYaPasaron([parte('NUTRICION', 'REVOKED')]);
  assert.match(I.enQueTermino(anulada, [], nombre), /^La anulaste/);
});

test('el código se limpia al pegarlo, y lo que no lo es se dice antes de mandarlo', () => {
  const PROPIO = id(9);
  assert.equal(I.elCodigo(`  ${id(3).toUpperCase()}\n`), id(3).toLowerCase());
  assert.equal(I.elCodigo(id(3)).length, I.LARGO_DEL_CODIGO);
  assert.equal(I.queTieneDeMalo(` ${id(3)} `, PROPIO), null);
  assert.match(I.queTieneDeMalo('', PROPIO), /Falta/);
  assert.match(I.queTieneDeMalo('ABCD-EFGH', PROPIO), /No parece un código de vínculo/);
  assert.match(I.queTieneDeMalo(PROPIO, PROPIO), /Ese es tu código/);
});

test('de un pedido que no salió no se dice si ese código es de alguien', () => {
  const api = (status, codigo) => I.comoQuedo({ ok: false, tipo: 'API', status, codigo, mensaje: 'no importa' });
  assert.deepEqual(api(404, 'RESOURCE_NOT_AVAILABLE'), api(422, 'VALIDATION_FAILED'));
  assert.deepEqual(api(404, 'RESOURCE_NOT_AVAILABLE'), api(403, 'ACTION_FORBIDDEN'));
  assert.doesNotMatch(api(404, 'RESOURCE_NOT_AVAILABLE').dice, /no existe|nadie|identificador/i);
  // El mismo código sale si dos cambios se cruzan: solo quedó si se miró y el vínculo está.
  assert.equal(api(409, 'RESOURCE_CONFLICT').quedo, false);
  assert.doesNotMatch(api(409, 'RESOURCE_CONFLICT').dice, /vínculo/);
  assert.equal(I.comoQuedo({ ok: false, tipo: 'API', status: 409, codigo: 'RESOURCE_CONFLICT', mensaje: '' }, true).quedo, true);
  assert.deepEqual([api(503, 'SERVICE_UNAVAILABLE').quedo, api(503, 'SERVICE_UNAVAILABLE').enDuda], [false, false]);
  assert.equal(I.comoQuedo({ ok: false, tipo: 'SIN_CONEXION' }).enDuda, true);
  assert.match(I.comoQuedo({ ok: true, datos: { data: { relationshipRequestId: id(4), deduplicated: true } } }).dice, /Ya se lo habías pedido/);
  assert.equal(I.comoQuedo({ ok: true, datos: { data: { relationshipRequestId: id(4) } } }).dice, 'Pedido enviado.');
});

// ─── Las ventanas ─────────────────────────────────────────────────────────────────────────────

test('el enlace y el código no se guardan en ningún lado: ni en el navegador ni en la dirección', () => {
  for (const ruta of ['invitar/invitar.tsx', 'invitar/pedir.tsx', 'invitar/esperan.tsx', 'invitar/anterior.tsx', 'datos/invitaciones.ts', 'marco/abrir.tsx', 'marco/ventanas.tsx']) assert.doesNotMatch(codigoDe(ruta), /localStorage|sessionStorage|console\.|useSearchParams|router\./, ruta);
});

test('al mandar otra, primero queda la nueva y recién entonces se anula la anterior', () => {
  const datos = codigoDe('datos/invitaciones.ts');
  const crear = datos.indexOf('api.crearGrupoDeInvitaciones(');
  const noSalio = datos.indexOf('if (!r.ok) {', crear);
  const anular = datos.indexOf('enLugarDe ? await anularLa(', crear);
  assert.ok(crear > 0 && noSalio > crear && anular > noSalio);
});

test('anular pregunta en el lugar, y lo que BE no deja hacer no está dibujado', () => {
  const cajon = codigoDe('invitar/esperan.tsx');
  assert.match(cajon, /COPY_INVITACION\.siAnular/);
  assert.match(cajon, /COPY_INVITACION\.noAnular/);
  // Un pedido de vínculo lo contesta la persona: el profesional no lo acepta ni lo anula.
  assert.doesNotMatch(`${cajon}${codigoDe('invitar/anterior.tsx')}`, /aceptarSolicitud|rechazarSolicitud/);
});

test('se abre desde Tu semana y desde Personas, sin pasar por la versión anterior', () => {
  for (const ruta of ['semana/semana.tsx', 'personas/personas.tsx']) assert.match(codigoDe(ruta), /<InvitarAAlguien \/>/, ruta);
  assert.doesNotMatch(codigoDe('marco/invitar.tsx'), /\/pro\/|Enlace/);
});
