/**
 * El Resumen de Entrenamiento para quien entrena (Dirección, 1/12): la aritmética de `resumen-del-entrenador.ts`, con sus
 * bordes, y el montaje en el Resumen y en las revisiones, leyendo el código.
 *
 * Bordes probados: sin datos, una sola sesión, kg y lb, el calentamiento afuera, la corrección que rige (`effectiveView`),
 * los datos dudosos (0 repeticiones, carga absurda, sesión de más de 4 h, descanso de más de 10 min) y una sesión de las
 * 23:30 de Argentina, que es de su día civil y no del día siguiente en UTC.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const dominio = await import('@be/domain');
const R = await import('../src/app/pro/advisees/training/resumen-del-entrenador.ts');
const { sesionesPorSemana } = await import('../src/app/pro/advisees/training/semanas-del-resumen.ts');

const RAIZ = fileURLToPath(new URL('../src/app/pro/advisees/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SENTADILLA = ID(901);
const PRESS = ID(902);
const ZONA = 'America/Argentina/Buenos_Aires';

/** Una serie registrada, escrita por la persona. */
const serie = (setIndex, carga, reps, rir = null, extra = {}) => ({
  setIndex,
  load: carga === null ? null : { value: carga, unit: extra.unit ?? 'kg' },
  completedRepetitions: reps,
  rir,
  perceivedExertion: null,
  recordedAs: 'TYPED',
  fieldOrigins: { load: 'PERSON', completedRepetitions: 'PERSON', ...(rir === null ? {} : { rir: 'PERSON' }) },
  ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'unit')),
});

/** Una prescripción con sus series indicadas (la primera, de calentamiento, si se pide). */
const prescripcion = (id, exerciseId, nombre, n = 3, { calentamiento = false, rir = 2, reps = { value: 8 } } = {}) => ({
  prescriptionId: id,
  order: 1,
  exerciseId,
  exerciseVersionId: ID(800),
  exerciseName: nombre,
  sets: [...(calentamiento ? [{ setIndex: 1, repetitions: { value: 10 }, note: null, setKind: 'WARM_UP' }] : []), ...Array.from({ length: n }, (_, k) => ({ setIndex: k + 1 + (calentamiento ? 1 : 0), repetitions: reps, note: null }))],
  intensity: rir === null ? null : { criterion: 'RIR', target: { value: rir, reference: null } },
  suggestedLoad: null,
  professionalParameters: [],
  note: null,
});

let correlativo = 0;
/** Una ejecución registrada por serie. `ejercicios`: [{ prescripcion, series, sustituido? }]. */
function ejecucion(date, ejercicios, { occurredAt = `${date}T12:00:00.000Z`, condicion = 'COMPLETED', correccion = null, label = 'Piernas A', planId = ID(700) } = {}) {
  correlativo += 1;
  const registro = (lista) => ({
    granularity: 'SET',
    sessionCondition: condicion,
    reason: null,
    exercises: lista.map((e) => ({
      prescriptionId: e.prescripcion.prescriptionId,
      prescribedExerciseVersionId: ID(800),
      prescribedExerciseName: e.prescripcion.exerciseName,
      performedExerciseVersionId: e.sustituido ? ID(850) : ID(800),
      performedExerciseName: e.sustituido ? 'Prensa de piernas' : e.prescripcion.exerciseName,
      substituted: !!e.sustituido,
      sets: e.series,
      executionSummary: null,
    })),
    sessionSummary: null,
  });
  return {
    executionId: ID(1000 + correlativo),
    state: 'REGISTERED',
    adviseeId: ID(1),
    planId,
    snapshotDigest: 'a'.repeat(64),
    occurrenceId: ID(2000 + correlativo),
    date,
    timeZone: ZONA,
    plannedSession: { sessionId: 's1', label, order: 1, instructions: null, prescriptions: ejercicios.map((e) => e.prescripcion), blockId: 'b1', blockLabel: 'Base', microcycleId: null, microcycleLabel: null },
    original: registro(ejercicios),
    corrections: correccion ? [{ correctionId: ID(3000 + correlativo), previousCorrectionId: null, reason: 'corrijo', correction: registro(correccion), author: { id: ID(1), displayName: 'Diego' }, authorRole: 'ADVISEE', recordedAt: occurredAt }] : [],
    effectiveView: correccion ? { kind: 'CORRECTED', correctionId: ID(3000 + correlativo) } : { kind: 'ORIGINAL' },
    occurredAt,
    recordedAt: occurredAt,
  };
}

const HOY = '2026-12-04';
const SEMANAS = sesionesPorSemana([], HOY).map(({ desde, hasta }) => ({ desde, hasta }));
const P_SENT = prescripcion('p-sent', SENTADILLA, 'Sentadilla trasera con barra', 3, { calentamiento: true });
const P_PRESS = prescripcion('p-press', PRESS, 'Press de banca plano con barra', 3);

test('Sin datos: el tablero está vacío, sin dudosas, y no inventa ejercicios', () => {
  const t = R.tableroPorEjercicio({ ejecuciones: [], semanas: SEMANAS });
  assert.deepEqual(t, { filas: [], mas: 0, dudosas: 0 });
  assert.deepEqual(R.tableroPorEjercicio({ ejecuciones: [], semanas: [] }), { filas: [], mas: 0, dudosas: 0 });
});

