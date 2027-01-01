/** DL-273: la forma del salón. Viene de afuera y el motor arma HTML con él: acá se prueba que no pase nada suelto. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EQUIPOS_DEL_SALON, esMuebleDelSalon, GuardarSalonRequestSchema, loQueVeQuienEscanea, MaquinaEnElSalonSchema, SalonGuardadoSchema, SalonPublicoSchema, SalonSchema, SIN_SALON, TOPES_DEL_SALON, type Salon } from './contratos-salon';

const ID = (n: number): string => `${String(n).padStart(8, '0')}-7a01-4c01-9e01-6a6d2b6a0e01`;
const SALON: Salon = {
  modelo: null,
  nombre: 'Gimnasio Mitre',
  ancho: 18,
  fondo: 13,
  alto: 3.7,
  acento: '#27d5f9',
  marco: 'grafito',
  color: '#e6dccb',
  P: [[-9, -6.5], [9, -6.5], [9, 6.5], [-9, 6.5]],
  T: [{ t: 'listones', c: 1 }, { t: 'ventanal' }, { t: 'liso', e: 0.5, v: [{ id: 1, q: 'ventana', k: 4, w: 2.6, h: 1.5, y: 1, p: 0 }] }, { t: 'espejo', col: '#1d2023' }],
  pisos: [{ mat: 'roble' }, { P: [[-9, -6.5], [0, -6.5], [0, 0], [-9, 0]] }],
  escaleras: [{ id: 1, t: 'recta', x: 2, z: -3, r: 90, p: 0 }],
  columnas: [{ id: 1, f: 'redonda', g: 0.4, x: 1, z: 1, p: 0 }],
  zonas: [{ id: 1, p: 0, x: 3, z: 3, w: 2, d: 2, h: 0.3, m: 'pasto', acc: 'rampa', l: 0 }, { id: 2, p: 0, x: 0, z: -4, w: 18, d: 3, h: 0.32, acc: 'escalon', l: 2, dn: 1, f: 3, n: 2, k: 'esquina', Q: [[-9, -6.5], [0, -6.5], [0, -3]] }],
  muros: [{ id: 1, p: 0, a: [0, 0], b: [3, 0], g: 0.1, m: 'durlock', pa: 1, v: [{ id: 1, q: 'paso', k: 1.5, w: 0.9, h: 2.05, y: 0 }] }],
  eq: [{ id: 1, k: 'prensa', x: -3, z: 1, r: 180, p: 0, maq: ID(1) }, { id: 2, k: 'planta', x: 5, z: 5, r: 0, p: 0 }],
};
const con = (mas: Record<string, unknown>): boolean => SalonSchema.safeParse({ ...SALON, ...mas }).success;
const uno = <T extends object>(lista: readonly T[], mas: Record<string, unknown>): unknown[] => [{ ...lista[0], ...mas }, ...lista.slice(1)];

test('un salón con todo lo que se puede armar entra, y vuelve igual', () => {
  assert.deepEqual(SalonSchema.parse(SALON), SALON);
  assert.equal(SalonSchema.parse({ ...SALON, nombre: '  Mitre ' }).nombre, 'Mitre');
});

test('ningún texto pasa suelto: con código en cualquiera de ellos, el salón no se acepta', () => {
  const codigo = '"><img src=x onerror=alert(1)>';
  for (const mal of [
    { acento: codigo }, { acento: 'red' }, { acento: '#27d5f9;background:url(//x)' }, { color: codigo }, { marco: codigo }, { modelo: codigo },
    { T: uno(SALON.T, { t: codigo }) }, { T: uno(SALON.T, { col: codigo }) }, { T: uno(SALON.T, { v: [{ id: 1, q: codigo, k: 1, w: 1, h: 1, y: 1, p: 0 }] }) },
    { pisos: [{ mat: codigo }, SALON.pisos[1]] }, { escaleras: uno(SALON.escaleras, { t: codigo }) }, { columnas: uno(SALON.columnas, { f: codigo }) }, { columnas: uno(SALON.columnas, { id: codigo }) },
    { zonas: uno(SALON.zonas, { m: codigo }) }, { zonas: uno(SALON.zonas, { acc: codigo }) }, { muros: uno(SALON.muros, { m: codigo }) }, { muros: uno(SALON.muros, { col: codigo }) },
    { eq: uno(SALON.eq, { k: codigo }) }, { eq: uno(SALON.eq, { k: 'constructor' }) }, { eq: uno(SALON.eq, { id: codigo }) }, { eq: uno(SALON.eq, { maq: codigo }) }, { eq: uno(SALON.eq, { x: codigo }) },
  ]) assert.equal(con(mal), false, JSON.stringify(mal).slice(0, 90));
  // El cartel sí es texto libre, y se dibuja: lo escapa el motor (`apps/web/test/salon.test.mjs`).
  assert.equal(con({ nombre: '<b>Mitre</b>' }), true);
  for (const nombre of ['', '   ', '\u200b', 'Mi\u0000tre', 'Mitre\u202e', 'x'.repeat(TOPES_DEL_SALON.cartel + 1)]) assert.equal(con({ nombre }), false, JSON.stringify(nombre));
});

test('nada de más, en ningún nivel', () => {
  assert.equal(con({ noche: 1 }), false, 'de día o de noche es una forma de mirar: no se guarda');
  for (const mal of [{ __proto__x: 1 }, { eq: uno(SALON.eq, { quien: 'x' }) }, { T: uno(SALON.T, { html: 'x' }) }, { zonas: uno(SALON.zonas, { i: 1 }) }]) assert.equal(con(mal), false, JSON.stringify(mal).slice(0, 60));
});

test('los números tienen su rango, y son números', () => {
  for (const mal of [{ ancho: 1e9 }, { alto: -1 }, { ancho: Number.NaN }, { fondo: Number.POSITIVE_INFINITY }, { ancho: '18' }, { eq: uno(SALON.eq, { x: 99 }) }, { eq: uno(SALON.eq, { r: 360 }) }, { eq: uno(SALON.eq, { p: 1.5 }) }, { P: [[0, 0], [1, 1]], T: [{ t: 'liso' }, { t: 'liso' }] }]) assert.equal(con(mal), false, JSON.stringify(mal).slice(0, 60));
});

test('las partes se corresponden: paredes, pisos, números y máquinas', () => {
  assert.equal(con({ T: SALON.T.slice(0, 3) }), false, 'una pared sin terminación');
  assert.equal(con({ pisos: [{}, {}] }), false, 'un piso de arriba sin contorno');
  assert.equal(con({ pisos: [SALON.pisos[1]] }), false, 'la planta baja con otro contorno');
  assert.equal(con({ eq: uno(SALON.eq, { p: 2 }) }), false, 'un equipo en un piso que no hay');
  assert.equal(con({ eq: uno(SALON.eq, { id: 2 }) }), false, 'dos equipos con el mismo número');
  assert.equal(con({ eq: [SALON.eq[0], { ...SALON.eq[1], k: 'hack', maq: ID(1).toUpperCase() }] }), false, 'la misma máquina en dos equipos');
});

test('tiene tope: de cantidad y de tamaño', () => {
  const eq = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, k: 'banco', x: 0, z: 0, r: 0, p: 0, maq: ID(i + 1) }));
  assert.equal(con({ eq: eq(TOPES_DEL_SALON.equipos) }), true, 'trescientos equipos, todos unidos');
  assert.equal(con({ eq: eq(TOPES_DEL_SALON.equipos + 1) }), false);
  const Q = Array.from({ length: 48 }, (_, i) => [-29.123456789012 + i / 10, 11.123456789012345]);
  const zonas = Array.from({ length: 40 }, (_, i) => ({ ...SALON.zonas[1], id: i + 1, Q }));
  assert.equal(con({ zonas }), false, 'cada lista entra en su tope, pero entero pesa demasiado');
});

test('se guarda contra una versión: la primera vez, «v0»', () => {
  for (const v of [SIN_SALON, 'v1', 'v27']) assert.ok(GuardarSalonRequestSchema.safeParse({ expectedVersion: v, plan: SALON }).success, v);
  for (const v of [undefined, 'v00', '1', 'v-1', null]) assert.ok(!GuardarSalonRequestSchema.safeParse({ expectedVersion: v, plan: SALON }).success, String(v));
  assert.ok(SalonGuardadoSchema.safeParse({ version: SIN_SALON, savedAt: null, plan: null }).success);
});

test('quien escanea ve cuál es la suya y dónde están los demás equipos, sin saber qué máquinas son', () => {
  const r = loQueVeQuienEscanea(SALON, ID(1).toUpperCase());
  assert.ok(r);
  assert.equal(r.equipmentId, 1);
  assert.ok(MaquinaEnElSalonSchema.safeParse({ code: 'K7QM2XWP', ...r }).success);
  assert.ok(!JSON.stringify(r).includes(ID(1)), 'no sale ningún identificador de máquina');
  assert.equal(SalonPublicoSchema.safeParse(SALON).success, false, 'un salón con uniones no es uno público');
  assert.equal(loQueVeQuienEscanea(SALON, ID(9)), null);
});

test('los muebles se distinguen de los equipos', () => {
  assert.equal(Object.keys(EQUIPOS_DEL_SALON).length, 79);
  assert.equal(esMuebleDelSalon('planta'), true);
  assert.equal(esMuebleDelSalon('prensa'), false);
});
