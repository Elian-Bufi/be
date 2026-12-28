/** Los músculos del cuerpo que se mueve: vienen prendidos, y lo que se elige queda guardado (`musculos-prendidos.ts`). */
import { describe, expect, it, jest } from '@jest/globals';

const guardar = jest.fn(async (_clave: string, _valor: string) => undefined);
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: async () => null, setItem: (c: string, v: string) => guardar(c, v) } }));
// Sin dibujar: alcanza con leer lo que vale ahora.
jest.mock('react', () => ({ useSyncExternalStore: (_escuchar: unknown, leer: () => unknown) => leer() }));

import { prenderLosMusculos, useMusculosPrendidos } from './musculos-prendidos';

describe('los músculos prendidos', () => {
  it('vienen prendidos, y apagarlos vale enseguida y queda guardado', () => {
    expect(useMusculosPrendidos()).toBe(true);
    prenderLosMusculos(false);
    expect(useMusculosPrendidos()).toBe(false);
    expect(guardar).toHaveBeenLastCalledWith('be-musculos-prendidos', 'no');
    prenderLosMusculos(true);
    expect(useMusculosPrendidos()).toBe(true);
    expect(guardar).toHaveBeenLastCalledWith('be-musculos-prendidos', 'si');
  });

  it('si el aparato no deja guardar, el cambio vale igual', () => {
    guardar.mockImplementationOnce(() => Promise.reject(new Error('lleno')));
    prenderLosMusculos(false);
    expect(useMusculosPrendidos()).toBe(false);
  });
});
