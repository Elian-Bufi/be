import { enumerarZonas, type FichaVisualDeEjercicio, type SesionConObjetivos } from '@be/domain';
import { describe, expect, test } from '@jest/globals';
import { lineaDeLaSesion } from './textos';

const p = (exerciseId: string, series: number, calentamiento = 0) => ({ exerciseId, sets: [...Array(calentamiento).fill({ setKind: 'WARM_UP' }), ...Array(series).fill({})] });
const sesion = (...prescriptions: readonly object[]) => ({ prescriptions }) as unknown as Pick<SesionConObjetivos, 'prescriptions'>;
const ficha = (...zonas: readonly (readonly [string, 'PRIMARY' | 'SECONDARY'])[]) => ({ muscleZones: zonas.map(([zoneId, role]) => ({ zoneId, role })) }) as unknown as FichaVisualDeEjercicio;
const listas = (fichas: Record<string, FichaVisualDeEjercicio>) => ({ tipo: 'listas' as const, fichas: new Map(Object.entries(fichas)) });
const minutos = { total: 42, tramos: [] };

describe('el renglón que resume la sesión', () => {
  const FICHAS = listas({ hip: ficha(['gluteos', 'PRIMARY'], ['isquios', 'SECONDARY']), rumano: ficha(['isquios', 'PRIMARY']), soga: ficha(['pantorrillas', 'SECONDARY']) });

  test('dice los minutos, las series de trabajo y los dos músculos con más series', () => {
    expect(lineaDeLaSesion(sesion(p('hip', 4, 2), p('rumano', 3)), minutos, FICHAS)).toBe('≈ 42 min · 7 series · glúteos e isquiotibiales');
    expect(lineaDeLaSesion(sesion(p('hip', 1)), minutos, FICHAS)).toBe('≈ 42 min · 1 serie · glúteos');
  });

  test('lo de cardio va por tiempo: no suma una serie', () => {
    const caminata = { ...p('caminata', 1), professionalParameters: [{ label: 'Duración', value: 20, unit: 'min' }] };
    expect(lineaDeLaSesion(sesion(p('hip', 4), caminata), null, FICHAS)).toBe('4 series · glúteos');
  });

  test('lo que no se sabe no se dice: ni minutos sin los descansos, ni músculos sin su ficha, ni el que solo acompaña', () => {
    expect(lineaDeLaSesion(sesion(p('hip', 4)), null, { tipo: 'cargando' })).toBe('4 series');
    expect(lineaDeLaSesion(sesion(p('soga', 2)), null, FICHAS)).toBe('2 series');
    expect(lineaDeLaSesion(sesion(p('soga', 0)), null, FICHAS)).toBe('');
  });
});

test('la «y» pasa a «e» delante de «i», en minúscula y en mayúscula, y solo ahí', () => {
  expect(enumerarZonas(['Glúteos', 'Isquiotibiales'])).toBe('Glúteos e Isquiotibiales');
  expect(enumerarZonas(['Isquiotibiales', 'Glúteos'])).toBe('Isquiotibiales y Glúteos');
  expect(enumerarZonas(['Pectoral', 'Deltoides', 'Tríceps'])).toBe('Pectoral, Deltoides y Tríceps');
});
