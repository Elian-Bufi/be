/**
 * Personas, en la versión nueva: qué se sabe de cada una y cómo se dice (`app/nuevo/personas/lectura.ts`), y lo que la pantalla no
 * puede perder. La muestra tiene la forma de las lecturas reales: se comprueba contra sus contratos.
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

const L = await import('../src/app/nuevo/personas/lectura.ts');
const { armarElDirectorio } = await import('../src/app/pro/directorio.ts');
const { enlaceParaElegirElContacto, enlaceParaEscribirle } = await import('../src/lib/recordatorio-por-whatsapp.ts');
const D = await import('../../../packages/domain/dist/index.js');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = readdirSync(new URL('../src/app/nuevo/personas/', import.meta.url)).filter((a) => /\.tsx?$/.test(a)).map((a) => ({ archivo: a, codigo: sinComentarios(leer(`app/nuevo/personas/${a}`)) }));
const codigoDe = (archivo) => PANTALLA.find((p) => p.archivo === archivo).codigo;

// ─── Una muestra chica, con la forma que devuelve la API ──────────────────────────────────────

const HOY = '2026-12-25';
const ZONA = 'America/Argentina/Buenos_Aires';
const U = '\u00a0';
const PRO = 'f81ba43a-0957-40ef-9f22-2ea547cf11bb';
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [ANA, BRUNO, CARLA, DIEGO, ELSA, OTRA_ANA, FEDE] = [1, 2, 3, 4, 5, 6, 7].map(id);
const NOMBRE = { [ANA]: 'Ana R.', [BRUNO]: 'Bruno T.', [CARLA]: 'Carla M.', [DIEGO]: 'Diego S.', [ELSA]: 'Elsa V.', [OTRA_ANA]: 'Ana R.', [FEDE]: 'Persona · 000000' };
const quien = (i) => ({ identityId: i, displayName: NOMBRE[i] });
const FINALIDAD = { NUTRICION: 'ACOMPANAMIENTO_NUTRICIONAL', ENTRENAMIENTO: 'PLANIFICACION_DEL_ENTRENAMIENTO', ANTROPOMETRIA: 'EVALUACION_ANTROPOMETRICA' };
let n = 100;
const vinculo = (i, code, mas = {}) => {
  n += 1;
  const v = {
    relationshipId: id(n),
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
    ...mas,
  };
  return D.VinculoSchema.parse(v);
};
const VER = { REVIEW_OVERDUE: 'revisiones', REVIEW_DUE_SOON: 'revisiones', REVIEW_UNDATED: 'revisiones', PLAN_DRAFT_PENDING: 'plan', NO_ACTIVE_PLAN: 'plan', FORM_REQUEST_OPEN: 'solicitudes', ANTHRO_DRAFT_PENDING: 'preparacion' };
const dias = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
const enCartera = (i, domain, kind, since, lastActivityAt = null) =>
  D.PendienteDeCarteraSchema.parse({
    advisee: quien(i),
    relationshipId: id(900),
    domain,
    kind,
    since,
    daysOverdue: kind === 'REVIEW_OVERDUE' ? dias(since, HOY) : null,
    daysUntil: kind === 'REVIEW_DUE_SOON' ? dias(HOY, since) : null,
    lastActivityAt,
    activityCount: lastActivityAt ? 3 : 0,
    open: { view: VER[kind] },
  });
const REVISION = id(700);
const enCola = (i, domain, code, pendingSince) =>
  D.ItemDeLaColaSchema.parse({ advisee: quien(i), relationshipId: id(900), domain, pendingSince, reason: { code }, agreedReviewDate: null, sourceReferences: [...(code === 'NEXT_ACTION_PENDING' ? [{ type: 'REVIEW', id: REVISION }] : []), { type: 'PLAN_VERSION', id: id(701) }] });

const VINCULOS = [
  vinculo(ANA, 'NUTRICION'),
  vinculo(ANA, 'ENTRENAMIENTO', { acceptedAt: '2025-11-14T12:00:00.000Z' }),
  vinculo(ANA, 'ANTROPOMETRIA', { relationshipState: 'PAUSADO', accessMode: 'BLOCKED', pausedBy: 'ADVISEE' }),
  vinculo(BRUNO, 'NUTRICION'),
  vinculo(CARLA, 'NUTRICION'),
  vinculo(CARLA, 'ENTRENAMIENTO'),
  vinculo(DIEGO, 'ENTRENAMIENTO'),
  vinculo(ELSA, 'NUTRICION'),
  vinculo(OTRA_ANA, 'ANTROPOMETRIA'),
  vinculo(FEDE, 'ENTRENAMIENTO', { relationshipState: 'FINALIZADO', accessMode: 'BLOCKED' }),
];
const LO_PENDIENTE = {
  hoy: HOY,
  zona: ZONA,
  cartera: [
    enCartera(ANA, 'nutrition', 'REVIEW_OVERDUE', '2026-12-10', '2026-12-13T19:38:00.000Z'),
    enCartera(ANA, 'training', 'REVIEW_DUE_SOON', '2026-12-25', '2026-12-12T01:30:00.000Z'),
    enCartera(BRUNO, 'nutrition', 'REVIEW_OVERDUE', '2026-12-24', null),
    enCartera(CARLA, 'nutrition', 'REVIEW_DUE_SOON', '2026-12-29', '2026-12-20T15:00:00.000Z'),
    enCartera(CARLA, 'training', 'REVIEW_OVERDUE', '2026-12-17', '2026-12-08T15:00:00.000Z'),
    enCartera(CARLA, 'nutrition', 'PLAN_DRAFT_PENDING', '2026-12-14', '2026-12-20T15:00:00.000Z'),
    enCartera(DIEGO, 'training', 'FORM_REQUEST_OPEN', '2026-12-11', '2026-12-01T15:00:00.000Z'),
  ],
  cola: [
    enCola(CARLA, 'TRAINING', 'NEXT_ACTION_PENDING', '2026-12-14'),
    enCola(ANA, 'NUTRITION', 'REVIEW_DUE', '2026-12-10'),
    enCola(ELSA, 'NUTRITION', 'ACTIVE_PLAN_WITHOUT_REVIEW', '2026-11-20'),
  ],
  completo: true,
};
const seguida = (i, domain, lastActivityAt, nextReviewDate = null) =>
  D.SeguimientoDeUnaPersonaSchema.parse({ advisee: quien(i), relationshipId: id(900), domain, lastActivityAt, nextReviewDate, activeVersionSince: domain === 'anthropometry' ? null : '2026-11-02T12:00:00.000Z' });
const SEGUIMIENTOS = {
  hoy: HOY,
  zona: ZONA,
  filas: [
    seguida(ANA, 'nutrition', '2026-12-13T19:38:00.000Z', '2026-12-10'),
    seguida(ANA, 'training', '2026-12-12T01:30:00.000Z', '2026-12-25'),
    seguida(BRUNO, 'nutrition', null, '2026-12-24'),
    seguida(CARLA, 'nutrition', '2026-12-20T15:00:00.000Z', '2026-12-29'),
    seguida(CARLA, 'training', '2026-12-08T15:00:00.000Z', '2026-12-17'),
    seguida(DIEGO, 'training', '2026-12-01T15:00:00.000Z', '2027-01-12'),
    seguida(ELSA, 'nutrition', '2026-12-22T15:00:00.000Z'),
    seguida(OTRA_ANA, 'anthropometry', '2026-10-05T15:00:00.000Z'),
  ],
  completos: true,
  parcial: false,
};
const DIRECTORIO = armarElDirectorio(VINCULOS, PRO, (a) => a.displayName);
const TODAS = L.juntar(DIRECTORIO, LO_PENDIENTE, SEGUIMIENTOS);
/** Sin los seguimientos: lo que ya decía la cartera. */
const SIN_SEGUIMIENTOS = L.juntar(DIRECTORIO, LO_PENDIENTE, null);
const laDe = (i, en = TODAS) => en.find((p) => p.identityId === i);
const ids = (lista) => lista.map((p) => p.identityId);
const ques = (p) => p.pendientes.map((x) => `${x.area} ${x.que}`);

