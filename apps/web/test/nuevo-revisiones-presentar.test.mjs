/**
 * Presentar el tiempo que se mira (`app/nuevo/personas/ficha/revisiones/presentar.ts`): qué láminas lleva y en qué orden, cuál se
 * muestra, y lo que quedó anotado cada semana.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const P = await import('../src/app/nuevo/personas/ficha/revisiones/presentar.ts');

const HOY = '2026-12-26';
const TRAMO = { desde: '2025-12-27', hasta: HOY };
const revision = (id, area, dia, mas = {}) => ({ id, area, dia, instante: `${dia}T15:00:00Z`, periodo: { desde: dia, hasta: dia }, resultado: 'ADJUST', vio: '', porQue: '', sigue: '', proxima: null, aplicada: null, informe: null, graficos: [], ...mas });
// Como en la lista: de la más nueva a la más vieja.
const TODAS = [revision('c', 'nutricion', '2026-12-14'), revision('b', 'entrenamiento', '2026-06-02'), revision('a', 'nutricion', '2026-01-20'), revision('vieja', 'nutricion', '2025-11-03')];

test('las láminas: de lo general a cada revisión, de la más vieja a la más nueva, y solo las de ese tiempo', () => {
  const laminas = P.lasLaminas(TODAS, TRAMO);
  assert.deepEqual(laminas.map((l) => (l.tipo === 'revision' ? `${l.revision.id} ${l.numero}/${l.de}` : l.tipo)), ['portada', 'hoja', 'trabajo', 'a 1/3', 'b 2/3', 'c 3/3', 'cierre']);
  // Sin ninguna revisión en ese tiempo, quedan las otras cuatro.
  assert.deepEqual(P.lasLaminas(TODAS, { desde: '2024-01-01', hasta: '2024-12-31' }).map((l) => l.tipo), ['portada', 'hoja', 'trabajo', 'cierre']);
});

test('cuál se muestra: la que dice la dirección si existe, y si no la primera', () => {
  const laminas = P.lasLaminas(TODAS, TRAMO);
  assert.deepEqual(['1', '4', '7', '8', '0', '-2', '2.5', 'hola', '', null, '1e0', '0x2', ' 3', '3 '].map((p) => P.laQueSeMuestra(laminas, p)), [1, 4, 7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
});

test('el título de cada lámina dice qué es; el de una revisión, su área, lo que se decidió y cuál es', () => {
  const laminas = P.lasLaminas(TODAS, TRAMO);
  assert.equal(P.elTitulo(laminas[0], HOY).titulo, 'Lo que buscabas');
  const deUna = P.elTitulo(laminas[4], HOY);
  assert.equal(deUna.titulo, 'Entrenamiento: ajustar');
  assert.match(deUna.bajada, /^Revisión 2 de 3, del 2\u00a0de\u00a0junio\. Miró el /);
  assert.ok(laminas.every((l) => P.elTitulo(l, HOY).titulo.length > 0 && !/\bcumplimiento|adherencia|volumen\b/i.test(JSON.stringify(P.elTitulo(l, HOY)))));
});

test('el trabajo de cada semana: sesiones hechas y días con comidas; lo que no se leyó no es un cero', () => {
  const semanas = [
    { desde: '2026-12-07', hasta: '2026-12-13' },
    { desde: '2026-12-14', hasta: '2026-12-20' },
    { desde: '2026-12-21', hasta: '2026-12-26' },
  ];
  const sesiones = [
    { dia: '2026-12-08', hecha: true },
    { dia: '2026-12-10', hecha: true },
    { dia: '2026-12-11', hecha: false },
    { dia: '2026-12-22', hecha: true },
  ];
  // Dos registros del mismo día son un día.
  const comidas = [{ date: '2026-12-07' }, { date: '2026-12-07' }, { date: '2026-12-09' }, { date: '2026-12-21' }, { date: '2026-11-30' }];
  const trabajo = P.elTrabajo(semanas, sesiones, comidas);
  assert.deepEqual(trabajo.map((t) => [t.sesiones, t.dias]), [[2, 2], [0, 0], [1, 1]]);
  assert.equal(P.elTrabajoEnPalabras(trabajo, 'sesiones'), '3 sesiones hechas, anotadas en 2 semanas.');
  assert.equal(P.elTrabajoEnPalabras(trabajo, 'dias'), '3 días con comidas registradas, anotados en 2 semanas.');

  const sinLeer = P.elTrabajo(semanas, null, comidas);
  assert.deepEqual(sinLeer.map((t) => t.sesiones), [null, null, null]);
  assert.equal(P.elTrabajoEnPalabras(sinLeer, 'sesiones'), '');
  assert.equal(P.elTrabajoEnPalabras(P.elTrabajo(semanas, [], []), 'sesiones'), 'Sin sesiones anotadas en este tiempo.');
  assert.equal(P.elTrabajoEnPalabras(P.elTrabajo(semanas.slice(0, 1), sesiones.slice(0, 1), []), 'sesiones'), '1 sesión hecha, anotada en 1 semana.');
});

test('en la dirección: la lámina se suma a lo que se miraba, y cerrarla lo deja como estaba', () => {
  const mirando = P.PRESENTAR.leer(new URLSearchParams('id=328df4ac-53e5-48bb-87ab-c3f3746cbd5f&area=nutricion&tramo=1&presentar=3'));
  const abierta = P.PRESENTAR.href(mirando, '3');
  const q = new URLSearchParams(abierta.split('?')[1]);
  assert.deepEqual([q.get('id'), q.get('area'), q.get('tramo'), q.get('presentar')], ['328df4ac-53e5-48bb-87ab-c3f3746cbd5f', 'nutricion', '1', '3']);
  const cerrada = new URLSearchParams(P.PRESENTAR.href(mirando, null).split('?')[1]);
  assert.deepEqual([cerrada.get('area'), cerrada.get('tramo'), cerrada.get('presentar')], ['nutricion', '1', null]);
});
