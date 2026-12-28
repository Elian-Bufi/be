import { sinSeriesPorTiempo } from './sin-series-por-tiempo.interceptor';

/** DL-263: lo que recibe un cliente que no declara `training-timed-sets-1` (la APK instalada). */
describe('DL-263 · una serie por tiempo, para quien no la sabe leer', () => {
  it('TEST-STP-010: queda sin repeticiones y con el tiempo al principio de su nota; las demás series no cambian', () => {
    const cuerpo = {
      data: {
        sets: [
          { setIndex: 1, repetitions: { seconds: 40 }, note: null },
          { setIndex: 2, repetitions: { seconds: 90 }, note: 'codos bajo los hombros' },
          { setIndex: 3, repetitions: { value: 10 }, note: 'lento' },
          { setIndex: 4, repetitions: { min: 8, max: 12 }, note: null },
          { setIndex: 5, repetitions: null, note: null },
        ],
      },
    };
    expect(sinSeriesPorTiempo(cuerpo)).toEqual({
      data: {
        sets: [
          { setIndex: 1, repetitions: null, note: '40 s' },
          { setIndex: 2, repetitions: null, note: '1:30 min · codos bajo los hombros' },
          { setIndex: 3, repetitions: { value: 10 }, note: 'lento' },
          { setIndex: 4, repetitions: { min: 8, max: 12 }, note: null },
          { setIndex: 5, repetitions: null, note: null },
        ],
      },
    });
  });

  it('TEST-STP-011: con el objetivo adentro (API-SER-01), la nota es la de la serie; y no cambia el cuerpo que recibió', () => {
    const serie = { setIndex: 1, note: null, target: { repetitions: { seconds: 30 }, rir: 2, suggestedLoad: null, restSeconds: 60 } };
    const antes = JSON.stringify(serie);
    expect(sinSeriesPorTiempo(serie)).toEqual({ setIndex: 1, note: '30 s', target: { repetitions: null, rir: 2, suggestedLoad: null, restSeconds: 60 } });
    expect(JSON.stringify(serie)).toBe(antes);
  });

  it('TEST-STP-012: otra cosa que se llame `seconds` no se toca', () => {
    const otro = { sessionDuration: { seconds: 1200, quality: 'MEASURED' }, note: 'x', cuando: new Date(0) };
    expect(sinSeriesPorTiempo(otro)).toEqual(otro);
  });
});
