import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agregarHecho, alrededorDe, copiaDeLaHistoria, enSemanas, historiaDesde, loQueDiceAlLado, loQueQuedoAbierto, serieDe, versionesDe, versionesParaAuditoria, vigentes, type Hecho, type Historia } from './historia';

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

test('una historia con un hecho que no entra no se arma a medias, y dice cuál', () => {
  const r = historiaDesde([hecho('a', '2026-01-01'), hecho('b', '2026-02-30', { cargado: '2026-03-01' })]);
  assert.deepEqual(r, { ok: false, motivo: 'b: La fecha no existe.' });
});

test('el peso: de 0,3 a 500 kilos, con los bordes adentro', () => {
  const va = (valor: number) => agregarHecho([], hecho('a', '2026-01-01', { valores: { peso: { valor, rango: null } } })).ok;
  assert.deepEqual([0.29, 0.3, 500, 500.1].map(va), [false, true, true, false]);
});

test('un nacimiento mal escrito no deja entrar cualquier fecha', () => {
  for (const nacimiento of ['ayer', '', undefined]) assert.equal(agregarHecho([], hecho('a', '1800-01-01'), nacimiento).ok, false, String(nacimiento));
});

test('a tantas semanas: 8 semanas son 56 días', () => {
  assert.deepEqual([enSemanas('2026-06-15', 8), enSemanas('2026-12-31', 1), enSemanas('2026-02-30', 1)], ['2026-08-10', '2027-01-07', null]);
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
  for (const id of ['a', 'b', 'c']) assert.deepEqual(versionesDe(h, id)!.versiones.map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(serieDe(h, 'creatinina').map((p) => p.valor), [1.3]);
  assert.equal(versionesDe(h, 'no'), null);
});

const AJENO = () => armar(creatinina('a', '2026-01-01', 9, { titulo: 'Serología positiva', texto: 'De Marta Gil', pide: [{ id: 'p', que: 'Repetir la serología', antesDe: null }] }), hecho('b', '2026-01-01', { cargado: '2026-01-02', titulo: 'Retirado', corrige: { hecho: 'a', porque: 'Era de Marta Gil', retira: true } }));
test('de lo retirado se lee solo cuándo y quién: ni el título, ni el texto, ni el motivo', () => {
  const h = AJENO();
  assert.equal(vigentes(h).length, 0);
  assert.deepEqual(loQueQuedoAbierto(h, '2026-12-31'), [], 'ni su número ni su pedido son de esta persona');
  for (const id of ['a', 'b']) assert.deepEqual(versionesDe(h, id), { versiones: [], retirado: { cuando: '2026-01-02', quien: { nombre: 'Irene Sosa', area: 'clinica' } } });
  const todo = JSON.stringify([copiaDeLaHistoria(h), versionesDe(h, 'a')]);
  assert.doesNotMatch(todo, /Marta|erolog|"valor"/);
  assert.match(motivo(h, hecho('c', '2026-01-01', { cargado: '2026-01-03', corrige: { hecho: 'b', porque: 'x', retira: true } })), /ya se retiró/);
});

test('el contenido retirado, solo para la auditoría, con nombre y motivo', () => {
  const p = { deAuditoria: true, quien: 'Ana Ruiz', motivo: 'Reclamo 14' };
  assert.deepEqual(versionesParaAuditoria(AJENO(), 'b', p)!.map((x) => x.titulo), ['Serología positiva', 'Retirado']);
  for (const mal of [{ deAuditoria: false }, { quien: ' ' }, { motivo: '' }]) assert.equal(versionesParaAuditoria(AJENO(), 'b', { ...p, ...mal }), null);
  assert.equal(versionesParaAuditoria(AJENO(), 'z', p), null);
});

test('un retiro por error se deshace con otro hecho, y vuelve todo', () => {
  const r = agregarHecho(AJENO(), creatinina('c', '2026-01-01', 9, { cargado: '2026-01-03', corrige: { hecho: 'b', porque: 'Era de ella' } }));
  assert.ok(r.ok);
  assert.deepEqual(vigentes(r.historia).map((x) => x.id), ['c']);
  assert.deepEqual(versionesDe(r.historia, 'a')!.versiones.map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(loQueQuedoAbierto(r.historia, '2026-12-31').map((a) => a.clase), ['sin-revisar', 'pedido'], 'el pedido también vuelve');
});

test('una copia trae cada hecho una vez, del más viejo al más nuevo', () => {
  const h = armar(hecho('b', '2026-02-01'), hecho('a', '2026-01-01', { cargado: '2026-02-02' }), hecho('b2', '2026-02-01', { cargado: '2026-02-03', corrige: { hecho: 'b', porque: 'x' } }));
  assert.deepEqual(copiaDeLaHistoria(h).map((v) => v.versiones.map((x) => x.id)), [['a'], ['b', 'b2']]);
});

test('una corrección no se lleva un resultado sin decirlo', () => {
  const h = armar(creatinina('a', '2026-01-01', 9));
  const c = (mas: Partial<Hecho>, x: Historia = h, de = 'a') => agregarHecho(x, hecho('c', '2026-01-01', { cargado: '2026-01-05', ...mas, corrige: { hecho: de, porque: 'Tenía un error', ...mas.corrige } }));
  const sin = c({});
  assert.match(sin.ok ? '' : sin.motivo, /Creatinina/);
  const conPresion = armar(hecho('p', '2026-01-01', { presion: { alta: 136, baja: 84 } }));
  const falta = (r: ReturnType<typeof agregarHecho>) => (r.ok ? '' : r.motivo);
  const corrige = (mas: Partial<Hecho>) => agregarHecho(conPresion, hecho('p2', '2026-01-01', { cargado: '2026-01-02', corrige: { hecho: 'p', porque: 'Estaba mal' }, ...mas }));
  assert.match(falta(corrige({})), /qué pasa con la presión/);
  assert.ok(corrige({ presion: { alta: 126, baja: 84 } }).ok && corrige({ corrige: { hecho: 'p', porque: 'Era de otra hoja', quita: ['presion'] } }).ok);
  assert.match(falta(corrige({ presion: { alta: 84, baja: 136 } })), /baja no puede ser/);
  const quita = c({ corrige: { hecho: 'a', porque: 'Era de otra hoja', quita: ['creatinina'] } });
  assert.ok(quita.ok && dicho(quita.historia).length === 0);
  assert.equal(c({}, AJENO(), 'b').ok, false, 'deshacer un retiro trae de vuelta lo que decía');
  const peso = armar(hecho('p', '2026-01-01', { valores: { peso: { valor: 60, rango: null } } }));
  const sinPeso = c({}, peso, 'p');
  assert.match(sinPeso.ok ? '' : sinPeso.motivo, /el peso/);
});

const NORA = { nombre: 'Nora', area: 'persona' } as const;
test('la persona no corrige lo de un profesional: lo suyo va al lado y se leen los dos', () => {
  const h = armar(hecho('dx', '2026-01-01'));
  assert.match(motivo(h, hecho('n', '2026-01-02', { autor: NORA, corrige: { hecho: 'dx', porque: 'No fue así' } })), /al lado/);
  const r = agregarHecho(h, hecho('n', '2026-01-02', { autor: NORA, origen: 'lo-conto', alLadoDe: 'dx' }));
  assert.ok(r.ok);
  assert.deepEqual(vigentes(r.historia).map((x) => x.id), ['dx', 'n']);
  assert.deepEqual(loQueDiceAlLado(r.historia, 'dx').map((x) => x.id), ['n']);
  assert.deepEqual(loQueDiceAlLado(r.historia, 'n'), []);
  assert.deepEqual(loQueDiceAlLado(r.historia, 'z'), []);
  assert.ok(agregarHecho(r.historia, hecho('n2', '2026-01-02', { cargado: '2026-01-03', autor: NORA, corrige: { hecho: 'n', porque: 'Me faltó algo' } })).ok, 'lo suyo sí lo corrige');
  assert.match(motivo(h, hecho('n', '2026-01-02', { autor: NORA, alLadoDe: 'z' })), /no está/);
  assert.match(motivo(AJENO(), hecho('n', '2026-01-02', { autor: NORA, alLadoDe: 'a' })), /no está/);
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
  for (const mal of [-5, 0.09, 25.1, 400]) assert.match(motivo(h, creatinina('b', '2026-01-11', mal)), /no puede ser/, String(mal));
  for (const bien of [0.1, 25]) assert.ok(agregarHecho(h, creatinina('b', '2026-01-11', bien)).ok, String(bien));
  const con = (valores: unknown) => motivo(h, hecho('b', '2026-01-11', { valores: valores as Hecho['valores'] }));
  assert.match(con({ inventado: { valor: 1, rango: null } }), /no conoce/);
  assert.match(con({ toString: { valor: 1, rango: null } }), /no conoce/);
  assert.match(con({ peso: { valor: 600, rango: null } }), /no puede ser/);
  assert.match(con({ tsh: { valor: 1, comparador: '~', rango: null } }), /signo/);
  assert.match(con({ tsh: undefined }), /número/);
  assert.match(motivo(h, hecho('b', '1899')), /naciera/);
  assert.ok(agregarHecho(h, hecho('b', '1900', { cargado: '2026-01-11' })).ok);
  for (const [fecha, entra] of [['1963-05-13', false], ['1963-04', false], ['1962', false], ['1963-05-14', true], ['1963-05', true], ['1963', true]] as const) assert.equal(agregarHecho(h, hecho('b', fecha, { cargado: '2026-01-11' }), '1963-05-14').ok, entra, fecha);
  for (const fecha of ['2026-13', '2026-1', '26', '2026-02-30', '']) assert.match(motivo(h, hecho('b', fecha, { cargado: '2026-01-11' })), /no existe/, fecha);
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

/** Lo abierto en corto: «b:2» es el resultado b, con dos sin mirar; «a≠b» es una contradicción; un pedido va con su nombre. */
const dicho = (h: Historia, hoy = '2026-12-31') => loQueQuedoAbierto(h, hoy).map((a) => (a.clase === 'sin-revisar' ? `${a.punto.hecho.id}:${a.cuantos}` : a.clase === 'contradiccion' ? a.puntos.map((p) => p.hecho.id).join('≠') : [a.pedido.id, ...a.faltan].join('/')));
const conRango = (desde: number | null, hasta: number | null) => ({ valores: { creatinina: { valor: 1, rango: { desde, hasta } } } });

test('lo abierto: un resultado que no se puede comparar no cierra al de antes', () => {
  const alta = creatinina('a', '2026-01-01', 9);
  assert.deepEqual(dicho(armar(alta, creatinina('b', '2026-02-01', 9, { valores: { creatinina: { valor: 9, rango: null } } }))), ['a:1'], 'sin rango');
  assert.deepEqual(dicho(armar(alta, creatinina('b', '2026-02-01', 1, conRango(1.1, 0.5)))), ['a:1'], 'con el rango al revés');
  assert.deepEqual(dicho(armar(alta, creatinina('b', '2026-02-01', 1, { valores: { creatinina: { valor: 5, comparador: '<', rango: { desde: 0.5, hasta: 1.1 } } } }))), ['a:1'], 'no se sabe si quedó adentro');
  assert.deepEqual(dicho(armar(alta, creatinina('b', '2026-02-01', 9), creatinina('c', '2026-03-01', 1))), [], 'uno adentro, y posterior, sí');
  assert.deepEqual(dicho(armar(creatinina('c', '2025-12-31', 1, { cargado: '2026-01-01' }), alta)), ['a:1'], 'uno anterior no');
});

test('lo abierto: dos del mismo día que se contradicen, en cualquier orden de carga', () => {
  const [alto, bien] = [creatinina('a', '2026-01-01', 9), creatinina('b', '2026-01-01', 1)];
  assert.deepEqual(dicho(armar(alto, bien)), ['a≠b']);
  assert.deepEqual(dicho(armar(bien, alto)), ['a≠b']);
  assert.deepEqual(dicho(armar(bien, alto, creatinina('c', '2026-02-01', 1))), [], 'uno posterior y adentro lo cierra');
  assert.deepEqual(dicho(armar(bien, alto, hecho('m', '2026-01-02', { reviso: [{ hecho: 'a', valor: 'creatinina' }] }))), [], 'y que alguien lo mire, también');
  assert.deepEqual(dicho(armar(alto, creatinina('b', '2026-01-01', 8))), ['b:2'], 'los dos afuera y del mismo lado no se contradicen');
  assert.deepEqual(dicho(armar(alto, creatinina('b', '2026-01-01', 0.2))), ['a≠b'], 'uno arriba y otro abajo, sí');
  assert.deepEqual(dicho(armar(alto, creatinina('b', '2026-01-01', 1, { valores: { creatinina: { valor: 1, rango: null } } }))), ['a:1']);
});

test('lo abierto: una fecha a medias no va al gráfico, pero no se pierde', () => {
  const h = armar(creatinina('a', '2026-10', 9, { cargado: '2026-11-05' }));
  assert.deepEqual(serieDe(h, 'creatinina'), []);
  assert.deepEqual(dicho(h), ['a:1']);
  assert.deepEqual(dicho(armar(creatinina('a', '2026-10', 9, { cargado: '2026-11-05' }), creatinina('b', '2026-10-31', 1, { cargado: '2026-11-06' }))), ['a:1'], 'pudo ser el mismo día: no lo cierra');
  assert.deepEqual(dicho(armar(creatinina('a', '2026-10', 9, { cargado: '2026-11-05' }), creatinina('b', '2026-11-01', 1, { cargado: '2026-11-06' }))), []);
  assert.deepEqual(dicho(armar(creatinina('a', '2026-10-15', 9), creatinina('b', '2026', 1, { cargado: '2026-11-06' }))), ['a:1']);
});

test('lo abierto: «>» y «<» llegan como cualquier otro', () => {
  const con = (valor: number, comparador: '<' | '>') => creatinina('a', '2026-01-01', 1, { valores: { creatinina: { valor, comparador, rango: { desde: 0.5, hasta: 1.1 } } } });
  assert.deepEqual(dicho(armar(con(20, '>'))), ['a:1']);
  assert.deepEqual(dicho(armar(con(0.3, '<'))), ['a:1']);
  assert.deepEqual(dicho(armar(con(5, '<'))), []);
  const punto = serieDe(armar(con(20, '>')), 'creatinina')[0];
  assert.deepEqual([punto.valor, punto.comparador, punto.lugar], [20, '>', 'por-encima']);
  assert.ok(agregarHecho([], con(0.05, '<')).ok, 'el límite del aparato puede ser menos de lo posible');
});

test('lo abierto: un resultado fuera de rango que nadie miró', () => {
  const ab = (...h: Hecho[]) => dicho(armar(...h));
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1)), []);
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), creatinina('b', '2026-02-01', 1.3)), ['b:2']);
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), creatinina('b', '2026-02-01', 1)), [], 'después dio adentro');
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'creatinina' }] })), []);
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'creatinina' }] }), creatinina('b', '2026-02-01', 1.3)), ['b:1'], 'el nuevo todavía no lo miró nadie');
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('k', '2026-01-02', { valores: { potasio: { valor: 9, rango: { desde: 3.5, hasta: 5 } } } }), hecho('c', '2026-01-05', { reviso: [{ hecho: 'k', valor: 'potasio' }] })), ['a:1'], 'miró otra cosa');
  assert.deepEqual(ab(creatinina('a', '2026-01-01', 1.2), hecho('c', '2026-01-05', { reviso: [{ hecho: 'a', valor: 'creatinina' }] }), creatinina('d', '2026-01-01', 1.9, { cargado: '2026-01-06', corrige: { hecho: 'a', porque: 'El laboratorio lo corrigió' } })), ['d:1'], 'el número corregido no lo vio nadie');
});

