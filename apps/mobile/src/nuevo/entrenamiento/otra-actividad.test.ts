import { describe, expect, test } from '@jest/globals';
import type { MiActividad } from '@be/domain';
import { detalleDeLaActividad, diasDeLaActividad, hayCambiosEnLaActividad, loAnotadoDe, loQueFalta, loQueSeAnota, moverMinutos, quienesLaVen, sePuedeAnotarOtra } from './otra-actividad';

const HOY = '2026-12-27';
const nueva = loAnotadoDe(null, HOY);
const UNA: MiActividad = { activityId: 'a', date: '2026-12-10', kind: 'OTHER', name: 'Escalada', minutes: 75, effort: 6, note: 'Con Leo', corrected: false, recordedAt: '2026-12-10T12:00:00.000Z', version: 'v1' };

describe('Hice otra actividad (DL-265)', () => {
  test('se ofrece salvo que la API no la tenga; sin señal, también', () => {
    const falla = (codigo: string, status: number) => ({ ok: false as const, tipo: 'API' as const, status, codigo, issues: [] });
    expect(sePuedeAnotarOtra(null)).toBe(false);
    expect(sePuedeAnotarOtra(falla('RESOURCE_NOT_FOUND', 404))).toBe(false);
    expect(sePuedeAnotarOtra(falla('SERVICE_UNAVAILABLE', 503))).toBe(true);
    expect(sePuedeAnotarOtra({ ok: false, tipo: 'RED' })).toBe(true);
    expect(sePuedeAnotarOtra({ ok: true, datos: {} } as Parameters<typeof sePuedeAnotarOtra>[0])).toBe(true);
  });

  test('una nueva: hoy y 45 minutos, sin nada elegido; el esfuerzo sin contestar va sin dato, nunca en cero', () => {
    expect(nueva).toEqual({ clase: null, nombre: '', fecha: HOY, minutos: '45', esfuerzo: null, nota: '' });
    expect(loQueFalta(nueva)).toBe('Elegí qué hiciste.');
    expect(loQueSeAnota(nueva)).toBeNull();
    expect(loQueSeAnota({ ...nueva, clase: 'RUN' })).toEqual({ date: HOY, kind: 'RUN', name: null, minutes: 45, effort: null, note: null });
  });

  test('«Otra» pide el nombre, y al cambiar de idea lo escrito no viaja', () => {
    expect(loQueFalta({ ...nueva, clase: 'OTHER', nombre: '  ' })).toBe('Decí cuál fue.');
    expect(loQueSeAnota({ ...nueva, clase: 'OTHER', nombre: ' Danza ' })?.name).toBe('Danza');
    expect(loQueSeAnota({ ...nueva, clase: 'YOGA', nombre: 'Danza' })?.name).toBeNull();
  });

  test('los minutos: enteros de 1 a 600, y de a cinco con los botones', () => {
    for (const minutos of ['', '0', '601', '4,5', 'x']) expect(loQueFalta({ ...nueva, clase: 'RUN', minutos })).toBe('Los minutos van de 1 a 600, sin decimales.');
    expect([moverMinutos('45', 1), moverMinutos('47', 1), moverMinutos('47', -1), moverMinutos('5', -1), moverMinutos('600', 1), moverMinutos('', 1)]).toEqual(['50', '50', '45', '5', '600', '50']);
  });

  test('los días: la última semana; al corregir una de antes, también el suyo', () => {
    expect(diasDeLaActividad(HOY, null).map((d) => d.texto)).toEqual(['Hoy', 'Ayer', 'Vie 25', 'Jue 24', 'Mié 23', 'Mar 22', 'Lun 21']);
    expect(diasDeLaActividad(HOY, UNA.date).map((d) => d.fecha).slice(-1)).toEqual([UNA.date]);
    expect(diasDeLaActividad(HOY, HOY)).toHaveLength(7);
  });

  test('una que ya está abre con lo suyo, y sin tocar nada no hay qué guardar', () => {
    const x = loAnotadoDe(UNA, HOY);
    expect(loQueSeAnota(x)).toEqual({ date: UNA.date, kind: 'OTHER', name: 'Escalada', minutes: 75, effort: 6, note: 'Con Leo' });
    expect(hayCambiosEnLaActividad(x, loAnotadoDe(UNA, HOY))).toBe(false);
    expect(hayCambiosEnLaActividad(x, { ...x, esfuerzo: null })).toBe(true);
  });

  test('cómo se lee', () => {
    expect(detalleDeLaActividad({ minutes: 45, effort: null })).toBe('45 min');
    expect(detalleDeLaActividad(UNA)).toMatch(/^1 h 15 min · esfuerzo 6 de 10, /);
    expect(quienesLaVen([])).toBe('Va aparte de tus sesiones. Por ahora la ves solo vos.');
    expect(quienesLaVen(['Esteban'])).toBe('Va aparte de tus sesiones. También la ve Esteban.');
    expect(quienesLaVen(['Ana', 'Esteban'])).toBe('Va aparte de tus sesiones. También la ven Ana y Esteban.');
  });
});
