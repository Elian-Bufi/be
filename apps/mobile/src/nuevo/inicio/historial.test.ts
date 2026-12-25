import { describe, expect, test } from '@jest/globals';
import type { RegistroDeComida } from '@be/domain';
import { conLoDeHoy, leerHistorialDeComidas, PAGINAS_COMO_MUCHO, registrosDelDia, type ApiDelHistorial } from './historial';

/** Un registro con lo que estas cuentas miran: su día y si está deshecho. */
const registro = (recordId: string, localDate: string, deshecho = false): RegistroDeComida =>
  ({ recordId, localDate, annulment: deshecho ? { reason: null, annulledAt: `${localDate}T15:00:00.000Z` } : null }) as unknown as RegistroDeComida;

type Pagina = Awaited<ReturnType<ApiDelHistorial['listarMisRegistrosDeComida']>>;
const pagina = (data: RegistroDeComida[], nextCursor: string | null): Pagina => ({ ok: true, datos: { data, page: { nextCursor, hasMore: nextCursor !== null } } }) as Pagina;

/** Una API de mentira que entrega las páginas en orden y anota lo que se le pidió. */
function apiCon(paginas: readonly Pagina[]) {
  const pedidos: ({ from?: string; to?: string; cursor?: string; limit?: string } | undefined)[] = [];
  const api: ApiDelHistorial = {
    listarMisRegistrosDeComida: async (_token, filtro) => {
      pedidos.push(filtro);
      return paginas[pedidos.length - 1] ?? pagina([], null);
    },
  };
  return { api, pedidos };
}

describe('leer el historial', () => {
  test('una sola página: se pide el período entero, de a 50, sin cursor', async () => {
    const { api, pedidos } = apiCon([pagina([registro('a', '2026-12-24')], null)]);
    const r = await leerHistorialDeComidas(api, 'token', '2026-12-11', '2026-12-24');
    expect(r).toEqual({ ok: true, datos: { desde: '2026-12-11', hasta: '2026-12-24', registros: [registro('a', '2026-12-24')], completo: true } });
    expect(pedidos).toEqual([{ from: '2026-12-11', to: '2026-12-24', limit: '50' }]);
  });

  test('varias páginas: sigue el cursor y junta todo en orden', async () => {
    const { api, pedidos } = apiCon([pagina([registro('a', '2026-12-24')], 'c1'), pagina([registro('b', '2026-12-23')], 'c2'), pagina([registro('c', '2026-12-22')], null)]);
    const r = await leerHistorialDeComidas(api, 'token', '2026-12-11', '2026-12-24');
    expect(r.ok && r.datos.registros.map((x) => x.recordId)).toEqual(['a', 'b', 'c']);
    expect(r.ok && r.datos.completo).toBe(true);
    expect(pedidos.map((p) => p?.cursor)).toEqual([undefined, 'c1', 'c2']);
  });

  test('una falla en cualquier página se devuelve tal cual: media lista no pasa por entera', async () => {
    const falla = { ok: false, tipo: 'RED' } as unknown as Pagina;
    const { api } = apiCon([pagina([registro('a', '2026-12-24')], 'c1'), falla]);
    const r = await leerHistorialDeComidas(api, 'token', '2026-12-11', '2026-12-24');
    expect(r).toBe(falla);
  });

  test('con más páginas que el tope, corta y lo dice', async () => {
    const sinFin = Array.from({ length: PAGINAS_COMO_MUCHO + 3 }, (_, i) => pagina([registro(`r${i}`, '2026-12-24')], `c${i}`));
    const { api, pedidos } = apiCon(sinFin);
    const r = await leerHistorialDeComidas(api, 'token', '2026-12-11', '2026-12-24');
    expect(pedidos).toHaveLength(PAGINAS_COMO_MUCHO);
    expect(r.ok && r.datos.completo).toBe(false);
    expect(r.ok && r.datos.registros).toHaveLength(PAGINAS_COMO_MUCHO);
  });

  test('una página que dice que hay más pero no trae cursor termina la lectura', async () => {
    const rara = { ok: true, datos: { data: [registro('a', '2026-12-24')], page: { nextCursor: null, hasMore: true } } } as Pagina;
    const { api, pedidos } = apiCon([rara, pagina([registro('b', '2026-12-23')], null)]);
    const r = await leerHistorialDeComidas(api, 'token', '2026-12-11', '2026-12-24');
    expect(pedidos).toHaveLength(1);
    expect(r.ok && r.datos.registros).toHaveLength(1);
  });
});

describe('los registros de un día', () => {
  const todos = [registro('a', '2026-12-24'), registro('b', '2026-12-23'), registro('c', '2026-12-23', true), registro('d', '2026-12-22')];

  test('solo los de ese día, sin los deshechos', () => {
    expect(registrosDelDia(todos, '2026-12-23').map((r) => r.recordId)).toEqual(['b']);
  });

  test('un día sin nada da una lista vacía', () => {
    expect(registrosDelDia(todos, '2026-12-20')).toEqual([]);
  });
});

describe('el historial con lo de hoy al día', () => {
  const historial = [registro('viejo-de-hoy', '2026-12-24'), registro('ayer', '2026-12-23')];

  test('lo de hoy sale de «Hoy»: un registro recién hecho ya cuenta, y uno que el historial tenía viejo no se repite', () => {
    const r = conLoDeHoy(historial, '2026-12-24', [registro('viejo-de-hoy', '2026-12-24'), registro('recien', '2026-12-24')]);
    expect(r.map((x) => x.recordId)).toEqual(['ayer', 'viejo-de-hoy', 'recien']);
  });

  test('si «Hoy» todavía no se leyó, queda el historial como vino', () => {
    expect(conLoDeHoy(historial, '2026-12-24', null).map((x) => x.recordId)).toEqual(['viejo-de-hoy', 'ayer']);
  });

  test('con «Hoy» leído y vacío, hoy queda sin registros', () => {
    expect(conLoDeHoy(historial, '2026-12-24', []).map((x) => x.recordId)).toEqual(['ayer']);
  });
});
