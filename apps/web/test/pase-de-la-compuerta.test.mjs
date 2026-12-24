/**
 * Las compuertas de `/account`, `/pro` y `/nuevo` no se quedan en «Cargando…» al pasar de una parte del sitio a otra
 * (2026-12-24). La compuerta que se va podía recibir la respuesta cuando la que llega ya estaba dibujada: la sesión quedaba
 * anotada, la que llega no preguntaba y nadie la volvía a dibujar. En el navegador se comprobó entregando la respuesta justo
 * en ese instante: cuatro de cinco pasos se quedaban esperando; con el pase que avisa, abren los cinco.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crearPase } from '../src/lib/pase-de-la-compuerta.ts';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8');

test('el pase avisa cuando cambia, una vez por cambio, y deja de avisar a quien se va', () => {
  const pase = crearPase();
  assert.equal(pase.leer(), null);
  const vistos = [];
  const irse = pase.suscribir(() => vistos.push(pase.leer()));
  pase.poner('una');
  pase.poner('una');
  pase.poner('otra');
  pase.poner(null);
  assert.deepEqual(vistos, ['una', 'otra', null], 'poner lo mismo no avisa');
  irse();
  pase.poner('una');
  assert.equal(vistos.length, 3);
  assert.equal(pase.leer(), 'una');
});

test('si alguien se va mientras se avisa, a los demás les llega igual', () => {
  const pase = crearPase();
  const avisados = [];
  const irse = pase.suscribir(() => {
    avisados.push('primero');
    irse();
  });
  pase.suscribir(() => avisados.push('segundo'));
  pase.poner('una');
  pase.poner('otra');
  assert.deepEqual(avisados, ['primero', 'segundo', 'segundo']);
});

test('cada pase es de su compuerta: pasar una no pasa la otra', () => {
  const [a, b] = [crearPase(), crearPase()];
  a.poner('una');
  assert.equal(b.leer(), null);
});

test('las dos compuertas dibujan con el pase, y no con una variable que no avisa', () => {
  for (const [archivo, pase] of [
    ['components/antes-de-seguir.tsx', 'sinPendientes'],
    ['components/segundo-factor-del-profesional.tsx', 'verificada'],
  ]) {
    const compuerta = leer(archivo);
    assert.match(compuerta, new RegExp(`^const ${pase} = crearPase\\(\\);$`, 'm'), archivo);
    assert.match(compuerta, new RegExp(`const yaPaso = usePase\\(${pase}\\);`), archivo);
    assert.match(compuerta, /token === yaPaso \? \{ tipo: 'seguir' \}/, `${archivo}: el paso sale de lo que avisa`);
    const paso = compuerta.slice(compuerta.indexOf('const paso: '));
    assert.doesNotMatch(paso.slice(0, paso.indexOf('\n')), new RegExp(`\\b${pase}\\b`), `${archivo}: al dibujar no se lee el pase a mano`);
  }
});
