/**
 * La lógica pura del registro diario en la APK (`registro-diario-en-el-telefono.ts`; DL-208): las tres celdas de un día
 * (un faltante dice «Cargar», no 0), la línea de quién lo ve, el cuerpo de API-DIA-02 que cambia un solo dato y qué se
 * hace después de guardar. Los datos de ejemplo pasan por el esquema de API-DIA-01: son respuestas que la API podría dar.
 *
 * Uso: cd apps/mobile && npx jest src/registro-diario-en-el-telefono.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { COPY_REGISTRO_DIARIO as C, MiRegistroDiarioResponseSchema } from '@be/domain';
import { celdasDelDia, cuerpoDelDato, despuesDeGuardar, diaDe, lineaDeQuienLoVe } from './registro-diario-en-el-telefono';

const lectura = MiRegistroDiarioResponseSchema.parse({
  data: {
    today: '2026-12-02',
    days: [{ date: '2026-12-02', version: 'v2', steps: 8432, weightKg: null, sleepHours: 7.5, provenance: 'SELF_REPORTED', recordedAt: '2026-12-02T11:00:00.000Z' }],
    sharing: { status: 'NOT_GIVEN', receivingProfessionals: 0 },
  },
}).data;

describe('DL-208 · la tarjeta «Hoy» y «Tus últimos 14 días»', () => {
  test('las tres celdas, en orden; lo que falta dice «Cargar» y no es un cero', () => {
    const hoy = diaDe(lectura, '2026-12-02');
    expect(celdasDelDia(hoy).map((c) => [c.nombre, c.texto])).toEqual([
      [C.pasos, '8.432'],
      [C.peso, null],
      [C.sueno, '7 h 30 min'],
    ]);
    expect(celdasDelDia(hoy)[1]!.paraLeer).toBe('Peso: sin dato. Tocá para cargarlo.');
    expect(celdasDelDia(diaDe(lectura, '2026-12-01')).every((c) => c.texto === null)).toBe(true);
  });

  test('quién lo ve: con la autorización activa y alguien que la recibe, los profesionales con los que comparte', () => {
    expect(lineaDeQuienLoVe(lectura.sharing)).toBe(C.quienLoVe);
    expect(lineaDeQuienLoVe({ status: 'ACTIVE', receivingProfessionals: 2 })).toBe(C.quienLoVeCompartido);
    expect(lineaDeQuienLoVe({ status: 'ACTIVE', receivingProfessionals: 0 })).toBe(C.quienLoVe);
    expect(lineaDeQuienLoVe({ status: 'WITHDRAWN', receivingProfessionals: 0 })).toBe(C.quienLoVe);
  });

  test('cargar el peso no toca los pasos ni el sueño, y lleva la versión vista', () => {
    expect(cuerpoDelDato(diaDe(lectura, '2026-12-02'), 'peso', 72.4)).toEqual({ expectedVersion: 'v2', steps: 8432, weightKg: 72.4, sleepHours: 7.5 });
    expect(cuerpoDelDato(null, 'pasos', 100)).toEqual({ expectedVersion: null, steps: 100, weightKg: null, sleepHours: null });
  });

  test('después de guardar: un 409 vuelve a leer y lo dice una vez; sin el A3, lo dice; otro fallo se queda en el campo', () => {
    expect(despuesDeGuardar({ ok: true, datos: null })).toEqual({ tipo: 'guardado' });
    expect(despuesDeGuardar({ ok: false, tipo: 'API', status: 409, codigo: 'VERSION_CONFLICT', issues: [] })).toEqual({ tipo: 'releer', texto: C.cambioEnOtroLado });
    expect(despuesDeGuardar({ ok: false, tipo: 'API', status: 403, codigo: 'ACTION_FORBIDDEN', issues: [] })).toEqual({ tipo: 'sin-a3', texto: C.necesitaA3 });
    expect(despuesDeGuardar({ ok: false, tipo: 'RED' })).toEqual({ tipo: 'error', texto: C.noSeGuardo });
  });
});
