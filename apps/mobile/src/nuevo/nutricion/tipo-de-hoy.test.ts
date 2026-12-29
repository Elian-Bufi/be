import { describe, expect, test } from '@jest/globals';
import { leerElTipoGuardado, pasoDelTipo, type HoyConTipos, type LoRecordado } from './tipo-de-hoy';

const HOY: HoyConTipos = { date: '2026-12-29', dayTypes: [{ dayTypeId: 'entreno' }, { dayTypeId: 'descanso' }], selectedDayTypeId: null, records: [] };
const NADA: LoRecordado = { leido: true, guardado: null, cambiando: false };
const de = (fecha: string, tipo: string): LoRecordado => ({ ...NADA, guardado: { fecha, tipo } });

describe('el tipo de día de hoy', () => {
  test('sin nada elegido ni anotado, se pregunta', () => expect(pasoDelTipo(HOY, NADA)).toEqual({ que: 'nada' }));
  test('el que eligió hoy se repite; el de ayer, no', () => {
    expect(pasoDelTipo(HOY, de('2026-12-29', 'descanso'))).toEqual({ que: 'elegir', tipo: 'descanso' });
    expect(pasoDelTipo(HOY, de('2026-12-28', 'descanso'))).toEqual({ que: 'nada' });
  });
  test('uno que ya no está en el plan no se usa', () => expect(pasoDelTipo(HOY, de('2026-12-29', 'otro'))).toEqual({ que: 'nada' }));
  test('sin nada guardado, el de lo que ya anotó hoy; una comida anulada no cuenta', () => {
    const anotada = { dayTypeId: 'entreno', annulment: null };
    expect(pasoDelTipo({ ...HOY, records: [anotada] }, NADA)).toEqual({ que: 'elegir', tipo: 'entreno' });
    expect(pasoDelTipo({ ...HOY, records: [{ ...anotada, annulment: {} as never }] }, NADA)).toEqual({ que: 'nada' });
    // Lo que eligió manda sobre lo anotado: pudo cambiarlo después de comer.
    expect(pasoDelTipo({ ...HOY, records: [anotada] }, de('2026-12-29', 'descanso'))).toEqual({ que: 'elegir', tipo: 'descanso' });
  });
  test('si pidió cambiarlo, se le muestran las opciones aunque haya comidas anotadas', () =>
    expect(pasoDelTipo({ ...HOY, records: [{ dayTypeId: 'entreno', annulment: null }] }, { ...de('2026-12-29', 'entreno'), cambiando: true })).toEqual({ que: 'nada' }));
  test('mientras se lee lo guardado, se espera en lugar de preguntar', () => expect(pasoDelTipo(HOY, { ...NADA, leido: false })).toEqual({ que: 'esperar' }));
  test('con la app abierta de un día para el otro, el de ayer se suelta', () => {
    expect(pasoDelTipo({ ...HOY, selectedDayTypeId: 'entreno' }, de('2026-12-28', 'entreno'))).toEqual({ que: 'olvidar' });
    expect(pasoDelTipo({ ...HOY, selectedDayTypeId: 'entreno' }, de('2026-12-29', 'entreno'))).toEqual({ que: 'nada' });
  });
  test('con un solo tipo de día no hay nada que recordar', () => expect(pasoDelTipo({ ...HOY, dayTypes: [{ dayTypeId: 'unico' }] }, de('2026-12-29', 'unico'))).toEqual({ que: 'nada' }));
  test('lo guardado que no se entiende no se usa', () => {
    expect(leerElTipoGuardado('{"fecha":"2026-12-29","tipo":"entreno"}')).toEqual({ fecha: '2026-12-29', tipo: 'entreno' });
    for (const raro of [null, '', '{', '[]', '{"fecha":"hoy","tipo":"x"}', '{"fecha":"2026-12-29"}']) expect(leerElTipoGuardado(raro)).toBeNull();
  });
});
