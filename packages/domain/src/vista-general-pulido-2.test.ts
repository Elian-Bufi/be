/**
 * La Vista general, segunda pasada (pedido de Elián del 2026-12-03, probada con Carolina R.) · las cuentas nuevas:
 * - el detalle por músculo de cada grupo del anillo, con las series sin detalle por músculo contadas aparte (DL-217,
 *   ampliación: `setsWithoutZonesByGroup`, opcional);
 * - la mejor serie de cada semana, para el ejercicio sin un 1RM estimable;
 * - el cambio de una medida, con signo, unidad y un decimal fijo;
 * - los rótulos de una pila sin pisarse.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ResultadoDeEntrenamientoIndicadoYRegistradoSchema, type ResultadoDeEntrenamientoIndicadoYRegistrado } from './contratos-analisis';
import type { EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import { seriesRegistradasPorZona } from './entrenamiento-indicado-y-registrado';
import { cambioDeLaMedida, detalleDeLosGrupos, ejeDeLasSemanas, mejorSerieDeCadaSemana, rotulosSinPisarse, textoDeLaMejorSerie } from './vista-general-de-la-ficha';

const SENT = '0f0f0f0f-0000-4000-8000-000000000a02';
const SENT_V = '0f0f0f0f-0000-4000-8000-000000000b02';
const HIP = '0f0f0f0f-0000-4000-8000-000000000a05';
const HIP_V = '0f0f0f0f-0000-4000-8000-000000000b05';
const CURL = '0f0f0f0f-0000-4000-8000-000000000a06';
const CURL_V = '0f0f0f0f-0000-4000-8000-000000000b06';

type Serie = { setIndex: number; load: { value: number; unit: 'kg' | 'lb' } | null; completedRepetitions: number | null; rir: null; perceivedExertion: null; setKind?: 'WARM_UP' };
const serie = (setIndex: number, carga: number | null, reps: number | null, calentamiento = false): Serie => ({
  setIndex,
  load: carga === null ? null : { value: carga, unit: 'kg' },
  completedRepetitions: reps,
  rir: null,
  perceivedExertion: null,
  ...(calentamiento ? { setKind: 'WARM_UP' as const } : {}),
});

function ejecucion(id: string, fecha: string, ejercicios: { exerciseId: string; versionId: string; series: Serie[]; sustituto?: string }[], condicion: 'COMPLETED' | 'NOT_COMPLETED' = 'COMPLETED'): EjecucionDeEntrenamiento {
  const prescripciones = ejercicios.map((e, k) => ({ prescriptionId: `rx-${k}`, order: k + 1, exerciseId: e.exerciseId, exerciseVersionId: e.versionId, exerciseName: 'x', sets: e.series.map((s) => ({ setIndex: s.setIndex, repetitions: null, note: null })), intensity: null, suggestedLoad: null, professionalParameters: [], note: null }));
  return {
    executionId: `0f0f0f0f-0000-4000-8000-0000000c00${id}`,
    state: 'REGISTERED',
    planId: '0f0f0f0f-0000-4000-8000-0000000000f1',
    date: fecha,
    timeZone: 'America/Argentina/Buenos_Aires',
    plannedSession: { sessionId: 's1', label: 'Piernas', prescriptions: prescripciones },
    original: {
      granularity: condicion === 'NOT_COMPLETED' ? null : 'SET',
      sessionCondition: condicion,
      exercises:
        condicion === 'NOT_COMPLETED'
          ? []
          : ejercicios.map((e, k) => ({ prescriptionId: `rx-${k}`, performedExerciseVersionId: e.sustituto ?? e.versionId, substituted: e.sustituto !== undefined, sets: e.series, executionSummary: null })),
    },
    corrections: [],
    effectiveView: { kind: 'ORIGINAL' },
  } as unknown as EjecucionDeEntrenamiento;
}

test('el detalle por músculo: cada grupo con sus músculos (plan por semana y registradas), y lo que no tiene zonas, aparte y sin inventar', () => {
  const s: ResultadoDeEntrenamientoIndicadoYRegistrado['setsByZone'] = {
    prescribed: {
      planVersionId: '0f0f0f0f-0000-4000-8000-0000000000f1',
      weekdays: ['MONDAY'],
      sessionsPerWeek: 1,
      zones: [
        { zoneId: 'cuadriceps', sets: 6 },
        { zoneId: 'gluteos', sets: 6 },
        { zoneId: 'isquios', sets: 3 },
        { zoneId: 'pectoral', sets: 4 },
      ],
      sessionsWithoutDays: 0,
      exercisesWithoutZones: 2,
      setsWithoutZonesByGroup: [
        { muscleGroup: 'LEGS', sets: 3 },
        { muscleGroup: 'ARMS', sets: 2 },
      ],
    },
    recorded: {
      sessions: 4,
      sessionsWithoutSets: 0,
      setsWithoutZones: 9,
      zones: [
        { zoneId: 'cuadriceps', sets: 20 },
        { zoneId: 'gluteos', sets: 18 },
        { zoneId: 'dorsal', sets: 2 },
      ],
      setsWithoutZonesByGroup: [
        { muscleGroup: 'LEGS', sets: 6 },
        { muscleGroup: 'ARMS', sets: 2 },
        { muscleGroup: null, sets: 1 },
      ],
    },
  };
  const d = detalleDeLosGrupos(s);
  const piernas = d.grupos.find((g) => g.clave === 'PIERNAS')!;
  assert.deepEqual(
    piernas.musculos.map((m) => [m.nombre, m.plan, m.registradas]),
    [
      ['Glúteos', 6, 18],
      ['Cuádriceps', 6, 20],
      ['Isquiotibiales', 3, 0],
    ],
    'de la cabeza a los pies; un músculo del plan sin series registradas va con 0 registradas, no desaparece',
  );
  assert.deepEqual([piernas.plan, piernas.registradas], [15, 38], 'el grupo suma solo sus zonas: lo del anillo');
  assert.deepEqual(piernas.sinDetalle, { plan: 3, registradas: 6 }, 'las series de «Piernas» sin zonas: sin detalle por músculo');
  assert.equal(d.grupos.find((g) => g.clave === 'TIRON')!.sinDetalle, null);
  // «Brazos» puede ser tirón o empuje: no se reparte; lo sin grupo tampoco.
  assert.deepEqual(
    d.fuera.map((f) => [f.nombre, f.plan, f.registradas]),
    [
      ['Brazos', 2, 2],
      ['Sin grupo en el catálogo', 0, 1],
    ],
  );
  // Sin la ampliación (un servidor anterior), ningún «sin detalle» inventado.
  const sinAmpliacion = detalleDeLosGrupos({ prescribed: null, recorded: { sessions: 1, sessionsWithoutSets: 0, setsWithoutZones: 3, zones: [{ zoneId: 'pectoral', sets: 3 }] } });
  assert.ok(sinAmpliacion.grupos.every((g) => g.sinDetalle === null && g.plan === null));
  assert.deepEqual(sinAmpliacion.fuera, []);
});

test('DL-217, ampliación: las series sin zonas van por el grupo general del ejercicio, y el campo es opcional en el contrato', () => {
  const zonasDe = (id: string) => (id === SENT ? [{ zoneId: 'cuadriceps', role: 'PRIMARY' as const }] : []);
  const versiones: Record<string, string> = { [SENT_V]: SENT, [HIP_V]: HIP, [CURL_V]: CURL };
  const grupoDe = (id: string) => (id === HIP ? ('LEGS' as const) : null);
  const x = ejecucion('01', '2026-11-02', [
    { exerciseId: SENT, versionId: SENT_V, series: [serie(1, 60, 8), serie(2, 60, 8)] },
    { exerciseId: HIP, versionId: HIP_V, series: [serie(1, 80, 10), serie(2, 80, 10), serie(3, 80, 10)] },
    { exerciseId: CURL, versionId: CURL_V, series: [serie(1, 10, 12)] },
  ]);
  const r = seriesRegistradasPorZona([x], zonasDe, (v) => versiones[v] ?? null, grupoDe);
  assert.equal(r.setsWithoutZones, 4);
  assert.deepEqual(r.setsWithoutZonesByGroup, [
    { muscleGroup: 'LEGS', sets: 3 },
    { muscleGroup: null, sets: 1 },
  ]);
  // Sin `grupoDe`, la respuesta es la de antes: sin el campo nuevo.
  assert.equal('setsWithoutZonesByGroup' in seriesRegistradasPorZona([x], zonasDe, (v) => versiones[v] ?? null), false);
  const base = { kind: 'TRAINING_PRESCRIBED_VS_RECORDED', plannedDates: [], sessions: [], planVersions: [] };
  assert.equal(ResultadoDeEntrenamientoIndicadoYRegistradoSchema.safeParse({ ...base, setsByZone: { prescribed: null, recorded: { sessions: 1, sessionsWithoutSets: 0, setsWithoutZones: 0, zones: [] } } }).success, true, 'sin el campo');
  assert.equal(ResultadoDeEntrenamientoIndicadoYRegistradoSchema.safeParse({ ...base, setsByZone: { prescribed: null, recorded: r } }).success, true, 'con el campo');
  assert.equal(ResultadoDeEntrenamientoIndicadoYRegistradoSchema.safeParse({ ...base, setsByZone: { prescribed: null, recorded: { ...r, setsWithoutZonesByGroup: [{ muscleGroup: 'GLUTES', sets: 1 }] } } }).success, false, 'un grupo fuera del catálogo');
});

test('la mejor serie de cada semana: la de más carga (a igual carga, más repeticiones), sin calentamiento, sin «no realizada» ni sustituciones', () => {
  const eje = ejeDeLasSemanas('2026-11-02', '2026-11-22', '2026-11-22');
  const ejecuciones = [
    ejecucion('01', '2026-11-02', [{ exerciseId: HIP, versionId: HIP_V, series: [serie(1, 100, 5, true), serie(2, 80, 12), serie(3, 80, 14)] }]),
    ejecucion('02', '2026-11-04', [{ exerciseId: HIP, versionId: HIP_V, series: [serie(1, 85, null)] }]),
    ejecucion('03', '2026-11-10', [{ exerciseId: HIP, versionId: HIP_V, series: [serie(1, 90, 12)] }], 'NOT_COMPLETED'),
    ejecucion('04', '2026-11-11', [{ exerciseId: HIP, versionId: HIP_V, series: [serie(1, 95, 10)], sustituto: SENT_V }]),
    ejecucion('05', '2026-11-18', [{ exerciseId: HIP, versionId: HIP_V, series: [serie(1, null, 15), serie(2, 82.5, 12)] }]),
  ];
  const m = mejorSerieDeCadaSemana(eje, ejecuciones, HIP.toUpperCase());
  assert.deepEqual(
    m.map((x) => (x ? textoDeLaMejorSerie(x) : null)),
    ['85 kg', null, '82,5 kg × 12'],
    'la del calentamiento no cuenta; 85 sin repeticiones escritas no es «× 0»; la semana sin nada queda vacía',
  );
  assert.equal(m[0]!.fecha, '2026-11-04');
});

test('el cambio de una medida: signo, unidad y un decimal fijo; «sin cambio» si es 0; nada que califique', () => {
  assert.equal(cambioDeLaMedida(12.4, 12.2, 'mm'), '−0,2 mm');
  assert.equal(cambioDeLaMedida(80, 81, 'cm'), '+1,0 cm');
  assert.equal(cambioDeLaMedida(33.32, 33.3, 'cm'), 'sin cambio', 'la diferencia se redondea al decimal que se muestra');
  assert.doesNotMatch(['−0,2 mm', '+1,0 cm', 'sin cambio'].join(' '), /mejor|peor|bien|mal/);
});

test('los rótulos de una pila no se pisan: se corren lo justo y avisan cuándo necesitan guía', () => {
  // Tres segmentos: uno alto (centro 40), dos finos casi juntos (centros 100 y 104).
  const r = rotulosSinPisarse([40, 100, 104], 12, 10, 150);
  assert.deepEqual(
    r.map((x) => x.y),
    [40, 100, 112],
  );
  assert.deepEqual(
    r.map((x) => x.corrido),
    [false, false, true],
  );
  // Contra el piso: el bloque sube.
  const abajo = rotulosSinPisarse([148, 149, 150], 12, 10, 150);
  assert.deepEqual(
    abajo.map((x) => x.y),
    [126, 138, 150],
  );
  for (let k = 1; k < abajo.length; k++) assert.ok(abajo[k]!.y - abajo[k - 1]!.y >= 12);
});
