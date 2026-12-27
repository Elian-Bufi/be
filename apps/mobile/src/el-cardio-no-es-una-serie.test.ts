/** El cardio viaja con una serie que nadie ve como serie: no suma en las cuentas, y si falta se dice aparte. */
import { expect, test } from '@jest/globals';
import { condicionQueCorresponde, lineaDelResultado } from './cierre-de-la-sesion';
import { cuentaDelRecorrido } from './franja-de-la-sesion';
import { detalleDeLaSesion } from './inicio-de-hoy';
import { ejerciciosYSeries, type ResumenDelEjercicio } from './series-de-la-sesion';

const FUERZA = { exerciseName: 'Remo', professionalParameters: [], sets: [{}, {}, {}] };
const CAMINATA = { exerciseName: 'Caminata', professionalParameters: [{ label: 'Duración', value: 15, unit: 'min' }], sets: [{}] };
const r = (planificadas: number, sinRegistrar: number[], cardio?: boolean): ResumenDelEjercicio => ({ prescriptionId: `p${planificadas}${cardio ?? ''}`, nombre: 'x', ejecutado: null, registradas: planificadas - sinRegistrar.length, planificadas, sinRegistrar, escritas: [], ...(cardio ? { cardio } : {}) });

test('Inicio: la caminata es un ejercicio y no una serie', () => {
  expect(ejerciciosYSeries([FUERZA, CAMINATA])).toBe('2 ejercicios · 3 series');
  expect(ejerciciosYSeries([CAMINATA])).toBe('1 ejercicio');
  expect(detalleDeLaSesion({ prescriptions: [FUERZA, CAMINATA] }).ejercicios).toEqual(['Remo · 3 series', 'Caminata']);
});

test('el cierre y los tramos no la suman, y la que falta se dice', () => {
  expect(cuentaDelRecorrido([r(3, []), r(1, [1], true)])).toEqual({ registradas: 3, planificadas: 3 });
  expect(lineaDelResultado([r(3, []), r(1, [1], true)])).toBe('3 de 3 series del plan registradas · Cardio sin registrar');
  expect(lineaDelResultado([r(1, [], true)])).toBe('Cardio registrado');
  expect(lineaDelResultado([r(3, [2])])).toBe('2 de 3 series del plan registradas');
});

test('sin el cardio registrado, «Realizada» no viene elegida', () => {
  expect(condicionQueCorresponde([r(3, []), r(1, [1], true)])).toBeNull();
  expect(condicionQueCorresponde([r(3, []), r(1, [], true)])).toBe('COMPLETED');
});
