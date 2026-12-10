/**
 * DL-195 (WP-RECORRIDOS-GUIADOS) · Los recorridos guiados en el website, sin React (TEST-GUI-020 a 023, 026 y 027): cada
 * ancla de cada paso está marcada en la pantalla con `data-recorrido`, los dos editores y las cinco pantallas de la
 * presentación de la primera vez (Dirección, 1/12) montan su recorrido y su «Ver el recorrido», los recorridos automáticos
 * empiezan con todos omitidos, el botón es discreto (no un enlace subrayado), y el estilo sale de los tokens y no corre nada. La lógica de
 * los pasos y del estado visto u omitido está en `packages/domain/src/recorridos-guiados.test.ts`; el recorrido en Chrome,
 * en `test/navegador/recorridos.mjs` (`recorridosGuiados`).
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const d = await import('@be/domain');
const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const leer = (r) => readFileSync(join(SRC, r), 'utf8');

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}
const FUENTES = archivos(SRC).map((p) => ({ p, texto: readFileSync(p, 'utf8') }));

// Las anclas que usan el atributo que el lugar ya tenía (la pieza las nombra en ANCLAS_CON_ATRIBUTO_PROPIO).
const PROPIAS = new Set(/ANCLAS_CON_ATRIBUTO_PROPIO: ReadonlySet<string> = new Set\(\[([^\]]*)\]\)/.exec(leer('components/recorrido-guiado.tsx'))[1].match(/'[^']+'/g).map((x) => x.slice(1, -1)));

test('TEST-GUI-020 · cada ancla de cada paso está marcada en la pantalla (data-recorrido, o el atributo propio data-<ancla>)', () => {
  const faltan = [];
  for (const def of Object.values(d.DEFINICIONES_DE_RECORRIDOS)) {
    for (const paso of def.pasos) {
      for (const ancla of paso.anclas) {
        const propio = PROPIAS.has(ancla) && FUENTES.some((f) => new RegExp(`\\sdata-${ancla}[\\s>=]`).test(f.texto));
        if (!propio && !FUENTES.some((f) => f.texto.includes(`data-recorrido="${ancla}"`))) faltan.push(`${def.id}/${paso.id}: ${ancla}`);
      }
    }
  }
  assert.deepEqual(faltan, []);
});

test('TEST-GUI-021 · los dos editores montan su recorrido, lo piden a la API y ofrecen «Ver el recorrido»', () => {
  const entrenamiento = leer('app/pro/advisees/training/editor.tsx');
  const nutricion = leer('app/pro/advisees/nutrition/editor.tsx');
  assert.match(entrenamiento, /useRecorridoGuiado\('training-plan-editor'/);
  assert.match(entrenamiento, /<RecorridoGuiado definicion=\{RECORRIDO_DEL_EDITOR_DE_ENTRENAMIENTO\}/);
  assert.match(entrenamiento, /<BotonVerElRecorrido alTocar=\{recorrido\.abrir\}/);
  assert.match(nutricion, /useRecorridoGuiado\('nutrition-plan-editor'/);
  assert.match(nutricion, /<RecorridoGuiado definicion=\{RECORRIDO_DEL_EDITOR_DE_NUTRICION\}/);
  assert.match(nutricion, /<BotonVerElRecorrido alTocar=\{recorrido\.abrir\}/);
  const pieza = leer('components/recorrido-guiado.tsx');
  assert.match(pieza, /api\.consultarRecorridosVistos/);
  assert.match(pieza, /api\.marcarRecorrido/);
});

/** La presentación de la primera vez (Dirección, 1/12): cada pantalla, su recorrido, su definición y lo que la deja lista. */
const PANTALLAS = [
  { archivo: 'app/pro/espacio-profesional.tsx', id: 'pro-workspace', definicion: 'RECORRIDO_DEL_ESPACIO_PROFESIONAL' },
  { archivo: 'app/pro/advisees/workspace.tsx', id: 'advisee-record', definicion: 'RECORRIDO_DE_LA_FICHA', vista: "vista === 'resumen'" },
  { archivo: 'app/pro/advisees/nutrition/nutricion.tsx', id: 'nutrition-summary', definicion: 'RECORRIDO_DEL_RESUMEN_DE_NUTRICION', vista: "vista === 'resumen'" },
  { archivo: 'app/pro/advisees/training/entrenamiento.tsx', id: 'training-summary', definicion: 'RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO', vista: "vista === 'resumen'" },
  { archivo: 'app/pro/advisees/anthropometry/antropometria.tsx', id: 'anthropometry-summary', definicion: 'RECORRIDO_DE_LAS_TOMAS', vista: "vista === 'evaluaciones'" },
];

