/**
 * WP-RESUMEN-Y-REVISIONES · RR-10, RR-12, RR-14 y RR-41: la lógica pura de las Revisiones contadas en el tiempo.
 * Mutaciones verificadas: agrupar una sola «Mantener» (o agrupar a través de otro hito), contar como aplicada una
 * revisión sin aplicar, ofrecer dos etapas con un borrador o sin la predecesora, y sumar las series de una sesión
 * resumida ponen en rojo su prueba.
 *
 * Uso: npm run test -w @be/domain (después de construirlo).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { EntradaDeLineaDeTiempo } from './contratos-analisis';
import { terminosProhibidosDeEntrenamientoEn } from './copy-entrenamiento';
import {
  COPY_HITOS,
  COPY_LO_QUE_DEJO,
  destinoDelPlanCreado,
  etapasDeLaRevision,
  hitosDelPeriodo,
  mesesDelGrupo,
  renglonDeLaRevision,
  sesionesDelPeriodoEnPalabras,
  textoDelGrupo,
  type RenglonDeHito,
  type VersionDelPlanLeida,
} from './revisiones-en-el-tiempo';

const version = (planId: string, activatedAt: string | null, extra: Partial<VersionDelPlanLeida> = {}): VersionDelPlanLeida => ({
  planId,
  state: activatedAt ? 'ACTIVATED' : 'DRAFT',
  activatedAt,
  isEffective: false,
  predecessorPlanId: null,
  ...extra,
});

const VERSIONES: readonly VersionDelPlanLeida[] = [
  version('p1', '2026-03-01T12:00:00.000Z'),
  version('p2', '2026-06-01T12:00:00.000Z', { predecessorPlanId: 'p1' }),
  version('p3', '2026-09-01T12:00:00.000Z', { predecessorPlanId: 'p2', isEffective: true }),
  version('p4', null, { predecessorPlanId: 'p3' }),
];

test('RR-10 · lo que dejó la revisión: el borrador, la versión vigente o reemplazada por su número, o que ya no figura', () => {
  assert.deepEqual(destinoDelPlanCreado('p4', VERSIONES), { tipo: 'BORRADOR' });
  assert.deepEqual(destinoDelPlanCreado('p3', VERSIONES), { tipo: 'VIGENTE', numero: 3, activadaEl: '2026-09-01T12:00:00.000Z' });
  assert.deepEqual(destinoDelPlanCreado('p2', VERSIONES), { tipo: 'REEMPLAZADA', numero: 2, activadaEl: '2026-06-01T12:00:00.000Z' });
  assert.deepEqual(destinoDelPlanCreado('px', VERSIONES), { tipo: 'NO_FIGURA' });
  assert.equal(COPY_LO_QUE_DEJO.planVigente(3, '1 sept'), 'Al aplicarla se preparó la versión 3 del plan: se activó el 1 sept y es la que rige.');
});

test('RR-14 · dos etapas solo si las dos están activadas y se conocen', () => {
  assert.deepEqual(etapasDeLaRevision('p3', VERSIONES), { antes: { planId: 'p2', numero: 2 }, despues: { planId: 'p3', numero: 3 } });
  assert.equal(etapasDeLaRevision('p4', VERSIONES), null, 'un borrador no es una etapa');
  assert.equal(etapasDeLaRevision('p1', VERSIONES), null, 'la primera versión no tiene una anterior');
  assert.equal(etapasDeLaRevision('p2', VERSIONES.filter((v) => v.planId !== 'p1')), null, 'sin la predecesora, no hay dos etapas');
  assert.equal(etapasDeLaRevision('px', VERSIONES), null);
});

const entrada = (id: string, tipo: EntradaDeLineaDeTiempo['eventType'], fecha: string): EntradaDeLineaDeTiempo => ({
  timelineEntryId: `${tipo}:${id}`,
  domain: 'NUTRITION',
  eventType: tipo,
  source: { type: tipo === 'NUTRITION_REVIEW_RECORDED' ? 'NUTRITION_REVIEW' : tipo === 'NUTRITION_PLAN_ACTIVATED' ? 'NUTRITION_PLAN_VERSION' : 'NUTRITION_OBJECTIVE_VERSION', id },
  occurredAt: `${fecha}T15:00:00.000Z`,
  occurredDate: fecha,
  recordedAt: `${fecha}T15:00:00.000Z`,
  recordedLate: false,
  timeZone: 'America/Argentina/Buenos_Aires',
  author: null,
  title: id,
  details: [],
  state: 'EFFECTIVE',
  quality: [],
  planVersionId: null,
  exerciseKeys: [],
  relations: [],
});
const rev = (id: string, fecha: string) => entrada(id, 'NUTRITION_REVIEW_RECORDED', fecha);

test('RR-12 · las «Mantener» seguidas se agrupan; otro hito en el medio corta el grupo; una sola queda sola', () => {
  const entradas = [
    rev('r1', '2026-05-10'),
    rev('r2', '2026-06-10'),
    rev('r3', '2026-07-10'),
    entrada('p2', 'NUTRITION_PLAN_ACTIVATED', '2026-08-01'),
    rev('r4', '2026-09-10'),
    entrada('o2', 'NUTRITION_OBJECTIVE_SET', '2026-10-01'),
    rev('r5', '2026-10-10'),
    rev('r6', '2026-11-10'),
  ];
  const revisiones = [
    { reviewId: 'r1', result: 'MAINTAIN' as const, aplicada: true },
    { reviewId: 'r2', result: 'MAINTAIN' as const, aplicada: false },
    { reviewId: 'r3', result: 'MAINTAIN' as const, aplicada: true },
    { reviewId: 'r4', result: 'MAINTAIN' as const, aplicada: true },
    { reviewId: 'r5', result: 'MAINTAIN' as const, aplicada: true },
    { reviewId: 'r6', result: 'ADJUST' as const, aplicada: true },
  ];
  const renglones = hitosDelPeriodo(entradas, revisiones);
  // De lo más nuevo a lo más viejo.
  assert.deepEqual(
    renglones.map((r) => (r.tipo === 'GRUPO' ? `G(${r.revisiones.map((h) => h.entrada.source.id).join(',')})` : r.entrada.source.id)),
    ['r6', 'r5', 'o2', 'r4', 'p2', 'G(r3,r2,r1)'],
  );
  const grupo = renglones.find((r): r is Extract<RenglonDeHito, { tipo: 'GRUPO' }> => r.tipo === 'GRUPO')!;
  assert.equal(grupo.sinAplicar, 1);
  assert.equal(textoDelGrupo(grupo), '3 revisiones · Mantener · may–jul · 1 sin aplicar');
  assert.equal(textoDelGrupo({ ...grupo, sinAplicar: 0 }), '3 revisiones · Mantener · may–jul · todas aplicadas');
  // Un enlace directo abre el grupo justo.
  assert.equal(renglonDeLaRevision(renglones, 'r2'), grupo.clave);
  assert.equal(renglonDeLaRevision(renglones, 'r6'), renglones[0]!.clave);
  assert.equal(renglonDeLaRevision(renglones, 'p2'), null, 'una versión del plan no es una revisión');
  assert.equal(renglonDeLaRevision(renglones, 'otra'), null);
});

test('RR-12 · sin el resultado de la lista, una revisión no se agrupa', () => {
  const renglones = hitosDelPeriodo([rev('r1', '2026-05-10'), rev('r2', '2026-06-10')], [{ reviewId: 'r1', result: 'MAINTAIN', aplicada: true }]);
  assert.deepEqual(
    renglones.map((r) => r.tipo),
    ['HECHO', 'HECHO'],
  );
  assert.equal(renglones[0]!.tipo === 'HECHO' ? renglones[0]!.revision : 'x', null);
});

test('RR-12 · los meses del grupo, con el año solo si cambia', () => {
  assert.equal(mesesDelGrupo('2026-05-03', '2026-11-20'), 'may–nov');
  assert.equal(mesesDelGrupo('2026-11-03', '2026-11-20'), 'nov');
  assert.equal(mesesDelGrupo('2025-12-03', '2026-03-20'), 'dic 2025–mar 2026');
  assert.equal(mesesDelGrupo('2026-09-01', '2026-09-30'), 'sept');
  for (const t of [COPY_HITOS.titulo, COPY_HITOS.sinHitos, COPY_HITOS.noSeLeyo, COPY_HITOS.rango('1 dic 2025 – 30 nov 2026')]) assert.doesNotMatch(t, /cumplimiento|adherencia|%/i);
});

test('RR-41 · las sesiones del período: series de las cargadas serie por serie; resumidas y no realizadas, aparte', () => {
  const filas = [
    { clase: 'POR_SERIE' as const, registradas: 10, planificadas: 12 },
    { clase: 'POR_SERIE' as const, registradas: 8, planificadas: 8 },
    { clase: 'RESUMIDA' as const, registradas: null, planificadas: null },
    { clase: 'NO_REALIZADA' as const, registradas: null, planificadas: null },
  ];
  const texto = sesionesDelPeriodoEnPalabras(filas, 3);
  assert.deepEqual(texto, [
    '4 sesiones registradas · 18 de 20 series indicadas registradas, en 2 sesiones cargadas serie por serie · 1 resumida, sin series · 1 registrada como no realizada',
    '3 días sin registro: no hay dato.',
  ]);
  assert.deepEqual(sesionesDelPeriodoEnPalabras([], 0), ['Sin sesiones registradas en el período.']);
  assert.deepEqual(sesionesDelPeriodoEnPalabras([], 1), ['Sin sesiones registradas en el período.', '1 día sin registro: no hay dato.']);
  for (const t of texto) {
    assert.deepEqual(terminosProhibidosDeEntrenamientoEn(t), [], t);
    assert.doesNotMatch(t, /volumen|%|cumplimiento|adherencia/i);
  }
});
