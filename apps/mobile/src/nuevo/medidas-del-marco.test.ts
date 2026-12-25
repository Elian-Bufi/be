import { describe, expect, test } from '@jest/globals';
import { altoDeLaVista, crearMedidasDelMarco } from './medidas-del-marco';

describe('el alto que queda para la pantalla', () => {
  test('es la pantalla menos la cabecera y la barra', () => {
    expect(altoDeLaVista({ raiz: 915, cabecera: 64, barra: 84 })).toBe(767);
  });

  test('antes de medir la pantalla o la cabecera, no se sabe', () => {
    expect(altoDeLaVista({ raiz: 0, cabecera: 64, barra: 84 })).toBeNull();
    expect(altoDeLaVista({ raiz: 915, cabecera: 0, barra: 84 })).toBeNull();
  });

  test('sin barra (una pantalla que no la lleva), queda todo lo de abajo de la cabecera', () => {
    expect(altoDeLaVista({ raiz: 915, cabecera: 64, barra: 0 })).toBe(851);
  });

  test('nunca es negativo', () => {
    expect(altoDeLaVista({ raiz: 100, cabecera: 80, barra: 84 })).toBe(0);
  });
});

describe('el almacén de medidas', () => {
  test('guarda cada medida redondeada y avisa a quien escucha', () => {
    const m = crearMedidasDelMarco();
    let avisos = 0;
    m.suscribir(() => {
      avisos += 1;
    });
    m.medirLaRaiz(915.4);
    m.medirLaCabecera(63.6);
    m.medirLaBarra(84);
    expect(m.leer()).toEqual({ raiz: 915, cabecera: 64, barra: 84 });
    expect(avisos).toBe(3);
  });

  test('la misma medida otra vez no avisa ni cambia lo guardado (así React no vuelve a dibujar)', () => {
    const m = crearMedidasDelMarco();
    m.medirLaRaiz(915);
    const antes = m.leer();
    let avisos = 0;
    m.suscribir(() => {
      avisos += 1;
    });
    m.medirLaRaiz(915.2);
    expect(avisos).toBe(0);
    expect(m.leer()).toBe(antes);
  });

  test('la barra que se esconde con el teclado avisa 0, y ese 0 no se guarda', () => {
    const m = crearMedidasDelMarco();
    m.medirLaBarra(84);
    m.medirLaBarra(0);
    expect(m.leer().barra).toBe(84);
  });

  test('quien deja de escuchar no recibe más avisos', () => {
    const m = crearMedidasDelMarco();
    let avisos = 0;
    const dejar = m.suscribir(() => {
      avisos += 1;
    });
    m.medirLaRaiz(800);
    dejar();
    m.medirLaRaiz(900);
    expect(avisos).toBe(1);
  });

  test('una medida que no es un número no se guarda', () => {
    const m = crearMedidasDelMarco();
    m.medirLaRaiz(Number.NaN);
    m.medirLaCabecera(Number.POSITIVE_INFINITY);
    expect(m.leer()).toEqual({ raiz: 0, cabecera: 0, barra: 0 });
  });

  test('una medida negativa vale 0', () => {
    const m = crearMedidasDelMarco();
    m.medirLaRaiz(900);
    m.medirLaRaiz(-5);
    expect(m.leer().raiz).toBe(0);
  });
});
