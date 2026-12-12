// «Ver técnica» (pedido de Elián del 12/12): solo consejos prácticos para hacerlo bien, y todos los ejercicios de la
// muestra del tutor los tienen, con el nombre exacto del catálogo base.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EJ } from './entorno-del-tutor/personas.mjs';

const raiz = new URL('../', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8');
const consejos = leer('apps/mobile/src/consejos-de-tecnica.ts');
const catalogo = JSON.parse(leer('prisma/datos/catalogo-base/ejercicios.json')).ejercicios.map((e) => e.nombre);

const conConsejos = [...consejos.matchAll(/^ {2}(?:'([^']+)'|(\w+)): \[$/gm)].map((m) => m[1] ?? m[2]);

test('cada ejercicio de la muestra del tutor tiene consejos', () => {
  for (const nombre of Object.values(EJ)) assert.ok(conConsejos.includes(nombre), `sin consejos: ${nombre}`);
});

test('los consejos van por el nombre exacto del catálogo base', () => {
  for (const nombre of conConsejos) assert.ok(catalogo.includes(nombre), `no está en el catálogo: ${nombre}`);
});

test('«Ver técnica» muestra los consejos y ya no la ficha de la imagen', () => {
  const pieza = leer('apps/mobile/src/pantallas/sesion-enfocada.tsx');
  const tecnica = pieza.slice(pieza.indexOf('export function TecnicaDelEjercicio'), pieza.indexOf('// DL-214: «Sustituir ejercicio»'));
  assert.match(tecnica, /consejosDeTecnica\(p\.exerciseName\)/);
  assert.match(tecnica, /Para hacerlo bien/);
  for (const fuera of ['Procedencia', 'Autoría', 'Licencia', 'Revisión técnica', 'ROL_DE_LA_IMAGEN']) assert.ok(!tecnica.includes(fuera), `sigue: ${fuera}`);
});
