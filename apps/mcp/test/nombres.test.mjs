import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as nombres from '../src/nombres.mjs';

const fuente = (archivo) => readFileSync(new URL(`../../../packages/domain/src/${archivo}`, import.meta.url), 'utf8');
/** Los pares `CODIGO: 'Nombre'` de una constante del dominio. */
function pares(archivo, constante) {
  const cuerpo = fuente(archivo).match(new RegExp(`export const ${constante}\\b[^=]*=\\s*\\{([\\s\\S]*?)\\};`));
  assert.ok(cuerpo, `${constante} no está en ${archivo}`);
  return Object.fromEntries([...cuerpo[1].matchAll(/([A-Z_]+): (?:'([^']+)'|\{ una: '([^']+)')/g)].map((m) => [m[1], m[2] ?? m[3]]));
}

test('los nombres son los del dominio', () => {
  for (const [mio, archivo, constante] of [
    ['GRUPOS_MUSCULARES', 'clasificacion-de-ejercicios.ts', 'NOMBRE_DEL_GRUPO_MUSCULAR'],
    ['EQUIPAMIENTOS', 'clasificacion-de-ejercicios.ts', 'NOMBRE_DEL_EQUIPAMIENTO'],
    ['PATRONES', 'clasificacion-de-ejercicios.ts', 'NOMBRE_DEL_PATRON'],
    ['ARTICULACIONES', 'clasificacion-de-ejercicios.ts', 'NOMBRE_DE_LAS_ARTICULACIONES'],
    ['GRUPOS_DE_ALIMENTO', 'alimentos-del-catalogo.ts', 'NOMBRE_DEL_GRUPO'],
    ['MEDIDAS', 'alimentos-del-catalogo.ts', 'NOMBRE_DE_LA_MEDIDA'],
    ['TIPOS_DE_COMIDA', 'contratos-recetas.ts', 'NOMBRE_DEL_TIPO_DE_COMIDA'],
    ['DIVISIONES', 'plantillas-de-be.ts', 'NOMBRE_DE_LA_DIVISION'],
  ]) {
    assert.deepEqual(nombres[mio], pares(archivo, constante), constante);
  }
});

test('las zonas musculares son las del dominio', () => {
  const zonas = [...fuente('zonas-musculares.ts').matchAll(/\{ zoneId: '([^']+)', name: '([^']+)'/g)].map((m) => [m[1], m[2]]);
  assert.equal(zonas.length, 17);
  assert.deepEqual(nombres.ZONAS, Object.fromEntries(zonas));
});

test('ningún nombre se repite dentro de su tabla: del nombre se vuelve al código', () => {
  for (const tabla of Object.values(nombres).filter((x) => typeof x === 'object')) {
    for (const [codigo, nombre] of Object.entries(tabla)) assert.equal(nombres.codigoDe(tabla, nombre), codigo);
  }
});
