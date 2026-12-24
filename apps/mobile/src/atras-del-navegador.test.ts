/**
 * El «atrás» del navegador en la app web (atras-del-navegador.web.ts), con una ventana de mentira: vuelve de pantalla,
 * cierra la hoja o la pregunta abierta, y solo sale de la app cuando no queda adónde ir.
 */
import { afterEach, describe, expect, it, jest } from '@jest/globals';

type Escucha = () => void;
type Modulo = { escucharAtrasDelNavegador(atras: () => boolean): () => void };
declare const require: (modulo: string) => Modulo;

/** El navegador, lo justo: el historial, `popstate` y el `Modal` de arriba, que se cierra con Escape. */
function navegadorDeMentira() {
  const escuchas = new Set<Escucha>();
  const estado = { modal: false, seCierra: true, entradas: 0, afuera: 0, teclas: [] as string[] };
  const ventana = {
    history: {
      pushState: () => {
        estado.entradas += 1;
      },
      back: () => {
        estado.afuera += 1;
      },
    },
    document: {
      querySelector: (s: string) => (s === '[role="dialog"][aria-modal="true"]' && estado.modal ? {} : null),
      dispatchEvent: (e: { tipo: string; key: string }) => {
        estado.teclas.push(`${e.tipo} ${e.key}`);
        if (e.tipo === 'keyup' && e.key === 'Escape' && estado.seCierra) estado.modal = false;
        return true;
      },
    },
    KeyboardEvent: class {
      readonly key: string;
      constructor(
        readonly tipo: string,
        datos: { readonly key: string },
      ) {
        this.key = datos.key;
      }
    },
    addEventListener: (_: string, f: Escucha) => void escuchas.add(f),
    removeEventListener: (_: string, f: Escucha) => void escuchas.delete(f),
  };
  return { ventana, estado, atras: () => [...escuchas].forEach((f) => f()) };
}

function conNavegador(alVolver: () => boolean) {
  const n = navegadorDeMentira();
  (globalThis as { window?: unknown }).window = n.ventana;
  let dejar: () => void = () => undefined;
  // La entrada de más es una por página: cada prueba carga el módulo de cero.
  jest.isolateModules(() => {
    dejar = require('./atras-del-navegador.web').escucharAtrasDelNavegador(alVolver);
  });
  return { ...n, dejar };
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe('«atrás» del navegador en la app web', () => {
  it('si hay adónde volver, vuelve y se queda en la app', () => {
    const alVolver = jest.fn(() => true);
    const { estado, atras } = conNavegador(alVolver);
    expect(estado.entradas).toBe(1);
    atras();
    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(estado).toMatchObject({ entradas: 2, afuera: 0, teclas: [] });
  });

  it('sin adónde volver, decide el navegador', () => {
    const { estado, atras } = conNavegador(() => false);
    atras();
    expect(estado).toMatchObject({ entradas: 1, afuera: 1 });
  });

  it('con una ventana abierta, la cierra y no cambia de pantalla ni sale de la app', () => {
    const alVolver = jest.fn(() => false);
    const { estado, atras } = conNavegador(alVolver);
    estado.modal = true;
    atras();
    expect(estado).toMatchObject({ modal: false, afuera: 0, entradas: 2, teclas: ['keyup Escape'] });
    expect(alVolver).not.toHaveBeenCalled();
    // Ya cerrada, el siguiente «atrás» es el de siempre.
    atras();
    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(estado.afuera).toBe(1);
  });

  it('si la ventana no se puede cerrar todavía (está enviando), «atrás» no hace nada más', () => {
    const alVolver = jest.fn(() => true);
    const { estado, atras } = conNavegador(alVolver);
    estado.modal = true;
    estado.seCierra = false;
    atras();
    expect(alVolver).not.toHaveBeenCalled();
    expect(estado).toMatchObject({ modal: true, afuera: 0, entradas: 2 });
  });

  it('al dejar de escuchar, no hace nada', () => {
    const alVolver = jest.fn(() => true);
    const { atras, dejar } = conNavegador(alVolver);
    dejar();
    atras();
    expect(alVolver).not.toHaveBeenCalled();
  });
});
