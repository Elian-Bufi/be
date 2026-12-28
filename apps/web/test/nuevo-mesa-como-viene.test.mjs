// Lo que contó en su chequeo semanal, arriba de las dos mesas.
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

const { comoViene, queSeCuenta } = await import('../src/app/nuevo/mesa/su-semana.ts');

const r = (hunger, hardest = 'NOTHING', extra = {}) => ({ hunger, energy: 'MEDIUM', rest: 'HIGH', hardest, message: null, answeredAt: '2026-12-01T00:00:00Z', corrected: false, ...extra });
const semana = (date, answer = null) => ({ date, answer });

test('lo último que contestó, y en cuántas se repite', () => {
  const v = comoViene({ weeks: [semana('2026-11-29', r('HIGH')), semana('2026-12-06', r('MEDIUM')), semana('2026-12-13'), semana('2026-12-20', r('HIGH', 'SCHEDULE', { message: 'Cené tarde.' })), semana('2026-12-27')] }, null);
  assert.deepEqual(v.dias, { desde: '2026-12-14', hasta: '2026-12-20' }, 'la sin responder no tapa la última que contestó');
  assert.deepEqual(v.respuestas.map((x) => [x.pregunta, x.respuesta, x.resalta, x.veces]), [['Hambre', 'Mucha', true, 2], ['Energía', 'Normal', false, 3], ['Descanso', 'Bien', false, 3], ['Lo que más le costó', 'Los horarios', true, null]]);
  assert.equal(v.mensaje, 'Cené tarde.');
  assert.equal(queSeCuenta(v), 'Se cuentan las 3 semanas que contestó.');
});

test('se cuentan las semanas del plan que hoy usa; si no contestó ninguna, todas', () => {
  const weeks = [semana('2026-12-06', r('HIGH')), semana('2026-12-13', r('HIGH')), semana('2026-12-20', r('HIGH'))];
  const conEste = comoViene({ weeks }, '2026-12-07');
  assert.deepEqual([conEste.semanas, conEste.conEstePlan, conEste.respuestas[0].veces], [2, true, 2]);
  assert.equal(queSeCuenta(conEste), 'Se cuentan las 2 semanas que contestó con el plan de hoy.');
  // El plan empezó en la mitad de la semana: esa habla más del de antes.
  const nuevo = comoViene({ weeks }, '2026-12-16');
  assert.deepEqual([nuevo.semanas, nuevo.conEstePlan], [3, false]);
  assert.equal(queSeCuenta(comoViene({ weeks: weeks.slice(0, 1) }, null)), null);
});

test('sin ninguna contestada no hay nada para mostrar', () => {
  assert.equal(comoViene({ weeks: [] }, null), null);
  assert.equal(comoViene({ weeks: [semana('2026-12-20')] }, null), null);
});