test('lo abierto: un pedido sin respuesta, con fecha o sin fecha', () => {
  const pide = hecho('p', '2026-06-29', { pide: [{ id: 'tsh', que: 'Repetir la TSH', antesDe: '2026-08-24' }, { id: 'dmo', que: 'Densitometría', antesDe: null }] });
  const de = (hoy: string, ...h: Hecho[]) => loQueQuedoAbierto(armar(pide, ...h), hoy).map((a) => (a.clase === 'pedido' ? [a.pedido.id, a.vencido] : []));
  assert.deepEqual(de('2026-08-24'), [['tsh', false], ['dmo', false]]);
  assert.deepEqual(de('2026-08-25'), [['tsh', true], ['dmo', false]]);
  assert.deepEqual(de('2026-12-31', hecho('r', '2026-08-20', { contesta: [{ pedido: 'tsh' }] })), [['dmo', false]]);
});

const BIOPSIA = hecho('c1', '2026-09-01', { pide: [{ id: 'bx', que: 'Biopsia', antesDe: '2026-10-01' }] });
test('corregir un hecho no borra lo que pidió', () => {
  const corregido = hecho('c2', '2026-09-01', { cargado: '2026-09-02', corrige: { hecho: 'c1', porque: 'Un error de tipeo' } });
  assert.deepEqual(dicho(armar(BIOPSIA, corregido)), ['bx']);
  const a = loQueQuedoAbierto(armar(BIOPSIA, corregido), '2026-12-31')[0];
  assert.equal(a.clase === 'pedido' && a.hecho.id, 'c2', 'se lee el hecho que vale');
  const conOtraFecha = armar(BIOPSIA, { ...corregido, pide: [{ id: 'bx', que: 'Biopsia', antesDe: '2027-01-01' }] });
  const b = loQueQuedoAbierto(conOtraFecha, '2026-12-31')[0];
  assert.equal(b.clase === 'pedido' && b.vencido, false, 'vale la última vez que se escribió');
});

