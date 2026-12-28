import { describe, expect, test } from '@jest/globals';
import type { FilaDeLaTabla } from '../../series-de-la-sesion';
import { radioDeLaMarca } from '../aro/geometria';
import { anchoDelNumero, arcosDeLasSeries, cuentaDelCierre, descansoCorto, estadoDelEjercicio, filaQueSeMira, giroDeLasSeries, letraDelNumero, MARCAS_DEL_DESCANSO, momentoDeLaSesion, relojALaVista, relojDelDescanso, sigueCorriendo, tamanosDelPanel, tiempoDeLaSesion, tramosDeLaSesion, radioDelEscenario } from './escena';

const fila = (setIndex: number, hecha = false, tipo: 'WORKING' | 'WARM_UP' = 'WORKING'): FilaDeLaTabla =>
  ({ setIndex, tipo, planificada: true, objetivo: null, nota: null, numero: setIndex, estado: hecha ? 'guardada' : 'sin-registrar', proteccion: null, registrada: null }) as FilaDeLaTabla;

describe('el aro: un arco por serie', () => {
  const filas = [fila(1, true), fila(2, true), fila(3), fila(4)];
  test('cada una en su lugar, sin tocarse, y la que toca queda empezando arriba', () => {
    const arcos = arcosDeLasSeries(filas, 3, 100);
    expect(arcos.map((a) => a.estado)).toEqual(['hecha', 'hecha', 'actual', 'falta']);
    for (let i = 1; i < arcos.length; i++) expect(arcos[i]!.desde).toBeGreaterThan(arcos[i - 1]!.hasta);
    const giro = giroDeLasSeries(filas, 3);
    expect(giro).toBe(-0.5);
    // Con ese giro, la que toca arranca apenas pasada la marca de arriba y las hechas quedan a la izquierda.
    expect(arcos[2]!.desde + giro).toBeGreaterThan(0);
    expect(arcos[2]!.desde + giro).toBeLessThan(0.02);
    expect(arcos[1]!.hasta + giro).toBeLessThan(0);
  });
  test('con todo hecho da la vuelta entera, y sin series no hay aro', () => {
    expect(giroDeLasSeries([fila(1, true), fila(2, true)], 2)).toBe(-1);
    expect(giroDeLasSeries([fila(1)], 1)).toBe(0);
    expect(arcosDeLasSeries([], null, 100)).toEqual([]);
  });
  test('con muchas series, el aire no se come los arcos', () => {
    const muchas = Array.from({ length: 50 }, (_, i) => fila(i + 1));
    for (const a of arcosDeLasSeries(muchas, 1, 90)) expect(a.hasta).toBeGreaterThan(a.desde);
  });
});

