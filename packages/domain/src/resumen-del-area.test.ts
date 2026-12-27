/**
 * El Resumen de cada área (aprobado por Elián el 2026-12-03) y DL-221 («Proteínas por comida»): las cuentas nuevas de sus
 * piezas. Los valores esperados están hechos a mano con los datos de cada prueba.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContrasteDescriptivo } from './contratos-nutricion';
import type { EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import type { IndicadoDeLaComida } from './indicado-del-plan';
import { loRegistradoPorComida } from './lo-registrado-por-comida';
import type { RegistroParaAnalisis } from './nutricion-del-analisis';
import {
  agendaPorDiaDeLaSemana,
  cambiosEnLasSesiones,
  cargaPorSemana,
  diasDesdeLaAnterior,
  ejerciciosConMasSesiones,
  horaEnTexto,
  horasPorComida,
  matrizDeLasComidas,
  mediaPorDiaDeLaSemana,
  minutosEnLaZona,
  proximasFechas,
  semanasCerradasDesde,
  seriesPorSemana,
} from './resumen-del-area';
import { ejeDeLasSemanas } from './vista-general-de-la-ficha';

const ZONA = 'America/Argentina/Buenos_Aires';

test('RA-01 · la media por día de la semana: solo días con cantidades y antes de hoy, con su base', () => {
  // 2026-11-30 es lunes; 2026-12-05, sábado.
  const dias = [
    { fecha: '2026-11-23', valor: 1700, estado: 'con' as const },
    { fecha: '2026-11-30', valor: 1800, estado: 'con' as const },
    { fecha: '2026-11-28', valor: 2100, estado: 'con' as const },
    { fecha: '2026-11-29', valor: null, estado: 'hueco' as const },
    { fecha: '2026-12-01', valor: 1600, estado: 'con' as const }, // hoy: no cuenta
  ];
  const m = mediaPorDiaDeLaSemana(dias, '2026-12-01');
  assert.deepEqual(m[0], { dia: 0, media: 1750, dias: 2 });
  assert.deepEqual(m[1], { dia: 1, media: null, dias: 0 });
  assert.deepEqual(m[5], { dia: 5, media: 2100, dias: 1 });
  // Un día sin cantidades no es un cero: el domingo queda sin media.
  assert.deepEqual(m[6], { dia: 6, media: null, dias: 0 });
});

test('RA-02 · a qué hora come: columnas de 10 minutos, apiladas, con la mediana y los días con sesión', () => {
  assert.equal(minutosEnLaZona('2026-11-30T10:45:00.000Z', ZONA), 7 * 60 + 45);
  assert.equal(horaEnTexto(21 * 60 + 5), '21:05');
  assert.equal(horaEnTexto(20 * 60 + 59.5), '21:00', 'una mediana entre dos minutos no da «20:60»');
  const h = horasPorComida(
    [
      { comida: 'Cena', fecha: '2026-11-30', minutos: 21 * 60 + 40 },
      { comida: 'Cena', fecha: '2026-12-01', minutos: 21 * 60 + 5 },
      { comida: 'Cena', fecha: '2026-12-02', minutos: 21 * 60 + 8 },
      { comida: 'Desayuno', fecha: '2026-11-30', minutos: 7 * 60 + 45 },
    ],
    new Set(['2026-11-30']),
  );
  assert.deepEqual(h.map((c) => c.comida), ['Desayuno', 'Cena']);
  const cena = h[1]!;
  assert.equal(cena.mediana, 21 * 60 + 8);
  assert.deepEqual(cena.puntos.map((p) => [p.columna, p.pila, p.conSesion]), [
    [21 * 60, 0, false],
    [21 * 60, 1, false],
    [21 * 60 + 40, 0, true],
  ]);
  assert.deepEqual(cena.conSesion, { registros: 1, mediana: 21 * 60 + 40 });
  // Sin el dato de Entrenamiento, nada se marca.
  assert.equal(horasPorComida([{ comida: 'Cena', fecha: '2026-11-30', minutos: 1290 }], null)[0]!.conSesion, null);
});

test('RA-03 · las comidas del plan día por día: opción, comida diferente, sin registro y día sin registros', () => {
  const comida = (label: string, registrada: boolean, diferentes: string[] = []) => ({ mealId: label, label, state: registrada ? ('REGISTERED' as const) : ('NO_DATA' as const), registeredOptionId: null, executionId: registrada ? `x-${label}` : null, differentMealExecutionIds: diferentes, quantityDifferences: [] });
  const dias: ContrasteDescriptivo['days'] = [
    { date: '2026-11-29', planId: 'p', dayTypeId: 'd', dataState: 'HAS_DATA', meals: [comida('Desayuno', true), comida('Cena', false, ['x'])], outsidePrescription: [{ executionId: 'x', description: 'pizza' }] },
    { date: '2026-11-30', planId: 'p', dayTypeId: 'd', dataState: 'HAS_DATA', meals: [comida('Desayuno', false), comida('Cena', true)], outsidePrescription: [] },
    { date: '2026-12-01', planId: 'p', dayTypeId: null, dataState: 'NO_DATA', meals: [], outsidePrescription: [] },
  ];
  const m = matrizDeLasComidas(dias, '2026-11-29', '2026-12-03', '2026-12-02');
  assert.deepEqual(m.comidas, ['Desayuno', 'Cena']);
  assert.deepEqual(m.dias.map((d) => d.estados.join(',')), ['OPCION,DIFERENTE', 'SIN_REGISTRO,OPCION', 'DIA_SIN_REGISTROS,DIA_SIN_REGISTROS', 'HOY,HOY', 'DESPUES,DESPUES']);
  assert.equal(m.cuentas.OPCION, 2);
  assert.equal(m.cuentas.DIFERENTE, 1);
  assert.equal(m.cuentas.SIN_REGISTRO, 1);
  assert.equal(m.cuentas.DIA_SIN_REGISTROS, 2);
  // Hoy sin registros y lo que viene no se cuentan.
  assert.equal(m.cuentas.HOY + m.cuentas.DESPUES, 0);
});

test('RA-04 · la agenda por día de la semana: previstas y con sesión registrada, lado a lado', () => {
  const p = (date: string, resuelta: 'COMPLETED' | 'NOT_COMPLETED' | null) => ({ date, planVersionId: 'v', sessionId: 's', sessionLabel: 'S', resolvedBy: resuelta ? { executionId: `x${date}`, date, sessionCondition: resuelta } : null });
  const r = agendaPorDiaDeLaSemana({ plannedDates: [p('2026-11-23', 'COMPLETED'), p('2026-11-30', null), p('2026-11-25', 'NOT_COMPLETED'), p('2026-12-07', null)] }, '2026-11-01', '2026-12-03');
  assert.deepEqual(r, [
    { dia: 0, previstas: 2, registradas: 1 },
    { dia: 2, previstas: 1, registradas: 0 },
  ]);
});

test('RA-05 · las series por semana: las semanas cerradas desde el inicio del tramo, con ½ por secundario', () => {
  // Hoy jueves 3 dic: la semana cerrada más nueva termina el domingo 29 nov.
  assert.deepEqual(semanasCerradasDesde('2026-10-29', '2026-12-03'), { desde: '2026-11-02', hasta: '2026-11-29', semanas: 4 });
  assert.deepEqual(semanasCerradasDesde('2026-11-30', '2026-12-03'), null);
  assert.equal(seriesPorSemana(26, 4), 6.5);
  assert.equal(seriesPorSemana(3, 0), null);
});

test('RA-06 · la carga de la semana: la suma de las sesiones con minutos; sin ninguna, null y no 0', () => {
  const eje = ejeDeLasSemanas('2026-11-16', '2026-12-03', '2026-12-03');
  const c = cargaPorSemana(eje, [
    { date: '2026-11-17', rating: 7, durationMinutes: 50, sessionLoad: 350 },
    { date: '2026-11-19', rating: 6, durationMinutes: 40, sessionLoad: 240 },
    { date: '2026-11-25', rating: 8, durationMinutes: null, sessionLoad: null },
  ]);
  assert.deepEqual(c, [
    { carga: 590, sesiones: 2 },
    { carga: null, sesiones: 0 },
    { carga: null, sesiones: 0 },
  ]);
});

/** Una sesión registrada mínima, con lo que leen las cuentas del Resumen. */
function sesion(fecha: string, ejercicios: { id: string; nombre: string; sustituto?: string }[], extra: { condicion?: string; granularidad?: string } = {}): EjecucionDeEntrenamiento {
  return {
    executionId: `x-${fecha}-${ejercicios.map((e) => e.id).join('')}`,
    date: fecha,
    effectiveView: { kind: 'ORIGINAL' },
    plannedSession: { prescriptions: ejercicios.map((e) => ({ prescriptionId: `p-${e.id}`, exerciseId: e.id.toUpperCase() })) },
    original: {
      granularity: extra.granularidad ?? 'SET',
      sessionCondition: extra.condicion ?? 'COMPLETED',
      reason: null,
      sessionSummary: null,
      exercises: ejercicios.map((e) => ({
        prescriptionId: `p-${e.id}`,
        prescribedExerciseVersionId: 'v',
        prescribedExerciseName: e.nombre,
        performedExerciseVersionId: 'v',
        performedExerciseName: e.sustituto ?? e.nombre,
        substituted: e.sustituto !== undefined,
        sets: [],
        executionSummary: null,
      })),
    },
    corrections: [],
  } as unknown as EjecucionDeEntrenamiento;
}