test('un pedido se cierra con su respuesta o con un motivo escrito', () => {
  const con = (mas: Partial<Hecho>, fecha = '2026-09-15') => agregarHecho(armar(BIOPSIA), hecho('r', fecha, mas));
  const cierra = (r: ReturnType<typeof con>) => (r.ok ? dicho(r.historia) : r.motivo);
  assert.deepEqual(cierra(con({ contesta: [{ pedido: 'bx' }] })), []);
  assert.deepEqual(cierra(con({ retiraPedido: [{ pedido: 'bx', porque: 'Ya no hace falta' }] })), []);
  assert.match(String(cierra(con({ retiraPedido: [{ pedido: 'bx', porque: ' ' }] }))), /motivo/);
  assert.match(String(cierra(con({ retiraPedido: [{ pedido: 'bx', porque: 'No quiero' }], autor: NORA }))), /profesional/);
  assert.match(String(cierra(con({ contesta: [{ pedido: 'bx' }], origen: 'lo-conto', autor: NORA }))), /papel/);
  assert.match(String(cierra(con({ contesta: [{ pedido: 'no' }] }))), /no está/);
  assert.match(String(cierra(con({ retiraPedido: [{ pedido: 'no', porque: 'x' }] }))), /no está/);
  assert.ok(con({ contesta: [{ pedido: 'bx' }] }, '2026-09-01').ok, 'el mismo día sí');
  assert.match(motivo(armar(BIOPSIA), hecho('r', '2026-08-31', { cargado: '2026-09-15', contesta: [{ pedido: 'bx' }] })), /antes de que se haga/);
});