describe('el descanso', () => {
  test('dice lo que falta, y cuánto se pasó sin cortar nada', () => {
    expect(relojDelDescanso(0, 90)).toMatchObject({ texto: '1:30', como: 'falta', prendidas: MARCAS_DEL_DESCANSO });
    expect(relojDelDescanso(6_400, 90)).toMatchObject({ texto: '1:24', prendidas: 56, paraLeer: 'Faltan 1 minuto y 24 segundos de descanso.' });
    expect(relojDelDescanso(90_000, 90)).toMatchObject({ texto: '+0:00', como: 'se-paso', prendidas: 0 });
    expect(relojDelDescanso(102_000, 90)).toMatchObject({ texto: '+0:12', paraLeer: 'Llegaste al descanso recomendado hace 12 segundos.' });
  });
  test('sin recomendado, cuenta lo que lleva', () => {
    expect(relojDelDescanso(65_000, null)).toEqual({ texto: '1:05', como: 'lleva', prendidas: 0, paraLeer: 'Llevás 1 minuto y 5 segundos de descanso.' });
    expect([descansoCorto(45), descansoCorto(90), descansoCorto(180)]).toEqual(['45 s', '1:30', '3:00']);
  });
  test('al reabrir la app, un descanso reciente sigue; uno que quedó de hace rato se pregunta', () => {
    const descanso = (ms: number | null, recomendado: number | null) => sigueCorriendo({ que: 'REST', ms }, { descanso: { recomendado }, serie: false });
    expect([descanso(33_000, 60), descanso(5 * 60_000, 90)]).toEqual([true, true]);
    expect([descanso(12 * 60_000, 60), descanso(12 * 60_000, null), descanso(null, 60)]).toEqual([false, false, false]);
    // Si el reloj no está en pantalla, no hay desde dónde terminarlo: se pregunta.
    expect(sigueCorriendo({ que: 'REST', ms: 33_000 }, { descanso: null, serie: false })).toBe(false);
  });
  test('una serie que se estaba midiendo, lo mismo', () => {
    expect(sigueCorriendo({ que: 'SET', ms: 59_000 }, { descanso: null, serie: true })).toBe(true);
    expect(sigueCorriendo({ que: 'SET', ms: 59_000 }, { descanso: null, serie: false })).toBe(false);
    expect(sigueCorriendo({ que: 'SET', ms: 30 * 60_000 }, { descanso: null, serie: true })).toBe(false);
  });
  test('el tiempo de la sesión va en minutos', () => {
    expect([tiempoDeLaSesion(null), tiempoDeLaSesion(59_000), tiempoDeLaSesion(38 * 60_000), tiempoDeLaSesion(64 * 60_000)]).toEqual([null, '0 min', '38 min', '1 h 04']);
  });
});

describe('en qué momento está', () => {
  const base = { sinIniciar: false, pausada: false, corrige: false, esCardio: false, descansa: false, filas: [fila(1, true), fila(2)], porTiempo: false };
  test('uno solo a la vez, y la pausa le gana al resto', () => {
    expect(momentoDeLaSesion(base)).toBe('serie');
    expect(momentoDeLaSesion({ ...base, porTiempo: true })).toBe('tiempo');
    expect(momentoDeLaSesion({ ...base, filas: [fila(1, true)] })).toBe('completo');
    expect(momentoDeLaSesion({ ...base, descansa: true, filas: [fila(1, true)] })).toBe('descanso');
    expect(momentoDeLaSesion({ ...base, corrige: true, descansa: true })).toBe('corrige');
    expect(momentoDeLaSesion({ ...base, pausada: true, corrige: true, descansa: true })).toBe('pausada');
    expect(momentoDeLaSesion({ ...base, sinIniciar: true, pausada: true })).toBe('sin-iniciar');
  });
  test('se mira la enfocada si falta; si ya está, la que sigue; con todo hecho, la enfocada', () => {
    const filas = [fila(1), fila(2, true), fila(3)];
    expect(filaQueSeMira(filas, 1)?.setIndex).toBe(1);
    expect(filaQueSeMira(filas, 2)?.setIndex).toBe(3);
    expect(filaQueSeMira([fila(1), fila(2, true)], 2)?.setIndex).toBe(1);
    expect(filaQueSeMira([fila(1, true), fila(2, true)], 1)?.setIndex).toBe(1);
    expect(filaQueSeMira([], null)).toBeNull();
  });
});

