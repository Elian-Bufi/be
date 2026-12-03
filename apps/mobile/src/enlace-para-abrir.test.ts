/**
 * El enlace del recordatorio (`/abrir`, `/abrir/nutricion`, `/abrir/entrenamiento`, con https o `be://`): a qué pantalla va.
 */
import { describe, expect, it } from '@jest/globals';
import { destinoDelEnlaceParaAbrir, esEnlaceParaAbrir, invitacionDelEnlace } from './enlace-de-invitacion';

describe('destinoDelEnlaceParaAbrir', () => {
  it('/abrir/nutricion va a Nutrición y /abrir/entrenamiento, a Entrenamiento', () => {
    expect(destinoDelEnlaceParaAbrir('https://be.example/abrir/nutricion')).toBe('nutricion');
    expect(destinoDelEnlaceParaAbrir('https://be.example/abrir/entrenamiento/')).toBe('entrenamiento');
    expect(destinoDelEnlaceParaAbrir('be://abrir/nutricion')).toBe('nutricion');
    expect(destinoDelEnlaceParaAbrir('be://abrir/entrenamiento?x=1')).toBe('entrenamiento');
  });
  it('/abrir va a Inicio', () => {
    expect(destinoDelEnlaceParaAbrir('https://be.example/abrir')).toBe('inicio');
    expect(destinoDelEnlaceParaAbrir('https://be.example/abrir/')).toBe('inicio');
    expect(destinoDelEnlaceParaAbrir('be://abrir')).toBe('inicio');
    expect(destinoDelEnlaceParaAbrir('be://abrir/')).toBe('inicio');
  });
  it('una subruta desconocida va a Inicio', () => {
    expect(destinoDelEnlaceParaAbrir('https://be.example/abrir/otra')).toBe('inicio');
    expect(destinoDelEnlaceParaAbrir('be://abrir/nutricion/otra')).toBe('inicio');
  });
  it('lo que no es del recordatorio devuelve null', () => {
    expect(destinoDelEnlaceParaAbrir(null)).toBeNull();
    expect(destinoDelEnlaceParaAbrir('https://be.example/abrirmas')).toBeNull();
    expect(destinoDelEnlaceParaAbrir('https://be.example/invitacion#t=x')).toBeNull();
    expect(destinoDelEnlaceParaAbrir('http://be.example/abrir')).toBeNull();
    expect(esEnlaceParaAbrir('be://abrir/nutricion')).toBe(true);
    expect(esEnlaceParaAbrir('be://invitacion?t=x')).toBe(false);
  });
  it('la invitación sigue igual', () => {
    const token = 'A'.repeat(43);
    expect(invitacionDelEnlace(`be://invitacion?t=${token}`)).toEqual({ token });
    expect(invitacionDelEnlace('https://be.example/abrir/nutricion')).toBeNull();
    expect(destinoDelEnlaceParaAbrir(`be://invitacion?t=${token}`)).toBeNull();
  });
});