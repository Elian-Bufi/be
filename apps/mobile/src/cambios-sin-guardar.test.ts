/**
 * Qué pregunta la pestaña al recargar, y qué pregunta la app al salir de la pantalla, con lo que declaran las pantallas
 * (`useCambiosSinGuardar` y `useSePierdeAlRecargar`) y lo que hay en los almacenes (`lo-que-se-pierde-al-recargar.ts`).
 *
 * Los hooks, el registro, los almacenes y React son los de verdad. No hace falta un navegador: estos componentes no
 * dibujan nada, y alcanza con lo poco que `react-dom` toca al montarlos.
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, createElement, Fragment, type ReactNode } from 'react';
import { createRoot, type Container } from 'react-dom/client';
import { ProveedorDeCambios, useCambiosSinGuardar, useSePierdeAlRecargar } from './cambios-sin-guardar';
import { entrenamientoLocal } from './entrenamiento-en-curso';
import { BORRADOR_VACIO } from './formulario-v2';
import { borradoresDeFormularios } from './formularios-en-el-telefono';
import { LoQueSePierdeAlRecargar } from './lo-que-se-pierde-al-recargar';
import { crearRegistroDeCambios, salirConCuidado } from './registro-de-cambios';

// ─── Lo que se reemplaza ────────────────────────────────────────────────────────────────────────

jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));

/** Metro elige `aviso-al-cerrar.web.ts` o `aviso-al-cerrar.ts` según la plataforma; acá la elige cada prueba. */
let mockEnLaWeb = true;
jest.mock('./aviso-al-cerrar', () => ({
  avisarAlCerrarLaPestana: (hayAlgo: () => boolean) =>
    jest.requireActual<typeof import('./aviso-al-cerrar')>(mockEnLaWeb ? './aviso-al-cerrar.web' : './aviso-al-cerrar').avisarAlCerrarLaPestana(hayAlgo),
}));

/** Un AsyncStorage en memoria, sin cifrar; lo escrito con demora no se escribe solo. */
function mockTelefono() {
  const datos = new Map<string, string>();
  const plano = { leer: async (k: string) => datos.get(k) ?? null, guardar: async (k: string, v: string) => void datos.set(k, v), borrar: async (k: string) => void datos.delete(k), claves: async () => [...datos.keys()] };
  return { plano, programar: () => () => undefined };
}
jest.mock('./formularios-en-el-telefono', () => {
  const { almacenEnClaro } = jest.requireActual<typeof import('./almacen-de-entrenamiento')>('./almacen-de-entrenamiento');
  const { crearBorradoresDeFormularios } = jest.requireActual<typeof import('./borrador-de-formulario')>('./borrador-de-formulario');
  const { plano, programar } = mockTelefono();
  return { borradoresDeFormularios: crearBorradoresDeFormularios({ almacen: almacenEnClaro(plano), plano, programar }) };
});
jest.mock('./entrenamiento-en-curso', () => {
  const { crearAlmacenDeEntrenamiento } = jest.requireActual<typeof import('./almacen-de-entrenamiento')>('./almacen-de-entrenamiento');
  const { crearReloj } = jest.requireActual<typeof import('./reloj-de-sesion')>('./reloj-de-sesion');
  const { plano, programar } = mockTelefono();
  const sinRed = async () => ({ ok: false as const, tipo: 'RED' as const });
  const api = { consultarBorradorDeEjecucion: sinRed, guardarBorradorDeEjecucion: sinRed, registrarEventosDeTiempo: sinRed, tiemposDelBorrador: sinRed };
  return { entrenamientoLocal: crearAlmacenDeEntrenamiento({ almacen: plano, api, reloj: crearReloj({ ancla: 'prueba', monotonico: () => 0, civil: () => 0 }), nuevoId: (p) => `${p}-1`, programar }) };
});

// ─── La pestaña y las pantallas ─────────────────────────────────────────────────────────────────

type Oyente = (evento: { preventDefault(): void; returnValue: unknown }) => void;
const nada = () => undefined;
const documento = { nodeType: 9, addEventListener: nada, defaultView: undefined as unknown };

/** Una pestaña de mentira: guarda cada oyente con su tipo, y recargar les avisa solo a los de `beforeunload`, como el navegador. */
function pestanaDePrueba() {
  let oyentes: { readonly tipo: string; readonly f: Oyente }[] = [];
  return {
    // Lo que mira `react-dom` de la ventana.
    document: documento,
    HTMLIFrameElement: class {},
    addEventListener: (tipo: string, f: Oyente) => void oyentes.push({ tipo, f }),
    removeEventListener: (tipo: string, f: Oyente) => void (oyentes = oyentes.filter((o) => o.tipo !== tipo || o.f !== f)),
    escuchando: () => oyentes.length,
    recargar(): 'pregunta' | 'recarga' {
      const evento = { frenado: false, returnValue: undefined as unknown, preventDefault: () => void (evento.frenado = true) };
      for (const o of oyentes) if (o.tipo === 'beforeunload') o.f(evento);
      return evento.frenado ? 'pregunta' : 'recarga';
    },
  };
}

