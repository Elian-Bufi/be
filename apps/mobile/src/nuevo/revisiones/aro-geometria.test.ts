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
  test('entre una parte y la que sigue queda el hueco pedido, también en lo encendido, y un día nunca se pierde', () => {
    for (const p of [MES, { start: '2026-09-10', end: '2026-12-09' }, { start: '2026-01-01', end: '2026-12-31' }]) {
      const partes = partesDelAro(p, 0.006);
      partes.slice(1).forEach((t, i) => expect(t.desde - partes[i]!.hasta).toBeGreaterThanOrEqual(0.006 - 1e-9));
      const dias = diasDelAro(p);
      const todos = encendidosDelAro(p, new Set(dias.map((d) => d.fecha)), 0.006);
      expect(todos).toHaveLength(partes.length);
      todos.forEach((t) => expect(t.hasta).toBeGreaterThan(t.desde));
      todos.slice(1).forEach((t, i) => expect(t.desde - todos[i]!.hasta).toBeGreaterThan(dias[1]!.desde - dias[0]!.hasta - 1e-9));
    }
    // Un solo día registrado, el primero del mes: se achica, y sigue.
    const [suelto] = encendidosDelAro({ start: '2026-01-01', end: '2026-12-31' }, new Set(['2026-06-01']), 0.006);
    expect(suelto!.hasta).toBeGreaterThan(suelto!.desde);
  });
  test('en un período de un solo día, ese día es casi toda la vuelta', () => {
    const [d] = diasDelAro({ start: '2026-12-22', end: '2026-12-22' });
    expect(d!.hasta - d!.desde).toBeGreaterThan(0.94);
  });
  test('la punta redonda no se pasa del tramo', () => {
    const t = { desde: 0.2, hasta: 0.25 };
    const visto = tramoEncendido(t, 1, 3.4, 100)!;
    const punta = 1.7 / (2 * Math.PI * 100);
    expect(visto.desde - punta).toBeCloseTo(t.desde, 6);
    expect(visto.hasta + punta).toBeCloseTo(t.hasta, 6);
  });
  test('la marca de cada día va al medio de su pedazo, y la letra, al medio de su raya', () => {
    const dias = diasDelAro(MES);
    marcasDeLosDias(MES).forEach((m, i) => expect(m.vuelta).toBeCloseTo((dias[i]!.desde + dias[i]!.hasta) / 2, 6));
    const m = marcaEnElAro({ desde: '2026-12-01', hasta: '2026-12-04' }, MES);
    expect(m.medio).toBeCloseTo((m.desde + m.hasta) / 2, 6);
  });
  test('en pocos días sin un lunes se escriben el primero y el último; en uno solo, ese', () => {
    expect(fechasDelAro({ start: '2026-12-23', end: '2026-12-24' }, 100).map((d) => d.texto)).toEqual(['23 dic', '24 dic']);
    expect(fechasDelAro({ start: '2026-12-23', end: '2026-12-23' }, 100)).toEqual([{ fecha: '2026-12-23', texto: '23 dic', medio: 0.5 }]);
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
  expect(cerca[1]).toBeLessThanOrEqual(0.975 + 1e-9);
  expect(cerca[1]! - cerca[0]!).toBeCloseTo(0.05, 6);
  // Tres seguidas se abren parejo: la del medio no se mueve, y las otras dos se corren lo mismo.
  const tres = separarEnElAro([0.49, 0.5, 0.51], 0.04);
  [0.46, 0.5, 0.54].forEach((v, i) => expect(tres[i]).toBeCloseTo(v, 6));
  // Las que no se pisan quedan donde están.
  expect(separarEnElAro([0.2, 0.5, 0.8], 0.04)).toEqual([0.2, 0.5, 0.8].map((v) => expect.closeTo(v, 6)));
  // Muchas más de las que entran: en orden, sin salirse.
  const muchas = separarEnElAro(Array.from({ length: 30 }, () => 0.5), 0.07);
  muchas.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(muchas[i]!));
  expect(muchas[0]).toBeGreaterThan(0);
  expect(muchas[29]).toBeLessThan(1);
  expect(separarEnElAro([], 0.05)).toEqual([]);
});

test('la espera dice qué pasó, cuál es hoy y qué falta', () => {
  const { dias } = esperaEnElAro('2026-12-10', '2026-12-30', '2026-12-25');
  expect(dias.filter((d) => d.paso)).toHaveLength(15);
  expect(dias.find((d) => d.esHoy)?.fecha).toBe('2026-12-25');
  expect(dias[dias.length - 1]).toMatchObject({ fecha: '2026-12-30', paso: false });
  // Una próxima anterior al registro no rompe el dibujo.
  expect(esperaEnElAro('2026-12-30', '2026-12-10', '2026-12-25').dias).toHaveLength(1);
});
