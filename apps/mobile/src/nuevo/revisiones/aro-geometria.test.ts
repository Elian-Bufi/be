/**
 * El aro de una revisión: un pedazo por día, sin que dos se pisen y con el comienzo a la vista.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/revisiones/aro-geometria.test.ts --runInBand
 */
import { describe, expect, test } from '@jest/globals';
import { ABERTURA, afueraDelAro, diasDelAro, encendidosDelAro, esperaEnElAro, fechasDelAro, marcaEnElAro, marcasDeLosDias, partesDelAro, radioQueEntra, separarEnElAro, tramoEncendido } from './aro-geometria';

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
  test('lo que se escribe alrededor no se toca, y ninguna fecha cae en la abertura', () => {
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
    // Tres días de un mes no alcanzan para nombrarlo.
    expect(fechasDelAro({ start: '2026-09-29', end: '2026-12-09' }, 100).map((d) => d.texto)).toEqual(['oct', 'nov', 'dic']);
  });
  test('al costado, un texto se corre su ancho; arriba, su alto', () => {
    expect(afueraDelAro('23 nov', 0.25)).toBeGreaterThan(afueraDelAro('23 nov', 0.5));
    expect(afueraDelAro('23 nov', 0.25)).toBeGreaterThan(afueraDelAro('23', 0.25));
  });
  test('la pista se parte en semanas y, en un período largo, en meses; cada parte empieza en su marca más larga', () => {
    // Del lunes 9 de noviembre al miércoles 9 de diciembre: cinco semanas.
    expect(partesDelAro(MES)).toHaveLength(5);
    expect(marcasDeLosDias(MES)).toHaveLength(31);
    expect(marcasDeLosDias(MES).filter((m) => m.mayor)).toHaveLength(5);
    expect(partesDelAro({ start: '2026-10-03', end: '2026-12-25' })).toHaveLength(3);
    partesDelAro(MES).slice(1).forEach((t, i) => expect(t.desde).toBeGreaterThan(partesDelAro(MES)[i]!.hasta));
  });
  test('se encienden solo los días con registro: los seguidos, unidos, y cortados donde empieza otra semana', () => {
    const dias = diasDelAro(MES);
    const de = (f: string) => dias.find((d) => d.fecha === f)!;
    // Jueves y viernes; domingo y lunes: cuatro días, tres tramos.
    const tramos = encendidosDelAro(MES, new Set(['2026-11-12', '2026-11-13', '2026-11-22', '2026-11-23']));
    expect(tramos).toEqual([
      { desde: de('2026-11-12').desde, hasta: de('2026-11-13').hasta },
      { desde: de('2026-11-22').desde, hasta: de('2026-11-22').hasta },
      { desde: de('2026-11-23').desde, hasta: de('2026-11-23').hasta },
    ]);
    expect(encendidosDelAro(MES, new Set())).toEqual([]);
    // Un registro de afuera del período no enciende nada.
    expect(encendidosDelAro(MES, new Set(['2026-12-20']))).toEqual([]);
  });
  test('en un año entero, un día suelto se sigue viendo y las marcas van por semana', () => {
    const anio = { start: '2026-01-01', end: '2026-12-31' };
    const [dia] = encendidosDelAro(anio, new Set(['2026-06-10']));
    expect(tramoEncendido(dia!, 1, 3.4, 126)).not.toBeNull();
    expect(tramoEncendido(dia!, 0.2, 3.4, 126)).toBeNull();
    expect(marcasDeLosDias(anio).length).toBeLessThan(70);
    expect(marcasDeLosDias(anio).filter((m) => m.mayor)).toHaveLength(12);
  });
  test('en un teléfono angosto el aro se achica hasta que las fechas entran', () => {
    for (const ancho of [280, 320, 358, 372]) {
      const R = radioQueEntra(MES, ancho, 136, 84);
      expect(R).toBeGreaterThanOrEqual(84);
      for (const f of fechasDelAro(MES, R)) expect(Math.abs(Math.sin(f.medio * 2 * Math.PI)) * (R * 1.056 + afueraDelAro(f.texto, f.medio)) + f.texto.length * 3.7).toBeLessThanOrEqual(ancho / 2);
    }
    expect(radioQueEntra(MES, 900, 270, 84)).toBe(270);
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