const global = globalThis as { window?: unknown; IS_REACT_ACT_ENVIRONMENT?: boolean };
let pestana: ReturnType<typeof pestanaDePrueba>;
let registro: ReturnType<typeof crearRegistroDeCambios>;
let abiertas: { cerrar(): void }[] = [];
beforeEach(() => {
  mockEnLaWeb = true;
  pestana = pestanaDePrueba();
  registro = crearRegistroDeCambios();
  global.window = pestana;
  documento.defaultView = pestana;
  global.IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => {
  for (const app of abiertas) app.cerrar();
  abiertas = [];
  delete global.window;
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

/** Monta de verdad lo que se le pase, dentro del registro, como la raíz de la app. `dibujar` otra vez actualiza lo montado. */
function abrirLaApp() {
  const raiz = createRoot({ nodeType: 1, tagName: 'DIV', addEventListener: nada, ownerDocument: documento } as unknown as Container);
  const app = {
    dibujar: (...pantallas: ReactNode[]) => act(() => raiz.render(createElement(ProveedorDeCambios, { registro, children: createElement(Fragment, null, ...pantallas) }))),
    dibujarSinRegistro: (pantalla: ReactNode) => act(() => raiz.render(pantalla)),
    cerrar: () => act(() => raiz.unmount()),
  };
  abiertas.push(app);
  return app;
}

function Pantalla({ que }: { que: string | null }) {
  useCambiosSinGuardar(que);
  return null;
}
/** Una pantalla que declara lo que se pierde al salir de ella. */
const pantalla = (que: string | null, key?: string) => createElement(Pantalla, { que, key });

function SoloAlRecargar({ hay }: { hay: boolean }) {
  useSePierdeAlRecargar(hay);
  return null;
}
/** Una que declara solo que recargar perdería algo. */
const soloAlRecargar = (hay: boolean, key?: string) => createElement(SoloAlRecargar, { hay, key });

const SALE = '(sale sin preguntar)';
/** Tocar «Volver» o la barra: lo que la pregunta de la app dice que se pierde, o que sale sin preguntar. */
function salir(): string {
  let dice = SALE;
  salirConCuidado(registro, nada, (que) => void (dice = que));
  return dice;
}

// ─── Las pruebas ────────────────────────────────────────────────────────────────────────────────

describe('useCambiosSinGuardar · lo que se pierde al salir de la pantalla', () => {
  it('sin nada escrito no escucha; al escribir, recargar pregunta; al guardar deja de escuchar', () => {
    const app = abrirLaApp();
    app.dibujar(pantalla(null));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);

    app.dibujar(pantalla('el registro de «Almuerzo»'));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([1, 'pregunta', 'el registro de «Almuerzo»']);

    app.dibujar(pantalla(null)); // guardó
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);
  });

  it('seguir escribiendo no apila oyentes, y al desmontarse la pantalla deja de escuchar', () => {
    const app = abrirLaApp();
    app.dibujar(pantalla('el registro de «Almuerzo»'));
    app.dibujar(pantalla('el registro de «Cena»'));
    app.dibujar(pantalla('el registro de «Cena» y su foto'));
    expect([pestana.escuchando(), pestana.recargar()]).toEqual([1, 'pregunta']);

    app.cerrar();
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);
  });

  it('con dos pantallas que declaran a la vez, guardar o cerrar una sigue preguntando por la otra', () => {
    const app = abrirLaApp();
    app.dibujar(pantalla('la serie', 'a'), pantalla('el motivo', 'b'));
    expect(pestana.recargar()).toBe('pregunta');

    app.dibujar(pantalla(null, 'a'), pantalla('el motivo', 'b')); // guardó la primera
    expect([pestana.recargar(), salir()]).toEqual(['pregunta', 'el motivo']);

    app.dibujar(pantalla('la serie', 'a'), pantalla(null, 'b')); // al revés
    expect([pestana.recargar(), salir()]).toEqual(['pregunta', 'la serie']);

    app.dibujar(pantalla('la serie', 'a'), pantalla('el motivo', 'b'));
    app.dibujar(pantalla('la serie', 'a')); // la segunda se cerró
    expect([pestana.recargar(), salir()]).toEqual(['pregunta', 'la serie']);

    app.dibujar(pantalla(null, 'a'));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);
  });

  it('en el teléfono no escucha nada, y salir de la pantalla pregunta igual', () => {
    mockEnLaWeb = false;
    abrirLaApp().dibujar(pantalla('el registro de «Almuerzo»'));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', 'el registro de «Almuerzo»']);
  });

  it('fuera del registro no escucha nada', () => {
    abrirLaApp().dibujarSinRegistro(pantalla('algo'));
    expect(pestana.escuchando()).toBe(0);
  });
});

