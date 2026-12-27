/**
 * La tabla de «Tu lista de compras» sale del catálogo de BE (`generar-tabla-de-compras.mjs`). Acá se cuida que la que está
 * en la app sea la de los datos de hoy, y que las cuentas de crudo por cocido tengan sentido.
 *
 * Uso: node --test scripts/tabla-de-compras.test.mjs
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { sinCrudo, tabla } from './generar-tabla-de-compras.mjs';

test('la tabla de la app es la que sale del catálogo de hoy', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./generar-tabla-de-compras.mjs', import.meta.url)), '--revisar'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

test('cada alimento está una vez, con un lugar conocido y un nombre para pedirlo', () => {
  const filas = tabla();
  assert.equal(new Set(filas.map((f) => f[0])).size, filas.length);
  for (const [nombre, lugar, compra] of filas) {
    assert.match(lugar, /^(VERDULERIA|CARNICERIA|PESCADERIA|LACTEOS|ALMACEN|EN_CASA|NADA)$/, nombre);
    // El jamón cocido se llama así.
    assert.ok(compra.length > 1 && !/cocid|hervid|asad|crud/i.test(compra.replace('Jamón cocido', '')), `${nombre} → ${compra}`);
  }
});

test('lo seco rinde al cocinarlo; la carne y el pescado, al revés', () => {
  const factor = Object.fromEntries(tabla().map(([nombre, , , f]) => [nombre, f]));
  assert.equal(factor['Arroz blanco de grano medio, cocido'], 0.36);
  assert.equal(factor['Lentejas hervidas sin sal'], 0.37);
  for (const n of ['Pechuga de pollo sin piel, a la parrilla', 'Salmón atlántico de cultivo, cocido por calor seco']) assert.ok(factor[n] > 1 && factor[n] < 1.7, `${n}: ${factor[n]}`);
});

test('un cocido sin su crudo en el catálogo no se pasa a crudo: queda escrito cuáles son', () => {
  tabla();
  assert.equal(new Set(sinCrudo).size, 6, [...new Set(sinCrudo)].join(' · '));
});
