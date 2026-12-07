import { describe, expect, test } from '@jest/globals';
import type { FichaVisualDeEjercicio, Resultado } from '@be/domain';
import { crearFichasEnMemoria, ESPERA_ENTRE_REINTENTOS_MS, puedeReintentarLasFichas } from './fichas-en-memoria';

/**
 * DL-226 · las fichas de los ejercicios en memoria, sin teléfono: lo leído se recuerda, una falla no, y la tarjeta que
 * falló vuelve a pedir solo con la espera cumplida (sin ráfagas ni bucles).
 */
const ficha = (exerciseId: string) => ({ exerciseId }) as unknown as FichaVisualDeEjercicio;
type Respuesta = Resultado<{ readonly data: readonly FichaVisualDeEjercicio[] }>;
const tanda = () => new Promise<void>((r) => setImmediate(() => r()));

function preparar(responder: (ids: readonly string[]) => Respuesta | 'tira') {
  const pedidos: (readonly string[])[] = [];
  const fichas = crearFichasEnMemoria({
    pedir: async (_token, ids) => {
      pedidos.push(ids);
      const r = responder(ids);
      if (r === 'tira') throw new Error('sin red');
      return r;
    },
  });
  return { fichas, pedidos };
}
const bien = (ids: readonly string[]): Respuesta => ({ ok: true, datos: { data: ids.map(ficha) } });
const sinRed: Respuesta = { ok: false, tipo: 'RED' };

describe('DL-226 · las fichas en memoria', () => {
  test('lo pedido en el mismo momento sale junto, y lo leído no se vuelve a pedir', async () => {
    const { fichas, pedidos } = preparar(bien);
    void fichas.asegurar('t', ['A', 'b']);
    void fichas.asegurar('t', ['b', 'c']);
    await tanda();
    expect(pedidos).toEqual([['a', 'b', 'c']]);
    expect(fichas.leidasDe('t', ['A', 'c'])?.size).toBe(2);
    await fichas.asegurar('t', ['a']);
    expect(pedidos).toHaveLength(1);
  });

  test('una falla no se recuerda: el próximo pedido vuelve a salir y, si responde, quedan las fichas', async () => {
    let falla = true;
    const { fichas, pedidos } = preparar((ids) => (falla ? sinRed : bien(ids)));
    const primero = await fichas.asegurar('t', ['a']);
    expect(primero[0]?.ok).toBe(false);
    expect(fichas.leidasDe('t', ['a'])).toBeNull();
    falla = false;
    const segundo = await fichas.asegurar('t', ['a']);
    expect(segundo[0]?.ok).toBe(true);
    expect(pedidos).toHaveLength(2);
    expect(fichas.leidasDe('t', ['a'])?.get('a')).toEqual(ficha('a'));
  });

  test('un pedido que tira cuenta como sin red, y tampoco se recuerda', async () => {
    let tira = true;
    const { fichas } = preparar((ids) => (tira ? 'tira' : bien(ids)));
    expect((await fichas.asegurar('t', ['a']))[0]).toEqual({ ok: false, tipo: 'RED' });
    tira = false;
    expect((await fichas.asegurar('t', ['a']))[0]?.ok).toBe(true);
  });

  test('de a 50 por pedido, el tope del contrato', async () => {
    const { fichas, pedidos } = preparar(bien);
    await fichas.asegurar('t', Array.from({ length: 120 }, (_, i) => `e${i}`));
    expect(pedidos.map((p) => p.length)).toEqual([50, 50, 20]);
  });

  test('lo de otra cuenta no se mezcla', async () => {
    const { fichas } = preparar(bien);
    await fichas.asegurar('t1', ['a']);
    void fichas.asegurar('t2', ['b']);
    expect(fichas.leidasDe('t1', ['a'])).toBeNull();
  });
});

describe('DL-226 · cuándo vuelve a pedir la tarjeta que falló', () => {
  const T0 = Date.parse('2026-12-06T12:00:00.000Z');

  test('solo después de una falla', () => {
    expect(puedeReintentarLasFichas(false, null, T0)).toBe(false);
    expect(puedeReintentarLasFichas(false, T0 - 60_000, T0)).toBe(false);
  });

  test('con la espera cumplida desde el último intento: volver al frente dos veces seguidas es un solo pedido', () => {
    expect(puedeReintentarLasFichas(true, null, T0)).toBe(true);
    expect(puedeReintentarLasFichas(true, T0, T0 + 1_000)).toBe(false);
    expect(puedeReintentarLasFichas(true, T0, T0 + ESPERA_ENTRE_REINTENTOS_MS - 1)).toBe(false);
    expect(puedeReintentarLasFichas(true, T0, T0 + ESPERA_ENTRE_REINTENTOS_MS)).toBe(true);
  });

  test('un reloj que retrocedió no la deja esperando para siempre', () => {
    expect(puedeReintentarLasFichas(true, T0, T0 - 60_000)).toBe(true);
  });
});
