import { describe, expect, test } from '@jest/globals';
import type { Nutrientes, RegistroDeComida } from '@be/domain';
import { barritasDelDia, objetivoDelDia, type ObjetivoDelDia } from './barritas-del-dia';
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

const de = (d: ReturnType<typeof barritasDelDia>, k: string) => d.barritas.find((b) => b.nutriente === k)!;

describe('las barritas del día (maqueta aprobada de Nutrición, 2026-12-04)', () => {
  test('lo registrado suma solo lo consumido: la estimación del plan de un registro sin confirmar no suma', () => {
    const d = barritasDelDia([deOpcion(nutrientes(400, 20, 60, 10)), registro({ recordId: 'r2', option: { planned: nutrientes(600, 30, 70, 20) } as RegistroDeComida['option'], consumed: nutrientes(500, 25, 65, 15) })], null, OBJETIVO);
    const energia = de(d, 'energyKcal');
    expect(energia.registrado).toBe(500);
    expect(energia.objetivo).toBe(2000);
    expect(energia.lleno).toBeCloseTo(0.25);
    expect(d.registros).toBe(2);
    expect(d.suman).toBe(1);
    expect(d.noSuman).toEqual([{ comida: null, motivo: 'sin-confirmar' }]);
  });

  test('sin nada que sume, «—» (null), nunca cero; la pista vacía', () => {
    const d = barritasDelDia([deOpcion(nutrientes(400, 20, 60, 10))], null, OBJETIVO);
    expect(d.barritas.every((b) => b.registrado === null)).toBe(true);
    expect(de(d, 'energyKcal').lleno).toBe(0);
    expect(d.suman).toBe(0);
  });

  test('una opción ya confirmada sin datos no suma, pero no se manda a «confirmar» otra vez (auditoría del 4/12)', () => {
    const confirmada = registro({
      meal: { mealId: 'm', label: 'Cena' },
      consumption: { status: 'PLAN_PORTIONS', items: [], source: 'ORIGINAL', rectifiedAt: null },
      consumed: nutrientes(null, null, null, null),
    });
    expect(barritasDelDia([confirmada], null, OBJETIVO).noSuman).toEqual([{ comida: 'Cena', motivo: 'sin-calcular' }]);
  });

  test('una comida diferente no suma y se cuenta, con su comida', () => {
    const d = barritasDelDia([registro({ kind: 'DIFFERENT', meal: { mealId: 'm', label: 'Merienda' } }), registro({ recordId: 'r2', consumed: nutrientes(400, 20, 60, 10) })], null, OBJETIVO);
    expect(d.noSuman).toEqual([{ comida: 'Merienda', motivo: 'diferente' }]);
    expect(de(d, 'proteinG').registrado).toBe(20);
  });

  test('si a un registro que suma le falta un macro, ese total queda sin dato y sin barra (no se cuenta como cero)', () => {
    const d = barritasDelDia([registro({ consumed: nutrientes(400, null, 60, 10) }), registro({ recordId: 'r2', consumed: nutrientes(300, 15, 40, 8) })], nutrientes(200, 10, 20, 5), OBJETIVO);
    const proteinas = de(d, 'proteinG');
    expect(proteinas.registrado).toBeNull();
    expect(proteinas.faltaDato).toBe(true);
    expect(proteinas.lleno).toBeNull();
    expect(proteinas.vistaPrevia).toBeNull();
    expect(de(d, 'energyKcal').registrado).toBe(700);
  });

  test('un objetivo como parte de la energía no se convierte: número sin barra', () => {
    const c = de(barritasDelDia([registro({ consumed: nutrientes(400, 20, 60, 10) })], null, OBJETIVO), 'carbohydrateG');
    expect(c.registrado).toBe(60);
    expect(c.objetivo).toBeNull();
    expect(c.lleno).toBeNull();
  });

  test('pasar lo indicado llena la barra y el número dice la cifra real; la vista previa suma aparte', () => {
    const d = barritasDelDia([registro({ consumed: nutrientes(1800, 100, 200, 50) })], nutrientes(500, 30, 40, 20), OBJETIVO);
    const energia = de(d, 'energyKcal');
    expect(energia.lleno).toBeCloseTo(0.9);
    expect(energia.llenoConVistaPrevia).toBe(1);
    expect(energia.vistaPrevia).toBe(500);
    expect(de(d, 'fatG').registrado).toBe(50);
  });

  test('un registro deshecho no suma ni se cuenta; uno repetido cuenta una vez', () => {
    const anulado = registro({ consumed: nutrientes(400, 20, 60, 10), annulment: { annulledAt: '2026-12-04T10:00:00.000Z', reason: null } });
    expect(barritasDelDia([anulado], null, OBJETIVO).barritas[0]!.registrado).toBeNull();
    expect(barritasDelDia([anulado], null, OBJETIVO).registros).toBe(0);
    const uno = registro({ consumed: nutrientes(400, 20, 60, 10) });
    expect(barritasDelDia([uno, uno], null, OBJETIVO).barritas[0]!.registrado).toBe(400);
  });

  test('el objetivo rige desde el día en que se activó el plan vigente, y con registros de ese plan', () => {
    const plan = { planId: 'p1', diaDeActivacion: '2026-07-28', objetivo: OBJETIVO };
    const delPlan = { planId: 'p1', annulment: null };
    expect(objetivoDelDia('2026-12-03', [delPlan], plan)).toBe(OBJETIVO);
    expect(objetivoDelDia('2026-07-28', [delPlan], plan)).toBe(OBJETIVO);
    expect(objetivoDelDia('2026-07-27', [delPlan], plan)).toBeNull();
    expect(objetivoDelDia('2026-12-03', [delPlan, { planId: 'p0', annulment: null }], plan)).toBeNull();
    expect(objetivoDelDia('2026-12-03', [delPlan], null)).toBeNull();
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
