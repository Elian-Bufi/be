/**
 * La página del servicio de Elián (/seguimiento): lo que tiene que seguir siendo cierto.
 *  1. sus piezas viven en `public/servicio` (no en la carpeta de la portada ni con el nombre de la ruta), cada lámina
 *     existe, es WebP, pesa menos de 250 KB y la página declara su tamaño real; el video pesa menos de 3 MB, no se pide
 *     hasta que la persona lo toca y va mudo, con su portada;
 *  2. el mensaje de WhatsApp lleva lo que cargó la persona y el enlace solo admite dígitos;
 *  3. los textos: sin precio escrito (se consulta por WhatsApp), sin «más IVA», sin vocabulario prohibido, y las piezas reales dicen
 *     que se comparten con permiso.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const WEB = fileURLToPath(new URL('..', import.meta.url));
const sinComentarios = (codigo) => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const PAGINA = sinComentarios(readFileSync(join(WEB, 'src/app/seguimiento/page.tsx'), 'utf8'));
const FORMULARIO = sinComentarios(readFileSync(join(WEB, 'src/components/presentacion/formulario-de-interes.tsx'), 'utf8'));
const CARPETA = join(WEB, 'public/servicio');

/** Ancho y alto de un WebP (VP8, VP8L o VP8X). */
function tamanoDelWebp(b) {
  const tipo = b.toString('ascii', 12, 16);
  if (tipo === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (tipo === 'VP8L') {
    const n = b.readUInt32LE(21);
    return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test('las piezas del servicio: láminas WebP livianas con su tamaño real y un video mudo que se pide al tocarlo', () => {
  const laminas = [...PAGINA.matchAll(/archivo: '([^']+\.webp)'/g)].map((m) => m[1]);
  assert.deepEqual(laminas, ['evolucion.webp', 'circunferencias.webp', 'pliegues.webp']);
  assert.match(PAGINA, /<img src=\{`\/servicio\/\$\{lamina\.archivo\}`\} width=\{900\} height=\{1508\} loading="lazy"/);
  assert.deepEqual(readdirSync(CARPETA).sort(), [...laminas, 'evaluacion.mp4', 'evaluacion.webp'].sort(), 'ninguna pieza de más ni de menos');
  for (const archivo of laminas) {
    const ruta = join(CARPETA, archivo);
    assert.ok(statSync(ruta).size < 250 * 1024, `${archivo} pesa menos de 250 KB`);
    assert.deepEqual(tamanoDelWebp(readFileSync(ruta)), [900, 1508], archivo);
  }
  assert.ok(statSync(join(CARPETA, 'evaluacion.mp4')).size < 3 * 1024 * 1024, 'el video pesa menos de 3 MB');
  assert.deepEqual(tamanoDelWebp(readFileSync(join(CARPETA, 'evaluacion.webp'))), [540, 960], 'la portada del video');
  const video = PAGINA.match(/<video\b[\s\S]*?\/>/)?.[0] ?? '';
  for (const atributo of ['src="/servicio/evaluacion.mp4"', 'poster="/servicio/evaluacion.webp"', 'controls', 'muted', 'playsInline', 'preload="none"']) {
    assert.ok(video.includes(atributo), `el video lleva ${atributo}`);
  }
  assert.doesNotMatch(video, /autoPlay/, 'el video no arranca solo');
});

test('el mensaje de WhatsApp lleva lo que cargó la persona y el enlace solo admite dígitos', async () => {
  // El componente es TSX: se prueban sus reglas sobre el texto, sin compilarlo.
  assert.match(FORMULARIO, /export function mensajeDeInteres/);
  assert.match(FORMULARIO, /Me interesa el seguimiento de 5 semanas\./);
  assert.match(FORMULARIO, /https:\/\/wa\.me\//);
  assert.match(FORMULARIO, /encodeURIComponent\(/);
  assert.match(FORMULARIO, /replace\(\/\\D\/g, ''\)/, 'el número queda solo con dígitos');
});

test('los textos del servicio: sin precio escrito, sin IVA, sin vocabulario prohibido y con el permiso a la vista', () => {
  const visible = PAGINA + FORMULARIO;
  assert.match(PAGINA, /te paso el precio por WhatsApp/, 'el precio se consulta');
  assert.doesNotMatch(visible, /\$\s?\d|\d{2}\.\d{3}/, 'ningún precio escrito');
  assert.doesNotMatch(visible, /\+ ?IVA|más IVA/i);
  assert.doesNotMatch(visible, /cumplimiento|adherencia|volumen|ubica, (no|nunca) califica/i);
  assert.match(PAGINA, /Láminas reales de un cliente, compartidas con su permiso\./);
  assert.match(PAGINA, /Un cliente real, con su permiso\./);
});
