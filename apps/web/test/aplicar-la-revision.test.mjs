/**
 * Crítica de Elián del 2026-12-10, sin React (`src/app/pro/advisees/aplicar-la-revision.ts`):
 *  1. El botón dice lo que hace según el resultado; con «Ajustar», «Preparar el plan ajustado», y una línea con lo que
 *     pasa y que el plan vigente no cambia hasta activar.
 *  2. Si no se puede aplicar, la causa concreta (`details.reason`) con su salida: el borrador que ya hay (con su fecha),
 *     sin plan activo, el seguimiento cerrado o cambiado.
 *  3. «Revisión pendiente desde…» con una revisión registrada y sin aplicar dice qué falta, en lugar de solo «pendiente».
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const A = await import('../src/app/pro/advisees/aplicar-la-revision.ts');
const { terminosProhibidosEn, terminosProhibidosDeEntrenamientoEn } = await import('@be/domain');

const RESULTADOS = ['MAINTAIN', 'ADJUST', 'REPLACE', 'RESCHEDULE_REVIEW', 'CHANGE_OBJECTIVE', 'FINALIZE'];
const enPalabras = (i) => `día ${i.slice(0, 10)}`;
const rechazo = (codigo, noAplicable) => ({ ok: false, tipo: 'API', status: 422, codigo, issues: [], ...(noAplicable ? { noAplicable } : {}) });

test('el botón dice lo que hace según el resultado, con la línea de lo que pasa', () => {
  assert.deepEqual(A.queHaceElBoton('ADJUST').boton, 'Preparar el plan ajustado');
  assert.match(A.queHaceElBoton('ADJUST').linea, /y lo abre\. El plan vigente no cambia hasta que actives el borrador\.$/);
  assert.equal(A.queHaceElBoton('REPLACE').boton, 'Preparar el plan que lo reemplaza');
  assert.equal(A.queHaceElBoton('RESCHEDULE_REVIEW').boton, 'Reprogramar la revisión');
  assert.equal(A.queHaceElBoton('FINALIZE').boton, 'Cerrar el seguimiento');
  const botones = RESULTADOS.map((r) => A.queHaceElBoton(r).boton);
  assert.equal(new Set(botones).size, RESULTADOS.length, 'cada resultado, su verbo');
  for (const b of botones) assert.doesNotMatch(b, /Aplicar próxima acción|Aplicar continuidad/);
  // Los que preparan un borrador son los que lo abren al aplicar.
  assert.deepEqual([...A.PREPARAN_UN_BORRADOR].sort(), ['ADJUST', 'REPLACE']);
});

test('la causa concreta, con su salida', () => {
  const borrador = A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'DRAFT_EXISTS', draftPlanId: 'p', draftSince: '2026-12-08T15:00:00.000Z' }), 'training', enPalabras);
  assert.equal(borrador.mensaje, 'Ya hay un borrador del plan de Entrenamiento (del día 2026-12-08). Abrilo para ajustarlo ahí, o usalo como el plan ajustado de esta revisión.');
  assert.deepEqual({ ...borrador, mensaje: undefined }, { mensaje: undefined, borrador: true, usarElBorrador: true, irAlPlan: false, actualizar: false });
  // El de otra revisión: se abre, pero esta no se aplica sobre él.
  const ajeno = A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'DRAFT_EXISTS', adoptable: false }), 'training', enPalabras);
  assert.deepEqual([ajeno.borrador, ajeno.usarElBorrador], [true, false]);
  assert.match(ajeno.mensaje, /el de otra revisión\. Abrilo y activalo o descartalo/);
  // Sin la fecha, sin paréntesis; en Nutrición, con su nombre.
  assert.match(A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'DRAFT_EXISTS' }), 'nutrition', enPalabras).mensaje, /^Ya hay un borrador del plan de Nutrición\. Abrilo/);
  const sinPlan = A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'NO_ACTIVE_PLAN' }), 'training', enPalabras);
  assert.equal(sinPlan.irAlPlan, true);
  assert.match(sinPlan.mensaje, /No hay un plan de Entrenamiento activo/);
  assert.match(A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'PROCESS_CLOSED' }), 'training', enPalabras).mensaje, /está cerrado/);
  assert.equal(A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'PROCESS_CHANGED' }), 'training', enPalabras).actualizar, true);
  // Una API vieja, sin causa: el texto general de antes.
  assert.equal(A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE'), 'training', enPalabras).mensaje, A.COPY_APLICAR.noAplicableAhora);
  assert.equal(A.porQueNoSeAplica(rechazo('REVIEW_ALREADY_APPLIED'), 'training', enPalabras).mensaje, A.COPY_APLICAR.yaAplicada);
  // Los demás rechazos, como cualquier escritura.
  assert.equal(A.porQueNoSeAplica(rechazo('VERSION_CONFLICT'), 'training', enPalabras), null);
  assert.equal(A.porQueNoSeAplica({ ok: false, tipo: 'RED' }, 'training', enPalabras), null);
});

test('«Revisión pendiente» con una revisión registrada y sin aplicar dice qué falta', () => {
  const pendiente = { pending: true, since: '2026-12-05' };
  const sinAplicar = { result: 'ADJUST', recordedAt: '2026-12-10T14:00:00.000Z', application: null };
  const aviso = A.avisoDeLaRevisionPendiente(pendiente, sinAplicar, enPalabras);
  assert.equal(aviso.tipo, 'sin-aplicar');
  assert.equal(aviso.texto, 'Registraste la revisión del día 2026-12-10 («Ajustar»), pero falta «Preparar el plan ajustado». Hasta entonces la revisión sigue pendiente, y la fecha de la próxima se acuerda al hacerlo.');
  // Aplicada la última, el aviso de siempre; sin pendiente, nada.
  assert.deepEqual(A.avisoDeLaRevisionPendiente(pendiente, { ...sinAplicar, application: { appliedAt: 'x' } }, enPalabras), { tipo: 'pendiente', texto: 'Revisión pendiente desde el día 2026-12-05.' });
  assert.deepEqual(A.avisoDeLaRevisionPendiente(pendiente, null, enPalabras), { tipo: 'pendiente', texto: 'Revisión pendiente desde el día 2026-12-05.' });
  assert.equal(A.avisoDeLaRevisionPendiente({ pending: false, since: null }, sinAplicar, enPalabras), null);
});

test('los textos nuevos pasan las listas de términos', () => {
  const textos = [
    ...RESULTADOS.flatMap((r) => Object.values(A.queHaceElBoton(r))),
    ...Object.values(A.COPY_APLICAR),
    ...['DRAFT_EXISTS', 'NO_ACTIVE_PLAN', 'PROCESS_CLOSED', 'PROCESS_CHANGED'].map((reason) => A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason }), 'training', enPalabras).mensaje),
    A.porQueNoSeAplica(rechazo('CONTINUITY_ACTION_NOT_APPLICABLE', { reason: 'DRAFT_EXISTS', adoptable: false }), 'training', enPalabras).mensaje,
    A.avisoDeLaRevisionPendiente({ pending: true, since: '2026-12-05' }, { result: 'REPLACE', recordedAt: '2026-12-10T14:00:00.000Z', application: null }, enPalabras).texto,
  ];
  for (const t of textos) {
    assert.deepEqual(terminosProhibidosEn(t), [], t);
    assert.deepEqual(terminosProhibidosDeEntrenamientoEn(t), [], t);
    assert.doesNotMatch(t, /cumplimiento|adherencia|volumen|px|%/i, t);
  }
});
