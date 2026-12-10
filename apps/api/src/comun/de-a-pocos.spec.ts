import { mapearDeAPocos } from './de-a-pocos';

const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

describe('mapearDeAPocos (la carga rápida)', () => {
  it('conserva el orden de los elementos aunque terminen en otro orden', async () => {
    const elementos = Array.from({ length: 12 }, (_, i) => i);
    // Los primeros tardan más: terminan después que los últimos.
    const r = await mapearDeAPocos(elementos, 5, async (x) => {
      await esperar((12 - x) * 2);
      return `n${x}`;
    });
    expect(r).toEqual(elementos.map((x) => `n${x}`));
  });

  it('nunca corre más de los que dice el tope', async () => {
    let enCurso = 0;
    let maximo = 0;
    await mapearDeAPocos(Array.from({ length: 23 }, (_, i) => i), 5, async (x) => {
      enCurso++;
      maximo = Math.max(maximo, enCurso);
      await esperar(1 + (x % 3));
      enCurso--;
      return x;
    });
    expect(maximo).toBe(5);
  });

  it('con menos elementos que el tope, y sin elementos', async () => {
    expect(await mapearDeAPocos([3, 1], 5, async (x) => x * 2)).toEqual([6, 2]);
    expect(await mapearDeAPocos([], 5, async (x: number) => x)).toEqual([]);
  });

  it('si uno falla, falla todo y no empieza los que faltan', async () => {
    const empezados: number[] = [];
    await expect(
      mapearDeAPocos(Array.from({ length: 20 }, (_, i) => i), 2, async (x) => {
        empezados.push(x);
        await esperar(1);
        if (x === 1) throw new Error('falló el 1');
        return x;
      }),
    ).rejects.toThrow('falló el 1');
    expect(empezados.length).toBeLessThan(20);
  });

  it('rechaza un tope que no sirve', async () => {
    await expect(mapearDeAPocos([1], 0, async (x) => x)).rejects.toThrow('tope');
  });
});
