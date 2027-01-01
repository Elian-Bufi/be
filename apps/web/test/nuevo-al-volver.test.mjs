/**
 * Cuándo se vuelve a leer lo que se mira (`app/nuevo/piezas/usar-al-volver.ts`): al volver a la pestaña y, en la ficha, al retomar la
 * computadora después de una pausa. Corre el gancho de verdad, con un React mínimo y el reloj en la mano.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { afterEach, beforeEach, describe, it } from 'node:test';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      const REACT = 'data:text/javascript,' + encodeURIComponent('export const useRef = (v) => ({ current: v }); export const useEffect = (f) => { const sacar = f(); if (sacar) (globalThis.__sacar ??= []).push(sacar); };');
      export async function resolve(s, c, n) {
        if (s === 'react') return { url: REACT, shortCircuit: true };
        try {
          return await n(s, c);
        } catch (e) {
          if (s.startsWith('.') && !s.endsWith('.ts')) return n(s + '.ts', c);
          throw e;
        }
      }`),
);
const { useAlVolver } = await import('../src/app/nuevo/piezas/usar-al-volver.ts');

describe('Al volver, se lee de nuevo', () => {
  let lecturas;
  const reloj = Date.now;
  let ahora;
  const pasan = (segundos) => (ahora += segundos * 1000);
  const pasa = (donde, que) => donde.dispatchEvent(new Event(que));
  beforeEach(() => {
    lecturas = 0;
    ahora = 1_000_000;
    Date.now = () => ahora;
    globalThis.__sacar = [];
    globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    globalThis.window = new EventTarget();
  });
  afterEach(() => {
    Date.now = reloj;
    delete globalThis.document;
    delete globalThis.window;
  });

  it('a la pestaña, después de un rato y no antes', () => {
    useAlVolver(() => (lecturas += 1));
    pasan(5);
    pasa(document, 'visibilitychange');
    assert.equal(lecturas, 0);
    pasan(10);
    pasa(document, 'visibilitychange');
    assert.equal(lecturas, 1);
  });
  it('sin pedirlo, mover el mouse no lee nada', () => {
    useAlVolver(() => (lecturas += 1));
    pasan(300);
    pasa(document, 'pointermove');
    pasa(window, 'focus');
    assert.equal(lecturas, 0);
  });
  it('con la pestaña siempre a la vista, lee una vez al retomar', () => {
    useAlVolver(() => (lecturas += 1), { alRetomar: true });
    pasan(40);
    for (let i = 0; i < 30; i += 1) pasa(document, 'pointermove');
    assert.equal(lecturas, 1);
    pasan(40);
    pasa(document, 'keydown');
    assert.equal(lecturas, 2);
  });
  it('mientras se trabaja sin parar, no', () => {
    useAlVolver(() => (lecturas += 1), { alRetomar: true });
    for (let i = 0; i < 60; i += 1) {
      pasan(5);
      pasa(document, 'pointermove');
    }
    assert.equal(lecturas, 0);
  });
  it('volver a la ventana y mover el mouse es una sola lectura', () => {
    useAlVolver(() => (lecturas += 1), { alRetomar: true });
    pasan(60);
    pasa(window, 'focus');
    pasa(document, 'pointermove');
    assert.equal(lecturas, 1);
  });
  it('con la pestaña tapada no lee, y al irse deja de escuchar', () => {
    useAlVolver(() => (lecturas += 1), { alRetomar: true });
    pasan(60);
    document.visibilityState = 'hidden';
    pasa(document, 'visibilitychange');
    pasa(window, 'focus');
    assert.equal(lecturas, 0);
    document.visibilityState = 'visible';
    for (const sacar of globalThis.__sacar) sacar();
    pasa(document, 'visibilitychange');
    pasa(document, 'pointermove');
    pasa(window, 'focus');
    assert.equal(lecturas, 0);
  });
  it('lo pide la ficha, que avisa y no cambia sola', () => {
    const marco = readFileSync(new URL('../src/app/nuevo/personas/ficha/marco-de-la-ficha.tsx', import.meta.url), 'utf8');
    assert.match(marco, /useAlVolver\(releer, \{ alRetomar: true \}\)/);
    assert.match(marco, /useLoNuevo\(/);
  });
});
