/**
 * Sin fecha para la próxima revisión, la web nueva dice lo que pasa en la web nueva:
 *  1. con un primer plan, queda en «Tu semana» (la cola la trae como «sin acordar» desde que se activa); «Te toca a vos» era de la de siempre;
 *  2. el aviso de que falta elegir nombra la opción como se llama ahí: «Sin fecha».
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const leer = (f) => readFileSync(new URL(`../src/app/nuevo/${f}`, import.meta.url), 'utf8');

test('las dos mesas: un primer plan sin fecha queda en «Tu semana»', () => {
  for (const f of ['mesa/comidas/activar.tsx', 'mesa/entrenamiento/ventanas/activar.tsx']) {
    const t = leer(f);
    assert.match(t, /Sin fecha, queda en «Tu semana» hasta que acuerdes una revisión\./, f);
    // Con un plan vigente puede no haber ninguna acordada: no se la da por hecha.
    assert.match(t, /Si ya había una revisión acordada, no cambia\./, f);
    assert.doesNotMatch(t, /efectoSinFecha/, `${f}: esos textos son de la versión de siempre`);
  }
  assert.match(leer('semana/lectura.ts'), /PARA_EMPEZAR[^;]*'sin-acordar'/, '«Tu semana» la sigue mostrando');
});

test('la revisión: el aviso nombra la opción como se llama ahí', () => {
  const t = leer('personas/ficha/revisiones/mesa/lo-que-decidis.tsx');
  assert.match(t, /texto: 'Sin fecha', eleccion/);
  assert.match(t, /falta === COPY_CUANDO\.falta \? 'Elegí cuándo la revisás, o «Sin fecha»\.'/);
});
