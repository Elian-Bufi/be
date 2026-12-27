/** Ir de a una, en Tu semana (`semana/pasar.ts` y `semana/de-a-una.tsx`): en cuál se está, qué se pregunta y lo que no se puede perder. */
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

const P = await import('../src/app/nuevo/semana/pasar.ts');
const { lugarParaGuardar } = await import('../src/app/pro/cajon.ts');
const { queHaceElBoton } = await import('../src/app/pro/advisees/aplicar-la-revision.ts');

const leer = (ruta) => readFileSync(new URL(`../src/app/nuevo/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const UNA = leer('semana/de-a-una.tsx');
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [A, B, C, D] = [1, 2, 3, 4].map((n) => `VENCIDA|nutrition|${id(n)}`);
const en = (indice, cola = [A, B, C, D]) => lugarParaGuardar(cola, indice, [], 1);

test('se está en la que dice la dirección; al final, en ninguna', () => {
  assert.equal(P.enCual(C, [A, B, C, D], null), 2);
  assert.equal(P.enCual(P.AL_FINAL, [A, B], null), null);
  assert.equal(P.enCual(A, [], null), null, 'sin nada para hacer');
  assert.equal(P.enCual('cualquier cosa', [A, B], null), 0, 'un enlace viejo empieza por la primera');
});

test('al volver con esa ya resuelta sigue la que venía después, no la primera', () => {
  assert.equal(P.enCual(B, [A, C, D], en(1)), 1);
  assert.equal(P.enCual(D, [A, B, C], en(3)), null, 'era la última: al final');
  assert.equal(P.enCual(B, [A, D], en(1)), 1, 'y si tampoco está la de después, la otra');
});

test('por dónde se iba se ofrece solo si ya se había pasado alguna', () => {
  assert.equal(P.porDondeIba(null, [A, B]), null);
  assert.equal(P.porDondeIba(en(0), [A, B, C, D]), null, 'estaba en la primera');
  assert.equal(P.porDondeIba(en(2), [A, B, C, D]), C, 'sigue en la misma si no se resolvió');
  assert.equal(P.porDondeIba(en(2), [A, B, D]), D);
  assert.equal(P.porDondeIba(en(3), [A, B, C]), null, 'no queda ninguna después: se empieza de nuevo');
});

test('cada una pregunta lo que hay que hacer, con su área', () => {
  const cosa = (que, area = 'nutricion') => ({ que, area, dia: '2026-12-10', dias: 15, revisionId: null });
  assert.equal(P.laPregunta(cosa('vencida')), '¿Preparás la revisión de Nutrición?');
  assert.equal(P.laPregunta(cosa('sin-aplicar', 'entrenamiento')), '¿Aplicás la revisión de Entrenamiento?');
  assert.equal(P.laPregunta(cosa('sin-plan')), '¿Empezás el plan de Nutrición?');
  assert.equal(P.elBoton(cosa('proxima')), 'Preparar la revisión');
  assert.equal(P.elBoton(cosa('sin-plan')), 'Empezar el plan');
  assert.equal(P.deCuando(cosa('vencida'), '2026-12-25'), 'Venció hace 15 días, el jueves 10\u00a0dic.');
});

const ULTIMA = '2026-12-01T15:00:00.000Z';
const resumen = { activePlan: { planId: id(9), activatedAt: '2026-11-02T12:00:00.000Z', nextReviewAt: null }, draftPlan: null, objective: null, lastReview: { reviewId: id(8), recordedAt: ULTIMA, application: { appliedAt: ULTIMA, createdObjectiveVersionId: null, createdPlanId: null, processStateAfter: 'ABIERTO' } } };
const tablero = (lastReview = resumen.lastReview) => ({ domains: { nutrition: { available: true, summary: { ...resumen, lastReview } }, training: { available: false }, anthropometry: { available: false } } });
const CUANDO = { hoy: '2026-12-25', zona: 'America/Argentina/Buenos_Aires' };

test('lo nuevo se cuenta desde la última revisión de esa área, sin pedir más de un año', () => {
  assert.deepEqual(P.laUltimaRevision(tablero(), 'nutricion', CUANDO.hoy), { instante: ULTIMA, desde: '2025-12-25', hasta: '2026-12-25' });
  assert.equal(P.laUltimaRevision(tablero(null), 'nutricion', CUANDO.hoy), null, 'todavía ninguna');
  assert.equal(P.laUltimaRevision(tablero(), 'entrenamiento', CUANDO.hoy), null, 'no se ve esa área');
});

test('se dice con las cuentas del dominio; sin nada nuevo, ninguna cifra en cero', () => {
  const conteos = (counts) => ({ since: ULTIMA, counts });
  const hay = P.loNuevo(tablero(), 'nutricion', conteos([{ domain: 'NUTRITION', eventType: 'MEAL_RECORDED', kind: 'OCURRIO_DESPUES', count: 12 }]), CUANDO);
  assert.equal(hay.desde, '1\u00a0dic');
  assert.deepEqual(hay.partes.map((p) => p.cifra), ['12']);
  assert.deepEqual(P.loNuevo(tablero(), 'nutricion', conteos([]), CUANDO).partes.map((p) => p.cifra), [null]);
  assert.equal(P.loNuevo(tablero(), 'nutricion', null, CUANDO), null);
});

test('aplicar es lo único que se hace acá: con la pieza de la ficha, después de leer la revisión, y sin saltar al borrador', () => {
  assert.match(UNA, /<AplicarLa[^]*?irAlBorrador=\{false\}/);
  assert.match(UNA, /lectura\.tipo !== 'lista'\) return/);
  assert.doesNotMatch(UNA, /api\.|useGuardar/);
  const aplicar = leer('personas/ficha/revisiones/aplicar.tsx');
  assert.match(aplicar, /borrador && irAlBorrador && sigueAca\(\)/);
  // Y no dice que lo abre.
  assert.match(aplicar, /conElBorrador\.replace\(', y lo abre\.', '\.'\)/);
  assert.match(queHaceElBoton('ADJUST').linea, /, y lo abre\./);
});

test('las teclas valen con el foco adentro y sin Ctrl, Alt ni Cmd; en la pestaña quedan identificadores, y se van con la sesión', () => {
  assert.match(UNA, /closest\('dialog'\)/);
  assert.match(UNA, /if \(e\.altKey \|\| e\.ctrlKey \|\| e\.metaKey \|\| e\.repeat\) return;/);
  assert.match(UNA, /alSalirDeLaSesion\(\(\) => guardarLugar\(null\)\)/);
  assert.equal(lugarParaGuardar(['Ana R.'], 0, [], 1), null);
});
