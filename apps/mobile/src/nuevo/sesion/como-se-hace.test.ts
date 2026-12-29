import { describe, expect, test } from '@jest/globals';
import { comoSeHace } from './como-se-hace';

describe('lo que el profesional escribió de cómo se hace', () => {
  test('cada dato con su nombre, en su orden; un número, con su unidad', () => {
    expect(
      comoSeHace({
        professionalParameters: [
          { label: 'Tempo', value: 'bajar en 3 segundos', unit: null },
          { label: 'Agarre', value: 'neutro', unit: null },
          { label: 'Pausa', value: 1.5, unit: 's' },
        ],
      }),
    ).toEqual(['Tempo: bajar en 3 segundos', 'Agarre: neutro', 'Pausa: 1,5 s']);
  });
  test('sin datos, nada', () => expect(comoSeHace({ professionalParameters: [] })).toEqual([]));
});
