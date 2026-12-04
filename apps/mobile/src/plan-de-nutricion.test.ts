import { describe, expect, test } from '@jest/globals';
import { autorDelPlan, opcionesDelPlan } from './plan-de-nutricion';

/** Maqueta aprobada de Nutrición (2026-12-04) · Plan: la estructura de NUT-14 con la foto y los macros de ING-01. */
const item = { itemId: 'i', name: 'Avena', quantity: { value: 40, unit: 'g' as const }, preparationState: 'RAW' as const, note: null };
const comida = {
  mealId: 'des',
  options: [
    { optionId: 'o2', label: 'Tortitas', order: 2, items: [item] },
    { optionId: 'o1', label: 'Yogur con avena', order: 1, items: [item] },
  ],
};
const plan = { planId: 'p1', version: 'v3' };
const ing01 = {
  plan: { planId: 'p1', version: 'v3' },
  meals: [{ mealId: 'des', options: [{ optionId: 'o1', image: { mediaId: 'm1' }, planned: { kcal: 410 }, recipe: { name: 'Yogur', steps: ['Mezclar'] } }, { optionId: 'o2', image: null, planned: { kcal: 430 }, recipe: null }] }],
};

describe('las opciones del plan', () => {
  test('en el orden del plan, con la foto, los macros y los pasos de ING-01', () => {
    const o = opcionesDelPlan(comida, plan, ing01);
    expect(o.map((x) => x.optionId)).toEqual(['o1', 'o2']);
    expect(o[0]).toMatchObject({ imagen: 'm1', macros: { kcal: 410 }, pasos: ['Mezclar'] });
    expect(o[1]).toMatchObject({ imagen: null, macros: { kcal: 430 }, pasos: null });
  });

  test('si ING-01 no llegó o es de otra versión del plan, sin foto ni macros: nada se inventa', () => {
    for (const otra of [null, { ...ing01, plan: { planId: 'p1', version: 'v2' } }, { ...ing01, plan: null }]) {
      const o = opcionesDelPlan(comida, plan, otra);
      expect(o.every((x) => x.imagen === undefined && x.macros === null && x.pasos === null)).toBe(true);
      expect(o[0]!.items).toEqual([item]);
    }
  });
});

describe('de quién es el plan', () => {
  const v = (id: string, nombre: string, code = 'NUTRICION', estado = 'ACTIVO') => ({ relationshipState: estado, scope: { code }, professional: { identityId: id, displayName: nombre } });
  test('el profesional de Nutrición, si hay uno solo', () => {
    expect(autorDelPlan([v('a', 'Paula Sosa'), v('b', 'Juan Pérez', 'ENTRENAMIENTO')])).toBe('Paula Sosa');
  });
  test('sin vínculos leídos, con dos o con el vínculo terminado, no se nombra a nadie', () => {
    expect(autorDelPlan(null)).toBeNull();
    expect(autorDelPlan([v('a', 'Paula Sosa'), v('c', 'Otra')])).toBeNull();
    expect(autorDelPlan([v('a', 'Paula Sosa', 'NUTRICION', 'FINALIZADO')])).toBeNull();
  });
});
