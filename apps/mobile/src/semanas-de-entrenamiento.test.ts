import { describe, expect, test } from '@jest/globals';
import { agendaDeLasSemanas, cargaMaximaPorSemana, lunesDe, semanasDelHistorial, semanasParaLeer, type RegistroParaLaCarga } from './semanas-de-entrenamiento';

/** Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03): el gráfico por semana de Historial y la línea chica del Plan. */
// El jueves 3 de diciembre de 2026: la semana en curso empieza el lunes 30 de noviembre.
const HOY = '2026-12-03';

describe('las semanas', () => {
  test('empiezan el lunes', () => {
    expect(lunesDe(HOY)).toBe('2026-11-30');
    expect(lunesDe('2026-11-30')).toBe('2026-11-30');
    expect(lunesDe('2026-12-06')).toBe('2026-11-30');
  });
});

describe('la agenda para contar las previstas', () => {
  test('lo de hoy y lo de los seis días siguientes: cada día de la semana una vez', () => {
    const a = agendaDeLasSemanas({
      date: HOY,
      startDate: '2026-11-02',
      today: [{ plannedDate: HOY }],
      // lunes, miércoles y, una semana después, el jueves otra vez (no se cuenta dos veces).
      upcoming: [{ plannedDate: '2026-12-07' }, { plannedDate: '2026-12-09' }, { plannedDate: '2026-12-10' }],
    });
    expect(a).toEqual({ desde: '2026-11-02', porDia: [1, 0, 1, 1, 0, 0, 0] });
  });

  test('sin agenda, o sin nada previsto, no hay previstas', () => {
    expect(agendaDeLasSemanas({ date: HOY, startDate: null, today: [], upcoming: [] })).toBeNull();
    expect(agendaDeLasSemanas({ date: HOY, startDate: '2026-11-02', today: [], upcoming: [] })).toBeNull();
  });
});

describe('el gráfico de Historial: hechas / previstas por semana', () => {
  const ejecuciones = [
    { date: '2026-12-01', hecha: true },
    { date: '2026-11-26', hecha: true },
    { date: '2026-11-24', hecha: true },
    // «No realizada»: no suma, y no se resta de nada.
    { date: '2026-11-25', hecha: false },
    { date: '2026-11-18', hecha: true },
  ];

  test('con agenda: «2/3», la semana en curso marcada y las previstas solo desde que rige la agenda', () => {
    const semanas = semanasDelHistorial({ hoy: HOY, ejecuciones, agenda: { desde: '2026-11-18', porDia: [1, 0, 1, 0, 1, 0, 0] } });
    expect(semanas).toHaveLength(8);
    expect(semanas.map((s) => s.lunes)).toEqual(['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
    const [, , , , , del16, del23, esta] = semanas;
    // La agenda rige desde el miércoles 18: esa semana prevé el miércoles y el viernes.
    expect(del16).toMatchObject({ hechas: 1, previstas: 2, cuenta: '1/2', actual: false, rotulo: '16 nov' });
    expect(del23).toMatchObject({ hechas: 2, previstas: 3, cuenta: '2/3' });
    expect(esta).toMatchObject({ hechas: 1, previstas: 3, cuenta: '1/3', actual: true, rotulo: 'Esta' });
    // Antes de la agenda, no se sabe cuántas había previstas: no es un cero.
    expect(semanas[0]).toMatchObject({ hechas: 0, previstas: null, cuenta: null });
    expect(del23?.paraLeer).toBe('Semana del 23 de noviembre: 2 hechas de 3 previstas');
  });

  test('sin agenda, solo las hechas; una semana sin nada registrado no se escribe como cero', () => {
    const semanas = semanasDelHistorial({ hoy: HOY, ejecuciones, agenda: null });
    expect(semanas.every((s) => s.previstas === null)).toBe(true);
    expect(semanas.map((s) => s.cuenta)).toEqual([null, null, null, null, null, '1', '2', '1']);
    expect(semanas[0]?.paraLeer).toBe('Semana del 12 de octubre: sin sesiones registradas');
    expect(semanasParaLeer(semanas, false)).toMatch(/^Sesiones hechas, por semana\. Semana del 12 de octubre: sin sesiones registradas\./);
  });
});

describe('la carga más alta registrada por semana', () => {
  const sentadilla = { exerciseVersionId: 'v-sentadilla', exerciseName: 'Sentadilla' };
  const registro = (date: string, cargas: (number | null)[], o: { nombre?: string; version?: string; calentamiento?: boolean } = {}): RegistroParaLaCarga => ({
    date,
    exercises: [
      {
        performedExerciseVersionId: o.version ?? 'v-sentadilla',
        performedExerciseName: o.nombre ?? 'Sentadilla',
        sets: cargas.map((c) => ({ load: c === null ? null : { value: c, unit: 'kg' }, ...(o.calentamiento ? { setKind: 'WARM_UP' as const } : {}) })),
      },
    ],
  });

  test('la más alta de cada semana; una semana sin registro corta la línea (null), no baja a cero', () => {
    const c = cargaMaximaPorSemana({
      hoy: HOY,
      ejercicio: sentadilla,
      registros: [registro('2026-10-27', [60, 65]), registro('2026-11-05', [67.5]), registro('2026-11-06', [70, 62.5]), registro('2026-11-24', [72.5, null])],
    });
    // Seis semanas: desde el lunes 26 de octubre.
    expect(c?.valores).toEqual([65, 70, null, null, 72.5, null]);
    expect(c?.texto).toBe('6 semanas: 65 → 72,5 kg');
    expect(c?.paraLeer).toContain('Semana del 9 de noviembre, sin registro');
  });

  test('el calentamiento no cuenta; el mismo ejercicio con otra versión, sí (por el nombre); otro ejercicio, no', () => {
    const c = cargaMaximaPorSemana({
      hoy: HOY,
      ejercicio: sentadilla,
      registros: [registro('2026-12-01', [100], { calentamiento: true }), registro('2026-12-01', [80], { version: 'v-sentadilla-2' }), registro('2026-12-02', [200], { nombre: 'Prensa 45°', version: 'v-prensa' })],
    });
    expect(c?.valores).toEqual([null, null, null, null, null, 80]);
    expect(c?.texto).toBe('80 kg');
  });

  test('sin carga registrada, nada: no hay línea', () => {
    expect(cargaMaximaPorSemana({ hoy: HOY, ejercicio: sentadilla, registros: [registro('2026-12-01', [null, null])] })).toBeNull();
    expect(cargaMaximaPorSemana({ hoy: HOY, ejercicio: sentadilla, registros: [registro('2026-09-01', [90])] })).toBeNull();
  });
});