test('Una sola sesión: «nuevo esta semana», sus series sin el calentamiento y el 1RM con Epley', () => {
  const x = ejecucion('2026-12-02', [{ prescripcion: P_SENT, series: [serie(1, 40, 10, null, { setKind: 'WARM_UP' }), serie(2, 100, 5, 1), serie(3, 100, 5, 2), serie(4, 95, 6, 2)] }]);
  const { filas } = R.tableroPorEjercicio({ ejecuciones: [x], semanas: SEMANAS });
  assert.equal(filas.length, 1);
  const f = filas[0];
  assert.equal(f.nombre, 'Sentadilla trasera con barra');
  assert.equal(f.exerciseId, SENTADILLA);
  assert.equal(f.estaSemana.series, 3, 'el calentamiento no cuenta');
  assert.equal(f.estaSemana.sesiones, 1);
  assert.deepEqual(f.estaSemana.mejor.carga, { value: 100, unit: 'kg' });
  assert.equal(f.estaSemana.mejor.repeticiones, 5);
  // RM-34: de la sesión, la serie que entra con más carga (100 × 5 a RIR 1, la primera); 100 × (30 + 6) / 30 = 120.
  assert.deepEqual(f.estaSemana.unoRM, { value: 120, unit: 'kg' });
  assert.equal(f.anterior, null);
  assert.equal(R.textoDelCambio(f.cambio), 'nuevo esta semana');
  assert.deepEqual(f.tendencia, [null, null, null, 120]);
  assert.equal(f.queDibuja, 'unoRM');
  // Lo indicado de la última sesión, sin el calentamiento: 3 series de 8 a RIR 2.
  assert.equal(f.indicado, '3 × 8 · RIR 2');
  assert.equal(R.textoDeLaSerie(f.estaSemana.mejor, 'RIR'), '100 kg × 5 · RIR 1');
});

test('Esta semana frente a la anterior: «+5 kg en el 1RM estimado», «sin cambio» y la carga cuando no hay 1RM', () => {
  const antes = ejecucion('2026-11-25', [{ prescripcion: P_SENT, series: [serie(2, 100, 5, 2), serie(3, 100, 5, 2)] }, { prescripcion: P_PRESS, series: [serie(1, 60, 15, null)] }]);
  const ahora = ejecucion('2026-12-01', [{ prescripcion: P_SENT, series: [serie(2, 105, 5, 2), serie(3, 105, 5, 2), serie(4, 105, 5, 2)] }, { prescripcion: P_PRESS, series: [serie(1, 60, 15, null)] }]);
  const { filas } = R.tableroPorEjercicio({ ejecuciones: [antes, ahora], semanas: SEMANAS });
  assert.deepEqual(filas.map((f) => f.nombre), ['Sentadilla trasera con barra', 'Press de banca plano con barra'], 'primero el de más series esta semana');
  // 100 × 37/30 = 123,33 → 123,5; 105 × 37/30 = 129,5.
  assert.equal(R.textoDelCambio(filas[0].cambio), '+6 kg en el 1RM estimado');
  // 15 repeticiones sin RIR: no hay 1RM, se compara la mejor serie.
  assert.equal(filas[1].estaSemana.unoRM, null);
  assert.equal(R.textoDelCambio(filas[1].cambio), 'sin cambio');
  assert.equal(filas[1].queDibuja, 'carga');
});

test('Un período de 8 días: el tablero compara dos semanas de 7 días y lee los días de antes del período', () => {
  // «Preparar la revisión» del 24/11 al 1/12 (desde la última revisión): 8 días. Antes, el tablero comparaba la última
  // semana con «24 nov al 24 nov» y decía «sin registros» antes y «nuevo en la última semana» a lo de hace meses.
  const periodo = { desde: '2026-11-24', hasta: '2026-12-01' };
  const { semanas, antes } = R.semanasDelTableroDelPeriodo(periodo);
  assert.deepEqual(semanas, [
    { desde: '2026-11-04', hasta: '2026-11-10' },
    { desde: '2026-11-11', hasta: '2026-11-17' },
    { desde: '2026-11-18', hasta: '2026-11-24' },
    { desde: '2026-11-25', hasta: '2026-12-01' },
  ]);
  assert.ok(semanas.every((s) => dominio.diasEntreFechas(s.desde, s.hasta) === 6), 'cada tramo, 7 días');
  // Lo que hay que leer además del período: del 4/11 al 23/11.
  assert.deepEqual(antes, { desde: '2026-11-04', hasta: '2026-11-23' });
  // Con lo de antes, la sentadilla del 20/11 es «los 7 anteriores» de la del 27/11: hay cambio, no «nuevo».
  const deAntes = ejecucion('2026-11-20', [{ prescripcion: P_SENT, series: [serie(2, 100, 5, 2)] }]);
  const delPeriodo = ejecucion('2026-11-27', [{ prescripcion: P_SENT, series: [serie(2, 105, 5, 2)] }]);
  const [f] = R.tableroPorEjercicio({ ejecuciones: [deAntes, delPeriodo], semanas }).filas;
  assert.equal(f.anterior.series, 1);
  assert.equal(R.textoDelCambio(f.cambio, 'en la última semana'), '+6 kg en el 1RM estimado');
  assert.deepEqual(f.tendencia.map((v) => v !== null), [false, false, true, true]);
  // Las semanas del gráfico del período, en cambio, son las del período: la primera, de un día, incompleta.
  const delGrafico = sesionesPorSemana([delPeriodo], periodo.hasta, 4, periodo.desde);
  assert.deepEqual(delGrafico.map((s) => [s.desde, s.hasta, s.dias]), [['2026-11-24', '2026-11-24', 1], ['2026-11-25', '2026-12-01', 7]]);
  // Con esos tramos (lo de antes), el tablero no tendría con qué comparar: es lo que no tiene que volver a pasar.
  const conElDia = R.tableroPorEjercicio({ ejecuciones: [deAntes, delPeriodo], semanas: delGrafico }).filas[0];
  assert.equal(conElDia.anterior, null);
  // Un período de 28 días o más ya trae todo: no se lee nada más.
  assert.equal(R.semanasDelTableroDelPeriodo({ desde: '2026-10-26', hasta: '2026-11-23' }).antes, null);
  assert.equal(R.semanasDelTableroDelPeriodo({ desde: '2026-10-27', hasta: '2026-11-23' }).antes, null);
  assert.deepEqual(R.semanasDelTableroDelPeriodo({ desde: '2026-10-28', hasta: '2026-11-23' }).antes, { desde: '2026-10-27', hasta: '2026-10-27' });
});

