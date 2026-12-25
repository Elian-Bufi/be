import { describe, expect, test } from '@jest/globals';
import { cuandoFue, escribioCerrar, estadoDeLaConstancia, iconoDeNovedad, loQuePasaAlCerrar, novedadesPorDia, pideAlgo, porProfesional, rutaDeLaNovedad } from './cuenta';

const n = (recordedAt: string, occurredAt: string | null = null) => ({ recordedAt, occurredAt }) as { recordedAt: string; occurredAt: string };

describe('cerrar la cuenta', () => {
  test('se confirma con la palabra entera, en mayúsculas o en minúsculas', () => {
    expect(escribioCerrar('CERRAR')).toBe(true);
    expect(escribioCerrar('  cerrar ')).toBe(true);
    expect(escribioCerrar('CERRA')).toBe(false);
    expect(escribioCerrar('cerrar mi cuenta')).toBe(false);
    expect(escribioCerrar('')).toBe(false);
  });

  test('nombra a quienes dejan de acompañar, y sin saberlo no inventa a nadie', () => {
    expect(loQuePasaAlCerrar(['Julieta Arce'])[0]?.texto).toContain('Julieta Arce deja de acompañarte');
    expect(loQuePasaAlCerrar(['Julieta Arce', 'Esteban Ruiz', 'Natalia Vega'])[0]?.texto).toContain('Julieta Arce, Esteban Ruiz y Natalia Vega dejan de acompañarte');
    for (const sin of [null, []]) expect(loQuePasaAlCerrar(sin)[0]?.texto).toContain('se terminan los vínculos que tengas');
  });

  test('no promete que se borre la historia: dice que queda, y que se pide antes', () => {
    const [termina, borra, queda] = loQuePasaAlCerrar([]);
    expect([termina?.titulo, borra?.titulo, queda?.titulo]).toEqual(['Se termina', 'Se borra', 'Queda guardado']);
    expect(borra?.texto).not.toMatch(/medidas|planes|registraste/);
    expect(queda?.texto).toMatch(/Lo que registraste, tus medidas, tus planes/);
    expect(queda?.texto).toMatch(/pedilo antes de cerrar/);
  });
});

describe('las novedades', () => {
  test('van por día, en el orden en que llegan, con hoy y ayer por su nombre', () => {
    // 02:30Z del 25 es la noche del 24 en Buenos Aires.
    const dias = novedadesPorDia([n('2026-12-25T15:00:00.000Z'), n('2026-12-25T12:00:00.000Z'), n('2026-12-25T02:30:00.000Z'), n('2026-12-20T12:00:00.000Z')], '2026-12-25');
    expect(dias.map((d) => [d.dia, d.items.length])).toEqual([
      ['2026-12-25', 2],
      ['2026-12-24', 1],
      ['2026-12-20', 1],
    ]);
    expect(dias.map((d) => d.titulo).slice(0, 2)).toEqual(['Hoy', 'Ayer']);
    expect(dias[2]?.titulo).not.toMatch(/Hoy|Ayer/);
    expect(novedadesPorDia([], '2026-12-25')).toEqual([]);
  });

  test('ayer también es ayer al cambiar de año', () => {
    expect(novedadesPorDia([n('2026-12-31T15:00:00.000Z')], '2027-01-01')[0]?.titulo).toBe('Ayer');
  });

  test('dicen la hora sola, o con su fecha si pasó otro día que el del título', () => {
    expect(cuandoFue(n('2026-12-25T15:00:00.000Z', '2026-12-25T14:10:00.000Z'))).toBe('11:10');
    expect(cuandoFue(n('2026-12-25T15:00:00.000Z', '2026-12-22T14:10:00.000Z'))).toMatch(/22 dic.*11:10/);
  });

  test('llevan el ícono de adónde van, y una vista desconocida, la campana', () => {
    const de = (view: string) => iconoDeNovedad({ open: { view } } as never);
    expect([de('NUTRITION'), de('TRAINING'), de('FORMS'), de('MY_HABITS')]).toEqual(['nutricion', 'entrenamiento', 'informacion', 'habitos']);
    expect(de('ALGO_NUEVO')).toBe('novedades');
  });

  test('«te piden ver tu plan» lleva a donde se responde, aunque el servidor no diga una pantalla', () => {
    const pedido = { kind: 'PLAN_ACCESS_REQUESTED', open: { view: 'NEWS', referenceId: null } } as never;
    expect(rutaDeLaNovedad(pedido)).toEqual({ nombre: 'quien-ve-que' });
    expect(iconoDeNovedad(pedido)).toBe('ver');
    expect(rutaDeLaNovedad({ kind: 'ACCOUNT', open: { view: 'NEWS', referenceId: null } } as never)).toBeNull();
  });

  test('en ámbar, solo lo que pide otra persona', () => {
    expect(pideAlgo({ kind: 'HABITS_ACCESS_REQUESTED' } as never)).toBe(true);
    expect(pideAlgo({ kind: 'PLAN_ACTIVATED' } as never)).toBe(false);
  });
});

describe('la constancia de un permiso', () => {
  test('van juntas las de cada profesional, con su nombre una vez y en el orden en que llegan', () => {
    const de = (identityId: string, consentId: string) => ({ consentId, professional: { identityId, displayName: `Prof. ${identityId}` } }) as never as { consentId: string; professional: { identityId: string; displayName: string } };
    const r = porProfesional([de('a', '1'), de('b', '2'), de('a', '3')] as never) as unknown as { nombre: string; items: { consentId: string }[] }[];
    expect(r.map((p) => [p.nombre, p.items.map((c) => c.consentId)])).toEqual([
      ['Prof. a', ['1', '3']],
      ['Prof. b', ['2']],
    ]);
  });

  const c = (state: string, accessMode: string, relationshipState = 'ACTIVO') => estadoDeLaConstancia({ state, accessMode, relationshipState } as never);
  test('dice si hoy se ven los datos, no solo si el permiso está dado', () => {
    expect(c('ACTIVE', 'CONTEXTUAL')).toBe('Vigente');
    expect(c('REVOKED', 'NONE')).toBe('Retirado');
    expect(c('ACTIVE', 'NONE', 'PAUSADO')).toBe('En pausa: hoy no los ve');
    expect(c('ACTIVE', 'NONE', 'FINALIZADO')).toBe('Terminado: ya no los ve');
    expect(c('ACTIVE', 'NONE')).toMatch(/falta tu permiso de datos de salud/);
  });
});
