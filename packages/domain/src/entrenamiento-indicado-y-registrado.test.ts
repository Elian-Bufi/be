/**
 * DL-217 · La derivación de `TRAINING_PRESCRIBED_VS_RECORDED` (`entrenamiento-indicado-y-registrado.ts`): las fechas
 * previstas resueltas con la regla de la agenda, las sesiones con la fecha que resuelven y las series por zona, indicadas
 * (el plan vigente, por semana) y registradas (sin el calentamiento, en el ejercicio que se hizo).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { EjecucionDeEntrenamiento } from './contratos-entrenamiento';
import type { InstantaneaDeEntrenamiento } from './plan-de-entrenamiento';
import { entrenamientoIndicadoYRegistrado, seriesRegistradasPorZona, versionQueRige, type VersionParaElCruce } from './entrenamiento-indicado-y-registrado';

const PRESS = '0f0f0f0f-0000-4000-8000-000000000a01';
const PRESS_V = '0f0f0f0f-0000-4000-8000-000000000b01';
const SENT = '0f0f0f0f-0000-4000-8000-000000000a02';
const SENT_V = '0f0f0f0f-0000-4000-8000-000000000b02';
const REMO = '0f0f0f0f-0000-4000-8000-000000000a03';
const REMO_V = '0f0f0f0f-0000-4000-8000-000000000b03';
const SIN_ZONAS_V = '0f0f0f0f-0000-4000-8000-000000000b04';
const V1 = '0f0f0f0f-0000-4000-8000-0000000000f1';

const ZONAS: Record<string, { zoneId: string; role: 'PRIMARY' | 'SECONDARY' }[]> = {
  [PRESS]: [
    { zoneId: 'pectoral', role: 'PRIMARY' },
    { zoneId: 'triceps', role: 'SECONDARY' },
  ],
  [SENT]: [
    { zoneId: 'cuadriceps', role: 'PRIMARY' },
    { zoneId: 'gluteos', role: 'PRIMARY' },
    { zoneId: 'isquios', role: 'SECONDARY' },
  ],
  [REMO]: [{ zoneId: 'dorsal', role: 'PRIMARY' }],
};
const zonasDe = (id: string) => ZONAS[id] ?? [];
const VERSIONES: Record<string, string> = { [PRESS_V]: PRESS, [SENT_V]: SENT, [REMO_V]: REMO };
const ejercicioDeLaVersion = (v: string) => VERSIONES[v] ?? null;

/** Una serie prescripta; la primera de la banca es de calentamiento. */
const prescriptas = (n: number, calentamiento = false) => Array.from({ length: n }, (_, i) => ({ setIndex: i + 1, repetitions: null, note: null, ...(calentamiento && i === 0 ? { setKind: 'WARM_UP' as const } : {}) }));

const instantanea = {
  contenido: {
    blocks: [
      {
        blockId: 'b1',
        label: 'Bloque 1',
        purpose: null,
        microcycles: [],
        sessions: [
          { sessionId: 's1', label: 'Torso A', instructions: null, prescriptions: [{ prescriptionId: 'rx-banca', exerciseVersionId: PRESS_V, sets: prescriptas(4, true), intensity: null, suggestedLoad: null, professionalParameters: [], note: null }] },
          { sessionId: 's2', label: 'Piernas', instructions: null, prescriptions: [{ prescriptionId: 'rx-sent', exerciseVersionId: SENT_V, sets: prescriptas(3), intensity: null, suggestedLoad: null, professionalParameters: [], note: null }] },
        ],
      },
    ],
    agenda: {
      startDate: '2026-11-02',
      sessions: [
        { sessionId: 's1', weekdays: ['MONDAY'] },
        { sessionId: 's2', weekdays: ['WEDNESDAY', 'FRIDAY'] },
      ],
      moves: [],
    },
  },
  ejercicios: { [PRESS_V]: { exerciseId: PRESS, exerciseName: 'Press de banca' }, [SENT_V]: { exerciseId: SENT, exerciseName: 'Sentadilla' } },
} as unknown as InstantaneaDeEntrenamiento;

const serie = (setIndex: number) => ({ setIndex, load: { value: 50, unit: 'kg' as const }, completedRepetitions: 8, rir: 2, perceivedExertion: null });