test('TEST-GUI-026 · cada pantalla de la presentación monta su recorrido, solo en su vista, con su «Ver el recorrido»', () => {
  // Los siete recorridos del dominio tienen quién los monte.
  for (const id of d.RECORRIDOS_GUIADOS) assert.ok(FUENTES.some((f) => f.texto.includes(`useRecorridoGuiado('${id}'`)), `${id}: nadie lo monta`);
  for (const p of PANTALLAS) {
    const t = leer(p.archivo);
    assert.ok(t.includes(`useRecorridoGuiado('${p.id}', `), `${p.archivo}: el recorrido`);
    // Aparece solo en el Resumen (en «Tomas», en Antropometría): en el plan está el del editor.
    if (p.vista) assert.ok(t.includes(`useRecorridoGuiado('${p.id}', ${p.vista} && `), `${p.archivo}: solo en su vista`);
    assert.ok(t.includes(`<RecorridoGuiado definicion={${p.definicion}} abierto={recorrido.abierto} alCerrar={recorrido.cerrar} />`), `${p.archivo}: el cartel`);
    assert.ok(t.includes('<BotonVerElRecorrido alTocar={recorrido.abrir} />'), `${p.archivo}: «Ver el recorrido»`);
    assert.equal(d.DEFINICIONES_DE_RECORRIDOS[p.id].id, p.id);
  }
  // Los Resúmenes avisan cuando leyeron lo suyo (las anclas ya están) y, si una lectura aparte no llega, no se quedan sin él.
  for (const r of ['app/pro/advisees/nutrition/resumen.tsx', 'app/pro/advisees/training/resumen.tsx', 'app/pro/advisees/anthropometry/evaluaciones.tsx']) assert.match(leer(r), /alQuedarListo\?\.\(\)/, r);
  assert.match(leer('components/recorrido-guiado.tsx'), /export function useListoParaElRecorrido\(principal: boolean, ademas = true, espera = 3000\)/);
});

test('TEST-GUI-027 · los recorridos automáticos empiezan con todos los recorridos guiados omitidos (son modales)', () => {
  const RAIZ = fileURLToPath(new URL('../../../', import.meta.url));
  const preparar = readFileSync(join(RAIZ, 'test/navegador/preparar.mjs'), 'utf8');
  // La preparación de los de siempre (salvo `recorridosGuiados`, que los prueba), la del simulacro y la del informe con
  // fotos: todos, desde el dominio.
  const omitirTodos = /for \(const t of dominio\.RECORRIDOS_GUIADOS\) await pedir\('PUT', `\/me\/guided-tours\/\$\{t\}`, \{ token: pro, cuerpo: \{ state: 'SKIPPED' \}/g;
  assert.equal(preparar.match(omitirTodos)?.length, 3);
  assert.match(preparar, /if \(!r\.recorridosSinVer\) for \(const t of dominio\.RECORRIDOS_GUIADOS\)/);
  // Las capturas de la muestra del tutor en la CI, igual.
  const tutor = readFileSync(join(RAIZ, 'scripts/entorno-del-tutor/ci.mjs'), 'utf8');
  assert.match(tutor, /for \(const t of dominio\.RECORRIDOS_GUIADOS\) \{\r?\n\s+await fetch\(`\$\{API\}\/api\/v1\/me\/guided-tours\/\$\{t\}`, \{ method: 'PUT'/);
});

test('TEST-GUI-022 · «Ver el recorrido» es un botón discreto, y el cartel un diálogo modal con Escape, flechas y Tab', () => {
  const pieza = leer('components/recorrido-guiado.tsx');
  assert.match(pieza, /<button type="button" className="boton boton--discreto recorrido__ver"/);
  assert.doesNotMatch(pieza, /boton--enlace/);
  assert.match(pieza, /role="dialog"/);
  assert.match(pieza, /aria-modal="true"/);
  for (const tecla of ["'Escape'", "'ArrowRight'", "'ArrowLeft'", "'Tab'"]) assert.ok(pieza.includes(tecla), tecla);
  assert.match(pieza, /prefers-reduced-motion/);
  assert.match(pieza, /createPortal/);
  // Revisión adversaria: no aparece con otro diálogo abierto ni le roba el teclado, y sigue al elemento cuando cambia de
  // tamaño o se corre sin desplazarse.
  assert.match(pieza, /querySelectorAll\('dialog\[open\]'\)/);
  assert.match(pieza, /if \(otroDialogoAbierto\(\)\) return;/);
  assert.match(pieza, /if \(otroDialogoAbierto\(\)\) espera = window\.setTimeout/);
  assert.match(pieza, /new ResizeObserver\(pedir\)/);
});

test('TEST-GUI-023 · el estilo sale de los tokens, va fijo a la ventana y el velo existe en los dos temas', () => {
  const css = leer('app/globals.css');
  const tokens = leer('app/tokens.css');
  const bloque = css.slice(css.indexOf('/* ─── Recorridos guiados'), css.indexOf('/*\n * La pista (DL-146)'));
  assert.ok(bloque.length > 0, 'el bloque de los recorridos está junto a «Cómo se lee esta vista»');
  assert.doesNotMatch(bloque, /#[0-9a-f]{3,8}\b|rgb\(/i, 'sin colores literales');
  assert.match(bloque, /\.recorrido \{\n {2}position: fixed;/);
  assert.match(bloque, /\.recorrido__cartel \{\n {2}position: fixed;/);
  assert.doesNotMatch(bloque, /text-decoration: underline/);
  const raiz = tokens.slice(tokens.indexOf(':root {'), tokens.indexOf('}', tokens.indexOf(':root {')));
  const noche = tokens.slice(tokens.indexOf("[data-tema='azul-noche'] {"));
  assert.match(raiz, /--velo-del-recorrido:/);
  assert.match(noche, /--velo-del-recorrido:/);
});