test('Sin registros en los 7 anteriores pero sí antes: no es «nuevo», dice cuándo fue la última vez', () => {
  // Una rutina que alterna: el press, el 13/11 y el 3/12; nada del 21 al 27/11.
  const a = ejecucion('2026-11-13', [{ prescripcion: P_PRESS, series: [serie(1, 80, 5, 2)] }]);
  const b = ejecucion('2026-12-03', [{ prescripcion: P_PRESS, series: [serie(1, 80, 5, 2)] }]);
  const [f] = R.tableroPorEjercicio({ ejecuciones: [a, b], semanas: SEMANAS }).filas;
  assert.equal(f.anterior, null);
  assert.deepEqual(f.cambio, { tipo: 'sin-la-anterior', ultima: '2026-11-13' });
  assert.equal(R.textoDelCambio(f.cambio, 'en la última semana'), 'sin registros en los 7 anteriores; antes, el 13 nov');
  // Sin nada antes en lo leído, sí: «nuevo».
  assert.equal(R.tableroPorEjercicio({ ejecuciones: [b], semanas: SEMANAS }).filas[0].cambio.tipo, 'nuevo');
  assert.equal(R.textoDelCambio({ tipo: 'sin-la-anterior', ultima: '2026-09-05' }), 'sin registros en los 7 anteriores; antes, el 5 sept');
});

test('Las series sin zonas se dicen por origen: del catálogo de BE (Administración) o propias («Mis ejercicios»)', () => {
  const OTRO = ID(903);
  const x = ejecucion('2026-12-02', [
    { prescripcion: P_PRESS, series: [serie(1, 80, 8, 2), serie(2, 80, 8, 2)] },
    { prescripcion: P_SENT, series: [serie(2, 100, 5, 2)] },
    { prescripcion: prescripcion('p-otro', OTRO, 'Remo propio', 1), series: [serie(1, 40, 10, 2)] },
    { prescripcion: prescripcion('p-sust', ID(904), 'Prensa', 1), series: [serie(1, 150, 10, 2)], sustituido: true },
  ]);
  const fichas = new Map([
    [PRESS, { origen: R.origenDeLaProcedencia('BE_SYNTHETIC_SEED'), zonas: [] }],
    [SENTADILLA, { origen: R.origenDeLaProcedencia('CONTROLLED_IMPORT'), zonas: [{ zoneId: 'cuadriceps', role: 'PRIMARY' }] }],
    [OTRO, { origen: R.origenDeLaProcedencia('PROFESSIONAL_MANUAL'), zonas: [] }],
  ]);
  const r = R.seriesSinZonasPorOrigen(R.seriesDeTrabajo([x]).series, fichas, SEMANAS[3]);
  // El press (catálogo, sin zonas): 2; el remo (propio): 1; la sustitución: 1; la sentadilla tiene zonas.
  assert.deepEqual(r, { catalogo: 2, propios: 1, otros: 1 });
  assert.deepEqual(R.seriesSinZonasPorOrigen(R.seriesDeTrabajo([x]).series, fichas, SEMANAS[0]), { catalogo: 0, propios: 0, otros: 0 });
  const pieza = leer('training/lo-que-mira-el-entrenador.tsx');
  assert.match(pieza, /«Catálogo de BE» → «Ejercicios»/);
  assert.match(pieza, /«Mis ejercicios»/);
  // Sin zonas en ningún ejercicio, el texto va solo, a lo ancho: sin la columna de la figura.
  assert.match(pieza, /if \(r\.zonas\.length === 0\) return textoSinZonas;/);
});

test('Más de 12 repeticiones equivalentes, RIR sin escribir o carga rápida: sin 1RM, solo carga × repeticiones', () => {
  assert.equal(R.entraEnElUnoRM(serie(1, 80, 11, 2)), false, '13 equivalentes');
  assert.equal(R.entraEnElUnoRM(serie(1, 80, 10, 2)), true);
  assert.equal(R.entraEnElUnoRM(serie(1, 80, 8, null)), false, 'sin RIR no se supone uno');
  assert.equal(R.entraEnElUnoRM(serie(1, 80, 8, 3)), false, 'RIR mayor que 2');
  assert.equal(R.entraEnElUnoRM(serie(1, 80, 8, 1, { recordedAs: 'AS_PLANNED' })), false, 'tildada: son los valores del plan');
  assert.equal(R.entraEnElUnoRM(serie(1, 80, 8, 1, { fieldOrigins: { load: 'PLAN', completedRepetitions: 'PERSON', rir: 'PERSON' } })), false);
  assert.equal(R.entraEnElUnoRM(serie(1, null, 8, 1)), false, 'sin carga');
});

