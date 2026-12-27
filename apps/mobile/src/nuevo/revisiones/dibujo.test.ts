/**
 * Dónde va cada cosa en un gráfico de la revisión: con los valores que miró el profesional, sin inventar ninguno.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/revisiones/dibujo.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { valoresDeLosPuntos } from '@be/domain';
import { componerElGrafico, diaMasCercano, diaParaEmpezar, diasDelPeriodo, fechasDelPeriodo, indicadoEl, leerLaSerie, loQueHubo, marcasDelPeriodo, separarLasLetras, valoresRedondos, type SerieGuardada } from './dibujo';

const P = { start: '2026-12-01', end: '2026-12-10' };
const kcal: SerieGuardada = {
  metricId: 'nutricion.energia',
  label: 'Calorías',
  unit: 'kcal',
  values: valoresDeLosPuntos([['2026-12-01', 1850], ['2026-12-02', 1920], ['2026-12-04', 2100], ['2026-12-05', 1790]], P),
  indicated: { kind: 'TARGET', steps: [{ start: '2026-12-01', end: '2026-12-10', low: 1950, high: 1950, label: 'Objetivo 1.950 kcal' }] },
};
const carga: SerieGuardada = {
  metricId: 'entrenamiento.carga',
  label: 'Carga',
  unit: 'kg',
  values: valoresDeLosPuntos([['2026-12-01', 60], ['2026-12-05', 62.5], ['2026-12-09', 65]], P),
};
const base = { periodo: P, datosAl: '2026-12-06', revision: P, marcas: [], ancho: 372, alto: 240 };

describe('lo que trae una serie', () => {
  test('en una de todos los días, el que no vino es un día sin registro, y los que no llegaron no están', () => {
    const l = leerLaSerie(kcal, P, '2026-12-06');
    expect(l.porDia).toBe(true);
    expect(l.dias.map((d) => d.valor)).toEqual([1850, 1920, null, 2100, 1790, null]);
  });

  test('en una por sesión, un día sin sesión no falta', () => {
    const l = leerLaSerie(carga, P, '2026-12-10');
    expect(l.porDia).toBe(false);
    expect(l.dias.map((d) => d.fecha)).toEqual(['2026-12-01', '2026-12-05', '2026-12-09']);
  });

  test('lo indicado es el de ese día', () => {
    expect(indicadoEl(kcal, '2026-12-03')).toBe('Objetivo 1.950 kcal');
    expect(indicadoEl(carga, '2026-12-03')).toBeNull();
  });

  test('entre qué valores estuvo un tramo, y cuántos días no tienen registro', () => {
    const l = leerLaSerie(kcal, P, '2026-12-06');
    expect(loQueHubo(l, '2026-12-02', '2026-12-04')).toEqual({ cuantos: 2, sinRegistro: 1, minimo: 1920, maximo: 2100 });
    expect(loQueHubo(l, '2026-12-03', '2026-12-03')).toBeNull();
  });

  test('un período cuenta sus dos extremos', () => {
    expect(diasDelPeriodo(P)).toBe(10);
    expect(fechasDelPeriodo({ start: '2026-12-30', end: '2027-01-02' })).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
});

describe('las marcas del profesional', () => {
  test('se recortan al período; una sesión, una toma o algo de afuera no van en el eje', () => {
    const marcas = marcasDelPeriodo(
      [
        { kind: 'RANGE', letter: 'A', start: '2026-11-28', end: '2026-12-03', label: 'Semana de exámenes' },
        { kind: 'POINT', letter: 'B', at: { kind: 'DAY', date: '2026-12-05' }, siteKey: null, label: null },
        { kind: 'POINT', letter: 'C', at: { kind: 'DAY', date: '2026-12-20' }, siteKey: null, label: null },
        { kind: 'POINT', letter: 'D', at: { kind: 'TAKE', takeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }, siteKey: null, label: null },
      ],
      P,
    );
    expect(marcas).toEqual([
      { letra: 'A', desde: '2026-12-01', hasta: '2026-12-03', texto: 'Semana de exámenes' },
      { letra: 'B', desde: '2026-12-05', hasta: '2026-12-05', texto: null },
    ]);
  });

  test('las letras pegadas se separan sin salirse ni cambiar de orden', () => {
    expect(separarLasLetras([350, 355, 40], 26, 30, 360)).toEqual([334, 360, 40]);
    expect(separarLasLetras([10], 26, 30, 360)).toEqual([30]);
  });
});

describe('dónde va cada cosa', () => {
  const g = componerElGrafico({ serie: kcal, ...base });

  test('la línea se corta en el día sin registro, que va debajo de la base y nunca en cero', () => {
    expect(g.lineas.map((l) => l.length)).toEqual([2, 2]);
    expect(g.huecos.map((h) => h.fecha)).toEqual(['2026-12-03', '2026-12-06']);
    expect(g.yDeLosHuecos).toBeGreaterThan(g.abajo);
    expect(g.puntos).toHaveLength(4);
  });

  test('las calorías arrancan en cero y lo indicado entra en la escala', () => {
    expect(g.escala[0]).toEqual({ texto: '0', y: g.abajo });
    const [tramo] = g.indicado!.tramos;
    expect(g.indicado!.tipo).toBe('TARGET');
    expect(tramo!.yAlto).toBe(tramo!.yBajo);
    expect(tramo!.yAlto).toBeGreaterThanOrEqual(g.arriba);
  });

  test('el eje es el período entero: todo cae adentro y cada día mide lo mismo', () => {
    for (const p of [...g.puntos, ...g.huecos]) {
      expect(p.x).toBeGreaterThan(g.izquierda);
      expect(p.x).toBeLessThan(g.derecha);
    }
    expect(g.xDe('2026-12-02') - g.xDe('2026-12-01')).toBeCloseTo(g.porDia);
  });

  test('la carga une las sesiones y no arranca en cero', () => {
    const c = componerElGrafico({ serie: carga, ...base, datosAl: '2026-12-10' });
    expect(c.lineas.map((l) => l.length)).toEqual([3]);
    expect(c.huecos).toEqual([]);
    expect(c.escala[0]!.texto).not.toBe('0');
    expect(c.puntos[0]!.y).toBeLessThan(c.abajo);
  });

  test('un disco chico no llena el gráfico: la escala de una carga abarca al menos 8 kg', () => {
    const c = componerElGrafico({ serie: { ...carga, values: valoresDeLosPuntos([['2026-12-01', 45], ['2026-12-09', 46.25]], P) }, ...base, datosAl: '2026-12-10' });
    const [primero, ultimo] = [c.escala[0]!, c.escala[c.escala.length - 1]!];
    expect(Number(ultimo.texto) - Number(primero.texto)).toBeGreaterThanOrEqual(8);
    expect(c.puntos[0]!.y - c.puntos[1]!.y).toBeLessThan((c.abajo - c.arriba) / 4);
  });

  test('con pocas sesiones los puntos se ven; con todos los días, no se tocan', () => {
    expect(componerElGrafico({ serie: carga, ...base, datosAl: '2026-12-10' }).radio).toBe(4.2);
    const largo = { start: '2026-10-03', end: '2026-12-25' };
    const diaria = componerElGrafico({ ...base, serie: { ...kcal, values: valoresDeLosPuntos(fechasDelPeriodo(largo).map((f) => [f, 1900] as const), largo) }, periodo: largo, revision: largo, datosAl: largo.end });
    expect(diaria.radio * 2).toBeLessThan(diaria.porDia);
  });

  test('la letra del último día no se corre de su raya', () => {
    const marcas = [{ letra: 'A', desde: '2026-12-10', hasta: '2026-12-10', texto: null }];
    const c = componerElGrafico({ serie: carga, ...base, datosAl: '2026-12-10', marcas });
    expect(Math.abs(c.marcas[0]!.xDeLaLetra - c.xDe('2026-12-10'))).toBeLessThan(4);
  });

  test('una medida del cuerpo no une dos tomas', () => {
    const peso: SerieGuardada = { metricId: 'antropometria.peso', label: 'Peso', unit: 'kg', values: valoresDeLosPuntos([['2026-12-01', 63.5], ['2026-12-09', 63]], P) };
    const c = componerElGrafico({ serie: peso, ...base });
    expect(c.puntos).toHaveLength(2);
    expect(c.lineas).toEqual([]);
  });

  test('un rango indicado de un solo valor es una franja que se ve', () => {
    const rir: SerieGuardada = { ...carga, metricId: 'entrenamiento.rir', unit: 'RIR', values: valoresDeLosPuntos([['2026-12-01', 3], ['2026-12-05', 2]], P), indicated: { kind: 'RANGE', steps: [{ start: P.start, end: P.end, low: 2, high: 2, label: 'RIR 2' }] } };
    const [t] = componerElGrafico({ serie: rir, ...base }).indicado!.tramos;
    expect(t!.yBajo - t!.yAlto).toBeGreaterThanOrEqual(12);
  });

  test('si muestra semanas de antes, dice dónde empieza la revisión', () => {
    expect(g.revisionDesde).toBeNull();
    const c = componerElGrafico({ serie: kcal, ...base, revision: { start: '2026-12-05', end: '2026-12-10' } });
    expect(c.revisionDesde).toBeCloseTo(c.xDe('2026-12-05') - c.porDia / 2);
  });

  test('sin ningún valor no hay escala: quedan los días sin registro', () => {
    const c = componerElGrafico({ serie: { ...kcal, values: valoresDeLosPuntos([['2026-12-01', null]], P), indicated: undefined }, ...base });
    expect(c.escala).toEqual([]);
    expect(c.puntos).toEqual([]);
    expect(c.huecos).toHaveLength(6);
  });

  test('las fechas no se encimen ni en el teléfono angosto ni en un período largo', () => {
    for (const [periodo, ancho] of [[P, 335], [{ start: '2026-09-14', end: '2026-12-13' }, 335], [{ start: '2026-11-09', end: '2026-12-09' }, 372], [{ start: '2026-11-09', end: '2026-12-09' }, 700]] as const) {
      const c = componerElGrafico({ serie: { ...kcal, values: valoresDeLosPuntos([[periodo.start, 1800], [periodo.end, 1900]], periodo) }, ...base, periodo, revision: periodo, datosAl: periodo.end, ancho });
      const lados = c.eje.map((e) => ({ de: e.x - (e.texto.length * 12 * 0.58) / 2, a: e.x + (e.texto.length * 12 * 0.58) / 2 }));
      expect(c.eje.length).toBeGreaterThan(1);
      lados.forEach((l, i) => {
        expect(l.a).toBeLessThanOrEqual(ancho + 0.01);
        if (i > 0) expect(l.de).toBeGreaterThan(lados[i - 1]!.a);
      });
    }
  });
});

describe('tocar', () => {
  const g = componerElGrafico({ serie: kcal, ...base });
  test('elige el día más cercano, también uno sin registro', () => {
    expect(diaMasCercano(g, g.xDe('2026-12-03') + 2)).toBe('2026-12-03');
    expect(diaMasCercano(g, 9999)).toBe('2026-12-06');
  });
  test('abre en el último día con un valor', () => {
    expect(diaParaEmpezar(leerLaSerie(kcal, P, '2026-12-06'))).toBe('2026-12-05');
  });
});

test('los valores de la escala son redondos y encierran los datos', () => {
  expect(valoresRedondos(0, 2100, 4, { enteros: false, desdeCero: true })).toEqual([0, 1000, 2000, 3000]);
  expect(valoresRedondos(1, 3, 4, { enteros: true, desdeCero: false })).toEqual([1, 2, 3]);
});