test('si se retira la respuesta, el pedido vuelve a quedar abierto', () => {
  const informe = hecho('inf', '2026-09-15', { contesta: [{ pedido: 'bx' }] });
  assert.deepEqual(dicho(armar(BIOPSIA, informe, hecho('x', '2026-09-15', { cargado: '2026-09-20', corrige: { hecho: 'inf', porque: 'Era de otra persona', retira: true } }))), ['bx']);
});

test('un pedido de varios estudios sigue abierto hasta que estén todos', () => {
  const p = hecho('p', '2026-10-05', { pide: [{ id: 'antes', que: 'Los de antes de operar', antesDe: null, partes: ['Análisis', 'Electro'] }] });
  const r = (id: string, ...partes: string[]) => hecho(id, '2026-11-24', { contesta: [{ pedido: 'antes', partes }] });
  assert.deepEqual(dicho(armar(p)), ['antes/Análisis/Electro']);
  assert.deepEqual(dicho(armar(p, r('a', 'Análisis'))), ['antes/Electro']);
  assert.deepEqual(dicho(armar(p, r('a', 'Análisis'), r('b', 'Electro'))), []);
  assert.match(motivo(armar(p), r('a')), /cuáles/);
  assert.match(motivo(armar(p), r('a', 'Placa')), /no tiene/);
  for (const partes of [[], [' '], ['A', 'A']]) assert.match(motivo([], hecho('p', '2026-10-05', { pide: [{ id: 'x', que: 'x', antesDe: null, partes }] })), /partes/);
});