test('kg y lb: no se comparan ni se convierten', () => {
  const antes = ejecucion('2026-11-26', [{ prescripcion: P_SENT, series: [serie(2, 100, 5, 2)] }]);
  const ahora = ejecucion('2026-12-02', [{ prescripcion: P_SENT, series: [serie(2, 225, 5, 2, { unit: 'lb' })] }]);
  const [f] = R.tableroPorEjercicio({ ejecuciones: [antes, ahora], semanas: SEMANAS }).filas;
  assert.equal(f.estaSemana.unoRM.unit, 'lb');
  assert.equal(R.textoDelCambio(f.cambio), 'en otra unidad: no se compara');
  // La tendencia va en la unidad de lo más reciente: la semana en kg queda sin punto.
  assert.deepEqual(f.tendencia.map((v) => v !== null), [false, false, false, true]);
});

test('La corrección que rige reemplaza al original (effectiveView)', () => {
  const x = ejecucion('2026-12-02', [{ prescripcion: P_PRESS, series: [serie(1, 800, 5, 2)] }], { correccion: [{ prescripcion: P_PRESS, series: [serie(1, 80, 5, 2)] }] });
  const t = R.tableroPorEjercicio({ ejecuciones: [x], semanas: SEMANAS });
  assert.deepEqual(t.filas[0].estaSemana.mejor.carga, { value: 80, unit: 'kg' });
  assert.equal(t.dudosas, 0, 'el 800 del original no rige: no es un dato dudoso');
  // Una cadena que no se resuelve no aporta nada.
  const rota = { ...x, effectiveView: { kind: 'NOT_RESOLVABLE' } };
  assert.equal(R.tableroPorEjercicio({ ejecuciones: [rota], semanas: SEMANAS }).filas.length, 0);
});

test('Los datos dudosos quedan afuera de las cuentas y se dicen', () => {
  const x = ejecucion('2026-12-02', [{ prescripcion: P_PRESS, series: [serie(1, 80, 5, 2), serie(2, 80, 0, null), serie(3, 900, 5, 2)] }]);
  const t = R.tableroPorEjercicio({ ejecuciones: [x], semanas: SEMANAS });
  assert.equal(t.filas[0].estaSemana.series, 1);
  assert.deepEqual(t.filas[0].estaSemana.mejor.carga, { value: 80, unit: 'kg' });
  assert.equal(t.dudosas, 2);
  assert.equal(dominio.textoDeLosDudosos(2), '2 datos dudosos sin contar');
  assert.equal(dominio.textoDeLosDudosos(1), '1 dato dudoso sin contar');
  assert.equal(dominio.textoDeLosDudosos(0), null);
  assert.equal(dominio.esSerieDudosa({ completedRepetitions: 5, load: { value: 1100, unit: 'lb' } }), false, '1100 lb es el tope, todavía creíble');
  assert.equal(dominio.esSerieDudosa({ completedRepetitions: 5, load: { value: 501, unit: 'kg' } }), true);
  // Una sesión de más de 4 h no da minutos y se cuenta; un descanso de más de 10 min no entra en la mediana.
  const s = R.sesionesConSuTiempo([x], [{ executionId: x.executionId, rating: 7, durationMinutes: 300, durationSource: 'DECLARED' }]);
  assert.equal(s.dudosas, 1);
  assert.equal(s.sesiones[0].minutos, null);
  assert.equal(s.sesiones[0].esfuerzo, 7);
  const d = R.descansosDeLaSesion([
    { duration: { ms: 90_000, quality: 'MEASURED' }, recommendedSeconds: 120 },
    { duration: { ms: 150_000, quality: 'MEASURED' }, recommendedSeconds: 120 },
    { duration: { ms: 100_000, quality: 'MEASURED' }, recommendedSeconds: 90 },
    { duration: { ms: 900_000, quality: 'MEASURED' }, recommendedSeconds: 120 },
    { duration: { ms: 60_000, quality: 'ESTIMATED' }, recommendedSeconds: 120 },
  ]);
  assert.deepEqual(d, { medianaMedida: 100_000, medianaIndicada: 120_000, medidos: 3, dudosos: 1 });
  assert.deepEqual(R.descansosDeLaSesion([]), { medianaMedida: null, medianaIndicada: null, medidos: 0, dudosos: 0 });
  assert.equal(R.mediana([1, 100, 2, 3]), 2.5);
});

