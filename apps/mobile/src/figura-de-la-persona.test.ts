/**
 * DL-208 · la figura de «Mi evolución» sigue el sexo declarado (propuesta de Antropometría del 2026-12-02, A2): lo
 * elegido en la vista, después el perfil, después lo último elegido y, por último, Hombre con «elegila». «Prefiero no
 * decirlo» no elige un dibujo.
 *
 * Uso: cd apps/mobile && npx jest src/figura-de-la-persona.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { figuraGuardada, figuraQueSeDibuja, textosDeLaFigura } from './figura-de-la-persona';

describe('DL-208 · qué figura se dibuja', () => {
  test('lo elegido en la vista manda sobre el perfil y sobre lo guardado', () => {
    expect(figuraQueSeDibuja({ enLaVista: 'HOMBRE', delPerfil: 'FEMENINO', ultima: 'MUJER' })).toEqual({ sexo: 'HOMBRE', origen: 'VISTA' });
    expect(figuraQueSeDibuja({ enLaVista: 'MUJER', delPerfil: null, ultima: null })).toEqual({ sexo: 'MUJER', origen: 'VISTA' });
  });

  test('sin elección en la vista, el perfil: Femenino es Mujer y Masculino es Hombre, aunque se haya elegido otra antes', () => {
    expect(figuraQueSeDibuja({ enLaVista: null, delPerfil: 'FEMENINO', ultima: 'HOMBRE' })).toEqual({ sexo: 'MUJER', origen: 'PERFIL' });
    expect(figuraQueSeDibuja({ enLaVista: null, delPerfil: 'MASCULINO', ultima: 'MUJER' })).toEqual({ sexo: 'HOMBRE', origen: 'PERFIL' });
  });

  test('sin perfil o con «Prefiero no decirlo», lo último elegido; si no hay, Hombre por omisión', () => {
    expect(figuraQueSeDibuja({ enLaVista: null, delPerfil: null, ultima: 'MUJER' })).toEqual({ sexo: 'MUJER', origen: 'ULTIMA' });
    expect(figuraQueSeDibuja({ enLaVista: null, delPerfil: 'NO_INDICA', ultima: 'MUJER' })).toEqual({ sexo: 'MUJER', origen: 'ULTIMA' });
    expect(figuraQueSeDibuja({ enLaVista: null, delPerfil: 'NO_INDICA', ultima: null })).toEqual({ sexo: 'HOMBRE', origen: 'OMISION' });
    expect(figuraQueSeDibuja({ enLaVista: null, delPerfil: null, ultima: null })).toEqual({ sexo: 'HOMBRE', origen: 'OMISION' });
  });

  test('lo guardado vale solo si es una de las dos figuras', () => {
    expect(figuraGuardada('MUJER')).toBe('MUJER');
    expect(figuraGuardada('HOMBRE')).toBe('HOMBRE');
    expect(figuraGuardada(null)).toBeNull();
    expect(figuraGuardada('mujer')).toBeNull();
    expect(figuraGuardada('NO_INDICA')).toBeNull();
  });

  test('los textos: «elegila» solo con la figura por omisión; el lector dice de dónde sale y que es solo el dibujo', () => {
    const porOmision = textosDeLaFigura({ sexo: 'HOMBRE', origen: 'OMISION' });
    expect(porOmision).toMatchObject({ nombre: 'Hombre', aviso: 'elegila', otra: 'MUJER' });
    expect(porOmision.paraLeer).toBe('Figura: Hombre, la de la lámina; podés elegir la tuya');
    const delPerfil = textosDeLaFigura({ sexo: 'MUJER', origen: 'PERFIL' });
    expect(delPerfil).toMatchObject({ nombre: 'Mujer', aviso: null, otra: 'HOMBRE' });
    expect(delPerfil.paraLeer).toBe('Figura: Mujer, según tu perfil');
    expect(delPerfil.pista).toBe('Pasa a la figura de hombre. Es solo el dibujo: no cambia ningún dato.');
    for (const origen of ['VISTA', 'PERFIL', 'ULTIMA'] as const) expect(textosDeLaFigura({ sexo: 'MUJER', origen }).aviso).toBeNull();
  });
});
