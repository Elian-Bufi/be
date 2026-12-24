/**
 * Recargar o cerrar la pestaña con algo escrito sin guardar (app web, DL-117). Con qué lo prende y lo apaga cada pantalla:
 * `cambios-sin-guardar.test.ts`.
 */
import { afterEach, describe, expect, it } from '@jest/globals';
import { avisarAlCerrarLaPestana as enElTelefono } from './aviso-al-cerrar';
import { avisarAlCerrarLaPestana } from './aviso-al-cerrar.web';
import { crearRegistroDeCambios } from './registro-de-cambios';

type Oyente = (evento: { preventDefault(): void; returnValue: unknown }) => void;

/**
 * Una ventana de mentira: guarda cada oyente con su tipo de evento. Al cerrar les avisa solo a los de `beforeunload`, el
 * único con el que el navegador deja frenar, y cuenta si el cierre se frenó.
 */
function ventanaDePrueba() {
  let oyentes: { readonly tipo: string; readonly f: Oyente }[] = [];
  return {
    /** Los tipos de evento que se escuchan, uno por oyente. */
    escucha: () => oyentes.map((o) => o.tipo),
    addEventListener: (tipo: string, f: Oyente) => void oyentes.push({ tipo, f }),
    removeEventListener: (tipo: string, f: Oyente) => void (oyentes = oyentes.filter((o) => o.tipo !== tipo || o.f !== f)),
    cerrar() {
      const evento = { frenado: false, returnValue: undefined as unknown, preventDefault: () => void (evento.frenado = true) };
      for (const o of oyentes) if (o.tipo === 'beforeunload') o.f(evento);
      return evento;
    },
  };
}

const global = globalThis as { window?: unknown };
afterEach(() => {
  delete global.window;
});

describe('recargar o cerrar la pestaña', () => {
  it('pregunta solo si hay algo escrito sin guardar, y lo mira recién al cerrar', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana;
    const registro = crearRegistroDeCambios();
    avisarAlCerrarLaPestana(() => registro.pendiente() !== null);

    expect(ventana.cerrar()).toMatchObject({ frenado: false, returnValue: undefined });
    registro.declarar('comida', 'el registro de «Almuerzo»');
    expect(ventana.cerrar()).toMatchObject({ frenado: true, returnValue: true });
    registro.declarar('comida', null);
    expect(ventana.cerrar()).toMatchObject({ frenado: false, returnValue: undefined });
  });

  it('escucha `beforeunload`, y deja de escuchar cuando se lo piden', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana;
    const dejar = avisarAlCerrarLaPestana(() => true);
    expect(ventana.escucha()).toEqual(['beforeunload']);
    dejar();
    expect(ventana.escucha()).toEqual([]);
    expect(ventana.cerrar().frenado).toBe(false);
  });

  it('sin navegador no hace nada: ni en el teléfono ni al generar la página', () => {
    expect(() => avisarAlCerrarLaPestana(() => true)()).not.toThrow();
    const ventana = ventanaDePrueba();
    global.window = ventana; // aunque hubiera ventana, la versión del teléfono no escucha
    enElTelefono(() => true);
    expect(ventana.escucha()).toEqual([]);
    expect(ventana.cerrar().frenado).toBe(false);
  });
});
