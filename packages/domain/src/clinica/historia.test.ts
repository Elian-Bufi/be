import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agregarHecho, alrededorDe, historiaDesde, loQueQuedoAbierto, serieDe, versionesDe, vigentes, type Hecho, type Historia } from './historia';

const hecho = (id: string, fecha: string, mas: Partial<Hecho> = {}): Hecho => ({ id, fecha, cargado: fecha.length === 10 ? fecha : '2023-01-01', autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'consulta', clase: 'consulta', titulo: id, ...mas });
const creatinina = (id: string, fecha: string, valor: number, mas: Partial<Hecho> = {}) => hecho(id, fecha, { clase: 'laboratorio', origen: 'laboratorio', valores: { creatinina: { valor, rango: { desde: 0.5, hasta: 1.1 } } }, ...mas });
const armar = (...h: Hecho[]): Historia => {
  const r = historiaDesde(h);
  assert.ok(r.ok, r.ok ? '' : r.motivo);
  return r.historia;
};
const motivo = (h: Historia, x: Hecho): string => {
  const r = agregarHecho(h, x);
  assert.equal(r.ok, false);
  return r.ok ? '' : r.motivo;
};

test('nada se pisa: la historia de antes queda igual y no se puede tocar', () => {
  const antes = armar(creatinina('a', '2026-01-01', 1));
  const r = agregarHecho(antes, creatinina('a2', '2026-01-01', 1.2, { cargado: '2026-01-05', corrige: { hecho: 'a', porque: 'Se cargó mal' } }));
  assert.ok(r.ok);
  assert.equal(antes.length, 1);
  assert.equal(r.historia.length, 2);
  assert.equal(r.historia[0].valores!.creatinina!.valor, 1, 'el primero sigue diciendo lo que decía');
  assert.throws(() => { (r.historia as Hecho[]).push(hecho('z', '2026-01-01')); });
  assert.throws(() => { (r.historia[0].valores!.creatinina as { valor: number }).valor = 9; });
});

test('lo que carga quien escribe no queda atado a la historia', () => {
  const x = creatinina('a', '2026-01-01', 1);
  const h = armar(x);
  (x.valores!.creatinina as { valor: number }).valor = 99;
  assert.equal(h[0].valores!.creatinina!.valor, 1);
});

test('una corrección vale, y se puede ver lo que decía antes', () => {
  const h = armar(creatinina('a', '2026-01-01', 1), creatinina('b', '2026-01-01', 1.2, { cargado: '2026-01-05', corrige: { hecho: 'a', porque: 'Era de otra hoja' } }), creatinina('c', '2026-01-01', 1.3, { cargado: '2026-01-06', corrige: { hecho: 'b', porque: 'Otra vez' } }));
  assert.deepEqual(vigentes(h).map((x) => x.id), ['c']);
  for (const id of ['a', 'b', 'c']) assert.deepEqual(versionesDe(h, id).map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(serieDe(h, 'creatinina').map((p) => p.valor), [1.3]);
  assert.deepEqual(versionesDe(h, 'no'), []);
});

test('lo retirado no vale, pero queda', () => {
  const h = armar(hecho('a', '2026-01-01'), hecho('b', '2026-01-01', { cargado: '2026-01-02', corrige: { hecho: 'a', porque: 'Era de otra persona', retira: true } }));
  assert.equal(vigentes(h).length, 0);
  assert.equal(versionesDe(h, 'a').length, 2);
  assert.match(motivo(h, hecho('c', '2026-01-01', { cargado: '2026-01-03', corrige: { hecho: 'b', porque: 'x' } })), /retiró/);
});

test('lo que no entra', () => {
  const h = armar(hecho('a', '2026-01-10'));
  assert.match(motivo(h, hecho('a', '2026-01-11')), /identificación/);
  assert.match(motivo(h, hecho('b', '2026-02-30')), /no existe/);
  assert.match(motivo(h, hecho('b', '2026-01-12', { cargado: '2026-01-11' })), /todavía no pasó/);
  assert.match(motivo(h, hecho('b', '2026-01-01', { cargado: '2026-01-09' })), /anterior a la última/);
  assert.match(motivo(h, hecho('b', '2026-01-11', { corrige: { hecho: 'z', porque: 'x' } })), /no está/);
  assert.match(motivo(h, hecho('b', '2026-01-11', { corrige: { hecho: 'a', porque: ' ' } })), /por qué/);
  assert.match(motivo(h, hecho('b', '2026-01-11', { autor: { nombre: ' ', area: 'clinica' } })), /quién/);
  assert.match(motivo(h, creatinina('b', '2026-01-11', NaN)), /número/);
  const dos = armar(hecho('a', '2026-01-10'), hecho('b', '2026-01-10', { corrige: { hecho: 'a', porque: 'x' } }));
  assert.match(motivo(dos, hecho('c', '2026-01-10', { corrige: { hecho: 'a', porque: 'x' } })), /última versión/);
});

test('un año solo se guarda como año y no entra en un gráfico', () => {
  const h = armar(hecho('v', '1994', { valores: { peso: { valor: 60, rango: null } } }));
  assert.equal(h[0].fecha, '1994');
  assert.deepEqual(serieDe(h, 'peso'), []);
  assert.deepEqual(alrededorDe(h, h[0], 30), []);
});

test('lo que pasaba alrededor: de un lado y del otro, lo cercano primero', () => {
  const h = armar(hecho('lejos', '2026-01-01'), hecho('antes', '2026-05-20'), hecho('hoy', '2026-06-15'), hecho('despues', '2026-06-22'), hecho('borde', '2026-07-15'), hecho('fuera', '2026-07-16'));
  assert.deepEqual(alrededorDe(h, h[2], 30).map((x) => x.id), ['despues', 'antes', 'borde']);
});

test('lo abierto: un resultado fuera de rango que nadie miró', () => {
  const ab = (...h: Hecho[]) => loQueQuedoAbierto(armar(...h), '2026-12-31').map((a) => (a.clase === 'sin-revisar' ? `${a.punto.hecho.id}:${a.cuantos}` : a.pedido.id));
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1)), []);
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), creatinina('b', '2026-02-01', 1.3)), ['b:2']);
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), creatinina('b', '2026-02-01', 1)), [], 'después dio adentro');
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'creatinina' }] })), []);
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'creatinina' }] }), creatinina('b', '2026-02-01', 1.3)), ['b:1'], 'el nuevo todavía no lo miró nadie');
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'potasio' }] })), ['a:1'], 'miró otra cosa');
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'creatinina' }] }), creatinina('d', '2026-01-01', 1.9, { cargado: '2026-01-06', corrige: { hecho: 'a', porque: 'El laboratorio lo corrigió' } })), ['d:1'], 'el número corregido no lo vio nadie');
});

test('lo abierto: un pedido sin respuesta, con fecha o sin fecha', () => {
  const pide = hecho('p', '2026-06-29', { pide: [{ id: 'tsh', que: 'Repetir la TSH', antesDe: '2026-08-24' }, { id: 'dmo', que: 'Densitometría', antesDe: null }] });
  const de = (hoy: string, ...h: Hecho[]) => loQueQuedoAbierto(armar(pide, ...h), hoy).map((a) => (a.clase === 'pedido' ? [a.pedido.id, a.vencido] : []));
  assert.deepEqual(de('2026-08-24'), [['tsh', false], ['dmo', false]]);
  assert.deepEqual(de('2026-08-25'), [['tsh', true], ['dmo', false]]);
  assert.deepEqual(de('2026-12-31', hecho('r', '2026-08-20', { contesta: ['tsh'] })), [['dmo', false]]);
});