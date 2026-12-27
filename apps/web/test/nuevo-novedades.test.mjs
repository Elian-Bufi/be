/**
 * Novedades y quien recién empieza, en la versión nueva: cómo se juntan, adónde lleva cada una, qué cambia al marcarlas
 * (`app/nuevo/novedades/lectura.ts`) y que las personas de ejemplo no se confunden con las de verdad (`personas/de-ejemplo.ts`).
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

const N = await import('../src/app/nuevo/novedades/lectura.ts');
const E = await import('../src/app/nuevo/personas/de-ejemplo.ts');
const S = await import('../src/app/nuevo/semana/lectura.ts');
const D = await import('../../../packages/domain/dist/index.js');
const leer = (ruta) => readFileSync(new URL(`../src/app/nuevo/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const HOY = '2026-12-27';
const ZONA = 'America/Argentina/Buenos_Aires';
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [ANA, NATALIA] = [id(1), id(2)];
const quien = (i, nombre) => ({ identityId: i, displayName: nombre });
let cuantas = 100;
const novedad = (mas = {}) =>
  D.NovedadSchema.parse({
    newsId: id((cuantas += 1)),
    kind: 'COORDINATION_NOTE_RECEIVED',
    scope: 'NUTRICION',
    source: quien(NATALIA, 'Natalia Y.'),
    title: 'Nota de coordinación',
    body: 'Natalia Y. dejó una nota de coordinación sobre Ana R.',
    date: null,
    occurredAt: '2026-12-27T14:15:00.000Z',
    recordedAt: '2026-12-27T14:15:01.000Z',
    readAt: null,
    open: { view: 'ADVISEE', referenceId: ANA },
    ...mas,
  });
const NOMBRES = { delAsesorado: (a) => a.displayName, delProfesional: (a) => `Prof. ${a.displayName}` };
const ACOMPANAS = new Map([[ANA, 'Ana R.']]);
const deQuien = (n) => N.deQuien(n, ACOMPANAS, NOMBRES);
const lista = (items, mas = {}) => ({ items, siguiente: null, sinLeer: items.filter((n) => !n.readAt).length, ...mas });

test('cada una lleva adonde se la entiende', () => {
  const a = (kind, open, mas = {}) => N.adondeLleva(novedad({ kind, open, ...mas }));
  const ficha = { view: 'ADVISEE', referenceId: ANA };
  assert.deepEqual(a('COORDINATION_NOTE_RECEIVED', ficha), { href: `/nuevo/personas/ficha?id=${ANA}&contexto=equipo` });
  assert.deepEqual(a('FORM_PROPOSAL_REJECTED', ficha), { href: `/nuevo/personas/ficha?id=${ANA}&contexto=pedidos` });
  assert.deepEqual(a('RELATIONSHIP_REQUEST_ACCEPTED', ficha), { href: `/nuevo/personas/ficha?id=${ANA}` });
  assert.deepEqual(a('RELATIONSHIP_REQUEST_REJECTED', { view: 'PRO_HOME', referenceId: null }), { abre: 'lo-anterior' });
  assert.deepEqual(a('RELATIONSHIP_REQUEST_RECEIVED', { view: 'PRO_HOME', referenceId: null }), { href: '/account/relationships' });
  assert.deepEqual(a('PLAN_ACCESS_REQUESTED', { view: 'RELATIONSHIPS', referenceId: null }), { href: '/account/relationships' });
  assert.equal(a('ADMINISTRATIVE_DECISION', { view: 'NEWS', referenceId: null }), null);
  assert.equal(a('PLAN_ACTIVATED', { view: 'TRAINING', referenceId: null }), null);
});

test('ninguna vuelve a la versión anterior del espacio profesional', () => {
  for (const view of D.VISTAS_DE_NOVEDAD) for (const referenceId of [ANA, null]) assert.doesNotMatch(JSON.stringify(N.adondeLleva(novedad({ open: { view, referenceId } }))), /\/pro/, view);
});

test('se dice que se ve en la app solo lo que no tiene pantalla en la web', () => {
  assert.ok(N.seVeEnLaApp(novedad({ open: { view: 'TRAINING', referenceId: null } })));
  for (const view of ['ADVISEE', 'PRO_HOME', 'RELATIONSHIPS', 'NEWS']) assert.ok(!N.seVeEnLaApp(novedad({ open: { view, referenceId: null } })), view);
});

test('el punto del nombre no se suma al de la frase', () => {
  assert.equal(N.sinPuntoDeMas('Dejó una nota sobre Silvia D..'), 'Dejó una nota sobre Silvia D.');
  assert.equal(N.sinPuntoDeMas('Te escribió: «vemos...» Podés seguir.'), 'Te escribió: «vemos...» Podés seguir.');
});

test('van por día y, adentro, cada persona una sola vez', () => {
  const items = [
    novedad(),
    novedad({ kind: 'ADMINISTRATIVE_DECISION', source: null, open: { view: 'NEWS', referenceId: null }, occurredAt: '2026-12-27T13:00:00.000Z' }),
    novedad({ occurredAt: '2026-12-27T12:00:00.000Z' }),
    // A la una de la madrugada de Londres todavía es el día anterior en Buenos Aires.
    novedad({ occurredAt: '2026-12-27T01:00:00.000Z' }),
    novedad({ occurredAt: '2026-12-10T12:00:00.000Z' }),
  ];
  const dias = N.porDia(items, HOY, ZONA, deQuien);
  assert.deepEqual(dias.map((d) => d.titulo), ['Hoy', 'Ayer', 'jue\u00a010\u00a0dic']);
  assert.deepEqual(dias[0].personas.map((p) => [p.quien.nombre, p.novedades.length]), [['Ana R.', 2], ['BE', 1]]);
  assert.equal(dias.flatMap((d) => d.personas.flatMap((p) => p.novedades)).length, items.length);
});

test('es de la persona de la que habla; si no se la conoce, de quien la originó', () => {
  assert.equal(deQuien(novedad()).nombre, 'Ana R.');
  assert.equal(N.deQuien(novedad(), new Map(), NOMBRES).nombre, 'Prof. Natalia Y.');
  assert.equal(N.deQuien(novedad({ source: quien(ANA, 'Ana R.') }), new Map(), NOMBRES).nombre, 'Ana R.');
});

test('marcar cambia solo las elegidas; «todas» no llega a la que entró después', () => {
  const [nueva, vieja] = [novedad({ recordedAt: '2026-12-27T15:00:00.000Z' }), novedad({ recordedAt: '2026-12-27T10:00:00.000Z' })];
  const hay = lista([nueva, vieja]);
  const una = N.marcadas(hay, { ids: [vieja.newsId] }, '2026-12-27T16:00:00.000Z', 1);
  assert.deepEqual([una.sinLeer, una.items[0].readAt, una.items[1].readAt], [1, null, '2026-12-27T16:00:00.000Z']);
  assert.equal(N.hastaDonde([vieja, nueva]), nueva.recordedAt);
  assert.deepEqual(N.marcadas(hay, { hasta: vieja.recordedAt }, 'x', 1).items.map((n) => n.readAt), [null, 'x']);
  // La que ya estaba vista conserva cuándo se la vio.
  assert.equal(N.marcadas(una, { hasta: nueva.recordedAt }, 'x', 0).items[1].readAt, '2026-12-27T16:00:00.000Z');
});

test('al volver a leer no se pierden las que se habían traído, salvo que falten en el medio', () => {
  const [a, b, c, d, e] = Array.from({ length: 5 }, () => novedad());
  const antes = lista([b, c, d], { siguiente: 'mas-abajo' });
  const junto = N.alVolverALeer(antes, lista([a, b], { siguiente: 'primera', sinLeer: 4 }));
  assert.deepEqual([junto.items, junto.siguiente, junto.sinLeer], [[a, b, c, d], 'mas-abajo', 4]);
  assert.deepEqual(N.alVolverALeer(antes, lista([a, e], { siguiente: 'primera' })).items, [a, e]);
  assert.deepEqual(N.alVolverALeer(antes, lista([a])).items, [a]);
  assert.deepEqual(N.conOtraPagina(lista([a, b]), lista([b, c], { siguiente: 'x' })).items, [a, b, c]);
});

test('las personas de ejemplo dicen que lo son y ninguna es de verdad', () => {
  const personas = E.personasDeEjemplo(HOY, ZONA);
  assert.equal(personas.length, 3);
  for (const p of personas) {
    assert.ok(D.esDeEjemplo(p.identityId));
    assert.ok(p.nombre.includes('(ejemplo)'), p.nombre);
    assert.ok(p.areas.length > 0);
  }
  assert.ok(S.marcasDe(personas, HOY).length > 0 && S.paraEmpezar(personas).length > 0, 'el ejemplo de Tu semana tiene algo adentro');
});

test('sin nadie, las dos pantallas dicen por dónde empezar, y solo si se terminó de leer', () => {
  for (const [ruta, condicion] of [['semana/semana.tsx', /const sinNadie = !leyendo && Boolean\(leidos\?\.completos\) && personas\.length === 0;/], ['personas/personas.tsx', /personas\.length === 0 && leidos\?\.completos \? \(\s*<RecienEmpieza/]]) {
    assert.match(leer(ruta), /<RecienEmpieza /, ruta);
    assert.match(leer(ruta), condicion, ruta);
  }
  assert.match(leer('personas/recien-empieza.tsx'), /<VistaDeEjemplo /);
});
