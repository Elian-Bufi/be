import { describe, expect, test } from '@jest/globals';
import { diasDeLaVuelta, mesCorto, mesesDeLaVuelta, mesesDelAro, mesesDelEje, semanasDeLaVuelta, tomaMasCercana, vueltaDeLaFecha } from './vuelta';

const ANIO = { start: '2025-12-25', end: '2026-12-25' };

describe('El año en el aro', () => {
  test('una vuelta es el período entero, y ninguna fecha cae en el mismo lugar que otra', () => {
    expect(diasDeLaVuelta(ANIO)).toBe(366);
    expect(vueltaDeLaFecha('2025-12-25', ANIO)).toBe(0);
    expect(vueltaDeLaFecha('2026-12-25', ANIO)).toBeLessThan(1);
    expect(vueltaDeLaFecha('2026-06-26', ANIO)).toBeCloseTo(0.5, 2);
  });

  test('abajo del gráfico, los meses que entran sin tocarse, y el último siempre', () => {
    for (const ancho of [240, 296, 330, 700]) {
      const meses = mesesDelEje(ANIO, ancho, 42);
      expect(meses.at(-1)!.fecha).toBe('2026-12-01');
      for (let i = 1; i < meses.length; i += 1) expect(meses[i]!.x - meses[i - 1]!.x).toBeGreaterThanOrEqual(38);
    }
    expect(mesesDelEje(ANIO, 700, 42)).toHaveLength(12);
    expect(mesCorto('2026-09-20')).toBe('sept');
  });

  test('cada mes que empieza adentro del período, una sola vez', () => {
    const meses = mesesDeLaVuelta(ANIO).map((m) => m.fecha.slice(0, 7));
    expect(meses).toHaveLength(12);
    expect(meses[0]).toBe('2026-01');
    expect(meses[11]).toBe('2026-12');
  });

  test('un día 1, el mismo mes no se escribe dos veces en el aro: queda el de ahora, y ninguna raya lo pisa', () => {
    for (const [start, end] of [
      ['2026-01-01', '2027-01-01'],
      ['2027-03-01', '2028-03-01'],
    ] as const) {
      const p = { start, end };
      const meses = mesesDelAro(p);
      expect(meses).toHaveLength(12);
      expect(new Set(meses.map((m) => mesCorto(m.fecha))).size).toBe(12);
      expect(meses.at(-1)!.fecha).toBe(end);
      for (const s of semanasDeLaVuelta(p)) for (const m of meses) expect(Math.min(Math.abs(m.vuelta - s), 1 - Math.abs(m.vuelta - s)) * diasDeLaVuelta(p)).toBeGreaterThan(2.5);
      // En el gráfico recto son las dos puntas: van las dos.
      expect(mesesDelEje(p, 1000, 42)).toHaveLength(13);
    }
    expect(mesesDelAro(ANIO)).toEqual(mesesDeLaVuelta(ANIO));
  });

  test('las rayas de las semanas no pisan la de un mes', () => {
    const meses = mesesDeLaVuelta(ANIO);
    for (const s of semanasDeLaVuelta(ANIO)) expect(meses.every((m) => Math.abs(m.vuelta - s) * 366 > 2.5)).toBe(true);
  });

  test('al tocar el aro se elige la toma más cercana, también del otro lado de arriba', () => {
    const vueltas = [0.05, 0.5, 0.93];
    expect(tomaMasCercana(vueltas, 0, -0.93)).toBe(2);
    expect(tomaMasCercana(vueltas, 0.1, -0.93)).toBe(0);
    expect(tomaMasCercana(vueltas, 0.995, 0)).toBe(0);
    expect(tomaMasCercana([], 0.2, 0)).toBeNull();
  });
});
