import { describe, expect, test } from '@jest/globals';
import { parametrosDelCardio, type ObjetivoDeSerie } from '@be/domain';
import { esquemaDeLaMiniatura, seriesEnRenglones, type SerieConObjetivoDelPlan } from './esquema-de-la-sesion';

/** Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03): el esquema de las miniaturas y las series del Plan. */
const reps = (n: number) => ({ repetitions: { value: n } });
const rango = (min: number, max: number) => ({ repetitions: { min, max } });

describe('el esquema de una miniatura («4×5»)', () => {
  test('series efectivas por repeticiones, sin espacios', () => {
    expect(esquemaDeLaMiniatura({ sets: [reps(5), reps(5), reps(5), reps(5)] })).toEqual({ texto: '4×5', paraLeer: '4 series de 5 repeticiones' });
    expect(esquemaDeLaMiniatura({ sets: [reps(12)] })).toEqual({ texto: '1×12', paraLeer: '1 serie de 12 repeticiones' });
  });

  test('con repeticiones que cambian, el rango; el calentamiento no suma', () => {
    expect(esquemaDeLaMiniatura({ sets: [reps(10), reps(8), reps(6)] }).texto).toBe('3×6–10');
    expect(esquemaDeLaMiniatura({ sets: [rango(8, 12), rango(8, 12), rango(8, 12)] })).toEqual({ texto: '3×8–12', paraLeer: '3 series de 8 a 12 repeticiones' });
    expect(esquemaDeLaMiniatura({ sets: [{ ...reps(10), setKind: 'WARM_UP' }, reps(5), reps(5)] }).texto).toBe('2×5');
  });

  test('la lectura por serie (API-SER-02) trae las repeticiones en el objetivo', () => {
    expect(esquemaDeLaMiniatura({ sets: [{ target: { repetitions: { value: 3 } } }, { target: { repetitions: { value: 3 } } }] }).texto).toBe('2×3');
  });

  test('sin repeticiones indicadas, solo las series: no se inventa un número', () => {
    expect(esquemaDeLaMiniatura({ sets: [{ repetitions: null }, { repetitions: null }] })).toEqual({ texto: '2 series', paraLeer: '2 series' });
    expect(esquemaDeLaMiniatura({ sets: [] }).texto).toBe('Sin series');
  });

  test('el cardio dice su duración', () => {
    const cardio = (duracionMinutos: number | null) => ({ sets: [{ repetitions: null }], professionalParameters: parametrosDelCardio({ duracionMinutos, distancia: null, intensidad: null }) });
    expect(esquemaDeLaMiniatura(cardio(20))).toEqual({ texto: '20 min', paraLeer: '20 minutos' });
    expect(esquemaDeLaMiniatura(cardio(null)).texto).toBe('Cardio');
  });
});

const kg = (value: number) => ({ value, unit: 'kg' as const });
const objetivo = (o: Partial<ObjetivoDeSerie>): ObjetivoDeSerie => ({ repetitions: null, rir: null, suggestedLoad: null, restSeconds: null, ...o });
const serie = (setIndex: number, o: Partial<ObjetivoDeSerie>, setKind?: 'WARM_UP' | 'WORKING'): SerieConObjetivoDelPlan => ({ setIndex, target: objetivo(o), ...(setKind ? { setKind } : {}) });

describe('las series del Plan en renglones', () => {
  test('todas iguales: un renglón «4 × 3 · 125 kg · RIR 2»', () => {
    const sets = [1, 2, 3, 4].map((i) => serie(i, { repetitions: { value: 3 }, suggestedLoad: kg(125), rir: 2 }));
    expect(seriesEnRenglones(sets)).toEqual({ renglones: ['4 × 3 · 125 kg · RIR 2'], descanso: null });
  });

  test('el descanso común va aparte; con decimales, coma', () => {
    const sets = [1, 2, 3, 4].map((i) => serie(i, { repetitions: { value: 5 }, suggestedLoad: kg(72.5), rir: 2, restSeconds: 120 }));
    const r = seriesEnRenglones(sets);
    expect(r.renglones).toEqual(['4 × 5 · 72,5 kg · RIR 2']);
    expect(r.descanso).toMatch(/^Descanso recomendado /);
  });

  test('si cambian, un renglón por grupo de series seguidas iguales', () => {
    const sets = [serie(1, { repetitions: { value: 8 }, suggestedLoad: kg(60), rir: 2 }), serie(2, { repetitions: { value: 8 }, suggestedLoad: kg(60), rir: 2 }), serie(3, { repetitions: { value: 10 }, suggestedLoad: kg(52.5), rir: 2 })];
    expect(seriesEnRenglones(sets).renglones).toEqual(['S1–2: 8 × 60 kg · RIR 2', 'S3: 10 × 52,5 kg · RIR 2']);
  });

  test('el calentamiento, en su renglón y sin número; las efectivas siguen en uno', () => {
    const sets = [serie(1, { repetitions: { value: 10 }, suggestedLoad: kg(40) }, 'WARM_UP'), serie(2, { repetitions: { value: 5 }, suggestedLoad: kg(80) }), serie(3, { repetitions: { value: 5 }, suggestedLoad: kg(80) })];
    expect(seriesEnRenglones(sets).renglones).toEqual(['Calentamiento: 1 × 10 · 40 kg', '2 × 5 · 80 kg']);
  });

  test('sin repeticiones ni carga indicadas, lo que hay; por lado, se dice', () => {
    expect(seriesEnRenglones([serie(1, { suggestedLoad: kg(20) }), serie(2, { suggestedLoad: kg(20) })]).renglones).toEqual(['2 series · 20 kg']);
    expect(seriesEnRenglones([serie(1, { repetitions: { value: 10 } }), serie(2, { repetitions: { value: 10 } })], 'RIR', true).renglones).toEqual(['2 × 10 por lado']);
    expect(seriesEnRenglones([]).renglones).toEqual([]);
  });

  test('en un plan en RPE, el esfuerzo se escribe así', () => {
    const sets = [1, 2].map((i) => serie(i, { repetitions: { value: 6 }, rir: 2 }));
    expect(seriesEnRenglones(sets, 'RPE').renglones[0]).toMatch(/^2 × 6 · RPE /);
  });
});