test('RA-07 · lo que cambió en la sesión y los ejercicios con más sesiones, del registro vigente', () => {
  const xs = [
    sesion('2026-11-20', [{ id: 'a', nombre: 'Sentadilla' }, { id: 'b', nombre: 'Hip thrust', sustituto: 'Puente de glúteos' }]),
    sesion('2026-11-27', [{ id: 'a', nombre: 'Sentadilla' }, { id: 'b', nombre: 'Hip thrust', sustituto: 'Puente de glúteos' }]),
    sesion('2026-11-25', [{ id: 'c', nombre: 'Remo' }], { granularidad: 'EXERCISE_OR_SESSION' }),
    sesion('2026-11-26', [{ id: 'a', nombre: 'Sentadilla' }], { condicion: 'NOT_COMPLETED' }),
    sesion('2026-10-01', [{ id: 'a', nombre: 'Sentadilla' }]),
  ];
  const c = cambiosEnLasSesiones(xs, '2026-11-01', '2026-12-03');
  assert.deepEqual(c.sustituciones, [{ prescripto: 'Hip thrust', realizado: 'Puente de glúteos', veces: 2, ultima: '2026-11-27' }]);
  assert.equal(c.resumidas, 1);
  // Lo sustituido no cuenta para su ejercicio; lo «no realizado» y lo de fuera del período, tampoco.
  assert.deepEqual(ejerciciosConMasSesiones(xs, '2026-11-01', '2026-12-03'), [
    { exerciseId: 'a', nombre: 'Sentadilla', sesiones: 2 },
    { exerciseId: 'c', nombre: 'Remo', sesiones: 1 },
  ]);
});

