/** Las dos versiones de la app: cuál se elige, cuál se guarda y cuál se dibuja (`version.ts`). */
import { describe, expect, it } from '@jest/globals';
import { esVersion, NOMBRE_DE_LA_VERSION, versionALaVista, versionDeEntrada, versionGuardada, VERSIONES, VERSION_PREDETERMINADA } from './version';

describe('las dos versiones de la app', () => {
  it('empieza en la de siempre, hasta que Dirección diga lo contrario', () => {
    expect(VERSION_PREDETERMINADA).toBe('nueva');
    expect(versionGuardada(null)).toBe('nueva');
  });

  it('solo el sitio de prueba de la app nueva empieza en la nueva, y ahí también manda lo elegido', () => {
    expect(versionDeEntrada('be-app-nueva.onrender.com')).toBe('nueva');
    for (const otro of [undefined, '', 'localhost', 'be-app-6wm6.onrender.com']) expect(versionDeEntrada(otro)).toBe('nueva');
    expect(versionGuardada(null, 'nueva')).toBe('nueva');
    expect(versionGuardada('tesis', 'nueva')).toBe('tesis');
  });

  it('respeta lo guardado, y un valor que no conoce no rompe nada', () => {
    expect(versionGuardada('nueva')).toBe('nueva');
    expect(versionGuardada('tesis')).toBe('tesis');
    for (const raro of ['', 'Nueva', 'otra', 0, undefined, {}]) {
      expect(esVersion(raro)).toBe(false);
      expect(versionGuardada(raro)).toBe('nueva');
    }
  });

  it('la nueva se dibuja recién con sus letras; la de siempre no las espera', () => {
    expect(versionALaVista('nueva', false)).toBe('tesis');
    expect(versionALaVista('nueva', true)).toBe('nueva');
    expect(versionALaVista('tesis', false)).toBe('tesis');
    expect(versionALaVista('tesis', true)).toBe('tesis');
  });

  it('cada una tiene un nombre para quien usa la app, sin decir «tesis»', () => {
    for (const v of VERSIONES) {
      expect(NOMBRE_DE_LA_VERSION[v].length).toBeGreaterThan(3);
      expect(NOMBRE_DE_LA_VERSION[v]).not.toMatch(/tesis/i);
    }
  });
});