// ─── Lo pendiente ─────────────────────────────────────────────────────────────────────────────

test('de cada persona, las áreas que se ven y lo pendiente en orden: primero lo que ya esperó', () => {
  assert.deepEqual(laDe(ANA).areas, ['nutricion', 'entrenamiento'], 'la pausada no se ve');
  assert.deepEqual(ques(laDe(ANA)), ['nutricion vencida', 'entrenamiento proxima']);
  assert.deepEqual(laDe(ANA).pendientes[0], { que: 'vencida', area: 'nutricion', dia: '2026-12-10', dias: 15, revisionId: null });
  assert.deepEqual(laDe(OTRA_ANA).pendientes, []);
  assert.deepEqual(laDe(FEDE).areas, []);
});

test('una revisión hecha que falta aplicar no va también como vencida', () => {
  assert.deepEqual(ques(laDe(CARLA)), ['entrenamiento sin-aplicar', 'nutricion proxima', 'nutricion borrador']);
  assert.equal(laDe(CARLA).pendientes[0].revisionId, REVISION);
  assert.deepEqual(laDe(CARLA).hilos.find((h) => h.area === 'entrenamiento').revision, { dia: '2026-12-14', como: 'sin-aplicar' });
});

test('el plan que no tiene ninguna revisión acordada lo dice la cola', () => {
  assert.deepEqual(ques(laDe(ELSA)), ['nutricion sin-acordar']);
  assert.deepEqual(laDe(ELSA).hilos, [{ area: 'nutricion', ultimo: '2026-12-22', proxima: null, revision: null }]);
  assert.deepEqual(laDe(ELSA, SIN_SEGUIMIENTOS).hilos, [], 'sin los seguimientos no se sabe: la cartera no la trae');
});

