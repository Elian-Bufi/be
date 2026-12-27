import { describe, expect, test } from '@jest/globals';
import { momentoDeLaApp } from './momento-de-la-app';

describe('en qué momento está la app', () => {
  const nada = { conSesion: false, recuperando: false, preguntando: false };
  test('con la sesión abierta y nada pendiente, es la app', () => {
    expect(momentoDeLaApp({ ...nada, conSesion: true })).toBe('app');
  });
  test('sin sesión y sin nada en curso, la persona está entrando', () => {
    expect(momentoDeLaApp(nada)).toBe('acceso');
  });
  test('mientras comprueba o pregunta, espera: no muestra lo que después no va a estar', () => {
    expect(momentoDeLaApp({ ...nada, recuperando: true })).toBe('espera');
    expect(momentoDeLaApp({ ...nada, preguntando: true })).toBe('espera');
  });
});
