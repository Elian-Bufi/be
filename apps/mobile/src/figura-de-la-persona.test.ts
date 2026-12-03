/**
 * DL-208 · la figura de «Mi evolución» sigue el sexo registrado (propuesta de Antropometría del 2026-12-02, A2). Desde el
 * 2026-12-03 (críticas de Dirección a la 0.35) la persona no la elige: el perfil y, si no lo dice, el sexo de las fórmulas
 * de sus tomas; si no hay ninguno, Hombre. «Prefiero no decirlo» no elige un dibujo. Lo elegido antes en el teléfono ya no
 * cuenta (no era de la cuenta: así la de Diego, un hombre, salía «Mujer»).
 *
 * Uso: cd apps/mobile && npx jest src/figura-de-la-persona.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { nombreDeMetodo } from '@be/domain';
import { figuraQueSeDibuja, sexoDeLasFormulas } from './figura-de-la-persona';

describe('qué figura se dibuja', () => {
  test('el perfil manda: Femenino es Mujer y Masculino es Hombre, digan lo que digan las fórmulas', () => {
    expect(figuraQueSeDibuja({ delPerfil: 'FEMENINO', deLaToma: 'HOMBRE' })).toEqual({ sexo: 'MUJER', origen: 'PERFIL' });
    expect(figuraQueSeDibuja({ delPerfil: 'MASCULINO', deLaToma: null })).toEqual({ sexo: 'HOMBRE', origen: 'PERFIL' });
  });

  test('sin perfil o con «Prefiero no decirlo», el sexo de las fórmulas de la toma; si no hay, Hombre', () => {
    expect(figuraQueSeDibuja({ delPerfil: null, deLaToma: 'HOMBRE' })).toEqual({ sexo: 'HOMBRE', origen: 'TOMA' });
    expect(figuraQueSeDibuja({ delPerfil: 'NO_INDICA', deLaToma: 'MUJER' })).toEqual({ sexo: 'MUJER', origen: 'TOMA' });
    expect(figuraQueSeDibuja({ delPerfil: 'NO_INDICA', deLaToma: null })).toEqual({ sexo: 'HOMBRE', origen: 'OMISION' });
    expect(figuraQueSeDibuja({ delPerfil: null, deLaToma: null })).toEqual({ sexo: 'HOMBRE', origen: 'OMISION' });
  });
});

describe('el sexo de las fórmulas de las tomas', () => {
  // Métodos del catálogo de BE que dependen del sexo (`nombres-de-metricas.ts`): Yuhasz-Carter, hombres y mujeres.
  const HOMBRES = '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f15';
  const MUJERES = '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a4f16';
  const toma = (...ids: (string | null)[]) => ({ derivadas: ids.map((methodVersionId) => ({ actual: { grupo: { methodVersionId } } })) });

  test('sin fórmulas que dependan del sexo, nada', () => {
    expect(sexoDeLasFormulas([])).toBeNull();
    expect(sexoDeLasFormulas([toma(null), { derivadas: [] }])).toBeNull();
  });

  test('una toma con fórmulas de hombres da Hombre; de mujeres, Mujer; vale la primera que lo diga', () => {
    expect(nombreDeMetodo(HOMBRES)).toBe('Yuhasz-Carter, hombres');
    expect(sexoDeLasFormulas([toma(HOMBRES)])).toBe('HOMBRE');
    expect(sexoDeLasFormulas([toma(MUJERES)])).toBe('MUJER');
    expect(sexoDeLasFormulas([toma(null), toma(MUJERES), toma(HOMBRES)])).toBe('MUJER');
    // Una toma que se contradice no decide: sigue con la siguiente.
    expect(sexoDeLasFormulas([toma(HOMBRES, MUJERES), toma(HOMBRES)])).toBe('HOMBRE');
  });
});