test('RA-08 · lo que viene y los días entre tomas', () => {
  const previstas = [{ date: '2026-12-03' }, { date: '2026-12-07' }, { date: '2026-12-04' }, { date: '2026-12-16' }];
  assert.deepEqual(proximasFechas(previstas, '2026-12-03', 3, '2026-12-13').map((p) => p.date), ['2026-12-04', '2026-12-07']);
  assert.deepEqual(diasDesdeLaAnterior(['2026-09-08', '2026-10-08', '2026-11-02']), [null, 30, 25]);
});

// ─── DL-221 ─────────────────────────────────────────────────────────────────────────────────────

let n = 0;
function registro(fecha: string, hora: string, comida: string | null, proteinas: string | null, extra: Partial<RegistroParaAnalisis> = {}): RegistroParaAnalisis {
  const valor = (v: string | null) => ({ value: v });
  return {
    recordId: `r-${++n}`,
    kind: 'PLAN_OPTION',
    planId: 'p',
    localDate: fecha,
    occurredAt: `${fecha}T${hora}:00.000-03:00`,
    consumption: null,
    consumed: proteinas === undefined ? null : { energyKcal: valor('100'), proteinG: valor(proteinas), carbohydrateG: valor('1'), fatG: valor('1'), fiberG: valor('1') },
    annulment: null,
    dayTypeId: 'd',
    meal: comida === null ? null : { mealId: comida, label: comida },
    option: null,
    description: null,
    ...extra,
  } as unknown as RegistroParaAnalisis;
}

test('DL-221 · lo registrado y lo indicado por comida: media por día con su base, sin restar y sin hoy', () => {
  const desayuno1 = registro('2026-11-30', '07:40', 'Desayuno', '20');
  const desayuno2 = registro('2026-12-01', '07:50', 'Desayuno', '22.5');
  const cena1 = registro('2026-11-30', '21:00', 'Cena', '30');
  // La cena del 1/12 tiene una opción y una comida diferente sin cantidades: ese día de la cena queda sin valor.
  const cena2 = registro('2026-12-01', '21:10', 'Cena', '25');
  const cena2b = registro('2026-12-01', '21:30', 'Cena', null, { kind: 'DIFFERENT', consumed: null });
  const suelta = registro('2026-12-01', '17:00', null, '5', { kind: 'DIFFERENT' });
  const hoy = registro('2026-12-02', '07:30', 'Desayuno', '99');
  const anulado = registro('2026-11-30', '08:00', 'Desayuno', '50', { annulment: { annulledAt: '2026-11-30T12:00:00Z' } as never });
  const indicado: IndicadoDeLaComida[] = [
    { recordId: desayuno1.recordId, estado: 'DETERMINADO', valor: '24', planId: 'p' },
    { recordId: desayuno2.recordId, estado: 'DETERMINADO', valor: '24', planId: 'p' },
    { recordId: cena1.recordId, estado: 'DETERMINADO', valor: '42', planId: 'p' },
    { recordId: cena2.recordId, estado: 'SIN_DETERMINAR', motivo: 'OPCION_NO_ENCONTRADA', planId: 'p' },
    { recordId: cena2b.recordId, estado: 'SIN_DETERMINAR', motivo: 'COMIDA_DIFERENTE', planId: 'p' },
  ];
  const r = loRegistradoPorComida({ registros: [cena1, cena2, cena2b, desayuno2, desayuno1, suelta, hoy, anulado], indicado, metrica: 'PROTEIN', desde: '2026-11-01', hasta: '2026-12-02', hoy: '2026-12-02', zona: ZONA });
  assert.deepEqual(r.comidas, [
    { comida: 'Desayuno', registrado: 21.3, diasRegistrados: 2, diasSinValor: 0, indicado: 24, diasIndicados: 2 },
    { comida: 'Cena', registrado: 30, diasRegistrados: 1, diasSinValor: 1, indicado: 42, diasIndicados: 1 },
  ]);
  assert.equal(r.fueraDeLasComidas, 1);
});
