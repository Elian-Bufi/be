import { describe, expect, test } from '@jest/globals';
import type { RegistroDeComida } from '@be/domain';
import type { ComidaDelPlan } from '../inicio/dia';
import { claveDelSuelto, comidaAbierta, comidasDeUnDia, conElReciente, laQueFalta, tipoDeDiaDeLosRegistros } from './un-dia';

const comida = (mealId: string, order: number, recordId: string | null = null): ComidaDelPlan => ({ mealId, label: mealId, order, options: [], recordId }) as unknown as ComidaDelPlan;
const registro = (recordId: string, mealId: string | null, mas: Partial<RegistroDeComida> = {}): RegistroDeComida =>
  ({ recordId, localDate: '2026-12-25', occurredAt: '2026-12-25T15:00:00Z', meal: mealId ? { mealId, label: mealId } : null, annulment: null, dayTypeId: null, ...mas }) as unknown as RegistroDeComida;

const PLAN = [comida('Almuerzo', 2, 'r1'), comida('Desayuno', 1)];

describe('las comidas de un día', () => {
  test('van en el orden del plan, cada una con su registro', () => {
    const dia = comidasDeUnDia(PLAN, [registro('r1', 'Almuerzo')], true);
    expect(dia.map((c) => [c.nombre, c.registrada, c.registro?.recordId ?? null])).toEqual([
      ['Desayuno', false, null],
      ['Almuerzo', true, 'r1'],
    ]);
  });

  test('hoy, una comida marcada como registrada lo está aunque falte su detalle', () => {
    expect(comidasDeUnDia(PLAN, [], true)[1]).toMatchObject({ nombre: 'Almuerzo', registrada: true, registro: null });
  });

  test('en otro día, la marca de hoy no vale', () => {
    expect(comidasDeUnDia(PLAN, [], false)[1]).toMatchObject({ nombre: 'Almuerzo', registrada: false });
  });

  test('lo registrado que no es de estas comidas se ve igual, al final', () => {
    const dia = comidasDeUnDia(PLAN, [registro('r9', 'Merienda')], false);
    expect(dia[2]).toMatchObject({ clave: claveDelSuelto('r9'), nombre: 'Merienda', comida: null, registrada: true });
  });

  test('lo anotado con otro tipo de día es de su comida, por el nombre: hoy y en otro día', () => {
    for (const esHoy of [true, false]) {
      const dia = comidasDeUnDia([comida('Desayuno', 1), comida('Cena', 2)], [registro('r7', 'otro', { meal: { mealId: 'otro', label: 'Desayuno' } })], esHoy);
      expect(dia.map((c) => [c.nombre, c.registrada])).toEqual([['Desayuno', true], ['Cena', false]]);
    }
  });

  test('lo deshecho no aparece', () => {
    expect(comidasDeUnDia([], [registro('r1', 'Almuerzo', { annulment: { annulledAt: 'x', reason: null } })], false)).toEqual([]);
  });
});

describe('qué comida se abre', () => {
  const dia = comidasDeUnDia(PLAN, [registro('r1', 'Almuerzo')], true);
  test('la elegida, la que sigue, la primera sin registrar', () => {
    expect(comidaAbierta(dia, 'Almuerzo', 'Desayuno')?.nombre).toBe('Almuerzo');
    expect(comidaAbierta(dia, 'no está', 'Almuerzo')?.nombre).toBe('Almuerzo');
    expect(comidaAbierta(dia, null, null)?.nombre).toBe('Desayuno');
    expect(comidaAbierta([], null, null)).toBeNull();
  });

  test('la recién anotada se encuentra aunque ese día no tenga las comidas del plan', () => {
    const sueltas = comidasDeUnDia([], [registro('r1', 'Desayuno'), registro('r2', 'Cena')], false);
    const cena = sueltas.find((c) => c.nombre === 'Cena')!;
    expect(comidaAbierta(sueltas, cena.registro!.meal!.mealId, null)?.clave).toBe(cena.clave);
  });
  test('la que falta viene después y, si no, da la vuelta', () => {
    expect(laQueFalta(dia, 'Almuerzo')?.nombre).toBe('Desayuno');
    expect(laQueFalta(dia, 'Desayuno')).toBeNull();
  });
});

describe('el tipo de día de otra fecha', () => {
  test('se lee de lo registrado, si sigue en el plan', () => {
    expect(tipoDeDiaDeLosRegistros([registro('r', 'a', { dayTypeId: 'B' })], ['A', 'B'])).toBe('B');
    expect(tipoDeDiaDeLosRegistros([registro('r', 'a', { dayTypeId: 'X' })], ['A', 'B'])).toBeNull();
    expect(tipoDeDiaDeLosRegistros([registro('r', 'a', { dayTypeId: 'A' })], ['A'])).toBeNull();
  });
});

describe('el registro recién hecho', () => {
  test('reemplaza al que había y solo cuenta en su fecha', () => {
    const nuevo = registro('r1', 'Almuerzo', { version: '2' });
    expect(conElReciente([registro('r1', 'Almuerzo')], nuevo, '2026-12-25')).toEqual([nuevo]);
    expect(conElReciente([], nuevo, '2026-12-24')).toEqual([]);
  });
});
