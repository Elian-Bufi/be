/**
 * Una revisión contada en partes: solo con lo registrado, y sin juicios sobre la persona.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/revisiones/relato.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { claveDelGraficoDelInforme, valoresDeLosPuntos, type GraficoDelEnfoque, type InformeParaLasSalidas } from '@be/domain';
import {
  avances,
  deDondeSaleLaFuerza,
  claveDeLaParte,
  cuandoEs,
  diasConRegistro,
  LO_QUE_DECIDIO,
  loQueCambia,
  queSignificaHoy,
  sinPartirLaMedida,
  tituloDeLaRevision,
  loQueMiro,
  loQueViene,
  marcasDelInforme,
  parteDeLaLetra,
  partesDeLaRevision,
  porFecha,
  proximaRevision,
  tramoEscrito,
  unidadALaVista,
  valorEscrito,
  vistasDelHallazgo,
  type EnLaLista,
  type RevisionPropia,
} from './relato';

const P = { start: '2026-11-09', end: '2026-12-09' };
const GRAFICO = { kind: 'CUSTOM', title: 'Calorías y proteínas', series: ['nutricion.energia', 'nutricion.proteinas'] } as unknown as Parameters<typeof claveDelGraficoDelInforme>[0];

function informe(cambios: Partial<InformeParaLasSalidas> = {}): InformeParaLasSalidas {
  return {
    reviewId: 'r1',
    area: 'NUTRITION',
    adviseeId: 'p1',
    version: { number: 1, recordedAt: '2026-12-10T12:00:00.000Z', reason: null, previousNumber: null },
    period: { ...P, timeZone: 'America/Argentina/Buenos_Aires' },
    author: { name: 'Julieta Arce', license: null },
    decision: { result: 'ADJUST', rationale: 'Porque sí.', nextAction: { description: 'Sumar una colación.', nextReviewAt: '2026-12-30' } },
    findings: [
      {
        number: 1,
        title: 'Las cenas quedaron cortas',
        explanation: 'De lunes a jueves.',
        evidence: { kind: 'CHARTS', period: P, charts: [{ graph: GRAFICO, availability: 'AVAILABLE' }] },
        signals: [{ kind: 'RANGE', letter: 'A', start: '2026-12-01', end: '2026-12-04', label: null }],
      },
      {
        number: 2,
        title: 'La cintura bajó',
        explanation: '',
        evidence: { kind: 'CHARTS', period: P, charts: [{ graph: GRAFICO, availability: 'UNAVAILABLE' }] },
        signals: [{ kind: 'POINT', letter: 'B', at: { kind: 'DAY', date: '2026-12-08' }, siteKey: null, label: null }],
      },
    ],
    recap: { format: 'STORY_9_16', items: [], includeMeasures: false, progress: {} },
    progress: { physical: null, strength: null, consistency: null },
    dataAsOf: '2026-12-09',
    chartData: {
      dataAsOf: '2026-12-09',
      charts: [
        {
          key: claveDelGraficoDelInforme(GRAFICO),
          title: 'Calorías y proteínas',
          period: P,
          series: [
            { metricId: 'nutricion.energia', label: 'calorías', unit: 'kcal', values: valoresDeLosPuntos([['2026-12-01', 1850]], P) },
            { metricId: 'nutricion.proteinas', label: 'proteínas', unit: 'g', values: valoresDeLosPuntos([['2026-12-01', 96]], P) },
          ],
        },
      ],
    },
    ...cambios,
  } as unknown as InformeParaLasSalidas;
}

const revision = (cambios: Partial<RevisionPropia> = {}): RevisionPropia =>
  ({
    reviewId: 'r1',
    period: P,
    interpretation: 'Vimos lo que comiste.',
    result: 'ADJUST',
    rationale: 'Porque sí.',
    nextAction: { description: 'Sumar una colación.', nextReviewAt: '2026-12-30' },
    author: { identityId: 'i1', displayName: 'Julieta Arce' },
    recordedAt: '2026-12-10T12:00:00.000Z',
    application: null,
    ...cambios,
  }) as unknown as RevisionPropia;

describe('las partes', () => {
  test('con informe, una por hallazgo; sin avances marcados, esa parte no está', () => {
    expect(partesDeLaRevision(informe()).map(claveDeLaParte)).toEqual(['decision', 'hallazgo-1', 'hallazgo-2', 'por-que', 'proxima']);
  });
  test('sin informe, lo que el profesional observó', () => {
    expect(partesDeLaRevision(null).map(claveDeLaParte)).toEqual(['decision', 'observacion', 'por-que', 'proxima']);
  });
  test('cada letra lleva a su hallazgo', () => {
    const partes = partesDeLaRevision(informe());
    expect(parteDeLaLetra(partes, 'B')).toBe(2);
    expect(parteDeLaLetra(partes, 'Z')).toBeNull();
    expect(marcasDelInforme(informe(), P).map((m) => m.letra)).toEqual(['A', 'B']);
    expect(marcasDelInforme(null, P)).toEqual([]);
  });
});

describe('lo que miró', () => {
  test('el profesional, los días y las fechas', () => {
    expect(loQueMiro(revision())).toBe('Julieta Arce miró 31 días, del 9\u00a0nov al 9\u00a0dic.');
  });
  test('en Nutrición la cuenta va sobre los días del período; en Entrenamiento, sin esa base', () => {
    const dias = new Set(['2026-11-08', '2026-11-09', '2026-12-09', '2026-12-10']);
    expect(diasConRegistro('NUTRICION', P, dias)).toEqual({ cuenta: '2 de 31 días', texto: 'con comidas registradas' });
    expect(diasConRegistro('ENTRENAMIENTO', P, dias)).toEqual({ cuenta: '2', texto: 'días con una sesión registrada' });
  });
  test('de un solo día no se dice «del 14 al 14» ni «0 de 1 días»', () => {
    const uno = { start: '2026-12-14', end: '2026-12-14', timeZone: 'America/Argentina/Buenos_Aires' };
    expect(loQueMiro(revision({ period: uno }))).toBe('Julieta Arce miró un día, el 14\u00a0dic.');
    expect(diasConRegistro('NUTRICION', uno, new Set())).toEqual({ cuenta: null, texto: 'Ese día no tiene comidas registradas' });
    expect(diasConRegistro('NUTRICION', uno, new Set(['2026-12-14']))).toEqual({ cuenta: null, texto: 'Ese día tiene comidas registradas' });
    expect(diasConRegistro('ENTRENAMIENTO', uno, new Set())).toEqual({ cuenta: null, texto: 'Ese día no tiene una sesión registrada' });
  });
});

describe('los gráficos del hallazgo', () => {
  test('una vista por serie; un título que solo nombra las series no se repite', () => {
    const i = informe();
    const { vistas, sinValores } = vistasDelHallazgo(i, i.findings[0]!);
    expect(vistas.map((v) => [v.corto, v.de])).toEqual([['Calorías', null], ['Proteínas', null]]);
    expect(new Set(vistas.map((v) => v.grafico)).size).toBe(1);
    expect(sinValores).toBe(0);
  });
  test('de un ejercicio queda su nombre; la pregunta del profesional no se muestra', () => {
    const conTitulo = (title: string, label: string, metricId: string, unit: string) => {
      const i = informe();
      const [grafico] = i.chartData!.charts;
      const otro = { ...i, chartData: { ...i.chartData!, charts: [{ ...grafico!, title, series: [{ ...grafico!.series[0]!, label, metricId, unit }] }] } } as InformeParaLasSalidas;
      return vistasDelHallazgo(otro, otro.findings[0]!).vistas[0]!;
    };
    expect(conTitulo('Press de banca · Carga, repeticiones y RIR', 'Carga registrada en la última serie', 'entrenamiento.carga', 'kg')).toMatchObject({ corto: 'Carga', de: 'Press de banca', aclara: 'En la última serie de cada sesión' });
    expect(conTitulo('¿Cuántas calorías registró cada día, y qué se sabe de cada día?', 'Calorías registradas', 'nutricion.energia', 'kcal')).toMatchObject({ corto: 'Calorías', de: null, aclara: null });
  });
  test('con una serie fijada dice cuál es, y si el título no nombra el ejercicio queda anotado para buscarlo', () => {
    const EJERCICIO = '8c1f7a52-6a2e-4b7d-9a51-0d6f3e2b7c10';
    const con = (title: string, label: string, setIndex: number | null, exerciseKey = `e:${EJERCICIO}`) => {
      const i = informe();
      const graph = { kind: 'SUGGESTED', chartId: 'entrenamiento.carga-repeticiones-y-rir', exercise: { kind: 'FIXED', exerciseKey, unit: 'kg', setIndex }, bodyMetric: null } as GraficoDelEnfoque;
      const [grafico] = i.chartData!.charts;
      const hallazgo = { ...i.findings[0]!, evidence: { ...i.findings[0]!.evidence, charts: [{ graph, availability: 'AVAILABLE' }] } } as typeof i.findings[0];
      const otro = { ...i, chartData: { ...i.chartData!, charts: [{ ...grafico!, key: claveDelGraficoDelInforme(graph), title, series: [{ ...grafico!.series[0]!, label, metricId: 'entrenamiento.repeticiones', unit: 'rep' }] }] } } as InformeParaLasSalidas;
      return vistasDelHallazgo(otro, hallazgo!).vistas[0]!;
    };
    // Así quedó guardado en los informes de antes del 14/12.
    expect(con('Carga, repeticiones y RIR', 'Repeticiones registradas en la serie', 1)).toMatchObject({ nombre: 'Repeticiones registradas en la serie 1', de: null, ejercicioId: EJERCICIO, aclara: 'En la serie 1 de cada sesión' });
    expect(con('Hip thrust · Carga, repeticiones y RIR', 'Repeticiones registradas en la serie 2', 2)).toMatchObject({ nombre: 'Repeticiones registradas en la serie 2', de: 'Hip thrust', ejercicioId: null, aclara: 'En la serie 2 de cada sesión' });
    // Sin una serie fijada y sin decir que es la última, no se inventa cuál es; lo mismo un ejercicio que no se conoce.
    expect(con('Carga, repeticiones y RIR', 'Repeticiones registradas en la serie', null, `v:${EJERCICIO}`)).toMatchObject({ nombre: 'Repeticiones registradas en la serie', ejercicioId: null, aclara: null });
  });
  test('lo que no se guardó se cuenta como que falta, no se completa', () => {
    const i = informe();
    expect(vistasDelHallazgo(i, i.findings[1]!)).toEqual({ vistas: [], sinValores: 1 });
    const sinNada = informe({ chartData: null });
    expect(vistasDelHallazgo(sinNada, sinNada.findings[0]!)).toEqual({ vistas: [], sinValores: 1 });
  });
  test('los números, con los decimales de su métrica, y la unidad una sola vez', () => {
    expect(valorEscrito({ metricId: 'nutricion.energia', unit: 'kcal' }, 1850)).toBe('1.850');
    expect(valorEscrito({ metricId: 'entrenamiento.carga', unit: 'kg' }, 46.25)).toBe('46,25');
    expect(valorEscrito({ metricId: 'entrenamiento.carga', unit: 'kg' }, 60)).toBe('60');
    expect(unidadALaVista('RIR registrado', 'RIR')).toBe('');
    expect(unidadALaVista('Carga', 'kg')).toBe('kg');
  });
  test('un tramo dice el mes una vez si es el mismo', () => {
    expect(tramoEscrito('2026-12-01', '2026-12-04')).toBe('Del 1 al 4 dic');
    expect(tramoEscrito('2026-11-28', '2026-12-04')).toBe('Del 28 nov al 4 dic');
    expect(tramoEscrito('2026-12-05', '2026-12-05')).toBe('5 dic');
  });
});

describe('lo que avanzó', () => {
  const progreso = {
    physical: {
      availability: 'AVAILABLE',
      against: 'PREVIOUS',
      currentTake: { takeId: 't2', date: '2026-12-08', availability: 'AVAILABLE' },
      comparedTake: { takeId: 't1', date: '2026-11-10', availability: 'AVAILABLE' },
      measures: [
        { key: 'antropometria.peso', desired: 'DOWN', current: { value: 63.5, unit: 'kg' }, compared: { value: 64.7, unit: 'kg' }, difference: -1.2, direction: 'DOWN', achievement: true },
        { key: 'antropometria.talla', desired: 'DOWN', current: { value: 70, unit: 'cm' }, compared: { value: 69, unit: 'cm' }, difference: 1, direction: 'UP', achievement: false },
      ],
    },
    strength: null,
    consistency: { availability: 'AVAILABLE', unit: 'DAYS', count: 26, base: 31, previous: { count: 20, base: 28 }, direction: 'UP', achievement: true },
  } as unknown as InformeParaLasSalidas['progress'];

  test('solo lo que el profesional marcó y va hacia el objetivo; dos bases distintas no se comparan', () => {
    const lista = avances(informe({ progress: progreso }));
    expect(lista.map((a) => a.clave)).toEqual(['cuerpo-antropometria.peso']);
    expect(lista[0]).toMatchObject({ antes: 64.7, ahora: 63.5, cambio: '−1,2 kg', desde: '2026-11-10', hasta: '2026-12-08' });
    expect(partesDeLaRevision(informe({ progress: progreso })).map(claveDeLaParte)).toContain('avance');
  });
});

describe('de qué serie sale la fuerza', () => {
  const serie = (date: string, load: number, estimated1rm: number) => ({ date, load, unit: 'kg', repetitions: 5, estimated1rm });
  const con = (metric: 'LOAD' | 'ESTIMATED_1RM', achievement = true) =>
    informe({ progress: { physical: null, consistency: null, strength: { availability: 'AVAILABLE', metric, exercises: [{ exerciseId: 'e1', name: 'Press de banca', first: serie('2026-10-05', 45, 52.5), last: serie('2026-12-25', 46.25, 54), difference: 1.3, direction: 'UP', achievement }] } } } as never);
  test('con la carga, dice que es la serie de más carga', () => {
    expect(avances(con('LOAD'))[0]).toMatchObject({ antes: 45, ahora: 46.25, cambio: '+1,25 kg' });
    expect(deDondeSaleLaFuerza(con('LOAD'))).toContain('la serie de más carga');
  });
  test('un máximo estimado nunca pasa por una carga levantada', () => {
    expect(avances(con('ESTIMATED_1RM'))[0]).toMatchObject({ antes: 52.5, ahora: 54 });
    expect(deDondeSaleLaFuerza(con('ESTIMATED_1RM'))).toContain('máximo estimado');
  });
  test('sin un avance de fuerza no aclara nada', () => {
    expect(deDondeSaleLaFuerza(con('LOAD', false))).toBeNull();
  });
});

test('un número no se separa de su unidad; lo demás se corta donde haga falta', () => {
  expect(sinPartirLaMedida('Con 47,5 kg pasaste de 6 a 8 repeticiones')).toBe('Con 47,5\u00a0kg pasaste de 6 a 8 repeticiones');
  expect(sinPartirLaMedida('Del 30 % al 28 %, y 1.900 kcal')).toBe('Del 30\u00a0% al 28\u00a0%, y 1.900\u00a0kcal');
  expect(sinPartirLaMedida('Llevás 3 gramos y 2 litros')).toBe('Llevás 3 gramos y 2 litros');
});

test('arriba, la fecha no se corta: si no entra todo, se va el área', () => {
  expect(tituloDeLaRevision('Entrenamiento', '1 ene', 390)).toBe('Entrenamiento, 1 ene');
  expect(tituloDeLaRevision('Entrenamiento', '1 ene', 320)).toBe('Revisión, 1 ene');
  expect(tituloDeLaRevision('Nutrición', '14 dic 2026', 390)).toBe('Nutrición, 14 dic 2026');
  expect(tituloDeLaRevision('Entrenamiento', '14 dic 2026', 390)).toBe('Revisión, 14 dic 2026');
  expect(tituloDeLaRevision('Entrenamiento', '14 dic 2026', 320)).toBe('14 dic 2026');
  expect(tituloDeLaRevision('Entrenamiento', '14 dic 2026', 1480)).toBe('Entrenamiento, 14 dic 2026');
});

describe('qué cambia y cuándo es la próxima', () => {
  const diaDe = () => '10 dic';
  test('si el plan cambia, dice si ya se aplicó; si sigue igual, no dice nada', () => {
    expect(loQueCambia(revision(), diaDe)).toEqual({ titulo: 'Tu plan, ajustado', estado: 'Todavía no se aplicó', pendiente: true });
    expect(loQueCambia(revision({ application: { appliedAt: '2026-12-10T12:00:00.000Z' } as never }), diaDe).estado).toBe('Se aplicó el 10 dic');
    expect(loQueCambia(revision({ result: 'MAINTAIN' }), diaDe)).toEqual({ titulo: 'Tu plan sigue igual', estado: null, pendiente: false });
  });
  test('con el plan ya aplicado, no dice que lo van a preparar', () => {
    const application = { appliedAt: '2026-12-10T12:00:00.000Z' } as never;
    expect(queSignificaHoy(revision())).toContain('va a preparar');
    expect(queSignificaHoy(revision({ application }))).toBe('Tu profesional ajustó tu plan y ya lo aplicó.');
    expect(queSignificaHoy(revision({ result: 'REPLACE', application }))).toBe('Tu profesional preparó un plan nuevo y ya lo aplicó.');
    expect(queSignificaHoy(revision({ result: 'MAINTAIN', application }))).toBe('Tu plan sigue igual.');
  });
  test('la próxima, con los días que faltan', () => {
    expect(proximaRevision(revision(), '2026-12-25')).toMatchObject({ faltan: 5, frase: { antes: 'La próxima,', realce: 'el 30 de diciembre' }, nota: 'Es el miércoles 30 de diciembre. Faltan 5 días.' });
    expect(proximaRevision(revision(), '2026-12-30')?.frase.realce).toBe('es hoy');
    expect(proximaRevision(revision(), '2026-12-29')?.nota).toContain('Falta un día.');
  });
  test('una que ya pasó dice cuándo estaba prevista, y no que esté vencida', () => {
    const p = proximaRevision(revision(), '2027-01-04')!;
    expect(p.frase).toEqual({ antes: 'Estaba prevista', realce: 'para el 30 de diciembre' });
    expect(`${p.nota} ${cuandoEs(p.faltan)}`).not.toMatch(/venc|atras|tarde/i);
  });
  test('sin fecha, o con el seguimiento cerrado, no hay próxima', () => {
    expect(proximaRevision(revision({ nextAction: { description: 'Seguimos.' } as never }), '2026-12-25')).toBeNull();
    expect(proximaRevision(revision({ result: 'FINALIZE' }), '2026-12-25')).toBeNull();
  });
});

describe('la lista', () => {
  const de = (area: EnLaLista['area'], recordedAt: string, nextReviewAt: string | null): EnLaLista => ({ area, r: revision({ recordedAt, nextAction: { description: 'x', nextReviewAt } as never }) });
  const lista = [de('NUTRICION', '2026-11-10T12:00:00.000Z', '2026-12-10'), de('ENTRENAMIENTO', '2026-12-05T12:00:00.000Z', '2026-12-28'), de('NUTRICION', '2026-12-10T12:00:00.000Z', '2026-12-30')];
  test('las dos áreas juntas, de la más nueva a la más vieja', () => {
    expect(porFecha(lista).map((x) => x.r.recordedAt.slice(0, 10))).toEqual(['2026-12-10', '2026-12-05', '2026-11-10']);
  });
  test('de cada área, solo la fecha de su última revisión', () => {
    expect(loQueViene(lista, '2026-12-25').map((x) => [x.area, x.fecha, x.faltan])).toEqual([['ENTRENAMIENTO', '2026-12-28', 3], ['NUTRICION', '2026-12-30', 5]]);
  });
});

test('ninguna frase nombra cumplimiento, notas ni culpas', () => {
  for (const f of Object.values(LO_QUE_DECIDIO)) expect(`${f.antes} ${f.realce}`).not.toMatch(/cumpl|adheren|puntaje|racha|asesorad/i);
});
