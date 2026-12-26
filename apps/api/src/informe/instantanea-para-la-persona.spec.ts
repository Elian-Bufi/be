import { valoresDeLosPuntos, type InstantaneaDeLosGraficos } from '@be/domain';
import { instantaneaParaLaPersona } from './instantanea-para-la-persona';

const P = { start: '2026-12-01', end: '2026-12-10' };
const serie = (metricId: string, unit: string) => ({ metricId, label: metricId, unit, values: valoresDeLosPuntos([[P.start, 60]], P) });
const grafico = (key: string, ...series: ReturnType<typeof serie>[]) => ({ key, title: key, period: P, series });
const carga = serie('entrenamiento.carga', 'kg');
const estimado = serie('entrenamiento.1rm-estimado', 'kg');

describe('DL-253 · los gráficos de una revisión para la persona', () => {
  it('la serie que es solo del profesional no va; las demás quedan iguales', () => {
    const guardada = { dataAsOf: P.end, charts: [grafico('a', carga, estimado), grafico('b', carga)] } as InstantaneaDeLosGraficos;
    expect(instantaneaParaLaPersona(guardada)).toEqual({ dataAsOf: P.end, charts: [grafico('a', carga), grafico('b', carga)] });
  });
  it('un gráfico que se queda sin series no va, y sin ninguno no hay instantánea', () => {
    const guardada = { dataAsOf: P.end, charts: [grafico('a', estimado)] } as InstantaneaDeLosGraficos;
    expect(instantaneaParaLaPersona(guardada)).toBeNull();
    expect(instantaneaParaLaPersona(null)).toBeNull();
  });
});
