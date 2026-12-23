/** Recargar o cerrar la pestaña con algo escrito sin guardar (app web, DL-117). */
import { afterEach, describe, expect, it } from '@jest/globals';
import { avisarAlCerrarLaPestana as enElTelefono } from './aviso-al-cerrar';
import { avisarAlCerrarLaPestana } from './aviso-al-cerrar.web';
import { avisarMientrasHayCambios } from './aviso-mientras-hay-cambios';
import { crearRegistroDeCambios } from './registro-de-cambios';

type Oyente = (evento: { preventDefault(): void; returnValue: unknown }) => void;

/** Una ventana de mentira: guarda los oyentes y cuenta si el cierre se frenó. */
function ventanaDePrueba() {
  const oyentes = new Set<Oyente>();
  return {
    oyentes,
    addEventListener: (_tipo: string, f: Oyente) => void oyentes.add(f),
    removeEventListener: (_tipo: string, f: Oyente) => void oyentes.delete(f),
    cerrar() {
      const evento = { frenado: false, returnValue: undefined as unknown, preventDefault: () => void (evento.frenado = true) };
      for (const f of oyentes) f(evento);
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

  it('deja de escuchar cuando se lo piden', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana;
    const dejar = avisarAlCerrarLaPestana(() => true);
    expect(ventana.oyentes.size).toBe(1);
    dejar();
    expect(ventana.oyentes.size).toBe(0);
    expect(ventana.cerrar().frenado).toBe(false);
  });

  it('sin navegador no hace nada: ni en el teléfono ni al generar la página', () => {
    expect(() => avisarAlCerrarLaPestana(() => true)()).not.toThrow();
    const ventana = ventanaDePrueba();
    global.window = ventana;
    enElTelefono(() => true)();
    expect(ventana.oyentes.size).toBe(0);
  });
});

/**
 * Lo que hace `useCambiosSinGuardar`, paso a paso como lo corre React: el efecto devuelve su limpieza, y React la llama
 * antes de repetirlo (cambió lo declarado) y al desmontar. Aquí se hace a mano, sin renderizar.
 */
function pantalla(registro: ReturnType<typeof crearRegistroDeCambios>, escuchar: typeof avisarAlCerrarLaPestana) {
  let limpieza: (() => void) | undefined;
  return {
    mostrar(que: string | null) {
      limpieza?.();
      registro.declarar('pantalla', que);
      limpieza = avisarMientrasHayCambios(que, registro, escuchar);
    },
    desmontar() {
      limpieza?.();
      limpieza = undefined;
      registro.declarar('pantalla', null);
    },
  };
}

describe('escuchar solo mientras hay cambios', () => {
  it('sin cambios no escucha; con cambios escucha y pregunta; al guardar deja de escuchar', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana;
    const registro = crearRegistroDeCambios();
    const p = pantalla(registro, avisarAlCerrarLaPestana);

    p.mostrar(null);
    expect(ventana.oyentes.size).toBe(0);
    expect(ventana.cerrar().frenado).toBe(false);

    p.mostrar('el registro de «Almuerzo»');
    expect(ventana.oyentes.size).toBe(1);
    expect(ventana.cerrar()).toMatchObject({ frenado: true, returnValue: true });

    p.mostrar(null); // guardó
    expect(ventana.oyentes.size).toBe(0);
    expect(ventana.cerrar().frenado).toBe(false);
  });

  it('seguir escribiendo no apila oyentes, y al desmontar deja de escuchar', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana;
    const registro = crearRegistroDeCambios();
    const p = pantalla(registro, avisarAlCerrarLaPestana);

    p.mostrar('el registro de «Almuerzo»');
    p.mostrar('el registro de «Cena»');
    p.mostrar('el registro de «Cena» y su foto');
    expect(ventana.oyentes.size).toBe(1);

    p.desmontar();
    expect(ventana.oyentes.size).toBe(0);
    expect(ventana.cerrar().frenado).toBe(false);
  });

  it('sin registro (fuera del proveedor) no escucha nada', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana;
    expect(avisarMientrasHayCambios('algo', null, avisarAlCerrarLaPestana)).toBeUndefined();
    expect(ventana.oyentes.size).toBe(0);
  });

  it('en el teléfono, con cambios, no hace nada', () => {
    const ventana = ventanaDePrueba();
    global.window = ventana; // aunque hubiera ventana, la versión del teléfono no escucha
    const registro = crearRegistroDeCambios();
    const p = pantalla(registro, enElTelefono);
    p.mostrar('el registro de «Almuerzo»');
    expect(ventana.oyentes.size).toBe(0);
    expect(ventana.cerrar().frenado).toBe(false);
    p.desmontar();
  });
});