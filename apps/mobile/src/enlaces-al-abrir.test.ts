/**
 * Los enlaces que abren la app: sin sesión quedan pendientes y se abren al aparecer la sesión (también `/abrir/nutricion` y
 * `/abrir/entrenamiento` en el arranque en frío con sesión guardada), y el enlace que abrió la app se atiende una sola vez
 * por proceso, aunque Android recree la actividad.
 */
import { beforeEach, describe, expect, test } from '@jest/globals';
import { crearPedidoPendiente, enlaceInicialSinAtender, olvidarElEnlaceInicial, pedidoDelEnlace, rutaDelPedido } from './enlaces-al-abrir';

// El jest de la APK compila sin los tipos de Node: lo poco que usa la lectura del código se declara acá.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const TOKEN = 'A'.repeat(43);

describe('los enlaces que abren la app', () => {
  beforeEach(() => olvidarElEnlaceInicial());

  test('arranque en frío con la sesión guardada: /abrir/nutricion y /abrir/entrenamiento esperan la sesión y no se pierden', () => {
    for (const [url, ruta] of [
      ['https://be.example/abrir/nutricion', { nombre: 'hoy' }],
      ['be://abrir/entrenamiento', { nombre: 'entrenamiento' }],
      ['https://be.example/abrir', { nombre: 'inicio' }],
    ] as const) {
      const pendiente = crearPedidoPendiente();
      // El enlace llega mientras la credencial guardada se verifica: todavía no hay sesión.
      expect(pendiente.recibir(url, false)).toBeNull();
      // Aparece la sesión: va al área, una sola vez.
      expect(pendiente.alIniciarSesion()).toEqual(ruta);
      expect(pendiente.alIniciarSesion()).toBeNull();
    }
  });

  test('con sesión va ya; la invitación espera igual que antes; si llegan dos, vale el último; lo ajeno no hace nada', () => {
    const pendiente = crearPedidoPendiente();
    expect(pendiente.recibir('https://be.example/abrir/nutricion', true)).toEqual({ nombre: 'hoy' });
    expect(pendiente.alIniciarSesion()).toBeNull();
    expect(pendiente.recibir(`be://invitacion?t=${TOKEN}`, false)).toBeNull();
    expect(pendiente.alIniciarSesion()).toEqual({ nombre: 'invitacion', secreto: { token: TOKEN } });
    pendiente.recibir(`be://invitacion?t=${TOKEN}`, false);
    pendiente.recibir('be://abrir/entrenamiento', false);
    expect(pendiente.alIniciarSesion()).toEqual({ nombre: 'entrenamiento' });
    expect(pendiente.recibir('https://otro.example/algo', false)).toBeNull();
    expect(pendiente.alIniciarSesion()).toBeNull();
    expect(pedidoDelEnlace(null)).toBeNull();
    expect(rutaDelPedido({ tipo: 'destino', destino: 'inicio' })).toEqual({ nombre: 'inicio' });
  });

  test('el enlace inicial, una sola vez por proceso: si la actividad se recrea, getInitialURL no vuelve a navegar', () => {
    expect(enlaceInicialSinAtender('https://be.example/abrir/nutricion')).toBe('https://be.example/abrir/nutricion');
    // La app se vuelve a montar (cambió el tamaño de letra) y getInitialURL devuelve el mismo enlace.
    expect(enlaceInicialSinAtender('https://be.example/abrir/nutricion')).toBeNull();
    expect(enlaceInicialSinAtender(null)).toBeNull();
    // Otro enlace con el proceso vivo (Android creó otra actividad): se atiende.
    expect(enlaceInicialSinAtender('https://be.example/abrir/entrenamiento')).toBe('https://be.example/abrir/entrenamiento');
  });

  test('la app usa el pedido pendiente al aparecer la sesión y filtra el enlace inicial', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    expect(app).toContain('const [destinoPendiente] = useState(crearPedidoPendiente);');
    expect(app).toMatch(/const pendiente = destinoPendiente\.alIniciarSesion\(\);\s+if \(pendiente\) ir\(pendiente\);/);
    expect(app).toContain('abrir(enlaceInicialSinAtender(url))');
    expect(app).toContain('destinoPendiente.recibir(url, Boolean(sesionActual.current))');
    expect(app).not.toContain('invitacionPendiente');
  });
});
