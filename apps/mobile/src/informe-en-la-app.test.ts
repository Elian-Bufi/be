import { describe, expect, test } from '@jest/globals';
import type { InformeParaLasSalidas, SenalLeida } from '@be/domain';
import { descripcionDeLaCinta, diferencia, lineasDeLaEvidencia, marcasDeLaCinta, pantallasDelRecap, TAMANO_DEL_RECAP, textoDeLaSenal } from './informe-en-la-app';

/** DL-237 · el informe de la revisión en la app: la cinta con sus letras, lo que dice cada señal y las pantallas del recap. */
const PERIODO = { start: '2026-11-27', end: '2026-12-07' };
const TRAMO: SenalLeida = { kind: 'RANGE', letter: 'A', start: '2026-12-01', end: '2026-12-04', label: 'semana de exámenes' };
const PUNTO: SenalLeida = { kind: 'POINT', letter: 'B', at: { kind: 'DAY', date: '2026-12-06' }, siteKey: null, label: null };
const EN_UNA_SESION: SenalLeida = { kind: 'POINT', letter: 'C', at: { kind: 'SESSION', sessionId: '6f1c1a4e-0000-4000-8000-0000000000c1' }, siteKey: null, label: null };

const informe = (o: Partial<InformeParaLasSalidas> = {}): InformeParaLasSalidas =>
  ({
    reviewId: '6f1c1a4e-0000-4000-8000-0000000000a1',
    area: 'NUTRITION',
    adviseeId: '6f1c1a4e-0000-4000-8000-0000000000a2',
    version: { number: 1, recordedAt: '2026-12-07T12:00:00Z', reason: null, previousNumber: null },
    period: { ...PERIODO, timeZone: 'America/Argentina/Buenos_Aires' },
    author: { name: 'Lic. Sofía Paz', license: null },
    decision: { result: 'ADJUST', rationale: 'Una opción rápida para los días de exámenes.', nextAction: { description: 'Probar la opción rápida.', nextReviewAt: '2026-12-21' } },
    findings: [
      { number: 1, title: 'Del 1 al 4 de diciembre, los registros se cortaron', explanation: 'No los contamos como cero.', evidence: { kind: 'CHARTS', period: PERIODO, charts: [{ graph: {} as never, availability: 'AVAILABLE' }] }, signals: [TRAMO, PUNTO, EN_UNA_SESION] },
      { number: 2, title: 'Las fotos', explanation: '', evidence: { kind: 'PHOTOS', pose: 'FRONT', mode: 'SIDE_BY_SIDE', checkA: { checkId: '6f1c1a4e-0000-4000-8000-0000000000f1', date: '2026-11-27', state: 'AVAILABLE', imagePath: '/x' }, checkB: { checkId: '6f1c1a4e-0000-4000-8000-0000000000f2', date: null, state: 'WITHDRAWN', imagePath: null } }, signals: [] },
    ],
    recap: { format: 'STORY_9_16', items: [{ finding: 1, phrase: 'Los exámenes cortaron los registros' }], includePhotos: false, includeMeasures: false, progress: { physical: null, strength: null, consistency: null } as never },
    progress: { physical: null, strength: null, consistency: null },
    dataAsOf: '2026-12-08',
    ...o,
  }) as InformeParaLasSalidas;

