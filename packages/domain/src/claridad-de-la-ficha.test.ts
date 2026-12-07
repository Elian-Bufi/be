/**
 * Claridad de la ficha (crítica externa del 2026-12-07; DL-232, a ratificar) · lo que se agregó al dominio:
 * - la base de cada media de calorías, a la vista: la tarjeta de Nutrición no cuenta los subtotales y el indicador sí (la
 *   regla de la métrica no cambia: `completitud-nutricional.test.ts` la fija), y cada una lo dice con sus cuentas;
 * - las sesiones del período en dos cuentas, las realizadas y las «no realizadas», dichas igual en la tarjeta y en
 *   «Actividad reciente»;
 * - lo que le falta a cada método de una toma nueva, y la edad propuesta desde la toma anterior (sin inventar una).
 * Los resultados esperados están escritos a mano.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aniosCompletos, edadPropuesta, loQueFaltaParaCalcular } from './ayudas-de-la-toma';
import { medicionesDelPrograma } from './resultados-antropometricos';
import { baseDeLaMediaDeLaTarjeta, baseDeLaMediaDelIndicador, cuentaDeLasSesiones, noRealizadasEnPalabras, sesionesRealizadasEnPalabras } from './vista-general-de-la-ficha';

const PROHIBIDAS = /cumplimiento|adherencia|volumen/i;

test('la media de la tarjeta dice los días con cantidades y los subtotales que no cuenta', () => {
  assert.equal(baseDeLaMediaDeLaTarjeta(41, 5), 'media de 41 días con cantidades; no cuenta 5 subtotales');
  assert.equal(baseDeLaMediaDeLaTarjeta(41, 1), 'media de 41 días con cantidades; no cuenta 1 subtotal');
  assert.equal(baseDeLaMediaDeLaTarjeta(1, 0), 'media de 1 día con cantidades');
  assert.equal(baseDeLaMediaDeLaTarjeta(0, 0), 'sin días con cantidades en el período', 'sin días, no hay una media «de 0 días»');
  assert.equal(baseDeLaMediaDeLaTarjeta(0, 2), 'sin días con cantidades en el período; 2 subtotales, fuera de la media');
});

test('la media del indicador dice los días con valor y cuántos son subtotales: la diferencia con la tarjeta se lee', () => {
  assert.equal(baseDeLaMediaDelIndicador(46, 5), 'Media de 46 días con valor, 5 de ellos subtotales');
  assert.equal(baseDeLaMediaDelIndicador(46, 1), 'Media de 46 días con valor, 1 de ellos subtotal');
  assert.equal(baseDeLaMediaDelIndicador(46, 0), 'Media de 46 días con valor');
  assert.equal(baseDeLaMediaDelIndicador(3, 3), 'Media de 3 días con valor, todos subtotales');
  assert.equal(baseDeLaMediaDelIndicador(1, 1), 'Media de 1 día con valor, que es un subtotal');
  // Los dos números de la misma pantalla se concilian: 41 días con cantidades y 5 subtotales son los 46 con valor.
  const tarjeta = baseDeLaMediaDeLaTarjeta(41, 5);
  const indicador = baseDeLaMediaDelIndicador(46, 5);
  assert.match(tarjeta, /41 días/);
  assert.match(indicador, /46 días con valor, 5 de ellos/);
  for (const t of [tarjeta, indicador]) assert.doesNotMatch(t, PROHIBIDAS);
});

test('las sesiones: realizadas y «no realizadas», de las mismas sesiones, dichas igual', () => {
  const sesiones = [...Array.from({ length: 32 }, () => ({ sessionCondition: 'COMPLETED' })), { sessionCondition: 'COMPLETED_WITH_DEVIATION' }, { sessionCondition: 'NOT_COMPLETED' }];
  const cuenta = cuentaDeLasSesiones(sesiones);
  assert.deepEqual(cuenta, { realizadas: 33, noRealizadas: 1 }, 'una con cambios es una realizada');
  assert.equal(cuenta.realizadas + cuenta.noRealizadas, sesiones.length, 'las dos cuentas suman todas las registradas');
  assert.equal(sesionesRealizadasEnPalabras(cuenta), '33 realizadas · 1 no realizada');
  assert.equal(sesionesRealizadasEnPalabras({ realizadas: 1, noRealizadas: 0 }), '1 realizada');
  assert.equal(sesionesRealizadasEnPalabras({ realizadas: 0, noRealizadas: 2 }), '0 realizadas · 2 no realizadas');
  assert.equal(noRealizadasEnPalabras(1), '1 no realizada');
  assert.deepEqual(cuentaDeLasSesiones([]), { realizadas: 0, noRealizadas: 0 });
});

test('lo que le falta a un método: cuántos y cuáles de cada familia, lo suelto con su artículo, y «Listo para calcular»', () => {
  const dw = medicionesDelPrograma('durnin-womersley', 'HOMBRE');
  assert.deepEqual(dw, ['pliegue-biceps', 'pliegue-triceps', 'pliegue-subescapular', 'pliegue-cresta-iliaca', 'edad', 'peso']);
  const con = (...c: string[]) => new Set(c);
  // Solo faltan pliegues: el formato del pedido.
  assert.equal(loQueFaltaParaCalcular(dw, con('pliegue-biceps', 'pliegue-cresta-iliaca', 'edad', 'peso')).texto, 'Faltan 2 de 4 pliegues: tricipital y subescapular.');
  // Pliegues y algo suelto.
  const conDos = loQueFaltaParaCalcular(dw, con('pliegue-biceps', 'pliegue-cresta-iliaca'));
  assert.equal(conDos.texto, 'Faltan 2 de 4 pliegues (tricipital y subescapular), la edad y el peso.');
  assert.deepEqual(conDos.faltan, ['pliegue-triceps', 'pliegue-subescapular', 'edad', 'peso']);
  assert.equal(conDos.listo, false);
  // Uno solo.
  assert.equal(loQueFaltaParaCalcular(dw, con('pliegue-biceps', 'pliegue-triceps', 'pliegue-subescapular', 'pliegue-cresta-iliaca', 'peso')).texto, 'Falta la edad.');
  assert.equal(loQueFaltaParaCalcular(dw, con('pliegue-triceps', 'pliegue-subescapular', 'pliegue-cresta-iliaca', 'edad', 'peso')).texto, 'Falta 1 de 4 pliegues: bicipital.');
  // Nada.
  const listo = loQueFaltaParaCalcular(dw, con(...dw));
  assert.deepEqual(listo, { listo: true, faltan: [], texto: 'Listo para calcular.' });
  // Con el fraccionamiento, también los diámetros y la talla.
  const conFraccionamiento = medicionesDelPrograma('durnin-womersley', 'HOMBRE', true);
  assert.equal(loQueFaltaParaCalcular(conFraccionamiento, con(...dw)).texto, 'Faltan 2 de 2 diámetros (biestiloideo (muñeca) y bicondíleo del fémur (rodilla)) y la talla.');
  for (const t of [conDos.texto, listo.texto]) assert.doesNotMatch(t, PROHIBIDAS);
});

test('la edad propuesta: la de la toma anterior más los años completos desde su fecha; sin una anterior, ninguna', () => {
  assert.equal(aniosCompletos('2025-03-10', '2026-03-09'), 0, 'un día antes del aniversario');
  assert.equal(aniosCompletos('2025-03-10', '2026-03-10'), 1);
  assert.equal(aniosCompletos('2024-02-29', '2025-02-28'), 0, 'el 29 de febrero cumple el 1 de marzo');
  assert.equal(aniosCompletos('2024-02-29', '2025-03-01'), 1);
  assert.equal(aniosCompletos('2026-12-07', '2026-12-01'), 0, 'nunca negativo');
  assert.deepEqual(edadPropuesta({ edad: 34, fecha: '2026-12-05' }, '2026-12-07'), { edad: 34, anterior: { edad: 34, fecha: '2026-12-05' }, anios: 0 });
  assert.deepEqual(edadPropuesta({ edad: 33, fecha: '2025-03-10' }, '2027-04-01'), { edad: 35, anterior: { edad: 33, fecha: '2025-03-10' }, anios: 2 });
  // Sin edad en la anterior, sin anterior, o una toma anterior a la anterior: no se propone nada.
  assert.equal(edadPropuesta({ edad: null, fecha: '2026-12-05' }, '2026-12-07'), null);
  assert.equal(edadPropuesta(null, '2026-12-07'), null);
  assert.equal(edadPropuesta({ edad: 34, fecha: '2026-12-05' }, '2026-11-30'), null);
  assert.equal(edadPropuesta({ edad: 0, fecha: '2026-12-05' }, '2026-12-07'), null);
});