test('lo que no se pudo leer no es «nada pendiente»', () => {
  const sin = L.juntar(DIRECTORIO, null, null);
  assert.equal(laDe(ANA, sin).pendientes, null);
  assert.deepEqual(laDe(ANA, sin).hilos, []);
  assert.deepEqual([...L.cuantasPorGrupo(sin).values()], L.GRUPOS.map(() => 0));
  assert.deepEqual(L.sinLoPendiente({ area: 'nutricion', grupo: 'vencida', orden: 'atraso' }), { area: 'nutricion', grupo: null, orden: 'nombre' });
  assert.equal(L.sinLoPendiente({ area: null, grupo: null, orden: 'con-vos' }).orden, 'con-vos');
  // Lo que dicen los seguimientos no se va con eso.
  assert.deepEqual(laDe(ANA, L.juntar(DIRECTORIO, null, SEGUIMIENTOS)).hilos[0], { area: 'nutricion', ultimo: '2026-12-13', proxima: '2026-12-10', revision: { dia: '2026-12-10', como: 'vencida' } });
});

test('lo que se leyó a medias tampoco: lo que se sabe queda, y de quien no tiene nada no se dice que no haya', () => {
  const aMedias = L.juntar(DIRECTORIO, { ...LO_PENDIENTE, completo: false }, SEGUIMIENTOS);
  assert.deepEqual(ques(laDe(ANA, aMedias)), ['nutricion vencida', 'entrenamiento proxima']);
  assert.equal(L.sinNadaPendiente(laDe(OTRA_ANA)), true);
  assert.equal(L.sinNadaPendiente(laDe(OTRA_ANA, aMedias)), false);
  assert.equal(L.cuantasPorGrupo(L.conAcceso(aMedias)).get('nada'), 0, 'el atajo no se ofrece');
  assert.equal(L.cuantasPorGrupo(L.conAcceso(aMedias)).get('vencida'), 2);
  assert.match(codigoDe('vistazo.tsx'), /Puede haber más: no se terminó de leer\./);
  // Mirando un área, la que tiene algo solo en otra tampoco.
  assert.equal(L.sinNadaPendiente(laDe(CARLA, L.enElArea(L.conAcceso(L.juntar(DIRECTORIO, { ...LO_PENDIENTE, cartera: [], completo: false }, SEGUIMIENTOS)), 'nutricion'))), false);
});

test('dos que se llaman igual llevan su referencia; quien ya se ve por ella, no la repite', () => {
  assert.equal(laDe(ANA).conReferencia, true);
  assert.equal(laDe(OTRA_ANA).conReferencia, true);
  assert.equal(laDe(BRUNO).conReferencia, false);
  assert.equal(laDe(FEDE).conReferencia, false);
});

test('cada cosa pendiente se dice en una frase, sin calificar a la persona', () => {
  const dice = (que, d) => L.cuando({ que, dias: d });
  assert.equal(dice('vencida', 1), 'venció ayer');
  assert.equal(dice('vencida', 15), 'venció hace 15 días');
  assert.equal(dice('proxima', 0), 'es hoy');
  assert.equal(dice('proxima', -1), 'es mañana');
  assert.equal(dice('proxima', -4), 'en 4 días');
  assert.equal(L.enUnaFrase(laDe(ANA).pendientes[0]), 'Nutrición, venció hace 15 días');
  assert.equal(L.enUnaFrase(laDe(ANA).pendientes[0], true), 'Venció hace 15 días', 'mirando un área, no se repite');
  assert.deepEqual(L.enDosRenglones(laDe(ANA).pendientes[0], HOY), { que: 'Revisión de Nutrición', como: `venció hace 15 días, el jueves 10${U}dic` });
  assert.deepEqual(L.enDosRenglones(laDe(ANA).pendientes[1], HOY), { que: 'Revisión de Entrenamiento', como: 'es hoy' });
  assert.deepEqual(L.enDosRenglones(laDe(CARLA).pendientes[0], HOY), { que: 'Revisión de Entrenamiento', como: `se hizo el 14${U}dic y falta aplicarla` });
  assert.deepEqual(L.enDosRenglones(laDe(DIEGO).pendientes[0], HOY), { que: 'Formulario de Entrenamiento', como: `enviado el 11${U}dic, sin responder` });
});

test('cada cosa pendiente lleva a donde se resuelve, en la ficha nueva', () => {
  const [ana] = laDe(ANA).pendientes;
  assert.deepEqual(L.queHacer(ANA, ana), { texto: 'Revisar', href: `/nuevo/personas/ficha/revisiones?id=${ANA}&preparar=nutricion` });
  assert.deepEqual(L.queHacer(CARLA, laDe(CARLA).pendientes[0]), { texto: 'Aplicar', href: `/nuevo/personas/ficha/revisiones?id=${CARLA}&revision=${REVISION}` });
  assert.deepEqual(L.queHacer(DIEGO, laDe(DIEGO).pendientes[0]), { texto: 'Ver', href: `/nuevo/personas/ficha?id=${DIEGO}&contexto=pedidos` });
  assert.equal(L.queHacer(OTRA_ANA, { que: 'toma', area: 'antropometria', dia: null, dias: null, revisionId: null }).href, `/nuevo/personas/ficha/antropometria?id=${OTRA_ANA}&vista=tomas`);
  for (const area of ['nutricion', 'entrenamiento']) assert.equal(L.queHacer(ANA, { que: 'borrador', area, dia: null, dias: null, revisionId: null }).href, `/nuevo/personas/ficha/${area}?id=${ANA}&vista=plan`);
});

// ─── El eje y los hilos ───────────────────────────────────────────────────────────────────────

