import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAMPOS_CRITICOS_POR_PLANTILLA } from './evaluacion-inicial';
import { camposEnOrden } from './formularios-v2';
import { PLANTILLA_ENTRENAMIENTO_V4, PLANTILLA_HABITOS_V2, PLANTILLA_NUTRICION_INICIO_V3 } from './plantillas-de-inicio';
import { COPY_PRIMER_PEDIDO, cuentaDelPedido, parteMarcada, parteSugerida, pedidoQueYaEmpezo, preguntasDeLaParte, PREGUNTAS_PARA_AFINAR, sePideEnDosPartes } from './primer-pedido';

const { clave, sections } = PLANTILLA_NUTRICION_INICIO_V3;
const empezar = preguntasDeLaParte(clave, sections, 'EMPEZAR');
const afinar = preguntasDeLaParte(clave, sections, 'AFINAR');
const todas = preguntasDeLaParte(clave, sections, 'TODAS');

test('DL-260 · «Para empezar» trae 18 preguntas fijas y «Para afinar» 17; juntas son el formulario entero, sin repetir', () => {
  assert.deepEqual(cuentaDelPedido(sections, empezar), { fijas: 18, segunResponda: 5 });
  assert.deepEqual(cuentaDelPedido(sections, afinar), { fijas: 17, segunResponda: 9 });
  assert.deepEqual([...empezar, ...afinar].sort(), [...todas].sort());
  assert.equal(new Set([...empezar, ...afinar]).size, todas.length);
});

test('DL-260 · todo lo crítico va en «Para empezar»; el embarazo sigue sin venir pedido en ninguna', () => {
  for (const c of CAMPOS_CRITICOS_POR_PLANTILLA[clave] ?? []) {
    if (c === 'nut_embarazo') assert.ok(!todas.includes(c));
    else assert.ok(empezar.includes(c), c);
  }
});

test('DL-260 · una condicional va siempre con la pregunta que la abre, y cada código existe', () => {
  const campos = camposEnOrden(sections);
  for (const c of campos.filter((x) => x.showIf !== null)) for (const parte of [empezar, afinar]) assert.equal(parte.includes(c.fieldCode), parte.includes(c.showIf!.fieldCode), c.fieldCode);
  const codigos = new Set(campos.map((c) => c.fieldCode));
  for (const c of PREGUNTAS_PARA_AFINAR[clave] ?? []) assert.ok(codigos.has(c), c);
});

test('DL-260 · los otros formularios se piden enteros, como siempre', () => {
  for (const p of [PLANTILLA_ENTRENAMIENTO_V4, PLANTILLA_HABITOS_V2]) {
    assert.equal(sePideEnDosPartes(p.clave), false);
    assert.equal(parteSugerida(p.clave, p.sections, []), 'TODAS');
  }
});

test('DL-260 · qué viene elegido: primero lo de empezar, después lo de afinar, y otra vez lo de empezar', () => {
  const pedido = (requestedFieldCodes: readonly string[], createdAt: string) => ({ requestedFieldCodes, createdAt });
  assert.equal(parteSugerida(clave, sections, []), 'EMPEZAR');
  // Un pedido suelto de dos preguntas no cuenta como haber empezado.
  assert.equal(parteSugerida(clave, sections, [pedido(['nut_agua', 'nut_mate'], '2026-12-01')]), 'EMPEZAR');
  assert.equal(parteSugerida(clave, sections, [pedido(empezar, '2026-12-01')]), 'AFINAR');
  assert.equal(parteSugerida(clave, sections, [pedido(empezar, '2026-12-01'), pedido(afinar, '2026-12-20')]), 'EMPEZAR');
  // Quien respondió el formulario entero antes de DL-260.
  assert.equal(parteSugerida(clave, sections, [pedido(todas, '2026-11-01')]), 'EMPEZAR');
  assert.equal(pedidoQueYaEmpezo(clave, sections, [pedido(empezar, '2026-11-01'), pedido(todas, '2026-12-01')])?.createdAt, '2026-12-01');
});

test('DL-260 · la parte marcada se reconoce, y deja de serlo al cambiar una pregunta', () => {
  assert.equal(parteMarcada(clave, sections, empezar), 'EMPEZAR');
  assert.equal(parteMarcada(clave, sections, [...afinar].reverse()), 'AFINAR');
  assert.equal(parteMarcada(clave, sections, todas), 'TODAS');
  assert.equal(parteMarcada(clave, sections, empezar.slice(1)), null);
  assert.equal(parteMarcada(clave, sections, [...empezar, 'nut_embarazo']), null);
});

test('DL-260 · la cuenta en palabras', () => {
  assert.equal(COPY_PRIMER_PEDIDO.cuenta(18, 5), '18 preguntas, y hasta 5 más según lo que responda');
  assert.equal(COPY_PRIMER_PEDIDO.cuenta(1, 0), '1 pregunta');
});