test('Una sesión de las 23:30 de Argentina cae en su día civil, no en el del UTC', () => {
  // El 27/11 a las 23:30 en Buenos Aires son las 02:30 del 28/11 en UTC: la semana anterior termina el 27/11.
  const x = ejecucion('2026-11-27', [{ prescripcion: P_PRESS, series: [serie(1, 80, 5, 2)] }], { occurredAt: '2026-11-28T02:30:00.000Z' });
  const [f] = R.tableroPorEjercicio({ ejecuciones: [x], semanas: SEMANAS }).filas;
  assert.equal(f.estaSemana, null, 'no es de esta semana (28/11 al 4/12)');
  assert.equal(f.anterior.series, 1);
  assert.equal(R.textoDelCambio(f.cambio), 'sin registros esta semana');
  const z = R.seriesPorMusculo(R.seriesDeTrabajo([x]).series, new Map([[PRESS, [{ zoneId: 'pectoral', role: 'PRIMARY' }]]]), SEMANAS.slice(2));
  assert.deepEqual(z.zonas[0].porTramo, [1, null]);
  // La activación de una versión a las 23:30 también es de su día civil.
  assert.deepEqual(R.vigenciasDeLasVersiones([{ planId: 'a', activatedAt: '2026-11-28T02:30:00.000Z' }], ZONA, { desde: '2026-11-07', hasta: HOY }), [{ planId: 'a', desde: '2026-11-27', hasta: HOY }]);
});

test('Las marcas son neutras: el RIR escrito frente al indicado y la misma carga varias semanas', () => {
  const ejecuciones = ['2026-11-12', '2026-11-19', '2026-11-26', '2026-12-03'].map((d, k) =>
    ejecucion(d, [{ prescripcion: P_PRESS, series: [serie(1, 80, 8, k === 3 ? 0 : 2), serie(2, 80, 8, k === 3 ? 1 : 2), serie(3, 80, 8, 3)] }]),
  );
  const [f] = R.tableroPorEjercicio({ ejecuciones, semanas: SEMANAS }).filas;
  assert.deepEqual(f.marcas, ['RIR registrado más bajo que el indicado en 2 series', 'RIR registrado más alto que el indicado en 1 serie', 'misma mejor carga (80 kg) en las últimas 4 semanas']);
  // En RPE, la escala va al revés.
  const enRpe = R.tableroPorEjercicio({ ejecuciones, semanas: SEMANAS, notacionPorPlan: new Map([[ID(700), 'RPE']]) }).filas[0];
  assert.equal(enRpe.marcas[0], 'RPE registrado más alto que el indicado en 2 series');
  assert.equal(enRpe.indicado, '3 × 8 · RPE 8');
  // El objetivo de cada serie (API-SER-01) pisa la intensidad de la prescripción.
  const objetivos = new Map([[ID(700), new Map([['p-press', [1, 2, 3].map((setIndex) => ({ setIndex, target: { rir: 0, suggestedLoad: null }, targetOrigin: { rir: 'SET', suggestedLoad: 'NONE' } }))]])]]);
  const conObjetivos = R.tableroPorEjercicio({ ejecuciones, semanas: SEMANAS, objetivos }).filas[0];
  assert.deepEqual(conObjetivos.marcas.slice(0, 1), ['RIR registrado más alto que el indicado en 2 series']);
  for (const m of [...f.marcas, ...enRpe.marcas]) {
    assert.deepEqual(dominio.terminosProhibidosDeEntrenamientoEn(m), [], m);
    assert.deepEqual(dominio.terminosProhibidosDeFuerzaEn(m), [], m);
  }
});

test('Una sustitución no suma al prescripto: va con el nombre de lo que se hizo y sin historial', () => {
  const x = ejecucion('2026-12-02', [{ prescripcion: P_SENT, series: [serie(2, 150, 10, 2)], sustituido: true }]);
  const [f] = R.tableroPorEjercicio({ ejecuciones: [x], semanas: SEMANAS }).filas;
  assert.equal(f.nombre, 'Prensa de piernas');
  assert.equal(f.exerciseId, null);
  assert.equal(f.indicado, null);
});

test('El tablero muestra cinco ejercicios y cuenta los demás', () => {
  const ps = Array.from({ length: 7 }, (_, k) => prescripcion(`p${k}`, ID(950 + k), `Ejercicio ${k}`, 1));
  const x = ejecucion('2026-12-02', ps.map((p, k) => ({ prescripcion: p, series: Array.from({ length: k + 1 }, (_, i) => serie(i + 1, 20, 10, 2)) })));
  const t = R.tableroPorEjercicio({ ejecuciones: [x], semanas: SEMANAS });
  assert.equal(t.filas.length, 5);
  assert.equal(t.mas, 2);
  assert.equal(t.filas[0].nombre, 'Ejercicio 6');
});