describe('la sesión entera', () => {
  test('un tramo por serie, y solo una es la que toca', () => {
    const tramos = tramosDeLaSesion([{ prescriptionId: 'a', filas: [fila(1, true), fila(2)] }, { prescriptionId: 'b', filas: [fila(1), fila(2)] }], 'b', 2);
    expect(tramos).toEqual(['hecha', 'falta', 'falta', 'actual']);
  });
  test('el que se mira es el actual aunque esté hecho', () => {
    const r = (prescriptionId: string, registradas: number, sinRegistrar: number[]) => ({ prescriptionId, registradas, sinRegistrar });
    expect(estadoDelEjercicio(r('a', 3, []), 'a')).toBe('actual');
    expect(estadoDelEjercicio(r('a', 3, []), 'b')).toBe('hecho');
    expect(estadoDelEjercicio(r('a', 1, [2, 3]), 'b')).toBe('empezado');
    expect(estadoDelEjercicio(r('a', 0, [1]), 'b')).toBe('falta');
  });
  test('un número largo se achica hasta entrar, y uno corto queda grande', () => {
    expect(letraDelNumero('8', 140)).toBe(68);
    expect(letraDelNumero('127,5', 140)).toBe(68);
    expect(letraDelNumero('127,5', 120)).toBeLessThan(68);
    expect(letraDelNumero('10 a 12', 140)).toBeLessThan(60);
    // Con una carga con decimales al lado, «4 a 6» entra entero: con cualquier texto, lo que ocupa no pasa de su lugar.
    for (const t of ['4 a 6', '10 a 12', '46,25', '127,5', '88']) expect(anchoDelNumero(t, letraDelNumero(t, 137))).toBeLessThanOrEqual(137);
    expect(letraDelNumero('4 a 6', 137)).toBe(60);
    expect(letraDelNumero('1.000 a 1.000', 60)).toBe(26);
  });
});

test('los relojes se leen todos con el mismo largo: «0:07», no «00:07»', () => {
  expect(['00:07', '05:30', '15:00', '1:02:30', '0:57'].map(relojALaVista)).toEqual(['0:07', '5:30', '15:00', '1:02:30', '0:57']);
});

test('el cierre dice cuánto se registró de cada ejercicio, sin contar ceros', () => {
  const r = { registradas: 2, planificadas: 4, sinRegistrar: [5, 6], escritas: [], numeros: new Map([[5, 3], [6, 4]]) };
  expect(cuentaDelCierre(r)).toBe('2 de 4 series registradas. Sin registrar: series 3 y 4');
  expect(cuentaDelCierre({ ...r, registradas: 3, sinRegistrar: [6] })).toBe('3 de 4 series registradas. Sin registrar: serie 4');
  expect(cuentaDelCierre({ registradas: 1, planificadas: 1, sinRegistrar: [], escritas: [] })).toBe('1 de 1 serie registrada');
  expect(cuentaDelCierre({ registradas: 0, planificadas: 3, calentamientos: 1, sinRegistrar: [2, 3, 4], escritas: [] })).toBe('Registraste solo una serie de calentamiento');
  expect(cuentaDelCierre({ registradas: 0, planificadas: 3, sinRegistrar: [1, 2, 3], escritas: [2] })).toBe('Sin registrar · 1 escrita sin marcar');
});

test('el panel: en el teléfono, compacto; en la computadora crece, también en una ventana baja', () => {
  expect(tamanosDelPanel({ ancho: 412, alto: 915 })).toEqual({ nombre: 'seccion', numero: 38, reloj: 64, sinLosMusculos: true });
  expect(tamanosDelPanel({ ancho: 375, alto: 700 })).toEqual({ nombre: 'seccion', numero: 38, reloj: 64, sinLosMusculos: true });
  expect(tamanosDelPanel({ ancho: 1480, alto: 665 })).toEqual({ nombre: 'seccion', numero: 40, reloj: 64, sinLosMusculos: true });
  expect(tamanosDelPanel({ ancho: 1920, alto: 1080 })).toMatchObject({ nombre: 'frase', numero: 64 });
});

test('el aro deja lugar para su marca de arriba, en cualquier ventana', () => {
  for (const [ancho, alto] of [[375, 260], [412, 330], [760, 520], [900, 700], [1300, 940]] as const) {
    const R = radioDelEscenario(ancho, alto);
    // El centro va 3 más abajo del medio (`escenario.tsx`).
    expect(alto / 2 + 3 - R - radioDeLaMarca(R)).toBeGreaterThanOrEqual(0);
    expect(alto / 2 - 3 - R).toBeGreaterThanOrEqual(0);
  }
  // Con el aro chico, el lugar es el de siempre.
  expect(radioDelEscenario(375, 260)).toBe(118);
});