describe('DL-237 · el informe en la app', () => {
  test('la cinta ubica el tramo y el punto en el período; lo que no tiene fecha va solo en la lista', () => {
    const marcas = marcasDeLaCinta(PERIODO, [TRAMO, PUNTO, EN_UNA_SESION]);
    expect(marcas.map((m) => [m.letra, m.tipo])).toEqual([
      ['A', 'tramo'],
      ['B', 'punto'],
    ]);
    // Once días: el tramo empieza el cuarto (3/11) y termina al final del octavo (8/11).
    expect(marcas[0]!.desde).toBeCloseTo(4 / 11);
    expect(marcas[0]!.hasta).toBeCloseTo(8 / 11);
    expect(marcas[1]!.desde).toBeCloseTo(9.5 / 11);
  });

  test('cada señal se dice con su letra, y la cinta se describe para TalkBack', () => {
    expect(textoDeLaSenal(TRAMO)).toMatch(/^A · del 1 dic\.? al 4 dic\.?: semana de exámenes$/);
    expect(textoDeLaSenal(EN_UNA_SESION)).toBe('C · una sesión');
    expect(descripcionDeLaCinta(PERIODO, [TRAMO])).toMatch(/^Período del 27 nov\.? al 7 dic\.?\. Marcas: A · /);
  });

  test('una foto retirada se dice así; un gráfico no disponible, también', () => {
    expect(lineasDeLaEvidencia(informe().findings[1]!.evidence)).toEqual(['Foto del 27 nov.', 'Foto retirada'].map((t) => expect.stringContaining(t.replace('.', ''))));
    const charts = { kind: 'CHARTS' as const, period: PERIODO, charts: [{ graph: {} as never, availability: 'AVAILABLE' as const }, { graph: {} as never, availability: 'UNAVAILABLE' as const }] };
    expect(lineasDeLaEvidencia(charts)).toEqual(['2 gráficos alineados', 'Uno no está disponible con el acceso de hoy']);
  });

  test('el recap: la portada, un hallazgo elegido por pantalla con su frase, y lo que sigue; sin elegidos, no hay recap', () => {
    const pantallas = pantallasDelRecap(informe());
    expect(pantallas.map((p) => p.tipo)).toEqual(['portada', 'hallazgo', 'lo-que-sigue']);
    expect(pantallas[1]).toMatchObject({ numero: 1, frase: 'Los exámenes cortaron los registros', letras: ['A', 'B', 'C'] });
    expect(pantallas[0]).toMatchObject({ area: 'Nutrición', profesional: 'Lic. Sofía Paz' });
    expect(pantallas[2]).toMatchObject({ texto: 'Probar la opción rápida.' });
    expect(pantallasDelRecap(informe({ recap: { ...informe().recap, items: [] } }))).toEqual([]);
    // Un elegido que el informe ya no tiene: tampoco hay recap.
    expect(pantallasDelRecap(informe({ recap: { ...informe().recap, items: [{ finding: 9, phrase: null }] } }))).toEqual([]);
    // Un punto fuera del período no se dibuja.
    expect(marcasDeLaCinta(PERIODO, [{ ...PUNTO, at: { kind: 'DAY', date: '2026-12-20' } } as SenalLeida])).toEqual([]);
    expect(marcasDeLaCinta(PERIODO, [{ ...PUNTO, at: { kind: 'DAY', date: '2026-12-07' } } as SenalLeida])[0]!.desde).toBeLessThanOrEqual(1);
    expect(TAMANO_DEL_RECAP.STORY_9_16).toEqual({ ancho: 1080, alto: 1920 });
    expect(TAMANO_DEL_RECAP.CAROUSEL_4_5).toEqual({ ancho: 1080, alto: 1350 });
  });

  test('el progreso: solo las pantallas marcadas y solo lo que va a favor, con su base; la figura, con su cambio principal y las medidas si se marcaron', () => {
    const toma = (takeId: string, date: string) => ({ takeId, date, availability: 'AVAILABLE' as const });
    const kg = (value: number) => ({ value, unit: 'kg' });
    const cm = (value: number) => ({ value, unit: 'cm' });
    const base = informe();
    const con = informe({
      findings: [
        ...base.findings,
        { number: 3, title: 'La cintura', explanation: '', evidence: { kind: 'FIGURE', currentTake: toma('6f1c1a4e-0000-4000-8000-0000000000d1', '2026-12-07'), comparedTake: toma('6f1c1a4e-0000-4000-8000-0000000000d2', '2026-11-24'), measures: [{ key: 'perimetro-cintura', current: cm(80), compared: cm(82) }] }, signals: [] },
      ],
      recap: { ...base.recap, items: [{ finding: 1, phrase: null }, { finding: 3, phrase: null }], includeMeasures: true },
      progress: {
        physical: {
          availability: 'AVAILABLE',
          against: 'PREVIOUS',
          currentTake: toma('6f1c1a4e-0000-4000-8000-0000000000d1', '2026-12-07'),
          comparedTake: toma('6f1c1a4e-0000-4000-8000-0000000000d2', '2026-11-24'),
          measures: [
            { key: 'peso', desired: 'DECREASE', current: kg(67.4), compared: kg(68.5), difference: -1.1, direction: 'TOWARD_GOAL', achievement: true },
            { key: 'perimetro-cintura', desired: 'INCREASE', current: cm(80), compared: cm(82), difference: -2, direction: 'AWAY_FROM_GOAL', achievement: false },
          ],
        },
        strength: { availability: 'AVAILABLE', metric: 'LOAD', exercises: [{ exerciseId: '6f1c1a4e-0000-4000-8000-0000000000e1', name: 'Sentadilla', first: null, last: null, difference: -5, direction: 'AWAY_FROM_GOAL', achievement: false }] },
        consistency: { availability: 'AVAILABLE', unit: 'DAYS', count: 12, base: 14, previous: { count: 9, base: 14 }, direction: 'TOWARD_GOAL', achievement: true },
      },
    });
    const pantallas = pantallasDelRecap(con);
    // La fuerza no va: nada a favor. Lo físico, solo el peso (la cintura no va hacia lo que busca).
    expect(pantallas.map((p) => p.tipo)).toEqual(['portada', 'hallazgo', 'hallazgo', 'fisico', 'constancia', 'lo-que-sigue']);
    expect(pantallas[3]).toMatchObject({ cambio: '−1,1 kg', base: expect.stringMatching(/^frente a tu toma del 24 nov\.?$/), renglones: [{ antesYDespues: '68,5 kg → 67,4 kg', cambio: '−1,1 kg' }] });
    expect(pantallas[4]).toMatchObject({ cuenta: 12, base: 14, texto: '12 de 14 días con registro', antes: 'Antes, 9 de 14.' });
    // La figura: su cambio principal enorme y, como se marcaron, sus medidas.
    expect(pantallas[2]).toMatchObject({ cambioPrincipal: { cambio: '−1,1 kg' }, medidas: [{ antesYDespues: '82 cm → 80 cm', cambio: '−2 cm' }] });
    // Sin marcar las medidas, no van.
    expect(pantallasDelRecap(informe({ ...con, recap: { ...con.recap, includeMeasures: false } }))[2]).toMatchObject({ medidas: [] });
    expect(diferencia(kg(1), cm(1))).toBeNull();
  });
});