/** DL-261 · «¿Cómo fue tu semana?»: qué falta, qué se manda y cómo se nombra la semana. */
import type { ChequeoRespondido, MiChequeo } from '@be/domain';
import { describe, expect, test } from '@jest/globals';
import { datosDelChequeo, hayCambiosEnElChequeo, lasAnteriores, laSemanaDe, lineaDeLoQueFalta, loElegidoDe, loQueSeManda, SIN_ELEGIR } from './chequeo';

const completo = { hunger: 'MEDIUM', energy: 'LOW', rest: 'LOW', hardest: 'WEEKEND', mensaje: '' } as const;
const respuesta = { hunger: 'MEDIUM', energy: 'LOW', rest: 'LOW', hardest: 'WEEKEND', message: 'Tuve un cumpleaños' } as unknown as ChequeoRespondido;

describe('lo que falta', () => {
  test('sin tocar nada no se reclama nada; a medias, se nombra lo que falta', () => {
    expect(lineaDeLoQueFalta(SIN_ELEGIR)).toBeNull();
    expect(lineaDeLoQueFalta({ ...completo, energy: null, hardest: null })).toBe('Te falta: Energía y lo que más te costó.');
    expect(lineaDeLoQueFalta(completo)).toBeNull();
  });
  test('con algo sin tocar no se manda nada', () => {
    expect(loQueSeManda('2026-12-27', { ...completo, rest: null })).toBeNull();
  });
});

describe('lo que se manda', () => {
  test('el mensaje es opcional: vacío o con espacios, va sin mensaje', () => {
    expect(loQueSeManda('2026-12-27', { ...completo, mensaje: '  ' })).toEqual({ date: '2026-12-27', hunger: 'MEDIUM', energy: 'LOW', rest: 'LOW', hardest: 'WEEKEND', message: null });
    expect(loQueSeManda('2026-12-27', { ...completo, mensaje: ' Hola ' })?.message).toBe('Hola');
  });
  test('al corregir, arranca con lo que ya mandó y sin cambios no hay nada para enviar', () => {
    const e = loElegidoDe(respuesta);
    expect(hayCambiosEnElChequeo(respuesta, e)).toBe(false);
    expect(hayCambiosEnElChequeo(respuesta, { ...e, rest: 'HIGH' })).toBe(true);
    expect(hayCambiosEnElChequeo(respuesta, { ...e, mensaje: '' })).toBe(true);
  });
});

describe('cómo se lee', () => {
  test('la semana, con su mes; entre dos meses, los dos', () => {
    expect(laSemanaDe('2026-12-27')).toBe('Del 21 al 27 de diciembre');
    expect(laSemanaDe('2027-01-03')).toBe('Del 28 de diciembre al 3 de enero');
  });
  test('lo que contó, con sus palabras y sin puntaje', () => {
    expect(datosDelChequeo(respuesta)).toEqual([['Hambre', 'Normal'], ['Energía', 'Baja'], ['Descanso', 'Mal'], ['Lo que más te costó', 'El fin de semana']]);
  });
  test('«Otras semanas» no repite la que está a la vista', () => {
    const m = { current: { date: '2026-12-27' }, history: [{ date: '2026-12-27', answer: respuesta }, { date: '2026-12-20', answer: respuesta }] } as unknown as MiChequeo;
    expect(lasAnteriores(m).map((h) => h.date)).toEqual(['2026-12-20']);
  });
});