describe('useSePierdeAlRecargar · lo que se pierde al recargar y no al salir', () => {
  it('recargar pregunta mientras haya algo, y salir de la pantalla no pregunta por eso', () => {
    const app = abrirLaApp();
    app.dibujar(soloAlRecargar(false));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);

    app.dibujar(soloAlRecargar(true));
    app.dibujar(soloAlRecargar(true)); // sigue escribiendo
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([1, 'pregunta', SALE]);

    app.dibujar(soloAlRecargar(false));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);
  });

  it('no tapa lo que declara otra pantalla, y al desmontarse deja de escuchar', () => {
    const app = abrirLaApp();
    app.dibujar(pantalla('el motivo', 'a'), soloAlRecargar(true, 'b'));
    expect([pestana.recargar(), salir()]).toEqual(['pregunta', 'el motivo']);

    app.dibujar(pantalla('el motivo', 'a'));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([1, 'pregunta', 'el motivo']);

    app.dibujar(pantalla(null, 'a'), soloAlRecargar(true, 'b'));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([1, 'pregunta', SALE]);

    app.cerrar();
    expect([pestana.escuchando(), pestana.recargar()]).toEqual([0, 'recarga']);
  });

  it('en el teléfono no hace nada', () => {
    mockEnLaWeb = false;
    abrirLaApp().dibujar(soloAlRecargar(true));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([0, 'recarga', SALE]);
  });
});

describe('LoQueSePierdeAlRecargar · lo «guardado en el teléfono», que en la web no sobrevive a recargar', () => {
  const enLaRaiz = () => createElement(LoQueSePierdeAlRecargar);
  const formulario = (formRequestId: string) => ({ version: 1 as const, identidadId: 'cuenta-a', formRequestId, templateVersionId: 'v1', base: { tipo: 'responder' as const }, borrador: BORRADOR_VACIO, motivo: '' });

  it('un formulario escrito: recargar pregunta desde cualquier pantalla hasta que se envía, y salir no pregunta', async () => {
    const app = abrirLaApp();
    app.dibujar(enLaRaiz());
    expect([pestana.escuchando(), pestana.recargar()]).toEqual([0, 'recarga']);

    act(() => borradoresDeFormularios.escribir(formulario('habitos')));
    act(() => borradoresDeFormularios.escribir(formulario('habitos'))); // otra tecla
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([1, 'pregunta', SALE]);

    act(() => borradoresDeFormularios.escribir(formulario('objetivos')));
    await act(() => borradoresDeFormularios.borrar('cuenta-a', 'habitos')); // lo envió: queda el otro
    expect(pestana.recargar()).toBe('pregunta');

    await act(() => borradoresDeFormularios.borrar('cuenta-a', 'objetivos'));
    expect([pestana.escuchando(), pestana.recargar()]).toEqual([0, 'recarga']);
  });

  it('el entrenamiento: recargar pregunta mientras haya algo que la API todavía no tiene, y salir no pregunta', async () => {
    const app = abrirLaApp();
    app.dibujar(enLaRaiz());
    await act(async () => {
      await entrenamientoLocal.abrirCuenta('cuenta-a', 'token-a');
      entrenamientoLocal.preparar({ draftId: 'borrador-1', occurrenceId: 'occ-1', fecha: '2026-12-23', modo: 'en-vivo', etiqueta: 'Piernas A', sesion: null });
    });
    expect([pestana.escuchando(), pestana.recargar()]).toEqual([0, 'recarga']);

    act(() => entrenamientoLocal.escribirEnFila('borrador-1', 'rx-a:1', { carga: '40', repeticiones: '', rir: '', tiempo: '', unidad: 'kg' }));
    expect([pestana.escuchando(), pestana.recargar(), salir()]).toEqual([1, 'pregunta', SALE]);

    act(() => entrenamientoLocal.escribirEnFila('borrador-1', 'rx-a:1', null)); // lo borró
    expect([pestana.escuchando(), pestana.recargar()]).toEqual([0, 'recarga']);
  });
});