test('el eje va de lunes a domingo, con una semana para cada lado al menos y sin irse lejos', () => {
  const dia = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
  const sinNada = L.escalaDe([], HOY);
  assert.deepEqual([sinNada.desde, sinNada.dias], ['2026-12-14', 21]);
  const lejos = L.escalaDe(['2024-01-01', '2028-01-01'], HOY);
  assert.deepEqual([lejos.desde, lejos.dias], ['2026-11-16', 84]);
  for (const e of [sinNada, lejos, L.escalaDe(L.diasDe(TODAS.flatMap((p) => p.hilos)), HOY)]) {
    assert.equal(dia(e.desde), 1);
    assert.equal(e.dias % 7, 0);
    assert.deepEqual(e.lunes.map((l) => dia(l.dia)), e.lunes.map(() => 1));
    assert.equal(e.lunes.length, e.dias / 7);
  }
});

test('cada día cae en su lugar, y lo que no entra se queda en el borde', () => {
  const e = L.escalaDe([], HOY);
  assert.equal(L.lugarEn(e, e.lunes[1].dia).en, e.lunes[1].en, 'lo de un lunes va sobre su línea');
  assert.ok(Math.abs(L.lugarEn(e, HOY).en - (11.5 / 21) * 100) < 1e-9);
  assert.deepEqual(L.lugarEn(e, '2026-12-13'), { en: (0.5 / 21) * 100, afuera: 'antes' });
  assert.deepEqual(L.lugarEn(e, '2027-02-01'), { en: (20.5 / 21) * 100, afuera: 'despues' });
  assert.equal(L.lugarEn(e, '2027-01-03').afuera, null);
});

test('las fechas del eje no se pisan entre ellas ni con la de hoy', () => {
  for (const hoy of ['2026-12-21', '2026-12-22', '2026-12-24', HOY, '2026-12-27']) {
    for (const marcas of [[], ['2026-11-20', '2027-01-20'], ['2024-01-01', '2028-01-01']]) {
      const e = L.escalaDe(marcas, hoy);
      for (const ancho of [180, 320, 560, 900]) {
        for (const dias of [L.losLunes(e), ['2026-12-10', '2026-12-13', '2026-12-10', hoy, '2026-12-29', '2020-01-01']]) {
          const lugares = [L.lugarEn(e, hoy).en, ...L.conSuFecha(dias, e, ancho, 46).map((f) => f.en)].map((x) => (x / 100) * ancho).sort((a, b) => a - b);
          for (let i = 1; i < lugares.length; i++) assert.ok(lugares[i] - lugares[i - 1] >= 46 - 1e-9, `${hoy}, ${ancho}: ${lugares[i] - lugares[i - 1]}`);
        }
      }
      assert.ok(L.conSuFecha(L.losLunes(e), e, 900, 46).length > 0);
    }
  }
});

test('de quien se señala, primero los días de sus revisiones', () => {
  assert.deepEqual(L.diasDe(laDe(ANA).hilos), ['2026-12-10', '2026-12-25', '2026-12-13', '2026-12-11']);
  assert.deepEqual(L.diasDe(laDe(CARLA).hilos), ['2026-12-29', '2026-12-14', '2026-12-17', '2026-12-20', '2026-12-08'], 'y con una sin aplicar, también la que sigue');
  const e = L.escalaDe(L.diasDe(TODAS.flatMap((p) => p.hilos)), HOY);
  assert.equal(L.conSuFecha(L.diasDe(laDe(ANA).hilos), e, 500, 46)[0].dia, '2026-12-10');
});

test('el último registro es del día en que pasó, en la zona de BE, y si no se sabe no se dice', () => {
  const [nutricion, entrenamiento] = laDe(ANA).hilos;
  assert.deepEqual(nutricion, { area: 'nutricion', ultimo: '2026-12-13', proxima: '2026-12-10', revision: { dia: '2026-12-10', como: 'vencida' } });
  assert.equal(entrenamiento.ultimo, '2026-12-11', 'las 22:30 del 11 allá son la 1:30 del 12 en UTC');
  assert.equal(laDe(BRUNO).hilos[0].ultimo, null, 'todavía no registró nada');
  assert.equal(L.ultimoRegistro(laDe(ANA)), '2026-12-13');
  assert.equal(L.ultimoRegistro(laDe(BRUNO)), null);
  assert.equal(L.ultimoRegistro(laDe(ELSA, SIN_SEGUIMIENTOS)), undefined);
  assert.equal(L.deSuRegistro(laDe(ANA), HOY), `último registro, 13${U}dic`);
  assert.equal(L.deSuRegistro(laDe(BRUNO), HOY), 'sin registros todavía');
  assert.equal(L.deSuRegistro(laDe(ELSA, SIN_SEGUIMIENTOS), HOY), null);
  assert.equal(L.enPalabras(nutricion, HOY), `Nutrición: último registro el 13${U}dic; la revisión venció el 10${U}dic.`);
  assert.equal(L.enPalabras(laDe(BRUNO).hilos[0], HOY), `Nutrición: todavía sin registros; la revisión venció el 24${U}dic.`);
  assert.equal(L.enPalabras({ area: 'nutricion', ultimo: undefined, proxima: undefined, revision: null }, HOY), 'Nutrición.');
});

