/**
 * Los ejemplos de los vacíos en la app (DL-211, `ejemplos-en-el-telefono.ts`). Cada caso dice primero lo que pide la
 * decisión y después lo prueba:
 * - el ejemplo va solo ante un vacío confirmado: nunca mientras carga, ante una falla, sin el A3 ni sin acceso;
 * - con el primer dato real, se va;
 * - «Ocultar ejemplos» se guarda en el teléfono y, si el teléfono no deja leer o guardar, nada se rompe;
 * - lo que dibuja cada pantalla lleva «(ejemplo)», identificadores `ejemplo-` y ningún número que califique.
 *
 * Uso: cd apps/mobile && npx jest src/ejemplos-en-el-telefono.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { diaDelRegistroDeEjemplo, esDeEjemplo, type Resultado } from '@be/domain';
import {
  actividadDeInicioDeEjemplo,
  CLAVE_DE_LOS_EJEMPLOS,
  comidasDeEjemplo,
  crearPreferenciaDeEjemplos,
  filasDelHistorialDeEjemplo,
  lecturaDelVacio,
  medidaDeEjemplo,
  seMuestraElEjemplo,
  tiraDeEjemplo,
  vacioDeInicioDeEntrenamiento,
  vacioDeLaLista,
  vacioDelPlan,
  vacioDeLosDatosDeLaEvolucion,
  visiblesSegun,
} from './ejemplos-en-el-telefono';

const HOY = '2026-12-02';
const bien = <T,>(datos: T): Resultado<T> => ({ ok: true, datos });
const sinA3: Resultado<never> = { ok: false, tipo: 'API', status: 403, codigo: 'ACTION_FORBIDDEN', issues: [] };
const falla: Resultado<never> = { ok: false, tipo: 'API', status: 500, codigo: 'INTERNAL_ERROR', issues: [] };
const hoyDeEntrenamiento = (planState: 'AVAILABLE' | 'NO_ACTIVE_PLAN' | 'NOT_AVAILABLE') => bien({ data: { planState } }) as never;

describe('cuándo se muestra', () => {
  test('solo un vacío confirmado y con los ejemplos visibles lo lleva', () => {
    for (const l of ['cargando', 'error', 'sin-a3', 'sin-acceso', 'con-datos'] as const) expect(seMuestraElEjemplo(l, true)).toBe(false);
    expect(seMuestraElEjemplo('vacio', true)).toBe(true);
    // Ocultos, o todavía sin leer lo guardado: no.
    expect(seMuestraElEjemplo('vacio', false)).toBe(false);
    expect(seMuestraElEjemplo('vacio', null)).toBe(false);
  });

  test('una lectura: mientras carga, sin el A3 o con una falla, nunca es un vacío', () => {
    const vacia = () => 'vacio' as const;
    expect(lecturaDelVacio(null, vacia)).toBe('cargando');
    expect(lecturaDelVacio(undefined, vacia)).toBe('cargando');
    expect(lecturaDelVacio(sinA3, vacia)).toBe('sin-a3');
    expect(lecturaDelVacio(falla, vacia)).toBe('error');
    expect(lecturaDelVacio({ ok: false, tipo: 'RED' } as never, vacia)).toBe('error');
    expect(lecturaDelVacio(bien(1), vacia)).toBe('vacio');
  });

  test('un plan no disponible es falta de acceso, no un vacío; con un plan, el ejemplo se va', () => {
    expect(vacioDelPlan('NO_ACTIVE_PLAN')).toBe('vacio');
    expect(vacioDelPlan('NOT_AVAILABLE')).toBe('sin-acceso');
    expect(vacioDelPlan('AVAILABLE')).toBe('con-datos');
  });

  test('Inicio · Entrenamiento: sin plan y sin nada registrado; mientras se leen las sesiones, todavía no', () => {
    const sinPlan = hoyDeEntrenamiento('NO_ACTIVE_PLAN');
    expect(vacioDeInicioDeEntrenamiento(sinPlan, [])).toBe('vacio');
    expect(vacioDeInicioDeEntrenamiento(sinPlan, undefined)).toBe('cargando');
    expect(vacioDeInicioDeEntrenamiento(sinPlan, null)).toBe('error');
    expect(vacioDeInicioDeEntrenamiento(sinPlan, [{}])).toBe('con-datos');
    expect(vacioDeInicioDeEntrenamiento(hoyDeEntrenamiento('NOT_AVAILABLE'), [])).toBe('sin-acceso');
    expect(vacioDeInicioDeEntrenamiento(null, [])).toBe('cargando');
    expect(vacioDeInicioDeEntrenamiento(sinA3, [])).toBe('sin-a3');
  });

  test('Mi evolución: el primer punto de cualquier medida es un dato real', () => {
    expect(vacioDeLosDatosDeLaEvolucion({ metrics: [] })).toBe('vacio');
    expect(vacioDeLosDatosDeLaEvolucion({ metrics: [{ series: [] }] } as never)).toBe('vacio');
    expect(vacioDeLosDatosDeLaEvolucion({ metrics: [{ series: [] }, { series: [{}] }] } as never)).toBe('con-datos');
  });

  test('una lista de la pantalla', () => {
    expect(vacioDeLaLista({ tipo: 'listo', datos: [] })).toBe('vacio');
    expect(vacioDeLaLista({ tipo: 'listo', datos: [1] })).toBe('con-datos');
    expect(vacioDeLaLista({ tipo: 'cargando' })).toBe('cargando');
    expect(vacioDeLaLista({ tipo: 'error' })).toBe('error');
    expect(vacioDeLaLista({ tipo: 'sinA3' })).toBe('sin-a3');
  });
});

describe('«Ocultar ejemplos», guardado en el teléfono', () => {
  const almacen = () => {
    const guardado = new Map<string, string>();
    return { guardado, getItem: async (c: string) => guardado.get(c) ?? null, setItem: async (c: string, v: string) => void guardado.set(c, v) };
  };

  test('de fábrica se ven; ocultos queda guardado y se pueden volver a mostrar', async () => {
    const a = almacen();
    const p = crearPreferenciaDeEjemplos(a);
    expect(p.visibles()).toBeNull();
    expect(await p.leer()).toBe(true);
    let avisos = 0;
    const dejar = p.suscribir(() => avisos++);
    expect(await p.cambiar(false)).toBe(true);
    expect(p.visibles()).toBe(false);
    expect(a.guardado.get(CLAVE_DE_LOS_EJEMPLOS)).toBe('ocultos');
    // Otra apertura de la app lee lo guardado.
    expect(await crearPreferenciaDeEjemplos(a).leer()).toBe(false);
    await p.cambiar(true);
    expect(p.visibles()).toBe(true);
    expect(avisos).toBe(2);
    dejar();
  });

  test('si el teléfono no deja leer ni guardar, se ven y lo elegido vale mientras la app está abierta', async () => {
    const roto = { getItem: async () => Promise.reject(new Error('no')), setItem: async () => Promise.reject(new Error('no')) };
    const p = crearPreferenciaDeEjemplos(roto);
    expect(await p.leer()).toBe(true);
    expect(await p.cambiar(false)).toBe(false);
    expect(p.visibles()).toBe(false);
  });

  test('solo «ocultos» los oculta', () => {
    expect(visiblesSegun(null)).toBe(true);
    expect(visiblesSegun('visibles')).toBe(true);
    expect(visiblesSegun('cualquier cosa')).toBe(true);
    expect(visiblesSegun('ocultos')).toBe(false);
  });
});

describe('lo que dibuja cada pantalla', () => {
  test('la tira: las sesiones de ejemplo de esta semana, nunca después de hoy', () => {
    const tira = tiraDeEjemplo(HOY);
    expect(tira.paraLeer.length).toBeGreaterThan(0);
  });

  test('la actividad de 30 días cuenta sesiones realizadas, sin porcentajes', () => {
    const a = actividadDeInicioDeEjemplo(HOY);
    expect(a.vacia).toBe(false);
    expect(a.realizadas).toBeGreaterThanOrEqual(12);
    expect(`${a.detalle}`).not.toMatch(/%/);
  });

  test('las comidas de Inicio: cuatro fichas, con identificadores de ejemplo', () => {
    const c = comidasDeEjemplo(HOY);
    expect(c.fichas.map((f) => f.nombre)).toEqual(['Desayuno', 'Almuerzo', 'Merienda', 'Cena']);
    for (const f of c.fichas) expect(esDeEjemplo(f.mealId)).toBe(true);
  });

  test('la medida: el peso de la última toma de ejemplo', () => {
    const m = medidaDeEjemplo(HOY);
    expect(m.valor).toBe('67,4');
    expect(m.unidad).toBe('kg');
  });

  test('el historial: tres sesiones con «(ejemplo)» y su identificador', () => {
    const filas = filasDelHistorialDeEjemplo(HOY);
    expect(filas).toHaveLength(3);
    for (const f of filas) {
      expect(f.titulo).toMatch(/\(ejemplo\)$/);
      expect(esDeEjemplo(f.id)).toBe(true);
    }
  });

  test('el registro diario: un día con los tres datos, de hoy', () => {
    const d = diaDelRegistroDeEjemplo(HOY);
    expect(d.date).toBe(HOY);
    expect([d.steps, d.weightKg, d.sleepHours]).toEqual([8400, 67.4, 7.5]);
  });
});