test('Previstas por semana: la agenda de la versión que regía, con sus fases; sin días, ninguna', () => {
  // Lunes y jueves desde el 2/11; la versión rige desde el 16/11.
  const agenda = { startDate: '2026-11-02', sessions: [{ sessionId: 's1', weekdays: ['MONDAY', 'THURSDAY'] }], moves: [] };
  const plan = { agenda, planning: null, blocks: [{ blockId: 'b1', sessions: [{ sessionId: 's1' }], microcycles: [] }] };
  const vig = R.vigenciasDeLasVersiones([{ planId: 'v1', activatedAt: '2026-11-16T13:00:00.000Z' }], ZONA, { desde: '2026-11-07', hasta: HOY });
  const r = R.previstasPorSemana(SEMANAS, vig, new Map([['v1', plan]]));
  assert.equal(r.conDias, true);
  // 7-13/11 no regía (null, no cero); 14-20/11 desde el 16: lunes 16 y jueves 19; 21-27: 23 y 26; 28/11-4/12: 30 y 3.
  assert.deepEqual(r.valores, [null, 2, 2, 2]);
  // Un movimiento de fecha se respeta: el 30/11 pasa al 5/12, que todavía no llegó, y la última semana queda con una.
  const movido = R.previstasPorSemana(SEMANAS, vig, new Map([['v1', { ...plan, agenda: { ...agenda, moves: [{ sessionId: 's1', from: '2026-11-30', to: '2026-12-05' }] } }]]));
  assert.deepEqual(movido.valores, [null, 2, 2, 1]);
  // Sin días asignados (las Plantillas de BE vienen así): ninguna prevista.
  const sinDias = R.previstasPorSemana(SEMANAS, vig, new Map([['v1', { ...plan, agenda: null }]]));
  assert.deepEqual(sinDias, { valores: [null, null, null, null], conDias: false });
  // Una versión que no se pudo leer deja sus días sin saber.
  assert.equal(R.previstasPorSemana(SEMANAS, vig, new Map()).conDias, false);
  // Dos versiones: la vieja hasta el día anterior a la activación de la nueva.
  assert.deepEqual(
    R.vigenciasDeLasVersiones([{ planId: 'b', activatedAt: '2026-11-25T15:00:00.000Z' }, { planId: 'a', activatedAt: '2026-10-01T15:00:00.000Z' }], ZONA, { desde: '2026-11-07', hasta: HOY }),
    [{ planId: 'a', desde: '2026-11-07', hasta: '2026-11-24' }, { planId: 'b', desde: '2026-11-25', hasta: HOY }],
  );
});

test('La fase de hoy: «Semana 3 de 4 · Base»', () => {
  const planning = { startDate: '2026-11-16', weeks: 8, goal: null, phases: [{ blockId: 'b1', weeks: 2 }, { blockId: 'b2', weeks: 4 }] };
  const bloques = [{ blockId: 'b1', label: 'Adaptación' }, { blockId: 'b2', label: 'Base' }];
  // b2 va del 30/11 al 27/12: el 4/12 es su semana 1; el 14/12, la 3.
  assert.equal(R.textoDeLaFase(R.faseDeHoy(planning, bloques, '2026-12-14')), 'Semana 3 de 4 · Base');
  assert.equal(R.textoDeLaFase(R.faseDeHoy(planning, bloques, '2026-11-16')), 'Semana 1 de 2 · Adaptación');
  assert.equal(R.faseDeHoy(planning, bloques, '2027-02-01'), null);
  assert.equal(R.faseDeHoy(null, bloques, HOY), null);
});

test('Series efectivas por músculo: 1 principal, ½ secundaria; lo que no tiene zonas, aparte', () => {
  const a = ejecucion('2026-12-02', [{ prescripcion: P_PRESS, series: [serie(1, 80, 8, 2), serie(2, 80, 8, 2)] }, { prescripcion: P_SENT, series: [serie(2, 100, 5, 2)] }]);
  const b = ejecucion('2026-11-24', [{ prescripcion: P_PRESS, series: [serie(1, 80, 8, 2), serie(2, 80, 0, null)] }]);
  const zonas = new Map([[PRESS, [{ zoneId: 'pectoral', role: 'PRIMARY' }, { zoneId: 'triceps', role: 'SECONDARY' }]]]);
  const r = R.seriesPorMusculo(R.seriesDeTrabajo([a, b]).series, zonas, SEMANAS.slice(2));
  // De la cabeza a los pies: el pectoral antes que el tríceps.
  assert.deepEqual(r.zonas.map((z) => [z.zoneId, z.porTramo]), [['pectoral', [1, 2]], ['triceps', [0.5, 1]]]);
  assert.deepEqual(r.sinZonas, [0, 1], 'la sentadilla no tiene zonas cargadas en este mapa');
  assert.equal(R.textoDeSeriesDeLaZona(0.5), '0,5 series');
  assert.equal(R.textoDeSeriesDeLaZona(1), '1 serie');
  assert.equal(R.textoDeSeriesDeLaZona(null), '—');
  assert.deepEqual(R.seriesPorMusculo([], zonas, SEMANAS.slice(2)), { zonas: [], sinZonas: [0, 0] });
});

test('Lo que contó: las últimas notas, de la sesión más nueva, con el nombre de su sesión', () => {
  const x = ejecucion('2026-12-02', [{ prescripcion: P_PRESS, series: [serie(1, 80, 8, 2)] }], { label: 'Torso A' });
  const notas = [
    { noteId: 'n1', executionId: x.executionId, text: 'Me dolió el hombro', recordedAt: '2026-12-02T20:00:00Z', executionDate: '2026-12-02' },
    { noteId: 'n2', executionId: 'otra', text: 'Bien', recordedAt: '2026-11-20T20:00:00Z', executionDate: '2026-11-20' },
    { noteId: 'n3', executionId: x.executionId, text: 'Después mejor', recordedAt: '2026-12-02T21:00:00Z', executionDate: '2026-12-02' },
  ];
  const r = R.ultimasNotas(notas, [x], 2);
  assert.deepEqual(r.map((n) => [n.noteId, n.sesion]), [['n3', 'Torso A'], ['n1', 'Torso A']]);
  assert.equal(R.ultimasNotas(notas, [])[2].sesion, null);
  assert.deepEqual(R.ultimasNotas([], []), []);
});

// ─── El montaje, leyendo el código ────────────────────────────────────────────────────────────────────────────────────