test('la próxima revisión es la de los seguimientos, esté cerca, lejos o ya haya pasado', () => {
  const [diego] = laDe(DIEGO).hilos;
  assert.deepEqual([diego.proxima, diego.revision.como], ['2027-01-12', 'acordada'], 'para la que falta más de una semana la cartera no dice nada');
  assert.deepEqual(L.laQueViene(laDe(DIEGO), HOY), { dia: '2027-01-12', areas: ['entrenamiento'], soloEsa: true });
  assert.equal(L.laQueViene(laDe(BRUNO), HOY), null, 'la que venció no viene');
  assert.equal(L.laQueViene(laDe(ANA), HOY, 'entrenamiento'), null);
  // La que se resolvió no está en pie: manda la lectura, aunque la cartera la siga teniendo.
  const resuelta = { ...SEGUIMIENTOS, filas: SEGUIMIENTOS.filas.map((f) => ({ ...f, nextReviewDate: null })) };
  assert.equal(laDe(BRUNO, L.juntar(DIRECTORIO, LO_PENDIENTE, resuelta)).hilos[0].revision, null);
  assert.equal(laDe(BRUNO, SIN_SEGUIMIENTOS).hilos[0].revision.dia, '2026-12-24', 'sin ellos, queda la de la cartera');
});

test('con una revisión sin aplicar se marca también la que sigue, si todavía no pasó', () => {
  const [nutricion, entrenamiento] = laDe(CARLA).hilos;
  assert.equal(L.laQueSigue(entrenamiento, HOY), null, 'la del 17 ya pasó: se resuelve al aplicar');
  assert.equal(L.laQueSigue(nutricion, HOY), null, 'acá la próxima es la marca');
  const conDosMarcas = { ...entrenamiento, proxima: '2027-01-05' };
  assert.equal(L.laQueSigue(conDosMarcas, HOY), '2027-01-05');
  assert.equal(L.enPalabras(conDosMarcas, HOY), `Entrenamiento: último registro el 8${U}dic; hay una revisión sin aplicar, del 14${U}dic; la próxima revisión es el 5${U}ene${U}2027.`);
});

test('en la lista, Antropometría se dibuja si se la mira o si no hay otra cosa', () => {
  const hilos = [{ area: 'nutricion' }, { area: 'antropometria' }];
  const areas = (h, a) => L.hilosDeLaLista(h, a).map((x) => x.area);
  assert.deepEqual(areas(hilos, null), ['nutricion']);
  assert.deepEqual(areas(hilos, 'antropometria'), ['nutricion', 'antropometria']);
  assert.deepEqual(areas(laDe(OTRA_ANA).hilos, null), ['antropometria']);
});

// ─── Lo que se elige ──────────────────────────────────────────────────────────────────────────

test('lo que se mira va en la dirección y vuelve igual; lo que no se reconoce se ignora', () => {
  const de = (href) => L.leerFiltros(new URL(href, 'https://be.test').searchParams);
  assert.equal(L.hrefDePersonas(L.SIN_FILTROS), '/nuevo/personas');
  for (const area of [null, ...L.AREAS]) for (const grupo of [null, ...L.GRUPOS]) for (const orden of L.ORDENES) assert.deepEqual(de(L.hrefDePersonas({ area, grupo, orden }, ANA)), { area, grupo, orden });
  assert.equal(L.hrefDePersonas({ area: 'nutricion', grupo: 'vencida', orden: 'nombre' }, ANA), `/nuevo/personas?area=nutricion&que=vencida&orden=nombre&persona=${ANA}`);
  assert.deepEqual(de('/nuevo/personas?area=otra&que=x&orden=y'), L.SIN_FILTROS);
  assert.deepEqual(L.limpios({ area: 'nutricion', grupo: 'nada', orden: 'nombre' }), { area: null, grupo: null, orden: 'nombre' });
});

test('con un área elegida se cuenta y se dice solo lo de esa', () => {
  const conAcceso = L.conAcceso(TODAS);
  assert.deepEqual(ids(conAcceso).sort(), [ANA, BRUNO, CARLA, DIEGO, ELSA, OTRA_ANA].sort());
  const enEntrenamiento = L.enElArea(conAcceso, 'entrenamiento');
  assert.deepEqual(ids(enEntrenamiento).sort(), [ANA, CARLA, DIEGO].sort());
  assert.deepEqual(ques(laDe(CARLA, enEntrenamiento)), ['entrenamiento sin-aplicar']);
  assert.deepEqual(laDe(CARLA, enEntrenamiento).hilos.map((h) => h.area), ['entrenamiento']);
  assert.equal(L.cuantasPorGrupo(enEntrenamiento).get('vencida'), 0);
  assert.equal(L.cuantasPorGrupo(conAcceso).get('vencida'), 2);
  assert.equal(L.cuantasPorGrupo(conAcceso).get('nada'), 1);
  assert.equal(L.cuantasPorGrupo(conAcceso).get('sin-fecha'), 1);
});

test('con un atajo elegido, lo que se vino a mirar va adelante en cada renglón', () => {
  const conBorrador = L.delGrupo(L.conAcceso(TODAS), 'a-medias');
  assert.deepEqual(ids(conBorrador), [CARLA]);
  assert.equal(conBorrador[0].pendientes[0].que, 'borrador');
  assert.equal(conBorrador[0].pendientes.length, 3, 'lo demás sigue estando');
  assert.deepEqual(ids(L.delGrupo(L.conAcceso(TODAS), 'nada')), [OTRA_ANA]);
});

