/**
 * Website · versión nueva: la Ayuda dice la verdad. Cada «nombre entre comillas» que cita una respuesta tiene que estar escrito en
 * alguna pantalla de la versión nueva, y cada lugar al que lleva tiene que existir.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function resolve(s, c, n) { try { return await n(s, c); } catch (e) { if (s.startsWith('.')) return await n(s + '.ts', c); throw e; } }",
    ),
);
const APP = join(dirname(fileURLToPath(import.meta.url)), '../src/app');
const A = await import('../src/app/nuevo/ayuda/lista.ts');
const todas = A.GRUPOS.flatMap((g) => g.preguntas);

const archivos = (carpeta) => readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(carpeta, e.name)) : [join(carpeta, e.name)]));
const pantallas = archivos(join(APP, 'nuevo'))
  .filter((f) => /\.tsx?$/.test(f) && !/[\\/]nuevo[\\/]ayuda[\\/]/.test(f))
  .map((f) => readFileSync(f, 'utf8').replace(/^\s*(\*|\/\/|\/\*).*$/gm, ''))
  .join('\n');

test('cada nombre que cita una respuesta está en una pantalla', () => {
  // Lo que se da de ejemplo para escribir en el buscador no es un botón. Este sale de los textos del dominio.
  const NO_SON_BOTONES = ['caro nutri', 'Conectar un asistente'];
  for (const p of todas) {
    for (const [, nombre] of p.respuesta.matchAll(/«([^»]+)»/g)) {
      if (!NO_SON_BOTONES.includes(nombre)) assert.ok(pantallas.includes(nombre), `«${nombre}», en «${p.pregunta}»`);
    }
  }
});

test('cada lugar al que lleva existe', () => {
  for (const p of todas) {
    if (p.lleva && 'href' in p.lleva) assert.ok(existsSync(join(APP, p.lleva.href, 'page.tsx')), p.lleva.href);
  }
});

test('las claves no se repiten, y ninguna respuesta es larga', () => {
  assert.equal(new Set(todas.map((p) => p.clave)).size, todas.length);
  for (const p of todas) assert.ok(p.respuesta.length <= 200, `${p.clave}: ${p.respuesta.length}`);
});

test('se busca sin tildes, por lo que se dice y por otras palabras', () => {
  const claves = (texto) => A.buscarEnLaAyuda(texto).flatMap((g) => g.preguntas.map((p) => p.clave));
  assert.equal(A.cuantasSon(A.buscarEnLaAyuda('  ')), todas.length, 'sin nada escrito, todas');
  assert.ok(claves('contrasena').includes('clave'));
  assert.ok(claves('password').includes('clave'));
  assert.ok(claves('pliegues').includes('toma'));
  assert.ok(claves('dieta').includes('primer-plan'));
  for (const [texto, clave] of [['cambiar foto', 'foto'], ['mi nombre', 'foto'], ['descargar datos', 'datos'], ['privacidad', 'datos'], ['cerrar cuenta', 'cerrar'], ['guia', 'guia']]) assert.ok(claves(texto).includes(clave), texto);
  assert.deepEqual(claves('zzzz'), []);
  assert.ok(A.buscarEnLaAyuda('barras').every((g) => g.preguntas.length > 0), 'un grupo vacío no va');
});
