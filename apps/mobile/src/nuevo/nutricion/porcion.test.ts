/** La porción: lo que dice el botón es lo que se guarda, y un dato que falta nunca se vuelve un número. */
import { describe, expect, test } from '@jest/globals';
import { ConsumoEntradaSchema, NutrientesSchema, type Nutrientes } from '@be/domain';
import { cantidadEnLaPorcion, consumoDeLaPorcion, moverLaPorcion, nutrientesDeLaPorcion, porcionDelRegistro, porcionParaLeer, seCuentaEnPorciones, textoDeLaPorcion, type IngredienteConCantidad } from './porcion';

const ITEMS: IngredienteConCantidad[] = [
  { itemId: 'lentejas', quantity: { value: 90, unit: 'g' } },
  { itemId: 'aceite', quantity: { value: 5, unit: 'ml' } },
  { itemId: 'huevo', quantity: { value: 1, unit: 'unit' } },
];
const v = (value: string | null) => ({ value, missing: [] });
const PLAN: Nutrientes = { energyKcal: v('451.2'), proteinG: v('30.15'), carbohydrateG: v('86'), fatG: v('2.4'), fiberG: v(null) };

describe('cómo se escribe y cómo se lee', () => {
  test('en cuartos, con las fracciones de siempre', () => {
    expect([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.75, 3].map(textoDeLaPorcion)).toEqual(['¼ porción', '½ porción', '¾ porción', '1 porción', '1 ¼ porciones', '1 ½ porciones', '2 porciones', '2 ¾ porciones', '3 porciones']);
  });
  test('el lector dice palabras, no signos', () => {
    expect([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.75, 3].map(porcionParaLeer)).toEqual([
      'un cuarto de porción', 'media porción', 'tres cuartos de porción', 'una porción', 'una porción y un cuarto', 'una porción y media', 'dos porciones', 'dos porciones y tres cuartos', 'tres porciones',
    ]);
  });
  test('se mueve de a un cuarto y no pasa de los topes', () => {
    expect(moverLaPorcion(1, 1)).toBe(1.25);
    expect(moverLaPorcion(1, -2)).toBe(0.5);
    expect(moverLaPorcion(0.25, -1)).toBe(0.25);
    expect(moverLaPorcion(3, 1)).toBe(3);
  });
});

describe('qué se guarda (DL-121)', () => {
  test('una porción confirma las del plan; «No sé cuánto» no confirma nada', () => {
    expect(consumoDeLaPorcion(1, ITEMS)).toEqual({ status: 'PLAN_PORTIONS' });
    expect(consumoDeLaPorcion(null, ITEMS)).toEqual({ status: 'UNCONFIRMED' });
  });
  test('otra porción informa cada ingrediente en la unidad del plan, y el contrato la acepta', () => {
    const media = consumoDeLaPorcion(0.5, ITEMS);
    expect(media).toEqual({
      status: 'REPORTED',
      items: [
        { itemId: 'lentejas', quantity: { value: 45, unit: 'g' }, notEaten: false },
        { itemId: 'aceite', quantity: { value: 2.5, unit: 'ml' }, notEaten: false },
        { itemId: 'huevo', quantity: { value: 0.5, unit: 'unit' }, notEaten: false },
      ],
    });
    expect(ConsumoEntradaSchema.safeParse(media).success).toBe(true);
  });
  test('si a un ingrediente el plan no le da cantidad, no se parte la porción', () => {
    const conSal: IngredienteConCantidad[] = [...ITEMS, { itemId: 'sal', quantity: null }];
    expect(seCuentaEnPorciones(conSal)).toBe(false);
    expect(seCuentaEnPorciones([])).toBe(false);
    expect(consumoDeLaPorcion(0.5, conSal)).toEqual({ status: 'PLAN_PORTIONS' });
  });
  test('una cantidad muy chica no se vuelve cero', () => {
    expect(cantidadEnLaPorcion(0.01, 0.25)).toBeGreaterThan(0);
    expect(cantidadEnLaPorcion(33, 0.25)).toBe(8.25);
  });
});

describe('lo que aporta', () => {
  test('se multiplica, y lo que falta sigue faltando', () => {
    const una = nutrientesDeLaPorcion(PLAN, 1.5);
    expect(una.energyKcal.value).toBe('676.8');
    expect(una.proteinG.value).toBe('45.225');
    expect(una.fiberG.value).toBeNull();
    expect(NutrientesSchema.safeParse(una).success).toBe(true);
  });
  test('una porción es lo del plan, sin tocar', () => {
    expect(nutrientesDeLaPorcion(PLAN, 1)).toBe(PLAN);
  });
});

describe('la porción de un registro', () => {
  const informado = (p: number) => {
    const c = consumoDeLaPorcion(p, ITEMS);
    return c.status === 'REPORTED' ? { status: 'REPORTED' as const, items: c.items } : { status: c.status, items: [] };
  };
  test('ida y vuelta: lo que se guardó se lee como la misma porción', () => {
    for (const p of [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.75, 3]) expect(porcionDelRegistro(informado(p), ITEMS)).toBe(p);
  });
  test('con un ingrediente cambiado, sin comer o sin saber, no es una porción', () => {
    const media = informado(0.5);
    const con = (cambio: object) => ({ status: 'REPORTED' as const, items: media.items.map((i, k) => (k === 0 ? { ...i, ...cambio } : i)) });
    expect(porcionDelRegistro(con({ quantity: { value: 60 } }), ITEMS)).toBeNull();
    expect(porcionDelRegistro(con({ quantity: null, notEaten: true }), ITEMS)).toBeNull();
    expect(porcionDelRegistro(con({ quantity: null }), ITEMS)).toBeNull();
    expect(porcionDelRegistro({ status: 'UNCONFIRMED', items: [] }, ITEMS)).toBeNull();
    expect(porcionDelRegistro(null, ITEMS)).toBeNull();
  });
});