test('los cuatro órdenes', () => {
  const de = (orden, en = TODAS) => ids(L.ordenar(L.conAcceso(en), orden, HOY));
  assert.deepEqual(de('atraso'), [ANA, CARLA, BRUNO, ELSA, DIEGO, OTRA_ANA], 'por lo que esperó; después lo que viene, y al final quien no tiene nada');
  const sinNada = L.juntar(DIRECTORIO, { ...LO_PENDIENTE, cartera: [], cola: [] }, SEGUIMIENTOS);
  assert.deepEqual(de('atraso', sinNada), [ANA, CARLA, DIEGO, OTRA_ANA, BRUNO, ELSA], 'sin nada pendiente, por cuándo toca revisarla');
  assert.deepEqual(de('nombre'), [ANA, OTRA_ANA, BRUNO, CARLA, DIEGO, ELSA]);
  assert.deepEqual(de('registro'), [BRUNO, OTRA_ANA, DIEGO, ANA, CARLA, ELSA], 'primero quien no registró nada');
  assert.deepEqual(de('registro', SIN_SEGUIMIENTOS), [BRUNO, DIEGO, ANA, CARLA, OTRA_ANA, ELSA], 'de quien no se sabe, al final');
  assert.equal(de('con-vos')[0], ANA);
});

test('el segundo renglón dice qué más hay o qué viene; con las que llevan más tiempo, desde cuándo', () => {
  const de = (i, orden = 'atraso', unaSola = false) => L.deQuePaso(laDe(i), orden, unaSola, { hoy: HOY, zona: ZONA });
  assert.equal(de(ANA), 'Entrenamiento, es hoy');
  assert.equal(de(CARLA), 'Nutrición, en 4 días y 1 más');
  assert.equal(de(BRUNO), `con vos desde may${U}2026`);
  assert.equal(de(ANA, 'con-vos'), `con vos desde nov${U}2025`);
  assert.equal(de(OTRA_ANA), `con vos desde may${U}2026`);
  // Sin otra cosa pendiente, cuándo toca la próxima revisión.
  assert.equal(de(DIEGO), `próxima revisión, 12${U}ene${U}2027`);
  const [conOtra] = L.conAcceso(TODAS).filter((p) => p.identityId === CARLA).map((p) => ({ ...p, pendientes: p.pendientes.slice(0, 1) }));
  assert.equal(L.deQuePaso(conOtra, 'atraso', false, { hoy: HOY, zona: ZONA }), `próxima revisión de Nutrición, 29${U}dic`);
  const [yaDicha] = L.conAcceso(TODAS).filter((p) => p.identityId === ANA).map((p) => ({ ...p, pendientes: p.pendientes.slice(1) }));
  assert.equal(L.deQuePaso(yaDicha, 'atraso', false, { hoy: HOY, zona: ZONA }), `con vos desde nov${U}2025`, 'la que ya dice el primer renglón no se repite');
});

test('la cuenta dice a quiénes se está mirando', () => {
  assert.equal(L.tituloDeLaLista(14, { area: null, grupo: null }), '14 personas');
  assert.equal(L.tituloDeLaLista(1, { area: null, grupo: 'sin-aplicar' }), '1 persona con una revisión sin aplicar');
  assert.equal(L.tituloDeLaLista(3, { area: 'nutricion', grupo: 'vencida' }), '3 personas con una revisión vencida, en Nutrición');
  assert.equal(L.tituloDeLaLista(0, { area: 'nutricion', grupo: null }, 'ana'), 'Nadie con «ana» en Nutrición');
});

test('las que hoy no se ven van aparte, con un área o con todas', () => {
  assert.deepEqual(ids(L.sinAcceso(TODAS)), [FEDE]);
  assert.deepEqual(ids(L.sinAcceso(TODAS, 'entrenamiento')), [FEDE]);
  assert.deepEqual(L.sinAcceso(TODAS, 'nutricion'), []);
  assert.deepEqual(ids(L.buscar(TODAS, 'bruno')), [BRUNO]);
});

// ─── El vistazo ───────────────────────────────────────────────────────────────────────────────

const autor = { identityId: PRO, displayName: 'Quien mira' };
const nutricion = (mas = {}) => ({
  activePlan: { planVersionId: id(701), activatedAt: '2026-11-02T12:00:00.000Z', nextReviewAt: '2027-01-20' },
  objective: { objectiveVersionId: id(702), estimatedEnergyRequirement: { value: 2150, unit: 'kcal/day' }, authoredBy: autor, effectiveFrom: '2026-11-02T12:00:00.000Z' },
  lastReview: { reviewId: REVISION, recordedAt: '2026-12-14T12:00:00.000Z', author: autor, application: { appliedAt: '2026-12-14T12:10:00.000Z', createdPlanId: null, createdObjectiveVersionId: null } },
  draftPlan: null,
  registeredIntakes: 210,
  lastIntakeAt: '2026-12-20T15:00:00.000Z',
  ...mas,
});
const tablero = (summary, mas = {}) =>
  D.DashboardResponseSchema.parse({
    data: {
      advisee: quien(ANA),
      adviseeProfile: { sex: null, phone: null },
      period: { start: null, end: null },
      partialView: false,
      domains: { nutrition: { available: true, relationshipId: id(900), summary }, training: { available: false, reason: 'NOT_AVAILABLE_TO_VIEW' }, anthropometry: { available: true, relationshipId: id(901), summary: null }, ...mas },
    },
  }).data;