test('un pedido: con nombre, con fecha que existe y sin repetir', () => {
  const pide = (...p: { id: string; que: string; antesDe: string | null }[]) => motivo(armar(BIOPSIA), hecho('z', '2026-09-02', { pide: p }));
  assert.match(pide({ id: 'bx', que: 'Otra', antesDe: null }), /identificación/);
  assert.match(pide({ id: 'n', que: 'Uno', antesDe: null }, { id: 'n', que: 'Dos', antesDe: null }), /identificación/);
  assert.match(pide({ id: 'n', que: ' ', antesDe: null }), /qué se pide/);
  assert.match(pide({ id: 'n', que: 'Uno', antesDe: '2026-02-30' }), /no existe/);
});

test('revisar es de un profesional, sobre un resultado que existe y que ya estaba', () => {
  const h = armar(creatinina('lab', '2026-10-01', 9));
  const mira = (mas: Partial<Hecho>, fecha = '2026-10-02', x: Historia = h) => motivo(x, hecho('m', fecha, { cargado: '2026-10-02', ...mas }));
  assert.match(mira({ reviso: [{ hecho: 'nada', valor: 'creatinina' }] }), /no está/);
  assert.match(mira({ reviso: [{ hecho: 'lab', valor: 'tsh' }] }), /no está/);
  assert.match(mira({ reviso: [{ hecho: 'lab', valor: 'creatinina' }] }, '2026-09-30'), /antes de que exista/);
  assert.match(mira({ reviso: [{ hecho: 'lab', valor: 'creatinina' }], autor: NORA }), /profesional/);
  assert.match(mira({ reviso: [{ hecho: 'a', valor: 'creatinina' }] }, '2026-10-02', AJENO()), /no está/);
  assert.ok(agregarHecho(h, hecho('m', '2026-10-01', { reviso: [{ hecho: 'lab', valor: 'creatinina' }] })).ok, 'el mismo día sí');
});