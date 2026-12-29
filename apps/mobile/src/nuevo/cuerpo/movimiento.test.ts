/** Uso: cd apps/mobile && npx jest src/nuevo/cuerpo --runInBand (después de construir @be/domain). */
import { describe, expect, test } from '@jest/globals';
import { carpetaDelCuerpo, cuerpoDe, leerElIndice, musculosQueSeEncienden } from './movimiento';

describe('dónde están los archivos del cuerpo', () => {
  test('una carpeta del mismo sitio se acepta', () => {
    expect(carpetaDelCuerpo('/cuerpo-3d/')).toBe('/cuerpo-3d/');
    expect(carpetaDelCuerpo(' /api/v1/cuerpo/ ')).toBe('/api/v1/cuerpo/');
  });
  test('sin configurar, vacía o de otro sitio, no hay cuerpo: queda la foto', () => {
    for (const mala of [null, '', 'cuerpo-3d/', '/cuerpo-3d', '//otro.sitio/', 'https://otro.sitio/cuerpo/', '/../secreto/', '/']) expect(carpetaDelCuerpo(mala)).toBeNull();
  });
});

describe('el índice', () => {
  test('dice la versión y qué ejercicios tienen movimiento', () => {
    const i = leerElIndice({ version: 'ab12cd34', ejercicios: ['Hip thrust con barra', 7, null] });
    expect(i?.version).toBe('ab12cd34');
    expect([...(i?.ejercicios ?? [])]).toEqual(['Hip thrust con barra']);
  });
  test('con otra forma, no hay índice', () => {
    for (const malo of [null, 'texto', {}, { version: 'ab12cd34' }, { version: '../otra', ejercicios: [] }, { version: 3, ejercicios: [] }]) expect(leerElIndice(malo)).toBeNull();
  });
});

describe('qué se prende y qué cuerpo es', () => {
  test('los principales, enteros; los que acompañan, a media luz; el que está en los dos es principal', () => {
    expect(musculosQueSeEncienden({ principales: ['gluteos'], acompanan: ['isquios', 'gluteos'] })).toEqual({ gluteos: 1, isquios: 0.5 });
    expect(musculosQueSeEncienden(null)).toEqual({});
  });
  test('sigue el sexo del perfil y, si no lo dijo, el de sus mediciones; mientras se lee, no elige', () => {
    expect(cuerpoDe('FEMENINO', null, null)).toBe('mujer');
    expect(cuerpoDe('MASCULINO', 'MUJER', 'MUJER')).toBe('hombre');
    expect(cuerpoDe(null, 'MUJER', null)).toBe('mujer');
    expect(cuerpoDe(null, null, null)).toBe('hombre');
    expect(cuerpoDe(undefined, null, null)).toBeNull();
    expect(cuerpoDe(null, undefined, null)).toBeNull();
    // «Prefiero no decirlo»: ni las mediciones ni la omisión ponen un cuerpo. Solo el que eligió.
    expect(cuerpoDe('NO_INDICA', 'MUJER', null)).toBe('ninguno');
    expect(cuerpoDe('NO_INDICA', null, null)).toBe('ninguno');
    expect(cuerpoDe('NO_INDICA', 'HOMBRE', 'MUJER')).toBe('mujer');
    expect(cuerpoDe('NO_INDICA', null, 'HOMBRE')).toBe('hombre');
    expect(cuerpoDe('NO_INDICA', null, undefined)).toBeNull();
  });
});