function ejecucion(
  id: string,
  fecha: string,
  sesion: 's1' | 's2',
  o: { condicion?: 'COMPLETED' | 'NOT_COMPLETED'; series?: number; sustituto?: string; resumida?: boolean } = {},
): EjecucionDeEntrenamiento {
  const s1 = sesion === 's1';
  const prescripcion = { prescriptionId: s1 ? 'rx-banca' : 'rx-sent', order: 1, exerciseId: s1 ? PRESS : SENT, exerciseVersionId: s1 ? PRESS_V : SENT_V, exerciseName: s1 ? 'Press de banca' : 'Sentadilla', sets: prescriptas(s1 ? 4 : 3, s1), intensity: null, suggestedLoad: null, professionalParameters: [], note: null };
  const condicion = o.condicion ?? 'COMPLETED';
  const registro = {
    granularity: condicion === 'NOT_COMPLETED' ? null : o.resumida ? ('EXERCISE_OR_SESSION' as const) : ('SET' as const),
    sessionCondition: condicion,
    reason: null,
    exercises:
      condicion === 'NOT_COMPLETED'
        ? []
        : [
            {
              prescriptionId: prescripcion.prescriptionId,
              prescribedExerciseVersionId: prescripcion.exerciseVersionId,
              prescribedExerciseName: prescripcion.exerciseName,
              performedExerciseVersionId: o.sustituto ?? prescripcion.exerciseVersionId,
              performedExerciseName: 'x',
              substituted: o.sustituto !== undefined,
              sets: o.resumida ? null : Array.from({ length: o.series ?? prescripcion.sets.length }, (_, i) => serie(i + 1)),
              executionSummary: null,
            },
          ],
    sessionSummary: null,
  };
  return {
    executionId: `0f0f0f0f-0000-4000-8000-0000000c00${id}`,
    state: 'REGISTERED',
    adviseeId: '0f0f0f0f-0000-4000-8000-0000000000d1',
    planId: V1,
    snapshotDigest: 'a'.repeat(64),
    occurrenceId: `0f0f0f0f-0000-4000-8000-0000000e00${id}`,
    date: fecha,
    timeZone: 'America/Argentina/Buenos_Aires',
    plannedSession: { sessionId: sesion, label: s1 ? 'Torso A' : 'Piernas', order: 1, instructions: null, blockId: 'b1', blockLabel: 'Bloque 1', microcycleId: null, microcycleLabel: null, prescriptions: [prescripcion] },
    original: registro,
    corrections: [],
    effectiveView: { kind: 'ORIGINAL' },
    occurredAt: `${fecha}T20:00:00.000Z`,
    recordedAt: `${fecha}T20:30:00.000Z`,
  } as unknown as EjecucionDeEntrenamiento;
}

const EJECUCIONES = [
  ejecucion('01', '2026-11-02', 's1'),
  ejecucion('02', '2026-11-05', 's2'),
  ejecucion('03', '2026-11-13', 's2', { condicion: 'NOT_COMPLETED' }),
  ejecucion('04', '2026-11-10', 's1', { sustituto: REMO_V, series: 2 }),
  ejecucion('05', '2026-11-14', 's1', { resumida: true }),
];
const VERSION: VersionParaElCruce = { id: V1, desde: '2026-11-02', hasta: null, instantanea };

const derivar = (ejecuciones = EJECUCIONES) =>
  entrenamientoIndicadoYRegistrado({ desde: '2026-11-02', hasta: '2026-11-15', ejecuciones, versiones: [VERSION], vigencias: [], zonasDe, ejercicioDeLaVersion });

test('DL-217 · las fechas previstas se resuelven con la regla de la agenda: otro día también la resuelve; sin registro, queda abierta', () => {
  const r = derivar();
  assert.equal(r.kind, 'TRAINING_PRESCRIBED_VS_RECORDED');
  assert.deepEqual(
    r.plannedDates.map((p) => [p.date, p.sessionId, p.sessionLabel, p.resolvedBy?.date ?? null, p.resolvedBy?.sessionCondition ?? null]),
    [
      ['2026-11-02', 's1', 'Torso A', '2026-11-02', 'COMPLETED'],
      ['2026-11-04', 's2', 'Piernas', '2026-11-05', 'COMPLETED'],
      ['2026-11-06', 's2', 'Piernas', null, null],
      ['2026-11-09', 's1', 'Torso A', '2026-11-10', 'COMPLETED'],
      ['2026-11-11', 's2', 'Piernas', null, null],
      ['2026-11-13', 's2', 'Piernas', '2026-11-13', 'NOT_COMPLETED'],
    ],
  );
  // Cada sesión dice qué fecha prevista resolvió; la resumida del sábado no resuelve ninguna: fuera de lo previsto.
  assert.deepEqual(
    r.sessions.map((s) => [s.date, s.plannedDate, s.sessionCondition]),
    [
      ['2026-11-02', '2026-11-02', 'COMPLETED'],
      ['2026-11-05', '2026-11-04', 'COMPLETED'],
      ['2026-11-13', '2026-11-13', 'NOT_COMPLETED'],
      ['2026-11-10', '2026-11-09', 'COMPLETED'],
      ['2026-11-14', null, 'COMPLETED'],
    ],
  );
});

