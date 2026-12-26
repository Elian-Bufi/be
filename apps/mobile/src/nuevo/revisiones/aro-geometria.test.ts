/**
 * El aro de una revisión: un pedazo por día, sin que dos se pisen y con el comienzo a la vista.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/revisiones/aro-geometria.test.ts --runInBand
 */
import { describe, expect, test } from '@jest/globals';
import { ABERTURA, adentroDelAro, diasDelAro, esperaEnElAro, fechasDelAro, marcaEnElAro, separarEnElAro } from './aro-geometria';

const MES = { start: '2026-11-09', end: '2026-12-09' };

describe('los días del período', () => {
  test('van en orden, sin pisarse, y arriba queda la abertura', () => {
    const dias = diasDelAro(MES);
    expect(dias).toHaveLength(31);
    expect(dias[0]!.desde).toBeGreaterThan(ABERTURA / 2);
    expect(dias[30]!.hasta).toBeLessThan(1 - ABERTURA / 2);
    dias.slice(1).forEach((d, i) => expect(d.desde).toBeGreaterThan(dias[i]!.hasta));
  });
  test('una marca va del principio de su primer día al final del último', () => {
    const dias = diasDelAro(MES);
    const m = marcaEnElAro({ desde: '2026-12-01', hasta: '2026-12-04' }, MES);
    expect(m.desde).toBe(dias.find((d) => d.fecha === '2026-12-01')!.desde);
    expect(m.hasta).toBe(dias.find((d) => d.fecha === '2026-12-04')!.hasta);
  });
  test('lo que se escribe adentro no se toca, y ninguna fecha cae en la abertura', () => {
    for (const p of [MES, { start: '2026-09-10', end: '2026-12-09' }, { start: '2026-12-01', end: '2026-12-07' }]) {
      const fechas = fechasDelAro(p, 100);
      expect(fechas.length).toBeGreaterThan(0);
      fechas.forEach((d, i) => {
        expect(d.medio).toBeGreaterThan(ABERTURA);
        expect(d.medio).toBeLessThan(1 - ABERTURA);
        if (i > 0) expect((d.medio - fechas[i - 1]!.medio) * 2 * Math.PI * 100).toBeGreaterThanOrEqual(40);
      });
    }
  });
  test('en un mes van los lunes, con el mes una vez; en tres, los meses', () => {
    expect(fechasDelAro(MES, 100).map((d) => d.texto)).toEqual(['16 nov', '23', '30', '7 dic']);
    const largo = fechasDelAro({ start: '2026-10-03', end: '2026-12-25' }, 100);
    expect(largo.map((d) => d.texto)).toEqual(['oct', 'nov', 'dic']);
    expect(largo.map((d) => d.corte === null)).toEqual([true, false, false]);
    // Tres días de un mes no alcanzan para nombrarlo.
    expect(fechasDelAro({ start: '2026-09-29', end: '2026-12-09' }, 100).map((d) => d.texto)).toEqual(['oct', 'nov', 'dic']);
  });
  test('al costado, un texto se corre su ancho; arriba, su alto', () => {
    expect(adentroDelAro('23 nov', 0.25)).toBeGreaterThan(adentroDelAro('23 nov', 0.5));
    expect(adentroDelAro('23 nov', 0.25)).toBeGreaterThan(adentroDelAro('23', 0.25));
  });
});

test('dos letras de la misma semana se separan y no cambian de orden', () => {
  const [a, b, c] = separarEnElAro([0.7, 0.71, 0.2], 0.04);
  expect(c).toBe(0.2);
  expect(b! - a!).toBeGreaterThanOrEqual(0.04 - 1e-9);
  const cerca = separarEnElAro([0.97, 0.98], 0.05);
  expect(cerca[1]).toBeLessThanOrEqual(1);
  expect(cerca[1]! - cerca[0]!).toBeCloseTo(0.05);
});

test('la espera dice qué pasó, cuál es hoy y qué falta', () => {
  const { dias } = esperaEnElAro('2026-12-10', '2026-12-30', '2026-12-25');
  expect(dias.filter((d) => d.paso)).toHaveLength(15);
  expect(dias.find((d) => d.esHoy)?.fecha).toBe('2026-12-25');
  expect(dias[dias.length - 1]).toMatchObject({ fecha: '2026-12-30', paso: false });
  // Una próxima anterior al registro no rompe el dibujo.
  expect(esperaEnElAro('2026-12-30', '2026-12-10', '2026-12-25').dias).toHaveLength(1);
});
