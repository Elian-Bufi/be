import { describe, expect, test } from '@jest/globals';
import type { Nutrientes, RegistroDeComida } from '@be/domain';
import { barritasDelDia, type ObjetivoDelDia } from './barritas-del-dia';
import { anchoDeLaFichaDeComida, desplazamientoDelRenglon, SEPARACION_DE_LAS_FICHAS } from './comidas-de-hoy';

/** Crítica de Dirección a la 0.36 (2026-12-04) · las barritas del día y las fichas de las comidas en un renglón. */
const v = (x: number | null) => ({ value: x === null ? null : String(x), missing: [] });
const nutrientes = (kcal: number | null, p: number | null, c: number | null, g: number | null): Nutrientes => ({ energyKcal: v(kcal), proteinG: v(p), carbohydrateG: v(c), fatG: v(g), fiberG: v(null) });

const registro = (cambios: Partial<RegistroDeComida>): RegistroDeComida =>
  ({ recordId: 'r', kind: 'PLAN_OPTION', option: null, consumed: null, annulment: null, ...cambios }) as unknown as RegistroDeComida;
const deOpcion = (planned: Nutrientes, consumed: Nutrientes | null = null) => registro({ option: { planned } as RegistroDeComida['option'], consumed });

const OBJETIVO: ObjetivoDelDia = {
  estimatedEnergyRequirement: { value: 2000 },
  macronutrientDistribution: { protein: { value: 120, unit: 'g/day' }, carbohydrate: { value: 0.5, unit: 'energy_share' }, fat: { value: 60, unit: 'g/day' } },
};

describe('las barritas del día', () => {
  test('suman la estimación del plan de lo elegido, o lo consumido si se confirmó', () => {
    const d = barritasDelDia([deOpcion(nutrientes(400, 20, 60, 10)), deOpcion(nutrientes(600, 30, 70, 20), nutrientes(500, 25, 65, 15))], null, OBJETIVO);
    const energia = d.barritas.find((b) => b.nutriente === 'energyKcal')!;
    expect(energia.elegido).toBe(900);
    expect(energia.objetivo).toBe(2000);
    expect(energia.lleno).toBeCloseTo(0.45);
    expect(d.elegidas).toBe(2);
    expect(d.sinCalcular).toBe(0);
  });

  test('sin nada elegido, «—» (null), nunca cero; la barra vacía', () => {
    const d = barritasDelDia([], null, OBJETIVO);
    expect(d.barritas.every((b) => b.elegido === null)).toBe(true);
    expect(d.barritas.find((b) => b.nutriente === 'energyKcal')!.lleno).toBe(0);
  });

  test('una comida diferente no suma y se cuenta como sin calcular', () => {
    const d = barritasDelDia([registro({ kind: 'DIFFERENT' }), deOpcion(nutrientes(400, 20, 60, 10))], null, OBJETIVO);
    expect(d.sinCalcular).toBe(1);
    expect(d.barritas.find((b) => b.nutriente === 'proteinG')!.elegido).toBe(20);
  });

  test('un objetivo como parte de la energía no se convierte: número sin barra', () => {
    const c = barritasDelDia([deOpcion(nutrientes(400, 20, 60, 10))], null, OBJETIVO).barritas.find((b) => b.nutriente === 'carbohydrateG')!;
    expect(c.elegido).toBe(60);
    expect(c.objetivo).toBeNull();
    expect(c.lleno).toBeNull();
  });

  test('pasar lo indicado llena la barra y el número dice la cifra real; la vista previa suma aparte', () => {
    const d = barritasDelDia([deOpcion(nutrientes(1800, 100, 200, 50))], nutrientes(500, 30, 40, 20), OBJETIVO);
    const energia = d.barritas.find((b) => b.nutriente === 'energyKcal')!;
    expect(energia.lleno).toBeCloseTo(0.9);
    expect(energia.llenoConVistaPrevia).toBe(1);
    expect(energia.vistaPrevia).toBe(500);
    const grasas = d.barritas.find((b) => b.nutriente === 'fatG')!;
    expect(grasas.elegido).toBe(50);
  });

  test('un registro anulado no suma', () => {
    const anulado = registro({ option: { planned: nutrientes(400, 20, 60, 10) } as RegistroDeComida['option'], annulment: { annulledAt: '2026-12-04T10:00:00.000Z', reason: null } });
    expect(barritasDelDia([anulado], null, OBJETIVO).barritas[0]!.elegido).toBeNull();
  });
});

describe('las fichas de las comidas, en un renglón', () => {
  test('hasta tres se reparten el renglón; con más, entran tres y la cuarta asoma', () => {
    expect(anchoDeLaFichaDeComida(368, 2)).toBe(Math.floor((360 - SEPARACION_DE_LAS_FICHAS) / 2));
    const cuatro = anchoDeLaFichaDeComida(368, 4);
    expect(3 * cuatro + 3 * SEPARACION_DE_LAS_FICHAS).toBeLessThan(360);
    expect(4 * cuatro + 3 * SEPARACION_DE_LAS_FICHAS).toBeGreaterThan(360);
  });

  test('al elegir una, el renglón deja a la vista la elegida y la siguiente', () => {
    expect(desplazamientoDelRenglon(0, 100)).toBe(0);
    expect(desplazamientoDelRenglon(1, 100)).toBe(0);
    expect(desplazamientoDelRenglon(3, 100)).toBe(2 * (100 + SEPARACION_DE_LAS_FICHAS));
  });
});
