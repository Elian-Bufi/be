import { describe, expect, test } from '@jest/globals';
import type { RegistroDeComida } from '@be/domain';
import { comidasQueFaltan, correrDias, DIAS_SUELTOS_SIN_REGISTROS, etiquetaDelRegistro, kcalDelRegistro, miniaturaDelRegistro, tramosDeLaLista } from './registros-por-dia';

/** Maqueta aprobada de Nutrición (2026-12-04) · Registros: los días, las etiquetas cortas y lo que no suma. */
const registro = (cambios: Partial<RegistroDeComida>): RegistroDeComida =>
  ({ recordId: 'r', kind: 'PLAN_OPTION', localDate: '2026-12-04', option: null, consumption: null, consumed: null, evidence: [], annulment: null, meal: null, ...cambios }) as unknown as RegistroDeComida;
const kcal = (v: string | null) => ({ energyKcal: { value: v, missing: [] }, proteinG: { value: null, missing: [] }, carbohydrateG: { value: null, missing: [] }, fatG: { value: null, missing: [] }, fiberG: { value: null, missing: [] } });

describe('los días de la lista', () => {
  test('agrupa por día, del más nuevo al más viejo, y nombra los días sin registros entre medio', () => {
    const tramos = tramosDeLaLista(
      [registro({ recordId: 'a', localDate: '2026-12-04' }), registro({ recordId: 'b', localDate: '2026-12-04' }), registro({ recordId: 'c', localDate: '2026-12-02' })],
      '2026-12-04',
    );
    expect(tramos.map((t) => (t.tipo === 'dia' ? `${t.fecha}:${t.registros.length}` : `sin:${t.desde}`))).toEqual(['2026-12-04:2', 'sin:2026-12-03', '2026-12-02:1']);
  });

  test('si hoy no tiene registros, va primero como «Sin registros»', () => {
    const tramos = tramosDeLaLista([registro({ localDate: '2026-12-03' })], '2026-12-04');
    expect(tramos[0]).toEqual({ tipo: 'sin-registros', desde: '2026-12-04', hasta: '2026-12-04' });
    expect(tramos[1]).toMatchObject({ tipo: 'dia', fecha: '2026-12-03' });
  });

  test('muchos días seguidos sin registros van en un solo renglón', () => {
    const viejo = correrDias('2026-12-04', -(DIAS_SUELTOS_SIN_REGISTROS + 3));
    const tramos = tramosDeLaLista([registro({ recordId: 'a' }), registro({ recordId: 'b', localDate: viejo })], '2026-12-04');
    expect(tramos).toHaveLength(3);
    expect(tramos[1]).toEqual({ tipo: 'sin-registros', desde: correrDias(viejo, 1), hasta: '2026-12-03' });
  });

  test('sin registros, ningún tramo (la pantalla muestra su vacío)', () => {
    expect(tramosDeLaLista([], '2026-12-04')).toEqual([]);
  });
});

describe('cada registro', () => {
  test('la etiqueta corta, solo cuando hay algo que saber', () => {
    expect(etiquetaDelRegistro(registro({ consumption: { status: 'UNCONFIRMED' } as RegistroDeComida['consumption'] }))).toBe('sin-confirmar');
    expect(etiquetaDelRegistro(registro({ consumption: { status: 'PLAN_PORTIONS' } as RegistroDeComida['consumption'] }))).toBeNull();
    expect(etiquetaDelRegistro(registro({ kind: 'DIFFERENT' }))).toBe('diferente');
    expect(etiquetaDelRegistro(registro({ annulment: { annulledAt: '2026-12-04T10:00:00.000Z', reason: null } }))).toBe('deshecho');
  });

  test('las kcal son las de lo consumido; sin calcular o deshecho, «—» (null), nunca cero', () => {
    expect(kcalDelRegistro(registro({ consumed: kcal('610.4') as RegistroDeComida['consumed'] }))).toBe('610');
    expect(kcalDelRegistro(registro({ consumed: null }))).toBeNull();
    expect(kcalDelRegistro(registro({ consumed: kcal(null) as RegistroDeComida['consumed'] }))).toBeNull();
    expect(kcalDelRegistro(registro({ consumed: kcal('610') as RegistroDeComida['consumed'], annulment: { annulledAt: '2026-12-04T10:00:00.000Z', reason: null } }))).toBeNull();
  });

  test('la miniatura: la foto de la opción, o la propia con la camarita', () => {
    expect(miniaturaDelRegistro(registro({ option: { image: { mediaId: 'm1' } } as RegistroDeComida['option'] }))).toEqual({ mediaId: 'm1', propia: false });
    expect(miniaturaDelRegistro(registro({ kind: 'DIFFERENT', evidence: [{ mediaId: 'f1', recordedAt: '2026-12-04T10:00:00.000Z' }] }))).toEqual({ mediaId: 'f1', propia: true });
    expect(miniaturaDelRegistro(registro({ kind: 'DIFFERENT' }))).toBeNull();
  });

  test('las comidas de hoy que faltan, en el orden del plan', () => {
    const comidas = [
      { mealId: 'cen', label: 'Cena', order: 4, recordId: null },
      { mealId: 'des', label: 'Desayuno', order: 1, recordId: 'r1' },
      { mealId: 'mer', label: 'Merienda', order: 3, recordId: null },
      { mealId: 'alm', label: 'Almuerzo', order: 2, recordId: null },
    ];
    expect(comidasQueFaltan(comidas, [registro({ kind: 'DIFFERENT', meal: { mealId: 'alm', label: 'Almuerzo' } })])).toEqual(['Merienda', 'Cena']);
  });
});
