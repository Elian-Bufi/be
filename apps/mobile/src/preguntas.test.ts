/**
 * Las preguntas de la app (preguntas.ts): siempre contestan, y se ven en la APK y en la web.
 * El diálogo del sistema (`Alert`) no existe en la web: react-native-web lo deja vacío. Estas pruebas fallan si vuelve.
 */
import { describe, expect, it, jest } from '@jest/globals';
import { crearPreguntas, type Pregunta } from './preguntas';

// Los tipos de Node no están en la app: lo justo para leer el código (mismo recurso que en toques.test.ts).
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; readdirSync(ruta: string): string[]; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const salir = (que = 'el registro'): Pregunta<boolean> => ({
  titulo: '¿Salir sin guardar?',
  detalle: `Todavía no guardaste ${que}.`,
  cancelar: { texto: 'Seguir acá', valor: false },
  opciones: [{ texto: 'Salir sin guardar', valor: true, tipo: 'peligro' }],
});

describe('las preguntas de la app', () => {
  it('se muestra, y contesta lo que elige la persona', async () => {
    const p = crearPreguntas();
    const alCambiar = jest.fn();
    p.suscribir(alCambiar);
    const respuesta = p.preguntar(salir());
    const abierta = p.abierta();
    expect(abierta?.titulo).toBe('¿Salir sin guardar?');
    expect(alCambiar).toHaveBeenCalledTimes(1);
    p.contestar(abierta!.id, true);
    await expect(respuesta).resolves.toBe(true);
    expect(p.abierta()).toBeNull();
    expect(alCambiar).toHaveBeenCalledTimes(2);
  });

  it('mientras está abierta, es siempre el mismo objeto (useSyncExternalStore lo exige)', () => {
    const p = crearPreguntas();
    p.suscribir(() => undefined);
    void p.preguntar(salir());
    expect(p.abierta()).toBe(p.abierta());
  });

  it('un segundo toque no contesta la pregunta siguiente', async () => {
    const p = crearPreguntas();
    p.suscribir(() => undefined);
    const primera = p.preguntar(salir('la primera'));
    const segunda = p.preguntar(salir('la segunda'));
    const { id } = p.abierta()!;
    p.contestar(id, true);
    p.contestar(id, true);
    await expect(primera).resolves.toBe(true);
    // La segunda sigue abierta: no la contestó el doble toque.
    expect(p.abierta()?.detalle).toContain('la segunda');
    p.contestar(p.abierta()!.id, false);
    await expect(segunda).resolves.toBe(false);
  });

  it('si llega otra con una abierta, espera su turno y no se pierde', async () => {
    const p = crearPreguntas();
    p.suscribir(() => undefined);
    const contestadas: string[] = [];
    void p.preguntar(salir('la primera')).then(() => contestadas.push('primera'));
    const segunda = p.preguntar(salir('la segunda')).then(() => contestadas.push('segunda'));
    expect(p.abierta()?.detalle).toContain('la primera');
    p.contestar(p.abierta()!.id, false);
    expect(p.abierta()?.detalle).toContain('la segunda');
    p.contestar(p.abierta()!.id, false);
    await segunda;
    expect(contestadas).toEqual(['primera', 'segunda']);
  });

  it('la misma pregunta, pedida dos veces por un doble toque, se hace una sola vez', async () => {
    const p = crearPreguntas();
    p.suscribir(() => undefined);
    const primera = p.preguntar(salir());
    // La repetida contesta la salida segura: si contestara lo mismo que la primera, se saldría dos veces.
    await expect(p.preguntar(salir())).resolves.toBe(false);
    p.contestar(p.abierta()!.id, true);
    await expect(primera).resolves.toBe(true);
    expect(p.abierta()).toBeNull();
    // Ya contestada, se puede volver a preguntar.
    void p.preguntar(salir());
    expect(p.abierta()?.titulo).toBe('¿Salir sin guardar?');
  });

  it('sin quien la muestre, contesta la salida segura en lugar de quedar esperando', async () => {
    const p = crearPreguntas();
    await expect(p.preguntar(salir())).resolves.toBe(false);
    expect(p.abierta()).toBeNull();
  });

  it('si la raíz se desmonta con preguntas abiertas, todas contestan la salida segura', async () => {
    const p = crearPreguntas();
    const dejar = p.suscribir(() => undefined);
    const primera = p.preguntar(salir('la primera'));
    const segunda = p.preguntar(salir('la segunda'));
    dejar();
    await expect(Promise.all([primera, segunda])).resolves.toEqual([false, false]);
    expect(p.abierta()).toBeNull();
  });
});

describe('ninguna pregunta depende del diálogo del sistema', () => {
  const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const archivos = [
    join('..', 'App.tsx'),
    ...readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)),
    ...readdirSync(join(__dirname, 'pantallas'))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .map((f) => join('pantallas', f)),
  ];
  const codigo = (f: string) => sinComentarios(readFileSync(join(__dirname, f), 'utf8'));

  it('nadie usa `Alert` de react-native: en la web no hace nada', () => {
    expect(archivos.length).toBeGreaterThan(100);
    const conAlert = archivos.filter((f) => /import\s*\{[^}]*\bAlert\b[^}]*\}\s*from\s*'react-native'/.test(codigo(f)) || /\bAlert\s*\.\s*(alert|prompt)\s*\(/.test(codigo(f)));
    expect(conAlert).toEqual([]);
  });

  it('la raíz las dibuja, una sola vez', () => {
    expect(codigo(join('..', 'App.tsx')).match(/<AnfitrionDePreguntas \/>/g)).toHaveLength(1);
  });
});
