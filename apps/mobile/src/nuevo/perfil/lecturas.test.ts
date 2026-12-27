/** Lo que leen las pantallas de Perfil: todas las páginas, solo lo de la persona, y una falla a la vista si falta lo que decide. */
import { describe, expect, test } from '@jest/globals';
import { leerQuienVe, leerSolicitudesRecibidas, leerTodas, loLeido, type ApiDePerfil } from './lecturas';

const FALLA = { ok: false, tipo: 'RED' } as never;
const bien = (data: unknown, mas: string | null = null) => ({ ok: true, datos: { data, page: { limit: 20, hasMore: mas !== null, nextCursor: mas } } }) as never;
const v = (id: string, advisee = 'yo') => ({ relationshipId: id, advisee: { identityId: advisee } });

const cliente = (x: Partial<Record<keyof ApiDePerfil, () => unknown>> = {}): ApiDePerfil =>
  ({
    consultarCuenta: async () => bien({ identityId: 'yo' }),
    loQueSePuedeCompartir: async () => bien({ items: [], texts: [] }),
    consultarVinculos: async () => bien([v('a')]),
    consultarConsentimientos: async () => bien([]),
    miHistoriaAnterior: async () => bien({ items: [] }),
    misResumenesCompartidos: async () => bien({ accesses: [] }),
    ...x,
  }) as unknown as ApiDePerfil;

describe('lo que no se puede leer por falta del permiso de salud', () => {
  const rechazo = (codigo: string) => ({ ok: false, tipo: 'API', status: 403, codigo, issues: [] }) as unknown as Parameters<typeof loLeido>[0];
  test('se sabe: no hay nada para responder; un fallo cualquiera, no', () => {
    expect(loLeido(rechazo('ACTION_FORBIDDEN'), null)).toBeNull();
    expect(loLeido(rechazo('INTERNAL_ERROR'), null)).toBeUndefined();
    expect(loLeido(null, null)).toBeUndefined();
    expect(loLeido({ ok: true, datos: { data: ['x'] } } as unknown as Parameters<typeof loLeido>[0], null)).toEqual(['x']);
  });
});

describe('todas las páginas', () => {
  test('sigue el cursor hasta la última', async () => {
    const pedidas: (string | undefined)[] = [];
    const r = await leerTodas<number>(async (cursor) => {
      pedidas.push(cursor);
      return cursor === undefined ? bien([1, 2], 'x') : bien([3]);
    });
    expect(pedidas).toEqual([undefined, 'x']);
    expect(r).toEqual({ ok: true, datos: [1, 2, 3] });
  });
  test('si una página falla, falla la lectura: una lista a medias se vería como entera', async () => {
    expect(await leerTodas<number>(async (cursor) => (cursor === undefined ? bien([1], 'x') : FALLA))).toEqual(FALLA);
  });
  test('un cursor que no avanza no deja pidiendo sin fin', async () => {
    let veces = 0;
    await leerTodas<number>(async () => (veces++, bien([1], 'x')));
    expect(veces).toBe(20);
  });
});

test('quien además es profesional no se ve en sus propios vínculos', async () => {
  const r = await leerQuienVe(cliente({ consultarVinculos: async () => bien([v('a'), v('b', 'otra')]) }), 't');
  expect(r.ok && r.datos.vinculos.map((x) => x.relationshipId)).toEqual(['a']);
});

test('la historia y quién miró solo suman: sin ellas, lo demás se ve', async () => {
  const r = await leerQuienVe(cliente({ miHistoriaAnterior: async () => FALLA, misResumenesCompartidos: async () => FALLA }), 't');
  expect(r.ok && [r.datos.historia, r.datos.compartido]).toEqual([null, null]);
});

test.each(['consultarCuenta', 'loQueSePuedeCompartir', 'consultarVinculos', 'consultarConsentimientos'] as const)('sin %s no se afirma nada', async (cual) => {
  expect((await leerQuienVe(cliente({ [cual]: async () => FALLA }), 't')).ok).toBe(false);
});

test('las solicitudes para responder son las que mandó un profesional', async () => {
  const r = await leerSolicitudesRecibidas({ consultarSolicitudes: async () => bien([{ initiatedBy: 'PROFESSIONAL', relationshipRequestId: '1' }, { initiatedBy: 'ADVISEE', relationshipRequestId: '2' }]) }, 't');
  expect(r.ok && r.datos.map((s) => s.relationshipRequestId)).toEqual(['1']);
});
