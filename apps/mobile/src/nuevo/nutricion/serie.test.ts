import { describe, expect, test } from '@jest/globals';
import type { RegistroDeComida } from '@be/domain';
import { diaConDatosMasCerca, diasDeLaSerie, escalaDe, fechasDelEje, lunesDe, mediaDe, mediasPorSemana, moverPorLosDias } from './serie';

const nutriente = (v: number | null) => ({ value: v === null ? null : String(v), missing: [] });
/** Un registro con lo justo para estas cuentas. */
function registro(fecha: string, kcal: number | null, mas: { proteinas?: number | null; deshecho?: boolean } = {}): RegistroDeComida {
  return {
    recordId: `${fecha}-${kcal}-${Math.abs(JSON.stringify(mas).length)}`,
    kind: 'PLAN_OPTION',
    localDate: fecha,
    meal: { mealId: 'm', label: 'Almuerzo' },
    consumption: { status: kcal === null ? 'UNCONFIRMED' : 'PLAN_PORTIONS', items: [] },
    consumed: kcal === null ? null : { energyKcal: nutriente(kcal), proteinG: nutriente(mas.proteinas === undefined ? 30 : mas.proteinas), carbohydrateG: nutriente(50), fatG: nutriente(10), fiberG: nutriente(5) },
    annulment: mas.deshecho ? { annulledAt: `${fecha}T15:00:00Z`, reason: null } : null,
  } as unknown as RegistroDeComida;
}

describe('los días de la serie', () => {
  test('un día sin registros queda vacío, no en cero', () => {
    const dias = diasDeLaSerie([registro('2026-12-20', 500)], '2026-12-19', '2026-12-21');
    expect(dias.map((d) => d.fecha)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21']);
    expect(dias.map((d) => d.valores.energyKcal)).toEqual([null, 500, null]);
  });

  test('con un registro sin cantidades, el día es un subtotal', () => {
    const [d] = diasDeLaSerie([registro('2026-12-20', 500), registro('2026-12-20', null)], '2026-12-20', '2026-12-20');
    expect(d).toMatchObject({ registros: 2, suman: 1, entero: false });
    expect(d!.valores.energyKcal).toBe(500);
  });

  test('lo deshecho no cuenta', () => {
    const [d] = diasDeLaSerie([registro('2026-12-20', 500, { deshecho: true })], '2026-12-20', '2026-12-20');
    expect(d).toMatchObject({ registros: 0, suman: 0, entero: false });
    expect(d!.valores.energyKcal).toBeNull();
  });

  test('si a un registro le falta un macro, ese día no tiene ese macro', () => {
    const [d] = diasDeLaSerie([registro('2026-12-20', 500), registro('2026-12-20', 300, { proteinas: null })], '2026-12-20', '2026-12-20');
    expect(d!.valores.energyKcal).toBe(800);
    expect(d!.valores.proteinG).toBeNull();
  });
});

describe('las medias', () => {
  const registros = [registro('2026-12-21', 1000), registro('2026-12-22', 2000), registro('2026-12-23', 3000), registro('2026-12-24', 9000), registro('2026-12-24', null), registro('2026-12-25', 100)];
  const dias = diasDeLaSerie(registros, '2026-12-14', '2026-12-25');

  test('salen de los días con todos sus registros con cantidades, y hoy no entra', () => {
    expect(mediaDe(dias, 'energyKcal', '2026-12-25')).toEqual({ media: 2000, dias: 3 });
  });

  test('sin ningún día así no hay media', () => {
    expect(mediaDe(diasDeLaSerie([], '2026-12-14', '2026-12-25'), 'energyKcal', '2026-12-25')).toBeNull();
  });

  test('una semana necesita tres días', () => {
    expect(mediasPorSemana(dias, 'energyKcal', '2026-12-25')).toEqual([{ media: 2000, dias: 3, desde: '2026-12-21', hasta: '2026-12-25' }]);
    expect(mediasPorSemana(dias.filter((d) => d.fecha !== '2026-12-22'), 'energyKcal', '2026-12-25')).toEqual([]);
  });

  test('la semana empieza el lunes', () => {
    expect(lunesDe('2026-12-25')).toBe('2026-12-21');
    expect(lunesDe('2026-12-21')).toBe('2026-12-21');
    expect(lunesDe('2026-12-27')).toBe('2026-12-21');
  });
});

describe('la escala', () => {
  test('contiene todos los valores con marcas redondas', () => {
    const e = escalaDe([1500, 2300, 1950])!;
    expect(e.min).toBeLessThanOrEqual(1500);
    expect(e.max).toBeGreaterThanOrEqual(2300);
    expect(e.marcas.length).toBeGreaterThanOrEqual(3);
    expect(e.marcas.length).toBeLessThanOrEqual(6);
    for (const m of e.marcas) expect(m % 50).toBe(0);
  });
  test('con un solo valor también hay escala, y nunca baja de cero', () => {
    const e = escalaDe([2])!;
    expect(e.min).toBeGreaterThanOrEqual(0);
    expect(e.max).toBeGreaterThan(2);
  });
  test('sin valores no hay escala', () => {
    expect(escalaDe([])).toBeNull();
  });
});

describe('el eje y la elección', () => {
  test('las fechas del eje incluyen las dos puntas', () => {
    const dias = Array.from({ length: 14 }, (_, i) => String(i));
    expect(fechasDelEje(dias, 4)).toEqual([0, 4, 9, 13]);
    expect(fechasDelEje(['a', 'b'], 4)).toEqual([0, 1]);
  });
  test('tocar elige el día con registros más cercano, y las flechas saltean los vacíos', () => {
    const dias = diasDeLaSerie([registro('2026-12-20', 500), registro('2026-12-24', null)], '2026-12-18', '2026-12-25');
    expect(diaConDatosMasCerca(dias, 0)).toBe(2);
    expect(diaConDatosMasCerca(dias, 7)).toBe(6);
    expect(moverPorLosDias(dias, 2, 1)).toBe(6);
    expect(moverPorLosDias(dias, 2, -1)).toBeNull();
    expect(diaConDatosMasCerca(diasDeLaSerie([], '2026-12-18', '2026-12-25'), 3)).toBeNull();
  });
});
