/**
 * Una fecha sin hora («2027-01-28») es ese día y no el anterior. El plan decía «1 ene – 28 ene» arriba y «Termina el 27 ene»
 * abajo: `new Date` la leía como la medianoche de UTC, que en Buenos Aires todavía es el 27.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

process.env.TZ = 'America/Argentina/Buenos_Aires';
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
const { dia, diaEnUnaFrase, diaSinElAnioEnCurso } = await import('../src/lib/formato.ts');
const AHORA = new Date('2027-01-01T12:00:00-03:00');

test('FS-01 · una fecha sin hora no se corre de día, tampoco el primero del mes ni el del año', () => {
  assert.match(diaSinElAnioEnCurso('2027-01-28', AHORA), /^28 /);
  assert.match(dia('2027-03-01'), /^1 .*mar.*2027$/);
  assert.match(diaSinElAnioEnCurso('2027-01-01', AHORA), /^1 (?:de )?ene/);
  assert.doesNotMatch(diaSinElAnioEnCurso('2027-01-01', AHORA), /2026/);
  assert.match(diaEnUnaFrase('2027-01-28', AHORA), /^jueves 28 de enero$/);
});

test('FS-02 · un instante sigue yendo en la hora de quien mira', () => {
  assert.match(diaSinElAnioEnCurso('2027-01-28T02:30:00.000Z', AHORA), /^27 /);
  assert.match(diaSinElAnioEnCurso('2027-01-28T03:30:00.000Z', AHORA), /^28 /);
});

const { elPeriodoEnPalabras } = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/reglas.ts');
const { lasFechasDe } = await import('../src/app/nuevo/personas/ficha/entrenamiento/las-sesiones.ts');
const llano = (s) => s.replaceAll('\u00a0', ' ');

test('FS-03 · entre dos fechas del mismo año pasado, el año se dice una sola vez', () => {
  assert.equal(llano(elPeriodoEnPalabras({ desde: '2026-11-08', hasta: '2026-12-08' }, '2027-01-01')), 'del 8 de noviembre al 8 de diciembre de 2026');
  assert.equal(llano(elPeriodoEnPalabras({ desde: '2025-12-20', hasta: '2026-01-10' }, '2027-01-01')), 'del 20 de diciembre de 2025 al 10 de enero de 2026');
  assert.equal(llano(elPeriodoEnPalabras({ desde: '2027-02-01', hasta: '2027-03-01' }, '2027-03-09')), 'del 1 de febrero al 1 de marzo');
  assert.equal(llano(lasFechasDe({ desde: '2026-11-08', hasta: '2026-12-08' }, '2027-01-01')).match(/2026/g).length, 1);
});

test('FS-04 · el calendario se abre en el año que tiene más de los días que se miran', async () => {
  const { puntaQueSeAbre } = await import('../src/app/nuevo/personas/ficha/general/mirada.ts');
  assert.equal(puntaQueSeAbre({ desde: '2026-10-05', hasta: '2027-01-01' }), '2026-10-05');
  assert.equal(puntaQueSeAbre({ desde: '2026-12-20', hasta: '2027-02-01' }), '2027-02-01');
  assert.equal(puntaQueSeAbre({ desde: '2026-10-05', hasta: '2026-12-30' }), '2026-12-30');
  // Cerca del empate, manda el año con más días: 32 de un lado contra 40 del otro.
  assert.equal(puntaQueSeAbre({ desde: '2026-11-30', hasta: '2027-02-09' }), '2027-02-09');
  assert.equal(puntaQueSeAbre({ desde: '2026-11-22', hasta: '2027-02-01' }), '2026-11-22');
});
