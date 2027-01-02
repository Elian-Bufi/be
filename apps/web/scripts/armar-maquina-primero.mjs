/**
 * Arma `public/abrir/maquina-primero.js`, lo primero que baja quien escanea una máquina. Sale de `maquina-primero.fuente.js`, con el recorte de
 * las fotos adentro (`recorte.ts` y `sin-fondo.ts`, los mismos que usa la web), y achicado: con mala señal comparte la bajada con toda la página.
 * Al cambiar uno de los tres se vuelve a correr: `node apps/web/scripts/armar-maquina-primero.mjs`. Si no, lo dice `test/primera-hoja.test.mjs`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// El que ya trae Next para achicar la web: no suma una dependencia.
const { minify_sync: achicar } = createRequire(import.meta.url)('next/dist/compiled/terser');
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8').replace(/\r/g, '');
const armado = (nombre) =>
  ts
    .transpileModule(leer(`../src/app/nuevo/piezas/${nombre}`), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } })
    .outputText.replace(/^import .*\n/gm, '')
    .replace(/^export /gm, '');

/** El guion de hoy, como lo baja el teléfono. */
export function maquinaPrimero() {
  const fuente = leer('./maquina-primero.fuente.js');
  if (fuente.split('= RECORTE;').length !== 2) throw new Error('La fuente perdió el lugar del recorte');
  const entero = fuente.replace('= RECORTE;', () => `= (() => {${armado('recorte.ts')}${armado('sin-fondo.ts')}return { sinFondo, sacarElFondoBlanco };})();`);
  return `/* Se arma con scripts/armar-maquina-primero.mjs: no se toca acá. */\n${achicar(entero, { ecma: 2020 }).code}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('../public/abrir/maquina-primero.js', import.meta.url), maquinaPrimero());
