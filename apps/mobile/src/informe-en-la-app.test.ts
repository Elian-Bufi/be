import { describe, expect, test } from '@jest/globals';
import type { InformeParaLasSalidas, SenalLeida } from '@be/domain';
import { descripcionDeLaCinta, lineasDeLaEvidencia, marcasDeLaCinta, pantallasDelRecap, TAMANO_DEL_RECAP, textoDeLaSenal } from './informe-en-la-app';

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
});
