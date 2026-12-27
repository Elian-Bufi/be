/**
 * Tu semana, en la versión nueva: qué va en cada día, qué hay para empezar y cómo se dice (`app/nuevo/semana/lectura.ts`), y lo que la
 * pantalla no puede perder. Las personas salen de las mismas lecturas que en Personas, comprobadas contra sus contratos.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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

const S = await import('../src/app/nuevo/semana/lectura.ts');
const P = await import('../src/app/nuevo/personas/lectura.ts');
const { armarElDirectorio } = await import('../src/app/pro/directorio.ts');
const { dondeSigue, lugarParaGuardar } = await import('../src/app/pro/cajon.ts');
const D = await import('../../../packages/domain/dist/index.js');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = readdirSync(new URL('../src/app/nuevo/semana/', import.meta.url)).filter((a) => /\.tsx?$/.test(a)).map((a) => ({ archivo: a, codigo: sinComentarios(leer(`app/nuevo/semana/${a}`)) }));
const codigoDe = (archivo) => PANTALLA.find((p) => p.archivo === archivo).codigo;

const HOY = '2026-12-25';
const ZONA = 'America/Argentina/Buenos_Aires';
const U = '\u00a0';
const PRO = 'f81ba43a-0957-40ef-9f22-2ea547cf11bb';
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [ANA, BRUNO, CARLA, DIEGO, ELSA] = [1, 2, 3, 4, 5].map(id);
const NOMBRE = { [ANA]: 'Ana R.', [BRUNO]: 'Bruno T.', [CARLA]: 'Carla M.', [DIEGO]: 'Diego S.', [ELSA]: 'Elsa V.' };
const quien = (i) => ({ identityId: i, displayName: NOMBRE[i] ?? 'Alguien N.' });
const FINALIDAD = { NUTRICION: 'ACOMPANAMIENTO_NUTRICIONAL', ENTRENAMIENTO: 'PLANIFICACION_DEL_ENTRENAMIENTO', ANTROPOMETRIA: 'EVALUACION_ANTROPOMETRICA' };
let n = 100;
const nuevoId = () => id((n += 1));
const vinculo = (i, code) =>
  D.VinculoSchema.parse({
    relationshipId: nuevoId(),
    version: 'v1',
    professional: { identityId: PRO, displayName: 'Quien mira' },
    advisee: quien(i),
    scope: { code, label: D.ETIQUETA_DE_ALCANCE[code] },
    purpose: FINALIDAD[code],
    relationshipState: 'ACEPTADO',
    consentState: 'ACTIVE',
    accessMode: 'CONTEXTUAL',
    pausedBy: null,
    acceptedAt: '2026-05-06T12:00:00.000Z',
  });
const VER = { REVIEW_OVERDUE: 'revisiones', REVIEW_DUE_SOON: 'revisiones', PLAN_DRAFT_PENDING: 'plan', NO_ACTIVE_PLAN: 'plan', FORM_REQUEST_OPEN: 'solicitudes', ANTHRO_DRAFT_PENDING: 'preparacion' };
const dias = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
const enCartera = (i, domain, kind, since) =>
  D.PendienteDeCarteraSchema.parse({
    advisee: quien(i),
    relationshipId: id(900),
    domain,
    kind,
    since,
    daysOverdue: kind === 'REVIEW_OVERDUE' ? dias(since, HOY) : null,
    daysUntil: kind === 'REVIEW_DUE_SOON' ? dias(HOY, since) : null,
    lastActivityAt: '2026-12-13T19:38:00.000Z',
    activityCount: 3,
    open: { view: VER[kind] },
  });
const REVISION = id(700);
const sinAplicar = (i, domain, pendingSince) =>
  D.ItemDeLaColaSchema.parse({ advisee: quien(i), relationshipId: id(900), domain, pendingSince, reason: { code: 'NEXT_ACTION_PENDING' }, agreedReviewDate: null, sourceReferences: [{ type: 'REVIEW', id: REVISION }, { type: 'PLAN_VERSION', id: id(701) }] });
const seguida = (i, domain, nextReviewDate, lastActivityAt = '2026-12-13T19:38:00.000Z') =>
  D.SeguimientoDeUnaPersonaSchema.parse({ advisee: quien(i), relationshipId: id(900), domain, lastActivityAt, nextReviewDate, activeVersionSince: domain === 'anthropometry' ? null : '2026-11-02T12:00:00.000Z' });

const VINCULOS = [vinculo(ANA, 'NUTRICION'), vinculo(ANA, 'ENTRENAMIENTO'), vinculo(BRUNO, 'NUTRICION'), vinculo(CARLA, 'NUTRICION'), vinculo(CARLA, 'ENTRENAMIENTO'), vinculo(DIEGO, 'ENTRENAMIENTO'), vinculo(DIEGO, 'ANTROPOMETRIA'), vinculo(ELSA, 'NUTRICION')];
const LO_PENDIENTE = {
  hoy: HOY,
  zona: ZONA,
  cartera: [
    enCartera(ANA, 'nutrition', 'REVIEW_OVERDUE', '2026-12-10'),
    enCartera(ANA, 'training', 'REVIEW_DUE_SOON', HOY),
    enCartera(BRUNO, 'nutrition', 'REVIEW_OVERDUE', '2026-12-24'),
    enCartera(CARLA, 'nutrition', 'REVIEW_DUE_SOON', '2026-12-29'),
    enCartera(CARLA, 'nutrition', 'PLAN_DRAFT_PENDING', '2026-12-14'),
    enCartera(CARLA, 'training', 'NO_ACTIVE_PLAN', null),
    enCartera(DIEGO, 'training', 'FORM_REQUEST_OPEN', '2026-12-11'),
    enCartera(DIEGO, 'anthropometry', 'ANTHRO_DRAFT_PENDING', '2026-12-20'),
  ],
  cola: [sinAplicar(CARLA, 'NUTRITION', '2026-12-14')],
  completo: true,
};
const SEGUIMIENTOS = {
  hoy: HOY,
  zona: ZONA,
  filas: [
    seguida(ANA, 'nutrition', '2026-12-10'),
    seguida(ANA, 'training', HOY),
    seguida(BRUNO, 'nutrition', '2026-12-24', null),
    seguida(CARLA, 'nutrition', '2026-12-29'),
    seguida(CARLA, 'training', null),
    seguida(DIEGO, 'training', '2027-01-12'),
    seguida(DIEGO, 'anthropometry', null),
    seguida(ELSA, 'nutrition', '2027-01-03'),
  ],
  completos: true,
  parcial: false,
};
const directorio = armarElDirectorio(VINCULOS, PRO, (a) => a.displayName);
const todas = (loPendiente = LO_PENDIENTE, seguimientos = SEGUIMIENTOS) => P.conAcceso(P.juntar(directorio, loPendiente, seguimientos));
const LAS = todas();
const MARCAS = S.marcasDe(LAS, HOY);
const corta = (m) => [NOMBRE[m.persona.identityId], m.area, m.dia, ...m.cosas.map((c) => c.que)].join(' ');

// ─── La línea ─────────────────────────────────────────────────────────────────────────────────

test('en la línea va cada cosa con día: las revisiones de los seguimientos, los borradores y las tomas; lo que espera a otra persona, no', () => {
  assert.deepEqual(MARCAS.map(corta), [
    'Ana R. nutricion 2026-12-10 vencida',
    'Carla M. nutricion 2026-12-14 sin-aplicar borrador',
    'Diego S. antropometria 2026-12-20 toma',
    'Bruno T. nutricion 2026-12-24 vencida',
    'Ana R. entrenamiento 2026-12-25 proxima',
    'Carla M. nutricion 2026-12-29 proxima',
    'Elsa V. nutricion 2027-01-03 proxima',
    'Diego S. entrenamiento 2027-01-12 proxima',
  ]);
});

test('dos cosas de la misma persona, el mismo día y en la misma área son una sola cara, y dice las dos', () => {
  const carla = MARCAS.find((m) => m.dia === '2026-12-14');
  assert.deepEqual(S.loQueDice(carla, HOY), [`Revisión de Nutrición: se hizo el 14${U}dic y falta aplicarla`, `Plan de Nutrición: en borrador desde el 14${U}dic`]);
  assert.equal(carla.cosas[0].revisionId, REVISION, 'y sabe qué revisión es');
});

test('sin lo pendiente quedan las revisiones; sin los seguimientos, las que dice la cartera', () => {
  assert.deepEqual(S.marcasDe(todas(null), HOY).map((m) => m.cosas[0].que), ['vencida', 'vencida', 'proxima', 'proxima', 'proxima', 'proxima']);
  assert.ok(!S.marcasDe(todas(LO_PENDIENTE, null), HOY).some((m) => m.dia > '2026-12-29'), 'las de más adelante solo las dicen los seguimientos');
});

test('el eje va de lo más viejo a los próximos siete días; lo muy viejo y lo que falta mucho tienen su punta', () => {
  const eje = S.ejeDe(MARCAS, HOY);
  assert.deepEqual(eje, { hoy: HOY, desde: '2026-12-13', hasta: '2027-01-01', antes: true, despues: true, columnas: 22 });
  assert.deepEqual(S.lasPuntas(eje).map((p) => p.punta), ['antes', 'despues']);
  const [entra, corto] = [S.ejeDe([{ dia: '2026-12-11' }], HOY), S.ejeDe([], HOY)];
  assert.deepEqual([entra.desde, entra.antes, entra.despues], ['2026-12-11', false, false], 'por dos días no se arma una punta');
  assert.deepEqual([corto.desde, corto.hasta, corto.columnas], ['2026-12-18', '2027-01-01', 15]);
});

test('hoy está siempre escrito, y ninguna fecha se pisa con una punta', () => {
  const eje = S.ejeDe(MARCAS, HOY);
  const fechas = S.fechasDelEje(eje);
  assert.deepEqual(fechas.map((f) => f.dia), ['2026-12-16', '2026-12-19', '2026-12-22', '2026-12-28', '2026-12-31']);
  const lugares = [...fechas, ...S.lasPuntas(eje), { en: S.lugarDe(eje, HOY) }].map((x) => x.en).sort((a, b) => a - b);
  for (const [i, en] of lugares.entries()) if (i > 0) assert.ok(en - lugares[i - 1] >= 200 / eje.columnas - 0.001, 'dos columnas de aire como mínimo');
});

test('cada columna junta lo de su día o su punta, y el nombre tiene el lugar que hay sin pisar al de al lado ni salirse', () => {
  const eje = S.ejeDe(MARCAS, HOY);
  const columnas = S.columnasDe(MARCAS, 'nutricion', eje);
  assert.deepEqual(columnas.map((c) => [c.punta, c.marcas.length, c.libre]), [
    ['antes', 1, 1],
    [null, 1, 2],
    [null, 1, 3],
    [null, 1, 3],
    ['despues', 1, 1],
  ]);
  assert.equal(S.columnasDe(MARCAS, 'entrenamiento', eje).at(-1).punta, 'despues');
  for (const c of columnas) {
    const mitad = (c.libre / 2 / eje.columnas) * 100;
    assert.ok(c.en - mitad >= -0.001 && c.en + mitad <= 100.001, 'no se sale de la línea');
  }
});

test('Antropometría tiene su renglón solo si hay algo adentro: no tiene revisiones', () => {
  assert.deepEqual(S.areasDeLaLinea(['nutricion', 'entrenamiento', 'antropometria'], MARCAS), ['nutricion', 'entrenamiento', 'antropometria']);
  assert.deepEqual(S.areasDeLaLinea(['nutricion', 'antropometria'], MARCAS.filter((m) => m.area !== 'antropometria')), ['nutricion']);
});

test('como lista: un renglón por cosa, en tramos, en el orden de los días', () => {
  const tramos = S.enTramos(MARCAS, HOY);
  assert.deepEqual(tramos.map((t) => [t.tramo, t.renglones.length]), [['pasaron', 5], ['hoy', 1], ['siete', 1], ['despues', 2]]);
  assert.deepEqual(tramos[0].renglones.map((r) => S.comoEsta(r.cosa)), ['Revisión, venció hace 15 días', 'Revisión hecha, sin aplicar', 'Plan en borrador', 'Toma en preparación', 'Revisión, venció ayer']);
  const claves = tramos.flatMap((t) => t.renglones.map((r) => r.clave));
  assert.equal(new Set(claves).size, claves.length);
  assert.equal(S.elDiaYSuNombre('2026-12-10', HOY), `jue${U}10${U}dic`);
  assert.equal(S.elDiaYSuNombre('2027-01-03', HOY), `dom${U}3${U}ene${U}2027`);
});

// ─── Lo que hay para hacer ────────────────────────────────────────────────────────────────────

test('para empezar va lo que te toca, primero lo más atrasado; lo que está por la mitad y lo que espera a otra persona van aparte', () => {
  const cosas = S.paraEmpezar(LAS);
  assert.deepEqual(cosas.map((c) => `${c.persona.nombre} ${c.cosa.que}`), ['Ana R. vencida', 'Carla M. sin-aplicar', 'Bruno T. vencida', 'Ana R. proxima', 'Carla M. sin-plan']);
  assert.deepEqual(S.aMedioHacer(LAS).map((c) => c.cosa.que), ['borrador', 'toma']);
  const enTodos = [...cosas, ...S.aMedioHacer(LAS)].length + S.loQueEspera(LAS, null, null, { hoy: HOY, zona: ZONA }, () => '').length;
  assert.equal(enTodos, LAS.flatMap((p) => p.pendientes).length, 'cada pendiente está en un solo lugar, y ninguno se pierde');
});

test('por persona: todo lo de cada una junto, y las personas por lo primero que tienen', () => {
  const personas = S.porPersona(S.paraEmpezar(LAS));
  assert.deepEqual(personas.map((p) => [p.persona.nombre, p.cosas.map((c) => c.cosa.que)]), [['Ana R.', ['vencida', 'proxima']], ['Carla M.', ['sin-aplicar', 'sin-plan']], ['Bruno T.', ['vencida']]]);
});

test('cada cosa se dice en dos renglones, con su día y el último registro de esa área', () => {
  const dichas = S.paraEmpezar(LAS).map((c) => S.comoSeDice(c, HOY));
  assert.deepEqual(dichas, [
    { que: 'La revisión venció hace 15 días', mas: `jueves 10${U}dic · último registro, 13${U}dic` },
    { que: 'Revisión hecha, falta aplicarla', mas: `lunes 14${U}dic · último registro, 13${U}dic` },
    { que: 'La revisión venció ayer', mas: `jueves 24${U}dic · sin registros todavía` },
    { que: 'La revisión es hoy', mas: `último registro, 13${U}dic` },
    { que: 'No tiene un plan activo', mas: `último registro, 13${U}dic` },
  ]);
  assert.deepEqual(S.aMedioHacer(LAS).map((c) => S.deMedioHacer(c, HOY)), [`borrador del 14${U}dic; todavía no lo ve`, `toma en preparación del 20${U}dic`]);
});

test('la clave de cada cosa sirve para guardar dónde se quedó: solo identificadores, con la forma que acepta el cajón', () => {
  const claves = S.paraEmpezar(LAS).map((c) => c.clave);
  assert.equal(claves[1], `SIN_APLICAR|nutrition|${CARLA}`);
  const lugar = lugarParaGuardar(claves, 1, [claves[0]], 1);
  assert.ok(lugar, 'se puede guardar');
  assert.equal(dondeSigue(lugar, claves.filter((c) => c !== claves[1])), 1, 'al volver sigue con la que venía después');
});

// ─── Lo que espera una respuesta ──────────────────────────────────────────────────────────────

const pedido = (i, createdAt, mas = {}) =>
  D.SolicitudDeVinculoSchema.parse({ relationshipRequestId: nuevoId(), version: 'v1', professional: { identityId: PRO, displayName: 'Quien mira' }, advisee: quien(i), scope: { code: 'NUTRICION', label: 'Nutrición' }, purpose: FINALIDAD.NUTRICION, state: 'PENDIENTE', initiatedBy: 'PROFESSIONAL', createdAt, expiresAt: null, ...mas });
const invitacion = (code, expiresAt, groupId = null, state = 'PENDING') => ({ invitationId: nuevoId(), scope: { code, label: D.ETIQUETA_DE_ALCANCE[code] }, purpose: FINALIDAD[code], state, createdAt: '2026-12-20T12:00:00.000Z', expiresAt, groupId, skippedAt: null, skipReason: null });
const nombreDe = (a) => a.displayName;
const CUANDO = { hoy: HOY, zona: ZONA };

test('lo que espera: los formularios y los pedidos por lo que hace que esperan, y las invitaciones en un renglón', () => {
  const grupo = id(800);
  const mandaste = { completo: true, solicitudes: [pedido(id(50), '2026-12-09T15:00:00.000Z')], invitaciones: [invitacion('NUTRICION', '2026-12-28T12:00:00.000Z', grupo), invitacion('ENTRENAMIENTO', '2026-12-28T12:00:00.000Z', grupo), invitacion('NUTRICION', '2026-12-30T12:00:00.000Z')] };
  const esperan = S.loQueEspera(LAS, mandaste, null, CUANDO, nombreDe);
  assert.deepEqual(esperan.map((e) => [e.que, e.quien, e.como]), [
    ['solicitud', 'Alguien N.', `vínculo de Nutrición, pedido el 9${U}dic`],
    ['formulario', 'Diego S.', `formulario de Entrenamiento, pedido el 11${U}dic`],
    ['invitaciones', 'Dos invitaciones', `la primera vence el 28${U}dic`],
  ]);
  assert.match(esperan[1].href, /^\/nuevo\/personas\/ficha\?id=.+&contexto=pedidos$/);
  assert.deepEqual(S.loQueEspera(P.enElArea(LAS, 'nutricion'), { ...mandaste, invitaciones: mandaste.invitaciones.slice(1) }, 'nutricion', CUANDO, nombreDe).map((e) => e.quien), ['Alguien N.', 'Una invitación'], 'con un área elegida, solo lo de esa');
  assert.deepEqual(S.loQueEspera(LAS, { completo: true, solicitudes: [], invitaciones: [invitacion('NUTRICION', '2026-12-28T12:00:00.000Z', null, 'USED')] }, null, CUANDO, nombreDe).map((e) => e.que), ['formulario'], 'una usada ya no espera');
});

test('de los pedidos, solo los que mandaste vos', () => {
  const recibido = pedido(ANA, '2026-12-09T15:00:00.000Z', { initiatedBy: 'ADVISEE' });
  const deOtro = pedido(PRO, '2026-12-09T15:00:00.000Z', { professional: { identityId: id(60), displayName: 'Otra' } });
  const tuyo = pedido(ANA, '2026-12-09T15:00:00.000Z');
  assert.deepEqual(S.lasQueMandaste([recibido, deOtro, tuyo], PRO), [tuyo]);
});

// ─── La frase ─────────────────────────────────────────────────────────────────────────────────

const frase = (personas, { area = null, completo = true, lasProximas = true, marcas = S.marcasDe(personas, HOY) } = {}) => {
  const f = S.laFrase(S.paraEmpezar(personas), marcas, area, { hoy: HOY, completo, lasProximas });
  return `${f.antes}${f.fuerte ? `[${f.fuerte}]` : ''}${f.despues}`;
};
const con = (cartera, cola = [], seguimientos = SEGUIMIENTOS) => todas({ ...LO_PENDIENTE, cartera, cola }, seguimientos);

test('la frase de arriba dice cuántas revisiones hay y lo que ya venció', () => {
  assert.equal(frase(LAS), 'Tenés 3 revisiones por hacer y 1 por aplicar. [Dos ya vencieron]; la más atrasada, hace 15 días.');
  assert.equal(frase(P.enElArea(LAS, 'entrenamiento'), { area: 'entrenamiento' }), 'Tenés 1 revisión de Entrenamiento por hacer. Ninguna venció.');
  assert.equal(frase(LAS, { completo: false }).startsWith('Tenés al menos 3 revisiones'), true, 'si no se leyó todo');
  assert.equal(frase(con([enCartera(BRUNO, 'nutrition', 'REVIEW_OVERDUE', '2026-12-24')])), 'Tenés 1 revisión por hacer. [Una ya venció], ayer.');
  assert.equal(frase(con([enCartera(ANA, 'nutrition', 'REVIEW_OVERDUE', '2026-12-10'), enCartera(BRUNO, 'nutrition', 'REVIEW_OVERDUE', '2026-12-24')])), 'Tenés 2 revisiones por hacer. [Todas ya vencieron]; la más atrasada, hace 15 días.');
  assert.equal(frase(con([], [sinAplicar(CARLA, 'NUTRITION', '2026-12-14')])), 'Tenés 1 revisión por aplicar.');
});

test('«nada pendiente» se dice solo si se terminó de leer, y dice cuándo es la que viene', () => {
  const lejos = { ...SEGUIMIENTOS, filas: [seguida(ELSA, 'nutrition', '2027-01-03')] };
  assert.equal(frase(con([], [], lejos)), `Nada pendiente con lo registrado. La próxima es el 3${U}ene${U}2027.`);
  assert.equal(frase(con([], [], lejos), { completo: false }), 'No se terminó de leer lo pendiente.');
  assert.equal(frase(con([enCartera(CARLA, 'training', 'NO_ACTIVE_PLAN', null)], [], lejos)), `No hay revisiones por hacer esta semana. La próxima es el 3${U}ene${U}2027.`);
});

test('ninguna frase califica a nadie ni usa las palabras que BE no usa', () => {
  const textos = [frase(LAS), ...S.paraEmpezar(LAS).flatMap((c) => Object.values(S.comoSeDice(c, HOY))), ...MARCAS.flatMap((m) => S.loQueDice(m, HOY)), ...PANTALLA.map((p) => p.codigo.replace(/\w+Asesorad\w+/g, ''))];
  for (const t of textos) assert.doesNotMatch(t, /asesorad[oa]|cumplimiento|adherencia|\briesgo|\balerta|\bracha|ranking|puntaje|inactiv|abandon|semáforo|récord/i);
});

// ─── La dirección y la pantalla ───────────────────────────────────────────────────────────────

test('lo que se mira va en la dirección, y lo que no se reconoce se ignora', () => {
  const de = (href) => S.leerFiltros(new URL(href, 'https://be.test').searchParams);
  const limpio = { ver: 'linea', area: null };
  assert.equal(S.hrefDeLaSemana(limpio), '/nuevo/semana');
  for (const f of [limpio, { ver: 'lista', area: 'nutricion' }]) assert.deepEqual(de(S.hrefDeLaSemana(f, { parametro: 'persona', valor: ANA })), f);
  assert.equal(S.hrefDeLaSemana({ ver: 'lista', area: 'nutricion' }, { parametro: 'persona', valor: ANA }), `/nuevo/semana?ver=lista&area=nutricion&persona=${ANA}`);
  assert.deepEqual(de('/nuevo/semana?ver=otra&area=x'), limpio);
});

test('la semana es la primera pantalla: el comienzo lleva a ella, y la barra también', () => {
  assert.match(leer('app/nuevo/al-comienzo.tsx'), /router\.replace\('\/nuevo\/semana'\)/);
  assert.match(leer('app/nuevo/marco/secciones.ts'), /\{ href: '\/nuevo\/semana', texto: 'Tu semana', icono: 'calendario' \}/);
});

test('se lee lo mismo que en Personas, se vuelve a leer al volver a la pestaña, y cada falla se dice con su «Reintentar»', () => {
  const pantalla = codigoDe('semana.tsx');
  for (const lectura of ['useLosVinculos', 'useLoPendienteDeTodas', 'useLosSeguimientos', 'useLoQueMandaste']) assert.match(pantalla, new RegExp(`${lectura}\\(token`), lectura);
  assert.match(pantalla, /useAlVolver\(actualizar\)/);
  for (const fuente of ['vinculos', 'pendiente', 'seguimientos', 'mandado']) assert.match(pantalla, new RegExp(`${fuente}\\.lectura\\.tipo === 'falla'[^]{0,200}reintentar=\\{${fuente}\\.releer\\}`), fuente);
});

test('se queda en la versión nueva: los pedidos y las invitaciones se ven en su cajón', () => {
  for (const { archivo, codigo } of PANTALLA) assert.doesNotMatch(codigo, /SE_ABRE_EN_LA_ANTERIOR|enLaAnterior/, archivo);
  assert.match(codigoDe('al-costado.tsx'), /e\.href !== null \?[^]{0,400}abrir\(\{ que: 'esperan' \}\)/);
  for (const { archivo, codigo } of PANTALLA) assert.doesNotMatch(codigo, /['`]\/pro\//, archivo);
});

test('que no hay nada se afirma solo si se terminó de leer', () => {
  assert.equal(S.nadaEnLaLinea(true), 'Nada en estos días, ni una próxima revisión acordada.');
  assert.match(S.nadaEnLaLinea(false), /falta una parte/);
  assert.equal(S.nadaEnElArea(true), 'Nada en estos días.');
  assert.doesNotMatch(S.nadaEnElArea(false), /en estos días/);
  // Cortada (`completos: false`) o fallida (`seguidas` en null), las dos dan falso.
  assert.match(codigoDe('semana.tsx'), /const seLeyoTodo = completo && Boolean\(seguidas\?\.completos\);/);
});

test('cuál es la próxima se dice solo si se terminaron de leer las próximas', () => {
  const marcas = MARCAS.filter((m) => m.dia >= HOY && m.cosas.some((c) => c.que === 'proxima'));
  assert.ok(marcas.length > 0);
  assert.match(S.laFrase([], marcas, null, { hoy: HOY, completo: true, lasProximas: true }).antes, /La próxima es/);
  assert.doesNotMatch(S.laFrase([], marcas, null, { hoy: HOY, completo: true, lasProximas: false }).antes, /La próxima es/);
});
