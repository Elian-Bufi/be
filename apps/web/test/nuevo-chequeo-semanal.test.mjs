/**
 * El chequeo semanal en la ficha nueva (DL-261): cada semana al lado de lo que registró en sus siete días
 * (`app/nuevo/personas/ficha/general/semanas.ts`). Lo que no se sabe no es un cero, y BE no dice que una cosa cause la otra.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const S = await import('../src/app/nuevo/personas/ficha/general/semanas.ts');
const HOY = '2026-12-27';
const respondio = (mas = {}) => ({ hunger: 'MEDIUM', energy: 'MEDIUM', rest: 'MEDIUM', hardest: 'NOTHING', message: null, answeredAt: '2026-12-27T12:00:00.000Z', corrected: false, ...mas });
const semana = (date, answer = respondio()) => ({ date, answer });
const sesion = (dia, como = 'hecha') => ({ id: dia, dia, nombre: 'Día 1', como, contado: null, ejercicios: [] });
const NADA = { sesiones: null, comido: null };
const elDia = (d) => d.slice(8);

test('cada semana cuenta sus siete días: los seis anteriores y el suyo', () => {
  const [una, otra] = S.lasSemanas(
    [semana('2026-12-20'), semana('2026-12-27')],
    {
      sesiones: { todas: [sesion('2026-12-14'), sesion('2026-12-20'), sesion('2026-12-21'), sesion('2026-12-22', 'no-realizada')], sinLeer: [] },
      comido: { lo: { puntos: [{ date: '2026-12-13', n: 3 }, { date: '2026-12-15', n: 1 }, { date: '2026-12-16', n: 0 }] }, sinLeer: [] },
    },
    HOY,
  );
  assert.deepEqual([una.dias, una.sesiones, una.conComidas], [{ desde: '2026-12-14', hasta: '2026-12-20' }, 2, 1]);
  assert.deepEqual([otra.sesiones, otra.conComidas], [1, 0]);
});

test('lo que no se ve o falta leer no es un cero', () => {
  const [una] = S.lasSemanas([semana('2026-12-20')], NADA, HOY);
  assert.deepEqual([una.sesiones, una.conComidas], [null, null]);
  const sinLeer = [{ desde: '2026-12-20', hasta: '2026-12-27' }];
  const [a, b] = S.lasSemanas([semana('2026-12-13'), semana('2026-12-20')], { sesiones: { todas: [], sinLeer }, comido: null }, HOY);
  assert.deepEqual([a.sesiones, b.sesiones], [0, null]);
});

test('se abre en la última que respondió', () => {
  assert.equal(S.laDeEntrada([semana('2026-12-13'), semana('2026-12-20'), semana('2026-12-27', null)]), '2026-12-20');
  assert.equal(S.laDeEntrada([semana('2026-12-20', null), semana('2026-12-27', null)]), '2026-12-27');
  assert.equal(S.laDeEntrada([]), null);
});

test('dice cuándo pregunta, y apagado no dice nada', () => {
  const de = (mas) => S.cuandoPregunta({ status: 'ON', weekday: 7, nextDate: HOY, weeks: [], ...mas }, HOY, elDia);
  assert.equal(de({}), 'Se lo pregunta los domingos. Hoy le toca.');
  assert.equal(de({ weekday: 1, nextDate: '2026-12-28' }), 'Se lo pregunta los lunes. La próxima, el 28.');
  assert.equal(de({ status: 'OFF', nextDate: null }), null);
});

test('lo que coincide va con el número de cada semana, y sin decir que una cosa cause la otra', () => {
  const con = (date, sesiones, mas) => ({ ...semana(date, respondio(mas)), dias: { desde: date, hasta: date }, sesiones, conComidas: null });
  const cuatro = [con('2026-12-06', 1, { rest: 'LOW' }), con('2026-12-13', 3), con('2026-12-20', 0, { energy: 'LOW' }), con('2026-12-27', 4)];
  const dice = S.loQueCoincidio(cuatro, elDia);
  assert.match(dice, /06 \(1 sesión\) y 20 \(ninguna sesión\)/);
  assert.match(dice, /13 \(3 sesiones\) y 27 \(4 sesiones\)/);
  assert.match(dice, /no quiere decir que una cosa cause la otra\.$/);
  assert.equal(S.loQueCoincidio(cuatro.slice(0, 3), elDia), null, 'con una sola de un lado no hay qué comparar');
});

test('sin acceso no hay caja, y está también en la ficha de quien todavía no registró nada', () => {
  const leer = (f) => readFileSync(new URL(`../src/app/nuevo/personas/ficha/general/${f}`, import.meta.url), 'utf8');
  assert.match(leer('chequeo.tsx'), /if \(lectura\.motivo === 'NO_ESTA'\) return null;/);
  assert.match(leer('general.tsx'), /<ChequeoSemanal key="semanas" datos=\{null\} \/>/);
  assert.match(leer('general.tsx'), /alVerse\(<ChequeoSemanal datos=\{datos\} \/>\)/);
});
