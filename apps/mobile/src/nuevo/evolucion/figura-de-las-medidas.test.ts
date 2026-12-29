import { describe, expect, test } from '@jest/globals';
import { figuraDeLasMedidas } from './figura-de-las-medidas';

describe('con qué figura se dibujan las medidas', () => {
  test('la del perfil y, si no contestó, la de sus tomas', () => {
    expect(figuraDeLasMedidas('FEMENINO', 'HOMBRE', null)).toEqual({ sexo: 'MUJER', falta: false, laEligio: false });
    expect(figuraDeLasMedidas(null, 'MUJER', null)).toEqual({ sexo: 'MUJER', falta: false, laEligio: false });
    expect(figuraDeLasMedidas(null, null, 'MUJER')).toEqual({ sexo: 'HOMBRE', falta: false, laEligio: false });
  });
  test('con «Prefiero no decirlo» no se deduce: se pregunta, y vale la que elige', () => {
    expect(figuraDeLasMedidas('NO_INDICA', 'MUJER', null)).toEqual({ sexo: null, falta: true, laEligio: false });
    expect(figuraDeLasMedidas('NO_INDICA', 'MUJER', 'HOMBRE')).toEqual({ sexo: 'HOMBRE', falta: false, laEligio: true });
  });
  test('mientras se lee, ni se dibuja ni se pregunta', () => {
    expect(figuraDeLasMedidas(undefined, 'MUJER', null)).toEqual({ sexo: null, falta: false, laEligio: false });
    expect(figuraDeLasMedidas('NO_INDICA', 'MUJER', undefined)).toEqual({ sexo: null, falta: false, laEligio: false });
  });
});
