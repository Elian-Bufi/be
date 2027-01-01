import type { Vinculo } from '@be/domain';
import { describe, expect, it } from '@jest/globals';
import { pasosPorProfesional, pasosQueFaltan } from './pasos-del-acceso';

const vinculo = (quien: string, area: string, consentState: Vinculo['consentState'] = 'REQUIRED'): Vinculo =>
  ({ relationshipId: `${quien}-${area}`, relationshipState: 'ACEPTADO', consentState, accessMode: 'BLOCKED', professional: { identityId: quien, displayName: quien }, scope: { code: area.toUpperCase(), label: area } }) as unknown as Vinculo;
const resumen = (vinculos: Vinculo[], a3 = false) => pasosPorProfesional(pasosQueFaltan(vinculos, a3)).map((p) => [p.vinculo.relationshipId, p.que, p.areas.join(' y ')]);

describe('los pasos que faltan, por profesional', () => {
  it('dos áreas de la misma profesional son un solo aviso', () => {
    expect(resumen([vinculo('Julieta', 'Nutrición'), vinculo('Julieta', 'Entrenamiento')])).toEqual([['Julieta-Nutrición', 'autorizar', 'Nutrición y Entrenamiento']]);
  });
  it('dos profesionales son dos avisos', () => {
    expect(resumen([vinculo('Julieta', 'Nutrición'), vinculo('Esteban', 'Entrenamiento')])).toHaveLength(2);
  });
  it('si a cada área le falta algo distinto, no se mezclan', () => {
    expect(resumen([vinculo('Julieta', 'Nutrición'), vinculo('Julieta', 'Entrenamiento', 'ACTIVE')])).toEqual([
      ['Julieta-Nutrición', 'autorizar', 'Nutrición'],
      ['Julieta-Entrenamiento', 'tratamiento', 'Entrenamiento'],
    ]);
  });
});
