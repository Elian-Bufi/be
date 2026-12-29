/**
 * La aguja del año de la entrada: persigue al puntero sin saltos, por el camino más corto y sin pasarse.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const { avanzar, falta, llego } = await import(new URL('../src/app/(entrada)/nuevo/entrar/aguja.ts', import.meta.url));

function andar(desde, destino, cuadros, segundos = 1 / 60) {
  const pasos = [{ va: desde, lleva: 0 }];
  for (let i = 0; i < cuadros; i += 1) pasos.push(avanzar(pasos.at(-1), destino, segundos));
  return pasos;
}

test('el camino más corto, también cruzando hoy', () => {
  assert.deepEqual([falta(350, 10), falta(10, 350), falta(0, 90), falta(-10, 350), falta(725, 5)], [20, -20, 90, 0, 0]);
});

test('arranca suave, avanza siempre para el mismo lado, no se pasa y llega', () => {
  const pasos = andar(0, 90, 120);
  const saltos = pasos.slice(1).map((p, i) => p.va - pasos[i].va);
  assert.ok(saltos.every((s) => s >= 0), 'nunca vuelve atrás');
  assert.ok(pasos.every((p) => p.va <= 90 + 1e-9), 'no se pasa');
  assert.ok(saltos[0] < Math.max(...saltos) / 2, 'el primer paso es chico');
  assert.ok(Math.max(...saltos) < 7, 'ningún salto grande');
  assert.ok(llego(pasos.at(-1), 90));
});

test('con media vuelta por delante viaja pareja, y llega', () => {
  const pasos = andar(0, 179, 240);
  const saltos = pasos.slice(1).map((p, i) => p.va - pasos[i].va);
  assert.ok(Math.max(...saltos) < 7, 'ningún salto grande');
  assert.ok(llego(pasos.at(-1), 179));
});

test('va igual de rápido con 30, 60 o 144 cuadros por segundo', () => {
  const alMedioSegundo = [30, 60, 144].map((n) => andar(0, 90, n / 2, 1 / n).at(-1).va);
  for (const v of alMedioSegundo) assert.ok(Math.abs(v - alMedioSegundo[1]) < 1e-6);
});

test('si el puntero cambia de lado, frena antes de volver', () => {
  let p = andar(0, 90, 12).at(-1);
  const antes = p;
  p = avanzar(p, 0, 1 / 60);
  assert.ok(p.va > antes.va - 1, 'sin tirón');
  assert.ok(llego(andar(0, 0, 1).at(-1), 0));
});