test('DL-217 · las series indicadas: el plan vigente por semana, 1 principal y ½ secundaria, sin el calentamiento, por los días de su agenda', () => {
  const p = derivar().setsByZone.prescribed;
  assert.ok(p);
  assert.equal(p.planVersionId, V1);
  assert.deepEqual(p.weekdays, ['MONDAY', 'WEDNESDAY', 'FRIDAY']);
  assert.equal(p.sessionsPerWeek, 3);
  // Banca: 3 efectivas × 1 día (la primera es de calentamiento); sentadilla: 3 × 2 días.
  assert.deepEqual(p.zones, [
    { zoneId: 'pectoral', sets: 3 },
    { zoneId: 'triceps', sets: 1.5 },
    { zoneId: 'gluteos', sets: 6 },
    { zoneId: 'cuadriceps', sets: 6 },
    { zoneId: 'isquios', sets: 3 },
  ]);
  assert.equal(p.sessionsWithoutDays, 0);
  assert.equal(p.exercisesWithoutZones, 0);
});

test('DL-217 · las series registradas: sin el calentamiento, en el ejercicio que se hizo; la no realizada no aporta y la resumida se cuenta aparte', () => {
  const r = derivar().setsByZone.recorded;
  assert.equal(r.sessions, 3);
  assert.equal(r.sessionsWithoutSets, 1, 'la resumida del sábado');
  assert.equal(r.setsWithoutZones, 0);
  // La banca registró 4, una en el lugar del calentamiento indicado: 3. La sustituida por remo suma al dorsal, no al
  // pectoral: registró 2 y la primera ocupa el lugar del calentamiento de la prescripción (DL-178), así que cuenta 1.
  assert.deepEqual(r.zones, [
    { zoneId: 'pectoral', sets: 3 },
    { zoneId: 'dorsal', sets: 1 },
    { zoneId: 'triceps', sets: 1.5 },
    { zoneId: 'gluteos', sets: 3 },
    { zoneId: 'cuadriceps', sets: 3 },
    { zoneId: 'isquios', sets: 1.5 },
  ]);
  // Un ejercicio sin zonas no suma a ninguna y se cuenta: lo que falta no es cero.
  const sinZonas = seriesRegistradasPorZona([ejecucion('06', '2026-11-03', 's1', { sustituto: SIN_ZONAS_V, series: 4 })], zonasDe, ejercicioDeLaVersion);
  assert.deepEqual(sinZonas, { sessions: 1, sessionsWithoutSets: 0, setsWithoutZones: 3, zones: [] });
});

test('DL-217 · sin agenda no hay fechas previstas; sin plan vigente no hay series indicadas; la versión que rige un día', () => {
  const sinAgenda = { ...VERSION, instantanea: { ...instantanea, contenido: { ...instantanea.contenido, agenda: null } } } as VersionParaElCruce;
  const r = entrenamientoIndicadoYRegistrado({ desde: '2026-11-02', hasta: '2026-11-15', ejecuciones: EJECUCIONES, versiones: [sinAgenda], vigencias: [], zonasDe, ejercicioDeLaVersion });
  assert.deepEqual(r.plannedDates, []);
  assert.ok(r.sessions.every((s) => s.plannedDate === null));
  assert.equal(r.setsByZone.prescribed?.sessionsWithoutDays, 2, 'sin días, cada sesión cuenta una vez por semana, y se dice');
  const cortada = entrenamientoIndicadoYRegistrado({ desde: '2026-11-02', hasta: '2026-11-15', ejecuciones: [], versiones: [{ ...VERSION, hasta: '2026-11-10' }], vigencias: [], zonasDe, ejercicioDeLaVersion });
  assert.equal(cortada.setsByZone.prescribed, null);
  assert.deepEqual(
    cortada.plannedDates.map((p) => p.date),
    ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09'],
    'el día del corte ya es de la siguiente',
  );
  assert.equal(versionQueRige([{ desde: '2026-10-01', hasta: '2026-11-02' }, { desde: '2026-11-02', hasta: null }], '2026-11-02')?.desde, '2026-11-02');
  assert.equal(versionQueRige([{ desde: '2026-10-01', hasta: '2026-11-02' }], '2026-11-02'), null);
});

test('DL-217 · ningún porcentaje ni palabra de juicio en el resultado', () => {
  const texto = JSON.stringify(derivar());
  assert.doesNotMatch(texto, /percent|score|compliance|adherence|volume/i);
});
