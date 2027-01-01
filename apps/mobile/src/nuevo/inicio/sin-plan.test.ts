import type { Vinculo } from '@be/domain';
import { describe, expect, it } from '@jest/globals';
import { paraQueSonLosQueFaltan, quienArmaElPlan, SIN_PLAN_NI_VINCULO } from './sin-plan';

const vinculo = (quien: string, area: string, cambios: Partial<Vinculo> = {}): Vinculo =>
  ({ relationshipId: `${quien}-${area}`, relationshipState: 'ACEPTADO', consentState: 'ACTIVE', accessMode: 'CONTEXTUAL', professional: { identityId: quien, displayName: quien }, scope: { code: area, label: area }, ...cambios }) as unknown as Vinculo;

describe('Inicio sin ningún plan', () => {
  it('nombra una sola vez a quien arma los dos', () => {
    expect(quienArmaElPlan([vinculo('Julieta', 'ENTRENAMIENTO'), vinculo('Julieta', 'NUTRICION')], 'yo')).toBe('Julieta ya puede armar tu plan de Nutrición y de Entrenamiento. Cuando esté activo, lo vas a ver acá.');
  });
  it('con dos profesionales, cada uno con lo suyo', () => {
    expect(quienArmaElPlan([vinculo('Julieta', 'NUTRICION'), vinculo('Esteban', 'ENTRENAMIENTO')], 'yo')).toBe('Julieta ya puede armar tu plan de Nutrición. Esteban ya puede armar tu plan de Entrenamiento. Cuando esté activo, lo vas a ver acá.');
  });
  it('no dice que puede quien todavía no tiene acceso', () => {
    expect(quienArmaElPlan([vinculo('Julieta', 'NUTRICION', { accessMode: 'BLOCKED' })], 'yo')).toBeNull();
    expect(quienArmaElPlan([vinculo('Julieta', 'NUTRICION', { accessMode: 'BLOCKED' }), vinculo('Esteban', 'ENTRENAMIENTO')], 'yo')).toBe('Esteban ya puede armar tu plan de Entrenamiento. Cuando esté activo, lo vas a ver acá.');
  });
  it('sin vínculos que armen planes, dice qué falta', () => {
    expect(quienArmaElPlan([], 'yo')).toBe(SIN_PLAN_NI_VINCULO);
    expect(quienArmaElPlan([vinculo('Natalia', 'ANTROPOMETRIA'), vinculo('Julieta', 'NUTRICION', { relationshipState: 'FINALIZADO' }), vinculo('yo', 'NUTRICION')], 'yo')).toBe(SIN_PLAN_NI_VINCULO);
  });
});

describe('Completá tus datos', () => {
  it('pide solo lo que falta', () => {
    expect(paraQueSonLosQueFaltan(['TELEFONO'])).toBe('Tu celular, para que tus profesionales puedan escribirte. No es obligatorio.');
    expect(paraQueSonLosQueFaltan(['SEXO'])).not.toContain('celular');
    expect(paraQueSonLosQueFaltan(['SEXO', 'TELEFONO'])).toMatch(/sexo.*celular/);
  });
});
