/**
 * El tiempo que se mira en las revisiones y en la bitácora (`app/nuevo/personas/ficha/revisiones/tiempo.ts`): qué tramo, dónde cae
 * cada día y cómo se dice una fecha.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const T = await import('../src/app/nuevo/personas/ficha/revisiones/tiempo.ts');
const { diasEntreFechas, sumarDias } = await import('../../../packages/domain/dist/index.js');

const HOY = '2026-12-25';
const U = '\u00a0';

test('con poco más de un año se ve todo desde el comienzo, y no se corta el primer plan', () => {
  assert.deepEqual(T.tramosDe('2025-12-11', HOY), [{ desde: '2025-12-11', hasta: HOY }]);
  assert.equal(T.nombreDelTramo(T.tramosDe('2025-12-11', HOY), 0), 'Desde el comienzo');
});

test('con unos días de seguimiento el eje igual tiene tres meses', () => {
  for (const comienzo of ['2026-12-20', HOY, null, '2027-03-01']) assert.deepEqual(T.tramosDe(comienzo, HOY), [{ desde: '2026-09-26', hasta: HOY }], String(comienzo));
});

test('con más de un año se mira de a doce meses, sin dejar días afuera ni repetirlos', () => {
  const tramos = T.tramosDe('2024-02-10', HOY);
  assert.equal(tramos.length, 3);
  assert.equal(tramos[0].hasta, HOY);
  for (const [i, t] of tramos.entries()) {
    assert.equal(diasEntreFechas(t.desde, t.hasta), 364);
    if (i > 0) assert.equal(t.hasta, sumarDias(tramos[i - 1].desde, -1));
  }
  assert.ok(tramos.at(-1).desde <= '2024-02-10', 'el comienzo entra');
  assert.equal(T.nombreDelTramo(tramos, 0), 'Los últimos 12 meses');
  assert.equal(T.nombreDelTramo(tramos, 1), `dic${U}2024 a dic${U}2025`);
  assert.equal(T.elTramo(tramos, 2), tramos[2]);
  assert.equal(T.elTramo(tramos, 9), tramos[0], 'uno que no hay es el de hoy');
});

test('se lee de a un año, de atrás para adelante, y las partes se tocan', () => {
  assert.deepEqual(T.enPartes('2026-01-01', HOY), [{ desde: '2026-01-01', hasta: HOY }]);
  const partes = T.enPartes('2025-11-28', HOY);
  assert.deepEqual([partes.length, partes[0].desde, partes.at(-1).hasta], [2, '2025-11-28', HOY]);
  assert.equal(sumarDias(partes[0].hasta, 1), partes[1].desde);
  for (const p of partes) assert.ok(diasEntreFechas(p.desde, p.hasta) < 366);
});

test('cada día tiene su lugar; el de afuera queda en el borde y un período se recorta al eje', () => {
  const eje = T.ejeDe({ desde: '2026-01-01', hasta: '2026-01-10' });
  assert.equal(eje.dias, 10);
  assert.deepEqual(['2026-01-01', '2026-01-10', '2025-12-01', '2026-02-01'].map((d) => T.lugarDe(eje, d)), [5, 95, 5, 95]);
  assert.deepEqual(T.bandaDe(eje, '2026-01-02', '2026-01-03'), { de: 10, a: 30 });
  assert.deepEqual(T.bandaDe(eje, '2025-12-20', '2026-01-02'), { de: 0, a: 20 });
  assert.equal(T.bandaDe(eje, '2025-12-20', '2025-12-31'), null);
});

test('los meses del eje dicen su nombre, enero dice el año, y lo que todavía no pasó entra si hace falta', () => {
  const eje = T.ejeDe({ desde: '2026-11-15', hasta: HOY }, '2027-01-20');
  assert.deepEqual(eje.meses.map((m) => m.texto), ['dic', '2027']);
  assert.equal(eje.hasta, '2027-01-20');
  assert.equal(T.ejeDe({ desde: '2026-11-15', hasta: HOY }, '2026-12-01').hasta, HOY);
});

test('las marcas que se pisan se separan lo justo, en orden y sin irse del borde', () => {
  assert.deepEqual(T.separados([10, 50], 20, 0, 100), [10, 50], 'las que no se pisan quedan donde estaban');
  assert.deepEqual(T.separados([50, 50], 20, 0, 100), [40, 60]);
  assert.deepEqual(T.separados([0, 1, 2], 20, 10, 100), [10, 30, 50]);
  assert.deepEqual(T.separados([99, 99], 20, 10, 90), [70, 90]);
  const salen = T.separados([5, 6, 7, 40, 41, 88, 90, 90], 10, 5, 95);
  salen.forEach((x, i) => assert.ok(i === 0 || x - salen[i - 1] >= 10 - 1e-9));
});

test('una fecha lleva el año solo si es de otro', () => {
  assert.equal(T.elDiaLargo('2026-12-14', HOY), `14${U}de${U}diciembre`);
  assert.equal(T.elDiaLargo('2025-12-14', HOY), `14${U}de${U}diciembre${U}de${U}2025`);
  assert.equal(T.delAl('2026-11-08', '2026-12-08', HOY), `del 8${U}nov al 8${U}dic`);
  assert.equal(T.delAl('2026-12-14', '2026-12-14', HOY), `el 14${U}dic`);
  // De otro año, el año va una sola vez; entre dos años, cada uno con el suyo.
  assert.equal(T.delAl('2026-10-22', '2026-11-22', '2027-01-01'), `del 22${U}oct al 22${U}nov${U}2026`);
  assert.equal(T.delAl('2026-12-20', '2027-01-05', '2027-01-06'), `del 20${U}dic${U}2026 al 5${U}ene`);
  assert.equal(T.delAl('2025-12-20', '2026-01-05', '2027-01-06'), `del 20${U}dic${U}2025 al 5${U}ene${U}2026`);
});

test('cuánto dura se dice en lo que mejor lo dice', () => {
  assert.deepEqual([1, 6, 35, 84, 139].map(T.cuantoTiempo), [`1${U}día`, `6${U}días`, `5${U}semanas`, `12${U}semanas`, `5${U}meses`]);
  assert.equal(T.cuantoDura({ desde: '2025-12-11', hasta: HOY }), 'Un año');
  assert.equal(T.cuantoDura({ desde: '2026-09-26', hasta: HOY }), `3${U}meses`);
});
