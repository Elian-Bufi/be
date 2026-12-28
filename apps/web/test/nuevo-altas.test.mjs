/**
 * Lo que se registra de una persona y no se puede borrar: un corte de red no puede dejar dos (`app/nuevo/datos/altas.ts` sobre
 * `una-vez.ts`), y dos evaluaciones del mismo día se distinguen (`personas/ficha/revisiones/tiempo.ts`).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import './nuevo-entrenamiento-muestra.mjs';

const { altasSinRepetir, mandarEsaAlta } = await import('../src/app/nuevo/datos/una-vez.ts');
const { lasEvaluacionesPorSuDia } = await import('../src/app/nuevo/personas/ficha/revisiones/tiempo.ts');

const deUnaPersona = () => {
  let n = 0;
  return altasSinRepetir(() => `clave-${++n}`, (a, b) => a.que === b.que);
};
const nunca = () => false;

test('si se corta y se cambia algo, primero se confirma lo que había quedado en duda', () => {
  const altas = deUnaPersona();
  const ventana = {};
  const primera = altas.paraMandar({ que: 'A', cuerpo: { hora: 1 } }, ventana, nunca);
  altas.registrar(primera, false);
  const reintento = altas.paraMandar({ que: 'A y algo más', cuerpo: { hora: 2 } }, ventana, nunca);
  assert.deepEqual([reintento.lo, reintento.clave], [primera.lo, primera.clave], 'lo mismo y con la misma clave: la API no lo hace dos veces');
  altas.registrar(reintento, true);
  assert.equal(altas.paraMandar({ que: 'A y algo más', cuerpo: { hora: 3 } }, ventana, nunca).lo.que, 'A y algo más', 'guardar de nuevo ya es a sabiendas');
});

test('cerrar la ventana y escribir lo mismo tampoco lo registra otra vez; escribir otra cosa, sí', () => {
  const altas = deUnaPersona();
  const primera = altas.paraMandar({ que: 'A', cuerpo: { hora: 1 } }, {}, nunca);
  altas.registrar(primera, false);
  assert.equal(altas.paraMandar({ que: 'A', cuerpo: { hora: 9 } }, {}, nunca).clave, primera.clave);
  assert.notEqual(altas.paraMandar({ que: 'B', cuerpo: { hora: 9 } }, {}, nunca).clave, primera.clave);
});

test('después de un corte, un servicio caído no aclara nada: el reintento va con la misma clave', async () => {
  const altas = deUnaPersona();
  const ventana = {};
  const claves = [];
  const manda = (...respuestas) => {
    const alta = altas.paraMandar({ que: 'A', cuerpo: {} }, ventana, nunca);
    return mandarEsaAlta(altas, alta, { mandar: async (a) => (claves.push(a.clave), respuestas.shift()), esIncierto: (r) => r === 'corte', noAclara: (r) => r === 503 || r === 429 }, async () => {});
  };
  assert.deepEqual(await manda('corte', 503), { r: 503, enDuda: true });
  assert.deepEqual(await manda(429), { r: 429, enDuda: true }, 'la duda sigue aunque el reintento tampoco la aclare');
  assert.deepEqual(await manda(201), { r: 201, enDuda: false });
  assert.deepEqual(claves, ['clave-1', 'clave-1', 'clave-1', 'clave-1']);
  assert.deepEqual(await manda(503), { r: 503, enDuda: false }, 'sin un corte antes, un servicio caído es un no');
  assert.equal(claves.at(-1), 'clave-2');
});

test('ninguna alta decide sola que ya se sabe si quedó', () => {
  const carpeta = new URL('../src/app/nuevo/datos/', import.meta.url);
  for (const f of readdirSync(carpeta).filter((x) => x.endsWith('.ts') && x !== 'una-vez.ts')) assert.doesNotMatch(readFileSync(new URL(f, carpeta), 'utf8'), /altas\.registrar\(/, f);
});

test('dos evaluaciones del mismo día llevan la hora; las otras, no', () => {
  const una = (id, instante) => ({ id, instante, dia: instante.slice(0, 10) });
  const [a, b, c] = lasEvaluacionesPorSuDia([una('a', '2026-12-26T17:05:00.000Z'), una('b', '2026-12-26T21:40:00.000Z'), una('c', '2026-12-10T15:00:00.000Z')], '2026-12-27', 'America/Argentina/Buenos_Aires');
  assert.match(a.dice, /, 14:05$/);
  assert.match(b.dice, /, 18:40$/);
  assert.doesNotMatch(c.dice, /:/);
});