const dato = (area, nombre) => area.datos.find((d) => d.nombre === nombre);

test('el vistazo dice cómo viene cada área que se ve, y lo que falta lo dice', () => {
  const hilos = [{ area: 'nutricion', ultimo: '2026-12-21', proxima: '2027-01-20', revision: { dia: '2027-01-20', como: 'acordada' } }];
  const [nut, ant, ...mas] = L.areasDelTablero(tablero(nutricion()), hilos, HOY, ZONA);
  assert.deepEqual(mas, [], 'de la que no se ve no se dice nada');
  assert.deepEqual(nut.hilo, hilos[0], 'el mismo recorrido que en la lista');
  assert.equal(dato(nut, 'Último registro').valor, `21${U}dic`);
  assert.equal(dato(nut, 'Objetivo').valor, `2.150${U}kcal por día`);
  assert.equal(dato(nut, 'Próxima revisión').valor, `20${U}ene${U}2027, en 26 días`);
  assert.equal(dato(nut, 'Última revisión').valor, `14${U}dic`);
  assert.deepEqual([dato(ant, 'Última toma').valor, dato(ant, 'Última toma').falta], [null, 'Todavía ninguna']);
  const [vacia] = L.areasDelTablero(tablero(null), [], HOY, ZONA);
  assert.deepEqual(vacia.hilo, { area: 'nutricion', ultimo: null, proxima: null, revision: null });
  assert.deepEqual(vacia.datos.map((d) => d.valor), [null, null, null, null, null]);
  assert.ok(vacia.datos.every((d) => d.falta));
});

test('la fecha acordada del tablero no alcanza para decir cuál es la próxima revisión: mandan los seguimientos', () => {
  const vieja = tablero(nutricion({ activePlan: { planVersionId: id(701), activatedAt: '2026-11-02T12:00:00.000Z', nextReviewAt: '2026-12-15' } }));
  const con = (proxima) => L.areasDelTablero(vieja, [{ area: 'nutricion', ultimo: '2026-12-20', proxima, revision: null }], HOY, ZONA)[0];
  const laProxima = (a) => [dato(a, 'Próxima revisión').valor, dato(a, 'Próxima revisión').falta];
  assert.deepEqual([con(null).hilo.revision, laProxima(con(null))], [null, [null, 'Sin acordar']], 'se resolvió y no se acordó otra');
  assert.deepEqual(con('2026-12-15').hilo.revision, { dia: '2026-12-15', como: 'vencida' }, 'sigue en pie');
  const [sinSaber] = L.areasDelTablero(vieja, [], HOY, ZONA);
  assert.deepEqual([sinSaber.hilo.revision, laProxima(sinSaber)], [null, [null, 'No se pudo leer']], 'sin los seguimientos no se inventa');
  assert.equal(sinSaber.hilo.ultimo, '2026-12-20', 'el último registro sí lo sabe el tablero');
  assert.deepEqual(laProxima(L.areasDelTablero(tablero(nutricion({ activePlan: null })), [], HOY, ZONA)[0]), [null, 'Sin acordar'], 'sin plan no hay ninguna');
});

test('una revisión sin aplicar lo dice, salvo con el seguimiento cerrado', () => {
  const sin = { lastReview: { ...nutricion().lastReview, application: null } };
  const hilos = [{ area: 'nutricion', ultimo: '2026-12-20', proxima: '2027-01-20', revision: null }];
  const [nut] = L.areasDelTablero(tablero(nutricion(sin)), hilos, HOY, ZONA);
  assert.deepEqual(nut.hilo.revision, { dia: '2026-12-14', como: 'sin-aplicar' });
  assert.equal(L.laQueSigue(nut.hilo, HOY), '2027-01-20');
  assert.equal(dato(nut, 'Última revisión').valor, `14${U}dic, sin aplicar`);
  assert.equal(dato(nut, 'Próxima revisión').valor, `20${U}ene${U}2027, en 26 días`, 'la que sigue acordada también está');
  const [cerrado] = L.areasDelTablero(tablero(nutricion({ ...sin, activePlan: null })), [], HOY, ZONA);
  assert.equal(cerrado.hilo.revision, null);
  assert.equal(dato(cerrado, 'Última revisión').valor, `14${U}dic`);
});

// ─── Lo que la pantalla no puede perder ───────────────────────────────────────────────────────

