import { describe, expect, test } from '@jest/globals';
import { componerLaLinea, DIAS_PARA_ATRAS, lasQueYaTienenOrden } from './linea';
import type { AreaDeLaRevision, EnLaLista, LoQueViene } from './relato';

const una = (area: AreaDeLaRevision, id: string, start: string, end: string, recordedAt = `${end}T15:00:00.000Z`): EnLaLista => ({ area, r: { reviewId: id, recordedAt, period: { start, end } } as unknown as EnLaLista['r'] });
const viene = (area: AreaDeLaRevision, fecha: string): LoQueViene => ({ area, fecha, profesional: 'Lucía', faltan: 0 });
const HOY = '2026-12-25';

describe('la línea de las revisiones', () => {
  const lista = [una('NUTRICION', 'n2', '2026-11-10', '2026-12-10'), una('NUTRICION', 'n1', '2026-10-10', '2026-11-09'), una('ENTRENAMIENTO', 'e1', '2026-10-17', '2026-11-12')];

  test('un renglón por área, con los tramos en orden y dentro del ancho', () => {
    const l = componerLaLinea({ lista, viene: [viene('NUTRICION', '2027-01-08')], hoy: HOY, ancho: 372 })!;
    expect(l.carriles.map((c) => c.area)).toEqual(['NUTRICION', 'ENTRENAMIENTO']);
    expect(l.carriles[0]!.tramos.map((t) => [t.id, t.ultima])).toEqual([['n1', false], ['n2', true]]);
    for (const c of l.carriles) for (const t of c.tramos) {
      expect(t.x0).toBeGreaterThanOrEqual(0);
      expect(t.x1).toBeLessThanOrEqual(372);
      expect(t.x1).toBeGreaterThan(t.x0);
    }
  });

  test('dos períodos seguidos no se pisan y se ven separados', () => {
    const [n1, n2] = componerLaLinea({ lista, viene: [], hoy: HOY, ancho: 372 })!.carriles[0]!.tramos;
    expect(n2!.x0 - n1!.x1).toBeCloseTo(3, 5);
  });

  test('hoy va entre lo que miró y lo que viene; una fecha que pasó, se dice', () => {
    const l = componerLaLinea({ lista, viene: [viene('NUTRICION', '2027-01-08'), viene('ENTRENAMIENTO', '2026-12-18')], hoy: HOY, ancho: 372 })!;
    expect(l.carriles[0]!.tramos[1]!.x1).toBeLessThan(l.hoy);
    expect(l.carriles[0]!.proxima!.x).toBeGreaterThan(l.hoy);
    expect(l.carriles[0]!.proxima!.paso).toBe(false);
    expect(l.carriles[1]!.proxima).toMatchObject({ paso: true });
    expect(l.carriles[1]!.proxima!.x).toBeLessThan(l.hoy);
  });

  test('una fecha muy lejana no se dibuja en el borde, y lo muy viejo queda afuera', () => {
    const l = componerLaLinea({ lista: [...lista, una('NUTRICION', 'n0', '2025-01-01', '2025-01-31')], viene: [viene('NUTRICION', '2027-09-01')], hoy: HOY, ancho: 372 })!;
    expect(l.carriles[0]!.proxima).toBeNull();
    expect(l.carriles[0]!.tramos.map((t) => t.id)).toEqual(['n1', 'n2']);
    expect(l.meses[0]!.fecha).toBe('2026-07-01');
    expect(DIAS_PARA_ATRAS).toBeLessThan(200);
  });

  test('los meses caen en su primer día, también al cambiar de año', () => {
    const l = componerLaLinea({ lista, viene: [viene('NUTRICION', '2027-01-08')], hoy: HOY, ancho: 372 })!;
    expect(l.meses.map((m) => m.fecha)).toEqual(['2026-11-01', '2026-12-01', '2027-01-01']);
  });

  test('sin revisiones no hay línea', () => expect(componerLaLinea({ lista: [], viene: [], hoy: HOY, ancho: 372 })).toBeNull());
});

test('el círculo va el día en que se registró, lleno si cambió el plan', () => {
  const con = (result: string): EnLaLista => {
    const e = una('NUTRICION', result, '2026-11-10', '2026-12-10', '2026-12-14T15:00:00.000Z');
    return { ...e, r: { ...e.r, result } as unknown as EnLaLista['r'] };
  };
  const l = componerLaLinea({ lista: [con('ADJUST')], viene: [], hoy: HOY, ancho: 372 })!;
  expect(l.carriles[0]!.tramos[0]!.fin).toBeGreaterThan(l.carriles[0]!.tramos[0]!.x1);
  expect(l.carriles[0]!.tramos[0]!.fin).toBeLessThan(l.hoy);
  const cambio = (result: string) => componerLaLinea({ lista: [con(result)], viene: [], hoy: HOY, ancho: 372 })!.carriles[0]!.tramos[0]!.cambio;
  expect(['ADJUST', 'REPLACE', 'CHANGE_OBJECTIVE', 'MAINTAIN', 'RESCHEDULE_REVIEW'].map(cambio)).toEqual([true, true, true, false, false]);
});

describe('dos listas por páginas, juntas', () => {
  const n = [una('NUTRICION', 'n2', '2026-11-10', '2026-12-10'), una('NUTRICION', 'n1', '2026-10-10', '2026-11-09')];
  const e = [una('ENTRENAMIENTO', 'e2', '2026-11-13', '2026-12-12'), una('ENTRENAMIENTO', 'e1', '2026-08-17', '2026-09-12')];

  test('con todo leído, las dos en orden', () => {
    expect(lasQueYaTienenOrden([{ items: n, faltan: false }, { items: e, faltan: false }]).map((x) => x.r.reviewId)).toEqual(['e2', 'n2', 'n1', 'e1']);
  });

  test('si a una le falta pedir, lo más viejo que su última espera', () => {
    expect(lasQueYaTienenOrden([{ items: n, faltan: true }, { items: e, faltan: false }]).map((x) => x.r.reviewId)).toEqual(['e2', 'n2', 'n1']);
  });
});