const sinComentarios = (fuente) => fuente.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

test('El Resumen: el orden de las secciones y lo que mira quien entrena, con las ejecuciones que ya leyó', () => {
  const resumen = leer('training/resumen.tsx');
  const vista = resumen.slice(resumen.indexOf('export function VistaDeResumen'), resumen.indexOf('function LoQueMiraElEntrenador'));
  const orden = ['<PendientesDelArea', '<Estado ', '<LoQueMiraElEntrenador', 'data-recorrido="objetivo-del-area"', 'data-recorrido="evaluaciones-del-area"'];
  const lugares = orden.map((p) => vista.indexOf(p));
  assert.ok(lugares.every((l, i) => l > 0 && (i === 0 || l > lugares[i - 1])), `orden: ${lugares.join(', ')}`);
  const mira = resumen.slice(resumen.indexOf('function LoQueMiraElEntrenador'), resumen.indexOf('function Estado('));
  const adentro = ['<LoQueContoYComoFueron', 'data-recorrido="que-cambio-por-ejercicio"', '<LasUltimasSemanas', '<SeriesPorMusculo'].map((p) => mira.indexOf(p));
  assert.ok(adentro.every((l, i) => l > 0 && (i === 0 || l > adentro[i - 1])), `adentro: ${adentro.join(', ')}`);
  // Sin lecturas propias en el Resumen: las ejecuciones son las de API-TRN-21 de 28 días; lo demás lo leen sus piezas.
  assert.doesNotMatch(mira, /api\./);
  assert.match(mira, /const ejecuciones = contexto\.registeredExecutions;/);
  assert.match(mira, /usePlanesDelPeriodo\(contexto\.activePlanVersions\.map\(\(v\) => v\.planId\)\)/);
  assert.match(mira, /<SeriesPorMusculo ejecuciones=\{ejecuciones\} tramos=\{semanas\.slice\(-2\)\} \/>/);
});

