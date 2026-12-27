/** Una sesión con una serie por tiempo (la plancha) se corrige como cualquier otra: no tener carga no es un dato que falte. */
import { describe, expect, test } from '@jest/globals';
import { construirCorreccion, corregir, estadoDeLaFila, estadoInicial, vaPorTiempoEnLaCorreccion, type EstadoDeCorreccion } from './correccion-de-la-sesion';

const serie = (setIndex: number, mas: object) => ({ setIndex, load: null, completedRepetitions: null, rir: null, perceivedExertion: null, recordedAs: 'TYPED', ...mas });
const ejercicio = (id: string, nombre: string, sets: object[]) => ({ prescriptionId: id, prescribedExerciseName: nombre, performedExerciseName: nombre, substituted: false, performedExerciseVersionId: `v${id}`, sets });
const plan = (id: string, nombre: string, series: number, target: object, professionalParameters: object[] = []) => ({
  prescriptionId: id,
  exerciseId: id,
  exerciseVersionId: `v${id}`,
  exerciseName: nombre,
  professionalParameters,
  suggestedLoad: null,
  sets: Array.from({ length: series }, (_, i) => ({ setIndex: i + 1, note: null, target })),
});
const SIN_NUMEROS = { suggestedLoad: null, repetitions: null, rir: null, restSeconds: null };

function alAbrir(): EstadoDeCorreccion {
  const registro = {
    granularity: 'SET',
    sessionCondition: 'COMPLETED',
    reason: null,
    sessionSummary: null,
    exercises: [ejercicio('a', 'Sentadilla', [serie(1, { load: { value: 60, unit: 'kg' }, completedRepetitions: 8 })]), ejercicio('b', 'Plancha', [serie(1, { durationSeconds: 45 })])],
  };
  const sesion = {
    prescriptions: [
      plan('a', 'Sentadilla', 1, { suggestedLoad: { value: 60, unit: 'kg' }, repetitions: { value: 8 }, rir: null, restSeconds: null }),
      plan('b', 'Plancha', 2, SIN_NUMEROS, [{ label: 'Tiempo', value: 45, unit: 's' }]),
    ],
  };
  return estadoInicial({ original: registro, corrections: [], effectiveView: registro } as never, sesion as never);
}

const filaDe = (e: EstadoDeCorreccion, id: string, n: number) => e.ejercicios.find((x) => x.prescriptionId === id)!.filas.find((f) => f.setIndex === n)!;
const seriesDe = (e: EstadoDeCorreccion, id: string) => {
  const c = construirCorreccion(e);
  if (!c.ok) throw new Error(c.mensaje);
  const x = c.correction.exercises.find((ej) => ej.prescriptionId === id);
  return x && 'sets' in x ? x.sets : [];
};

describe('la corrección de una serie por tiempo', () => {
  test('sin tocarla está igual, y no impide corregir otra cosa', () => {
    const e = alAbrir();
    expect(estadoDeLaFila(filaDe(e, 'b', 1))).toBe('igual');
    const otra = corregir(e, { tipo: 'escribir', prescriptionId: 'a', setIndex: 1, campo: 'repeticiones', texto: '9' });
    expect(seriesDe(otra, 'a')[0]).toMatchObject({ completedRepetitions: 9 });
    expect(seriesDe(otra, 'b')).toEqual([serie(1, { durationSeconds: 45 })]);
  });

  test('se corrige cuánto duró, y vacío lo dice en su serie', () => {
    const e = corregir(alAbrir(), { tipo: 'escribir', prescriptionId: 'b', setIndex: 1, campo: 'tiempo', texto: '1:10' });
    expect(estadoDeLaFila(filaDe(e, 'b', 1))).toBe('cambiada');
    expect(seriesDe(e, 'b')).toEqual([serie(1, { durationSeconds: 70 })]);
    const vacia = construirCorreccion(corregir(e, { tipo: 'escribir', prescriptionId: 'b', setIndex: 1, campo: 'tiempo', texto: '' }));
    expect(vacia.ok).toBe(false);
    expect(vacia.ok ? null : vacia.errores.get('b#1')?.tiempo).toBeTruthy();
  });

  test('una planificada sin registro se suma con su tiempo', () => {
    const e = alAbrir();
    expect(vaPorTiempoEnLaCorreccion(filaDe(e, 'b', 2))).toBe(true);
    expect(vaPorTiempoEnLaCorreccion(filaDe(e, 'a', 1))).toBe(false);
    const sumada = corregir(e, { tipo: 'escribir', prescriptionId: 'b', setIndex: 2, campo: 'tiempo', texto: '40' });
    expect(seriesDe(sumada, 'b').map((s) => s.durationSeconds)).toEqual([45, 40]);
  });

  test('quitarla la quita', () => {
    const e = corregir(alAbrir(), { tipo: 'quitar', prescriptionId: 'b', setIndex: 1 });
    expect(seriesDe(e, 'b')).toEqual([]);
  });
});
