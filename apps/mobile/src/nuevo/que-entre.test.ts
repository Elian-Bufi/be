import { describe, expect, test } from '@jest/globals';
import { entranLasPestanas, repartoDeLaTira, sinPartirLaFecha, sinPartirLaMedida } from './que-entre';

describe('un número no se separa de su unidad', () => {
  test('en una frase; lo demás se corta donde haga falta', () => {
    expect(sinPartirLaMedida('Con 47,5 kg pasaste de 6 a 8 repeticiones')).toBe('Con 47,5\u00a0kg pasaste de 6 a 8 repeticiones');
    expect(sinPartirLaMedida('Del 30 % al 28 %, y 1.900 kcal')).toBe('Del 30\u00a0% al 28\u00a0%, y 1.900\u00a0kcal');
    expect(sinPartirLaMedida('Llevás 3 gramos y 2 litros')).toBe('Llevás 3 gramos y 2 litros');
  });
  test('ni de sus repeticiones, ni un plato de cuántas veces va', () => {
    expect(sinPartirLaMedida('La última vez, hasta 14 kg × 12')).toBe('La última vez, hasta 14\u00a0kg\u00a0×\u00a012');
    expect(sinPartirLaMedida('Guiso de lentejas × 4, Tortilla')).toBe('Guiso de lentejas\u00a0×\u00a04, Tortilla');
  });
});

test('el día no se separa de su mes', () => {
  expect(sinPartirLaFecha('−6,5 kg desde el 25 ene')).toBe('−6,5 kg desde el 25\u00a0ene');
  expect(sinPartirLaFecha('Igual que el 14 dic 2026')).toBe('Igual que el 14\u00a0dic 2026');
});

describe('las pestañas de una zona', () => {
  const evolucion = ['En el tiempo', 'Medidas', 'Fotos', 'Revisiones'];
  test('las cuatro de Evolución entran a 390; a 360 y a 320 van más juntas', () => {
    expect([390, 360, 320].map((a) => entranLasPestanas(evolucion, a - 40, 16, 1))).toEqual([true, false, false]);
    expect(entranLasPestanas(evolucion, 350, 16, 1.3)).toBe(false);
  });
  test('tres cortas entran siempre', () => {
    expect(entranLasPestanas(['Hoy', 'Plan', 'Registros'], 280, 16, 1)).toBe(true);
  });
});

describe('la tira de comidas', () => {
  test('cuatro comidas a 320 entran, sin negrita: «Desayuno» no se parte', () => {
    expect(repartoDeLaTira(4, 280, 1)).toEqual({ desliza: false, cada: 70, enNegrita: false });
    expect(repartoDeLaTira(4, 350, 1)).toEqual({ desliza: false, cada: 87, enNegrita: true });
  });
  test('si no entran, se desliza; con más de cinco, siempre', () => {
    expect(repartoDeLaTira(5, 280, 1)).toEqual({ desliza: true, cada: 82, enNegrita: true });
    expect(repartoDeLaTira(6, 1200, 1).desliza).toBe(true);
  });
  test('con la letra agrandada pide más lugar', () => {
    expect(repartoDeLaTira(4, 280, 1.3)).toEqual({ desliza: true, cada: 107, enNegrita: true });
  });
});