test('Las lecturas nuevas, contadas: el plan por versión, las notas, el esfuerzo; las zonas al abrir y los descansos a pedido', () => {
  const pieza = leer('training/lo-que-mira-el-entrenador.tsx');
  const llamadas = [...pieza.matchAll(/api\.(\w+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(llamadas, ['contextoDeRevisionDeEntrenamiento', 'contextoDeRevisionDeEntrenamiento', 'esfuerzosDeLaSesion', 'notasDeLasSesiones', 'planConObjetivos']);
  // El contexto del período lo lee una revisión registrada, a pedido; el tablero no lee nada.
  const tablero = pieza.slice(pieza.indexOf('export function TableroPorEjercicio'), pieza.indexOf('// ─── Lo que contó'));
  assert.doesNotMatch(tablero, /api\.|useFichasVisuales/);
  const revisada = pieza.slice(pieza.indexOf('export function ElPeriodoRevisado'));
  assert.match(revisada, /api\.contextoDeRevisionDeEntrenamiento/);
  // Los días de antes de un período corto: una lectura, solo si hacen falta, por el límite de lecturas simultáneas.
  const antes = pieza.slice(pieza.indexOf('function useLoDeAntesDelPeriodo'), pieza.indexOf('export function LoDelPeriodo'));
  assert.match(antes, /if \(!desde \|\| !hasta\) \{\s+setLo\(\{ tipo: 'no-hace-falta' \}\);\s+return;/);
  assert.match(antes, /limitarLectura\(\(\) => api\.contextoDeRevisionDeEntrenamiento\(token, asesoradoId, \{ periodStart: desde, periodEnd: hasta \}\)\)/);
  const delPeriodo = pieza.slice(pieza.indexOf('export function LoDelPeriodo'), pieza.indexOf('export function ElPeriodoRevisado'));
  assert.match(delPeriodo, /useLoDeAntesDelPeriodo\(delTablero\.antes\)/);
  // Sin los días de antes, el tablero no se muestra: «sin registros» sería suponer.
  assert.match(delPeriodo, /lo\.tipo === 'no-hace-falta' \|\| lo\.tipo === 'lista' \? <TableroPorEjercicio ejecuciones=\{ejecuciones\} semanas=\{delTablero\.semanas\}/);
  // Las zonas (API-EJE-05) se leen recién al abrir la sección plegada; los descansos (API-TIE-03), al tocar «Ver descansos».
  assert.match(pieza, /\{abierta \? <ContenidoPorMusculo/);
  assert.match(pieza, /useState\(false\);\s+return \(\s+<section className="seccion seccion--media series-por-musculo"/);
  assert.match(pieza, /if \(ver\) return <DescansosDeLaSesion executionId=\{executionId\} \/>;/);
  // Las versiones se leen de a una por versión, pasando por el límite de lecturas simultáneas.
  assert.match(pieza, /ids\.map\(\(planId\) => limitarLectura\(\(\) => api\.planConObjetivos\(token, planId\)\)\)/);
});

test('Las revisiones: el período revisado y «Preparar la revisión» muestran lo mismo del período', () => {
  const rev = leer('training/revisiones.tsx');
  assert.match(rev, /<GraficoDelPeriodo>\{\(\) => <ElPeriodoRevisado desde=\{revision\.period\.start\} hasta=\{revision\.period\.end\} \/>\}<\/GraficoDelPeriodo>/);
  const formulario = rev.slice(rev.indexOf('function FormularioDeRevision'), rev.indexOf('function ItemDeRevision'));
  // Arriba de los pasos, plegable y abierto, con el contexto que ya se leyó.
  assert.ok(formulario.indexOf('<LoDelPeriodo key={periodoLeido} contexto={contexto} />') > 0);
  assert.ok(formulario.indexOf('<LoDelPeriodo key={periodoLeido} contexto={contexto} />') < formulario.indexOf('revision-nueva__columnas'));
  assert.match(formulario, /<details className="lo-del-periodo-a-la-vista" open/);
});

test('Revisión del 2/12: el período usa el ancho de la revisión, «Duración y esfuerzo» sin tabla de guiones, el recorrido y la ficha sin id', () => {
  const css = leer('../../globals.css');
  // 1. El tope de 48rem es del gráfico solo: con el tablero, el período usa el ancho de la revisión, y el gráfico va al lado
  //    del tablero según el ancho del lugar (contenedor), no el de la ventana.
  assert.match(css, /\.grafico-del-periodo__contenido:has\(> \.lo-del-periodo\) \{\s+max-width: none;/);
  assert.match(css, /\.lo-del-periodo \{\s+container-type: inline-size;/);
  assert.match(css, /@container \(min-width: 90rem\) \{\s+\.lo-del-periodo__cuerpo \{\s+grid-template-columns: minmax\(0, 26rem\) minmax\(0, 1fr\);/);
  // 4. Sin ningún dato, una línea con el aviso y un único acceso a los descansos de la última sesión; con algunos, la tabla
  //    solo con las sesiones que tienen algo.
  const pieza = leer('training/lo-que-mira-el-entrenador.tsx');
  const conto = pieza.slice(pieza.indexOf('export function LoQueContoYComoFueron'), pieza.indexOf('// ─── Series efectivas por músculo'));
  assert.match(conto, /const conAlgo = esfuerzos\.lectura\.tipo === 'lista' \? tiempos\.sesiones\.filter\(\(s\) => s\.minutos !== null \|\| s\.esfuerzo !== null\) : \[\];/);
  assert.match(conto, /\{C\.sinEsfuerzos\}<\/span> <DescansosDeLaUltima executionId=\{tiempos\.sesiones\[0\]!\.executionId\} \/>/);
  assert.match(conto, /\{conAlgo\.map\(\(s\) => \(/);
  assert.doesNotMatch(conto, /tiempos\.sesiones\.map\(/);
  // 7. El recorrido: en el primer paso «Anterior» guarda su lugar sin verse ni enfocarse; el título, sin recuadro.
  const recorrido = readFileSync(fileURLToPath(new URL('../src/components/recorrido-guiado.tsx', import.meta.url)), 'utf8');
  assert.match(recorrido, /disabled=\{indice === 0\}\s+data-sin-anterior=\{indice === 0 \? '' : undefined\}/);
  assert.match(css, /\.recorrido__acciones \[data-sin-anterior\] \{\s+visibility: hidden;/);
  assert.match(css, /\.recorrido__titulo:focus-visible \{\s+outline: none;\s+box-shadow: 0 2px 0 color-mix\(in srgb, var\(--foco\) 70%, transparent\);/);
  // 8. La ficha sin id no pide nada: «persona no encontrada» de entrada.
  const ficha = leer('workspace.tsx');
  assert.match(ficha, /useState<PanelDelResumen>\(\(\) => \(id \? \{ tipo: 'cargando' \} : \{ tipo: 'no-disponible' \}\)\)/);
  assert.match(ficha, /if \(!token \|\| !yoId \|\| !id\) return;/);
});

test('Accesible y con las palabras de BE: tablas con caption y encabezados, sin «cumplimiento», «volumen» ni juicios', () => {
  const pieza = leer('training/lo-que-mira-el-entrenador.tsx');
  const semanas = leer('training/las-ultimas-semanas.tsx');
  const puro = readFileSync(fileURLToPath(new URL('../src/app/pro/advisees/training/resumen-del-entrenador.ts', import.meta.url)), 'utf8');
  assert.equal((pieza.match(/<table /g) ?? []).length, (pieza.match(/<caption /g) ?? []).length, 'cada tabla con su caption');
  assert.equal((pieza.match(/<th scope="row"/g) ?? []).length, 3, 'cada fila con su encabezado');
  for (const [nombre, fuente] of [['la pieza', pieza], ['las semanas', semanas], ['las cuentas', puro]]) {
    // Los textos son los literales del código (sin los comentarios): `v.length % 2` es una cuenta, no un porcentaje.
    const texto = [...sinComentarios(fuente).matchAll(/'([^'\n]*)'|`([^`]*)`/g)].map((m) => m[1] ?? m[2]).join('\n');
    assert.deepEqual(dominio.terminosProhibidosDeEntrenamientoEn(texto), [], nombre);
    assert.deepEqual(dominio.terminosProhibidosDeFuerzaEn(texto), [], nombre);
    assert.doesNotMatch(texto, /volumen|mejor[óo]|empeor|adherencia|cumpli/i, nombre);
  }
  // Las anclas de cada paso del recorrido están en la pantalla.
  const pantalla = [leer('training/resumen.tsx'), pieza, semanas, leer('pendientes-del-area.tsx')].join('\n');
  for (const p of dominio.RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO.pasos) assert.ok(p.anclas.some((a) => pantalla.includes(`data-recorrido="${a}"`)), p.id);
});