test('lo pendiente se lee entero de los dos lados, y si falla no se lleva a las personas', () => {
  const datos = sinComentarios(leer('app/nuevo/datos/personas.ts'));
  assert.match(datos, /Promise\.all\(\[todasLasPaginas\(\(f\) => unaPaginaDeLaCartera\(token, f\)\), todasLasPaginas\(\(f\) => api\.consultarColaDeRevisiones\(token, f\)\)\]\)/);
  assert.match(datos, /cola\.tipo === 'API' && cola\.status === 404/, 'una API anterior no tiene la cola');
  for (const estante of ['vinculos', 'pendiente', 'tableros', 'planes']) assert.match(datos, new RegExp(`\\b${estante}\\.olvidar\\(\\)`), `al salir de la sesión: ${estante}`);
  assert.match(datos, /useDelEstante<TableroDeUnaPersona, PorQueNo>\(tableros, personaId, leer, 'de-cero'\)/, 'lo de una persona nunca se ve viejo');
  const seguimientos = sinComentarios(leer('app/nuevo/datos/seguimientos.ts'));
  assert.match(seguimientos, /todasLasPaginas\(async \(filtro\)/);
  assert.match(seguimientos, /parcial \|\|= con\.partialView;/, 'cada página habla de las suyas: se suman todas');
  assert.match(seguimientos, /r\.tipo === 'API' && r\.status === 404 \? \{ tipo: 'lista', valor: null \}/, 'una API anterior no la tiene');
  assert.match(seguimientos, /alSalirDeLaSesion\(\(\) => seguimientos\.olvidar\(\)\)/);
  const pantalla = codigoDe('personas.tsx');
  assert.match(pantalla, /pendiente\.lectura\.tipo === 'falla' && leidos \? <Falla/);
  assert.match(pantalla, /seguimientos\.lectura\.tipo === 'falla' && leidos \? <Falla/);
  assert.match(pantalla, /seguidas && !seguidas\.completos \? <Falla/);
  assert.match(pantalla, /reintentar=\{leidos\?\.completos \? null : /, 'si falta leer no se dice que no está');
  assert.match(pantalla, /loPendiente\?\.parcial \|\| seguidas\?\.parcial \?/);
  assert.match(pantalla, /useAlVolver\(actualizar\)/, 'al volver a la pestaña se lee de nuevo');
  assert.match(pantalla, /esDeAntes \? <Falla/, 'y si no se pudo, dice que lo que se ve es de antes');
  assert.match(codigoDe('vistazo.tsx'), /lectura\.sinActualizar \? <Falla/);
});

test('el tablero se lee de a una persona: la lista no lo pide', () => {
  for (const { archivo, codigo } of PANTALLA) if (archivo !== 'vistazo.tsx') assert.doesNotMatch(codigo, /useElTablero|consultarDashboard/, archivo);
  assert.match(codigoDe('vistazo.tsx'), /useElTablero\(token, conAcceso \? p\.identityId : null, sesionPerdida\)/, 'de quien hoy no se ve, no se pide');
});

test('sin lo pendiente no se ordena por atraso, y no hay atajos que cuenten cero', () => {
  assert.match(codigoDe('lista.tsx'), /SIN_LO_PENDIENTE = ORDEN\.filter\(\(o\) => o\.valor !== 'atraso'\)/);
  assert.match(codigoDe('personas.tsx'), /ordenes=\{ordenesQueHay\(loPendiente !== null\)\}/);
  assert.match(codigoDe('personas.tsx'), /conAtajos=\{loPendiente !== null\}/);
});

test('con los nombres ocultos no se ve el teléfono ni se arma un saludo', () => {
  const vistazo = codigoDe('vistazo.tsx');
  assert.match(vistazo, /telefonoALaVista\(leido\?\.adviseeProfile\?\.phone, ocultos\)/);
  assert.match(vistazo, /\{conAcceso && !ocultos \? \(\s*<a className="be-boton be-boton--secundario"/);
  assert.match(codigoDe('personas.tsx'), /armarElDirectorio\(leidos\.vinculos, identidadId, delAsesorado\)/, 'los nombres salen de «Ocultar nombres»');
  assert.doesNotMatch(vistazo + codigoDe('lista.tsx') + codigoDe('personas.tsx'), /displayName/);
});

test('WhatsApp se abre con el saludo escrito; a una referencia no se la saluda por su nombre', () => {
  const texto = (enlace) => new URL(enlace).searchParams.get('text');
  assert.equal(texto(enlaceParaEscribirle('+5491122334455', 'Ana R.')), 'Hola, Ana R.:');
  assert.match(enlaceParaEscribirle('+5491122334455', 'Ana R.'), /^https:\/\/wa\.me\/5491122334455\?/);
  assert.equal(texto(enlaceParaEscribirle('+5491122334455', NOMBRE[FEDE])), 'Hola:');
  assert.equal(enlaceParaEscribirle(null, 'Ana R.'), enlaceParaElegirElContacto('Ana R.'));
  assert.match(enlaceParaElegirElContacto(null), /^https:\/\/wa\.me\/\?text=Hola%3A$/);
});

test('el recorrido es un dibujo, y lo mismo se dice con palabras', () => {
  assert.match(codigoDe('pulso.tsx'), /className="be-pulso" aria-hidden="true"/);
  assert.match(codigoDe('lista.tsx'), /aria-describedby=\{id\}/);
  assert.match(codigoDe('lista.tsx'), /p\.hilos\.map\(\(h\) => enPalabras\(h, hoy\)\)/);
  assert.match(codigoDe('vistazo.tsx'), /<span className="visualmente-oculto">\{enPalabras\(h, hoy\)\}<\/span>/);
});
