import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { SUGERENCIAS_DE_ALIMENTOS } from './plantillas-de-inicio';
import { esDeLoQueNoCome } from './lo-que-no-come';

const CATALOGO = ['alimentos', 'alimentos-del-recetario'].flatMap((n) =>
  (JSON.parse(readFileSync(join(__dirname, `../../../prisma/datos/catalogo-base/${n}.json`), 'utf8')) as { alimentos: { nombre: string; grupo: string }[] }).alimentos.map((a) => ({ name: a.nombre, deQue: a.grupo })),
);
const los = (contesto: string): string[] => CATALOGO.filter((a) => esDeLoQueNoCome(contesto, a)).map((a) => a.name);
/** Las opciones del formulario de las que BE no tiene ningún alimento. */
const NO_HAY_EN_BE: readonly string[] = ['Aceite de oliva'];

test('cada opción del formulario encuentra lo suyo en el catálogo', () => {
  assert.deepEqual(SUGERENCIAS_DE_ALIMENTOS.filter((s) => los(s).length === 0), NO_HAY_EN_BE);
});

test('ningún pescado, queso, corte vacuno ni fiambre queda sin su opción', () => {
  const sinOpcion = (deQue: string, opciones: string[]): string[] => CATALOGO.filter((a) => a.deQue === deQue && !opciones.some((o) => esDeLoQueNoCome(o, a))).map((a) => a.name);
  assert.deepEqual(sinOpcion('Pescados y mariscos', ['Pescado', 'Mariscos']), []);
  assert.deepEqual(sinOpcion('Quesos', ['Queso fresco o untable', 'Quesos duros', 'Ricota']), []);
  assert.deepEqual(sinOpcion('Carnes vacunas', ['Carne vacuna', 'Hígado y achuras']), []);
  assert.deepEqual(sinOpcion('Cerdo y fiambres', ['Cerdo', 'Fiambres']), ['Salchichas de pollo']);
  assert.deepEqual(sinOpcion('Huevos', ['Huevo']), []);
});

test('lo que se le parece y no es, no', () => {
  const no = (contesto: string, ...nombres: string[]) => nombres.forEach((name) => assert.equal(esDeLoQueNoCome(contesto, { name }), false, `${contesto} · ${name}`));
  no('Pescado', 'Langostinos y camarones crudos', 'Calamar crudo');
  no('Mariscos', 'Merluza (whiting), cruda');
  no('Huevo', 'Fideos al huevo hervidos');
  no('Leche', 'Puré de papas casero con leche entera y manteca', 'Queso muzzarella de leche entera', 'Dulce de leche', 'Chocolate con leche');
  no('Carne vacuna', 'Carne picada de cerdo, cruda', 'Carne picada de pavo, cruda', 'Pierna de cordero, magra, cruda');
  no('Quesos duros', 'Queso crema', 'Queso muzzarella de leche entera', 'Ricota de leche entera');
  no('Queso fresco o untable', 'Queso parmesano rallado', 'Queso cheddar');
  no('Zapallo y calabaza', 'Semillas de zapallo peladas');
  no('Pan blanco', 'Pan integral de trigo, de molde', 'Pan rallado común');
  no('Semillas', 'Pasas de uva negras, sin semilla');
  no('Frutos secos', 'Nuez moscada molida');
});

test('lo escrito a mano va por sus palabras, y una opción escrita de otra forma es la misma', () => {
  assert.equal(esDeLoQueNoCome('pepinos', { name: 'Pepino con cáscara, crudo' }), true);
  assert.equal(esDeLoQueNoCome('PESCADOS', { name: 'Salmón rosado crudo' }), true);
  assert.equal(esDeLoQueNoCome('queso', { name: 'Queso gouda' }), true);
  assert.equal(esDeLoQueNoCome('', { name: 'Queso gouda' }), false);
});