import { describe, expect, test } from '@jest/globals';
import type { Resultado } from '@be/domain';
import { crearAltaSinRepetir, crearClaveDeIntento } from './clave-de-intento';

const RED = { ok: false, tipo: 'RED' } as unknown as Resultado<never>;
const api = (status: number, codigo: string) => ({ ok: false, tipo: 'API', status, codigo }) as unknown as Resultado<never>;
const CAIDO = api(503, 'SERVICE_UNAVAILABLE');
const claves = () => {
  let n = 0;
  return () => `c${++n}`;
};

describe('la clave de un intento', () => {
  test('después de un corte, ni el servicio caído ni demasiados pedidos la sueltan', () => {
    const i = crearClaveDeIntento(claves());
    expect(i.actual()).toBe('c1');
    for (const r of [RED, CAIDO, api(429, 'RATE_LIMITED'), CAIDO]) {
      i.registrar(r);
      expect(i.actual()).toBe('c1');
    }
    i.registrar(api(422, 'INVALID_STATE_TRANSITION'));
    expect(i.actual()).toBe('c2');
  });
  test('sin un corte antes, el servicio caído cierra el intento, como siempre', () => {
    const i = crearClaveDeIntento(claves());
    i.actual();
    i.registrar(CAIDO);
    expect(i.actual()).toBe('c2');
  });
  test('descartar olvida también el corte', () => {
    const i = crearClaveDeIntento(claves());
    i.actual();
    i.registrar(RED);
    i.descartar();
    i.actual();
    i.registrar(CAIDO);
    expect(i.actual()).toBe('c3');
  });
});

describe('anotar algo sin que un corte lo deje dos veces', () => {
  interface C {
    readonly que: string;
    readonly minutos: number;
  }
  /** Un servidor que guarda por clave. `cortes`: qué contesta en cada pedido; `guarda`: si aun así quedó. */
  const servidor = (cortes: (null | { r: Resultado<never>; guarda: boolean })[]) => {
    const guardado = new Map<string, C>();
    return {
      guardado,
      pedir: {
        crear: async (cuerpo: C, clave: string): Promise<Resultado<{ clave: string }>> => {
          const corte = cortes.shift() ?? null;
          if (!corte || corte.guarda) if (!guardado.has(clave)) guardado.set(clave, cuerpo);
          return corte ? corte.r : ({ ok: true, datos: { clave } } as unknown as Resultado<{ clave: string }>);
        },
        corregir: async (creado: { clave: string }, cuerpo: C): Promise<Resultado<{ clave: string }>> => {
          guardado.set(creado.clave, cuerpo);
          return { ok: true, datos: creado } as unknown as Resultado<{ clave: string }>;
        },
      },
    };
  };
  const alta = () => crearAltaSinRepetir<C, { clave: string }>(claves(), (a, b) => a.que === b.que && a.minutos === b.minutos);
  const correr = { que: 'correr', minutos: 30 };

  test('se cortó, el servicio cayó y se cambió algo antes de reintentar: queda una, con lo último', async () => {
    const s = servidor([{ r: RED, guarda: true }, { r: CAIDO, guarda: false }]);
    const mandar = alta();
    const v = {};
    expect((await mandar(v, correr, s.pedir)).ok).toBe(false);
    expect((await mandar(v, { ...correr, minutos: 40 }, s.pedir)).ok).toBe(false);
    expect((await mandar(v, { ...correr, minutos: 45 }, s.pedir)).ok).toBe(true);
    expect([...s.guardado.values()]).toEqual([{ que: 'correr', minutos: 45 }]);
  });
  test('si la primera no había quedado, sale lo de ahora y es una sola', async () => {
    const s = servidor([{ r: RED, guarda: false }, { r: api(422, 'VALIDATION_ERROR'), guarda: false }]);
    const mandar = alta();
    const v = {};
    await mandar(v, correr, s.pedir);
    expect((await mandar(v, { ...correr, minutos: 40 }, s.pedir)).ok).toBe(true);
    expect([...s.guardado.values()]).toEqual([{ que: 'correr', minutos: 40 }]);
  });
  test('cerrar la ventana y anotar lo mismo no la repite; algo distinto es otra', async () => {
    const s = servidor([{ r: RED, guarda: true }]);
    const mandar = alta();
    await mandar({}, correr, s.pedir);
    expect((await mandar({}, { ...correr }, s.pedir)).ok).toBe(true);
    expect(s.guardado.size).toBe(1);
    expect((await mandar({}, { que: 'nadar', minutos: 20 }, s.pedir)).ok).toBe(true);
    expect(s.guardado.size).toBe(2);
  });
  test('sin cortes, dos iguales a propósito son dos', async () => {
    const s = servidor([]);
    const mandar = alta();
    const v = {};
    await mandar(v, correr, s.pedir);
    await mandar(v, correr, s.pedir);
    expect(s.guardado.size).toBe(2);
  });
});
