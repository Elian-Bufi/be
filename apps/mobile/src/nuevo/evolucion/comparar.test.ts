import { describe, expect, test } from '@jest/globals';
import type { MedidaDeLaToma } from '@be/domain';
import { cambioDeLaMedida, contraQueToma, metodoSinElNombre } from './comparar';

const observacion = (fecha: string, value: number, grupo = 'cmp-1') => ({ fecha, instante: Date.parse(`${fecha}T12:00:00Z`), punto: { value, unit: 'cm', comparabilityGroup: grupo, sourceEvaluationId: `ev-${fecha}` }, grupo: null });
const medida = (actual: ReturnType<typeof observacion>, anterior: ReturnType<typeof observacion> | null, motivo: 'OTRO_GRUPO' | null = null) =>
  ({ metrica: 'perimetro-cintura', nombre: 'Cintura', actual, anterior, diferencia: anterior ? { delta: actual.punto.value - anterior.punto.value, unidad: 'cm' } : null, motivoSinAnterior: motivo }) as unknown as MedidaDeLaToma;
const ENERO = observacion('2026-01-16', 79.2);
const primera = { evaluacionId: 'ev-2026-01-16', fecha: '2026-01-16', medidas: [medida(ENERO, null)], derivadas: [] };

describe('Con qué toma se compara', () => {
  const noviembre = medida(observacion('2026-11-27', 78), observacion('2026-10-23', 78.4));

  test('contra la primera, con su signo y su flecha; la unidad queda para el lector', () => {
    expect(cambioDeLaMedida(noviembre, 'ev-2026-11-27', 'PRIMERA', primera, null)).toEqual({ corto: '−1,2', flecha: 'baja', largo: '−1,2 cm desde el 16 ene', otraFecha: null });
  });

  test('contra la anterior, y lleva la fecha solo si no es la de todas', () => {
    expect(cambioDeLaMedida(noviembre, 'ev-2026-11-27', 'ANTERIOR', primera, '2026-10-23')).toEqual({ corto: '−0,4', flecha: 'baja', largo: '−0,4 cm desde el 23 oct', otraFecha: null });
    expect(cambioDeLaMedida(noviembre, 'ev-2026-11-27', 'ANTERIOR', primera, '2026-11-01').otraFecha).toBe('23 oct');
  });

  test('si la primera no la tiene, se dice: no se resta contra un cero', () => {
    const sinEsa = { ...primera, medidas: [] };
    expect(cambioDeLaMedida(noviembre, 'ev-2026-11-27', 'PRIMERA', sinEsa, null)).toMatchObject({ corto: 'sin dato el 16 ene', flecha: null });
  });

  test('con otro protocolo o método, no se restan', () => {
    const otra = medida(observacion('2026-11-27', 78, 'cmp-2'), null, 'OTRO_GRUPO');
    expect(cambioDeLaMedida(otra, 'ev-2026-11-27', 'PRIMERA', primera, null).flecha).toBeNull();
    expect(cambioDeLaMedida(otra, 'ev-2026-11-27', 'ANTERIOR', primera, null).corto).toBe('otro método antes');
  });

  test('el método no repite el nombre que ya está escrito', () => {
    expect(metodoSinElNombre('Masa grasa', 'Masa grasa (Durnin y Womersley), mujeres')).toBe('Durnin y Womersley, mujeres');
    expect(metodoSinElNombre('Índice de masa corporal', 'Índice de masa corporal (IMC)')).toBe('IMC');
    expect(metodoSinElNombre('Grasa corporal', 'Durnin y Womersley, mujeres · Siri')).toBe('Durnin y Womersley, mujeres · Siri');
    expect(metodoSinElNombre('Densidad', 'Densidad')).toBe('');
  });

  test('la línea dice contra qué toma es, y en la primera que no hay contra qué', () => {
    const toma = { evaluacionId: 'ev-2026-11-27', fecha: '2026-11-27' };
    expect(contraQueToma('PRIMERA', toma, primera, { fecha: '2026-10-23' })).toBe('Cada cambio es contra la toma del 16 ene.');
    expect(contraQueToma('ANTERIOR', toma, primera, { fecha: '2026-10-23' })).toBe('Cada cambio es contra la toma del 23 oct.');
    expect(contraQueToma('ANTERIOR', primera, primera, null)).toMatch(/primera toma/);
  });
});
