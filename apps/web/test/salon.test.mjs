/**
 * DL-273 · el salón de un gimnasio en 3D: cómo se guarda, qué máquina es cada equipo y qué entiende el motor de lo que BE le da.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { abrirElMotor } from './motor-en-node.mjs';

register('./cargar-pantallas.mjs', import.meta.url);

const S = await import('../src/app/nuevo/maquinas/salon/reglas.ts');
const L = await import('../src/app/abrir/maquina/donde.ts');
const { alSalir, guardadoDelSalon, esElMismo, faltaGuardar, recibir, PAUSA_ANTES_DE_GUARDAR } = await import('../src/app/nuevo/maquinas/salon/guardado.ts');
const D = await import('../../../packages/domain/dist/index.js');
const { avisoAlPerderla, avisoDe, destinoSeguro, retornoDeLaPagina } = await import('../src/lib/copy.ts');
const { salonesAbiertos } = await import('../src/app/nuevo/datos/salones-abiertos.ts');
const { loQueSePierde, siQuedaAlgoSinGuardar } = await import('../src/lib/al-salir-de-la-sesion.ts');
const { Cuentas, EstadoDelGuardado, SiNoSeGuardo } = await import('../src/app/nuevo/maquinas/salon/salon.tsx');
const { SalonSin3D } = await import('../src/app/nuevo/maquinas/salon/sin-3d.tsx');
const { dibujoDelQr } = await import('../src/components/codigo-qr.tsx');
const { Plano } = await import('../src/app/abrir/maquina/donde-esta.tsx');
const html = (que, props) => renderToStaticMarkup(createElement(que, props));
const unRato = () => new Promise((r) => setTimeout(r, 5));
const leer = (ruta) => readFileSync(new URL(`../src/app/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const motor = (nombre) => readFileSync(new URL(`../public/gimnasio-3d/${nombre}`, import.meta.url), 'utf8');

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const maquina = (n, name, mas = {}) => D.MaquinaSchema.parse({ machineId: id(n), code: 'K7QM2XWP', name, spot: null, state: 'ACTIVE', exercises: [{ exerciseId: id(900 + n), name }], openings: { last7Days: 0, last30Days: 3, total: 9 }, createdAt: '2026-12-30T12:00:00.000Z', ...mas });
const eq = (n, k, mas = {}) => ({ id: n, k, x: n / 2, z: 0, r: 0, p: 0, ...mas });
const salon = (equipos = [], mas = {}) =>
  D.SalonSchema.parse({ modelo: null, nombre: 'Mitre', ancho: 12, fondo: 9, alto: 3.2, acento: '#27d5f9', marco: 'grafito', color: null, P: [[-6, -4.5], [6, -4.5], [6, 4.5], [-6, 4.5]], T: [{ t: 'listones', c: 1 }, { t: 'liso' }, { t: 'vidrio', e: 0.5 }, { t: 'espejo' }], pisos: [{}], escaleras: [], columnas: [], zonas: [], muros: [], eq: equipos, ...mas });

// ─── Guardar ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Un BE de mentira, con las mismas reglas que el de verdad: versión por versión, y repetir lo guardado no suma otra. */
function beDeMentira({ plan = null, version = 'v0' } = {}) {
  const be = { plan, version, mandados: [], reloj: [], fallan: [] };
  const con = {
    mandar: async (v, p) => {
      be.mandados.push([v, p.nombre]);
      await be.demora?.();
      const falla = be.fallan.shift();
      if (falla === 'se-pierde-antes') return { tipo: 'incierto' };
      if (falla && typeof falla === 'object') return falla;
      const r = be.plan && esElMismo(be.plan, p) ? { tipo: 'quedo' } : v === be.version ? { tipo: 'quedo' } : { tipo: 'otra-version' };
      if (r.tipo === 'otra-version') return r;
      if (!be.plan || !esElMismo(be.plan, p)) Object.assign(be, { plan: structuredClone(p), version: `v${Number(be.version.slice(1)) + 1}` });
      if (falla === 'se-pierde-la-respuesta') return { tipo: 'incierto' };
      return { tipo: 'quedo', version: be.version, savedAt: '2027-01-01T12:00:00.000Z' };
    },
    leer: async () => (be.noLee ? { tipo: 'no' } : { tipo: 'lista', valor: { version: be.version, savedAt: '2027-01-01T12:00:00.000Z', plan: structuredClone(be.plan) } }),
    esperar: (f, ms) => {
      const t = { f, ms };
      be.reloj.push(t);
      return () => void be.reloj.splice(be.reloj.indexOf(t), 1);
    },
  };
  be.pasaElRato = async () => {
    for (const t of be.reloj.splice(0)) t.f();
    await new Promise((r) => setTimeout(r, 5));
  };
  be.otraPersona = (p) => Object.assign(be, { plan: p, version: `v${Number(be.version.slice(1)) + 1}` });
  be.abrir = () => guardadoDelSalon({ version: be.version, savedAt: null, plan: be.plan }, con);
  return be;
}
const nombrado = (nombre) => salon([], { nombre });

test('se guarda solo un rato después del último cambio, y muchos cambios seguidos son un envío', async () => {
  const be = beDeMentira();
  const g = be.abrir();
  for (const n of ['uno', 'dos', 'tres']) g.cambio(nombrado(n));
  assert.equal(g.ver().estado, 'pendiente');
  assert.deepEqual(be.reloj.map((t) => t.ms), [PAUSA_ANTES_DE_GUARDAR]);
  await be.pasaElRato();
  assert.deepEqual(be.mandados, [['v0', 'tres']]);
  assert.deepEqual([g.ver().estado, g.ver().version], ['guardado', 'v1']);
});

test('lo que se cambia mientras viaja no se pierde ni se da por guardado', async () => {
  const be = beDeMentira();
  const g = be.abrir();
  let soltar;
  be.demora = () => new Promise((r) => (soltar = r));
  g.cambio(nombrado('uno'));
  await be.pasaElRato();
  g.cambio(nombrado('dos'));
  be.demora = undefined;
  soltar();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(g.ver().estado, 'pendiente');
  assert.equal(await g.guardarYa(), true);
  assert.deepEqual(be.mandados, [['v0', 'uno'], ['v1', 'dos']]);
  assert.equal(be.plan.nombre, 'dos');
});

test('va un envío por vez: pedir que guarde mientras otro viaja no manda el mismo dos veces', async () => {
  const be = beDeMentira();
  const g = be.abrir();
  let [juntos, hasta] = [0, 0];
  be.demora = async () => {
    hasta = Math.max(hasta, ++juntos);
    await new Promise((r) => setTimeout(r, 5));
    juntos -= 1;
  };
  g.cambio(nombrado('uno'));
  const quedaron = await Promise.all([g.guardarYa(), g.guardarYa(), g.guardarYa()]);
  assert.deepEqual([quedaron, hasta, be.mandados], [[true, true, true], 1, [['v0', 'uno']]]);
});

test('si la respuesta se pierde, primero se repite lo mismo: no hay un choque con uno mismo ni una versión de más', async () => {
  const be = beDeMentira();
  const g = be.abrir();
  be.fallan = ['se-pierde-la-respuesta', 'se-pierde-la-respuesta'];
  g.cambio(nombrado('uno'));
  await be.pasaElRato();
  assert.equal(g.ver().estado, 'falla');
  assert.match(g.ver().falla, /sigue acá/);
  g.cambio(nombrado('dos'));
  await be.pasaElRato();
  assert.equal(g.ver().estado, 'guardado');
  assert.deepEqual(be.mandados.map(([, n]) => n), ['uno', 'uno', 'uno', 'dos']);
  assert.deepEqual([be.plan.nombre, be.version], ['dos', 'v2']);
});

test('sin conexión queda acá, y reintentar lo guarda', async () => {
  const be = beDeMentira();
  const g = be.abrir();
  be.fallan = ['se-pierde-antes', 'se-pierde-antes', { tipo: 'no', texto: 'BE no responde.', firme: false }];
  g.cambio(nombrado('uno'));
  await be.pasaElRato();
  assert.equal(await g.guardarYa(), false);
  assert.deepEqual([g.ver().estado, g.ver().falla, g.ver().plan.nombre], ['falla', 'BE no responde.', 'uno']);
  assert.equal(await g.guardarYa(), true);
  assert.equal(be.plan.nombre, 'uno');
});

test('si otra persona guardó antes, no se la pisa: se elige', async () => {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const [a, b] = [be.abrir(), be.abrir()];
  a.cambio(nombrado('de ana'));
  await be.pasaElRato();
  for (const [g, nombre] of [[b, 'de beto']]) {
    g.cambio(nombrado(nombre));
    await be.pasaElRato();
    assert.equal(g.ver().estado, 'choque');
    assert.equal(be.plan.nombre, 'de ana', 'lo de ana sigue intacto');
    assert.equal(g.ver().otra.plan.nombre, 'de ana');
    assert.equal(g.ver().plan.nombre, 'de beto');
  }
  b.cambio(nombrado('de beto, más'));
  await be.pasaElRato();
  assert.equal(be.plan.nombre, 'de ana', 'mientras no se elige no se manda nada');
  assert.equal(await b.guardarYa(), false);
  b.dejarLaMia();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual([b.ver().estado, be.plan.nombre, be.version], ['guardado', 'de beto, más', 'v3']);

  a.cambio(nombrado('de ana, otra vez'));
  await be.pasaElRato();
  assert.equal(a.verLaOtra().nombre, 'de beto, más');
  assert.deepEqual([a.ver().estado, a.ver().version, a.ver().plan.nombre], ['guardado', 'v3', 'de beto, más']);
});

test('lo que cambió otra persona aparece al volver, salvo que haya algo propio sin guardar', async () => {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  const nueva = { version: 'v2', savedAt: '2027-01-01T12:00:00.000Z', plan: nombrado('nueva') };
  assert.equal(g.traer({ ...nueva, version: 'v1' }), false, 'es la misma');
  g.cambio(nombrado('mía'));
  assert.equal(g.traer(nueva), false);
  assert.equal(g.ver().plan.nombre, 'mía');
  const h = beDeMentira({ plan: nombrado('base'), version: 'v9' }).abrir();
  assert.equal(h.traer({ ...nueva, version: 'v10' }), true, 'v10 viene después de v9');
});

test('un salón que no cumple no se manda, y se dice; lo bueno de antes, que esperaba la pausa, sí se guarda', async () => {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  g.cambio(nombrado('el último bueno'));
  g.noEntra('No entra.');
  assert.deepEqual([g.ver().estado, g.ver().falla], ['no-entra', 'No entra.']);
  await be.pasaElRato();
  assert.equal(be.plan.nombre, 'el último bueno');
  assert.deepEqual([g.ver().estado, await g.guardarYa(), faltaGuardar(g.ver())], ['no-entra', false, true], 'lo que se ve sigue sin estar guardado');
  g.cambio(nombrado('bien'));
  await be.pasaElRato();
  assert.equal(g.ver().estado, 'guardado');
});

test('si algo no entra mientras otro cambio viaja, ninguna respuesta lo da por guardado', async () => {
  const llegadas = { quedó: [], 'se cortó': ['se-pierde-antes', 'se-pierde-antes'], 'BE no responde': [{ tipo: 'no', texto: 'BE no responde.', firme: false }], 'no firme': [{ tipo: 'no', texto: 'No.', firme: true }] };
  for (const [como, fallan] of Object.entries(llegadas)) {
    const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
    const g = be.abrir();
    let soltar;
    be.demora = () => new Promise((r) => (soltar = r));
    be.fallan = [...fallan];
    g.cambio(nombrado('bueno'));
    await be.pasaElRato();
    g.noEntra('Así no entra.');
    be.demora = undefined;
    soltar();
    await unRato();
    assert.deepEqual([g.ver().estado, g.ver().falla], ['no-entra', 'Así no entra.'], como);
    // Deshacerlo trae de nuevo el bueno: recién ahí se puede decir que está guardado.
    g.cambio(nombrado('bueno'));
    await be.pasaElRato();
    assert.deepEqual([g.ver().estado, be.plan.nombre], ['guardado', 'bueno'], como);
  }
  // Un choque sí se ve primero: hay que elegir, y mientras tanto no se manda nada.
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  be.otraPersona(nombrado('de ana'));
  g.cambio(nombrado('mío'));
  g.noEntra('Así no entra.');
  await be.pasaElRato();
  assert.equal(g.ver().estado, 'choque');
  // Volver a abrir el dibujo deja lo último que se puede guardar: lo que no entraba ya no está.
  const h = beDeMentira({ plan: nombrado('base'), version: 'v1' }).abrir();
  h.noEntra('Así no entra.');
  h.seAbrio();
  assert.equal(h.ver().estado, 'guardado');
});

test('sin nada armado no se dice «Guardado», ni se manda nada', async () => {
  const be = beDeMentira();
  const g = be.abrir();
  assert.deepEqual([g.ver().estado, faltaGuardar(g.ver())], ['sin-armar', false]);
  assert.equal(html(EstadoDelGuardado, { va: g.ver() }), '');
  assert.equal(await g.guardarYa(), true);
  assert.deepEqual([be.mandados, g.ver().estado], [[], 'sin-armar']);
  g.cambio(nombrado('el primero'));
  assert.match(html(EstadoDelGuardado, { va: g.ver() }), /Guardando…/);
  await be.pasaElRato();
  assert.match(html(EstadoDelGuardado, { va: g.ver() }), /Guardado/);
});

/** Los botones de lo que se dibuja, por lo que dicen. */
function botones(nodo, hay = {}) {
  if (Array.isArray(nodo)) for (const n of nodo) botones(n, hay);
  else if (nodo?.type === 'button') hay[[nodo.props.children].flat().join('').trim()] = nodo.props.onClick;
  else if (nodo?.props) botones(nodo.props.children, hay);
  return hay;
}

test('al irse se avisa lo que no está guardado, y se ofrece guardarlo solo cuando se puede', async () => {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  const sale = () => { const s = alSalir(g, g.ver()); return [s.hay, s.guardarDesdeAhi.sePuede]; };
  assert.deepEqual([sale(), alSalir(null, null)], [[false, true], { hay: false, guardarDesdeAhi: null }]);
  g.cambio(nombrado('uno'));
  assert.deepEqual(sale(), [true, true]);
  assert.equal(await alSalir(g, g.ver()).guardarDesdeAhi.guardar(), true);
  assert.deepEqual([sale(), be.plan.nombre], [[false, true], 'uno']);
  g.noEntra('Así no entra.');
  assert.deepEqual(sale(), [true, false]);
  const { g: h, toca } = await unChoque();
  assert.deepEqual([alSalir(h, h.ver()).hay, alSalir(h, h.ver()).guardarDesdeAhi.sePuede], [true, false]);
  await toca('Ver el otro');
  assert.deepEqual([alSalir(h, h.ver()).hay, alSalir(h, h.ver()).guardarDesdeAhi.sePuede], [true, false]);
});

/** Dos personas guardaron distinto, y quien prueba es la segunda. */
async function unChoque() {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  be.otraPersona(nombrado('de ana'));
  g.cambio(nombrado('mío'));
  await be.pasaElRato();
  const puestos = [];
  const pantalla = () => SiNoSeGuardo({ va: g.ver(), guardado: g, ponerlo: (plan, dice) => puestos.push([plan.nombre, dice]) });
  return { be, g, puestos, pantalla, toca: async (que) => { await botones(pantalla())[que](); await unRato(); } };
}

test('ver el otro no pierde el mío: se puede volver, y volver es elegir de nuevo', async () => {
  const { be, g, puestos, pantalla, toca } = await unChoque();
  assert.deepEqual(Object.keys(botones(pantalla())), ['Ver el otro', 'Dejar el mío']);
  await toca('Ver el otro');
  assert.deepEqual([puestos.at(-1)[0], g.ver().plan.nombre, g.ver().mia.nombre], ['de ana', 'de ana', 'mío']);
  assert.equal(faltaGuardar(g.ver()), true, 'al irse se avisa: el mío no está en BE');
  assert.deepEqual(Object.keys(botones(pantalla())), ['Volver al mío', 'Seguir con este']);
  await be.pasaElRato();
  assert.equal(be.plan.nombre, 'de ana', 'mirar no guarda nada');

  await toca('Volver al mío');
  await be.pasaElRato();
  assert.deepEqual([puestos.at(-1)[0], g.ver().estado, g.ver().otra.plan.nombre, be.plan.nombre], ['mío', 'choque', 'de ana', 'de ana'], 'no se guarda solo encima del otro');
  // Se va y se viene las veces que haga falta.
  await toca('Ver el otro');
  await toca('Volver al mío');
  await toca('Dejar el mío');
  assert.deepEqual([be.plan.nombre, g.ver().estado, g.ver().mia], ['mío', 'guardado', null]);

  const otra = await unChoque();
  await otra.toca('Ver el otro');
  await otra.toca('Seguir con este');
  assert.deepEqual([otra.g.ver().mia, otra.be.plan.nombre, faltaGuardar(otra.g.ver()), html(() => otra.pantalla(), {})], [null, 'de ana', false, '']);
});

test('lo que se cambió en el otro antes de volver al mío también queda; si no se puede guardar, no se vuelve', async () => {
  const { be, g, puestos, toca } = await unChoque();
  await toca('Ver el otro');
  g.cambio(nombrado('de ana, con un arreglo'));
  await toca('Volver al mío');
  assert.deepEqual([be.plan.nombre, g.ver().estado, g.ver().plan.nombre, g.ver().otra.plan.nombre], ['de ana, con un arreglo', 'choque', 'mío', 'de ana, con un arreglo']);

  const otra = await unChoque();
  await otra.toca('Ver el otro');
  otra.g.cambio(nombrado('de ana, con un arreglo'));
  otra.be.fallan = ['se-pierde-antes', 'se-pierde-antes'];
  await otra.toca('Volver al mío');
  assert.deepEqual([otra.g.ver().estado, otra.g.ver().plan.nombre, otra.g.ver().mia.nombre, otra.puestos.length], ['falla', 'de ana, con un arreglo', 'mío', 1]);
  assert.equal(puestos.length, 2);
});

test('con dos choques seguidos quedan los dos a mano: el segundo no tira lo que ya esperaba', async () => {
  const { be, g, toca } = await unChoque();
  await toca('Ver el otro');
  g.cambio(nombrado('un arreglo'));
  be.otraPersona(nombrado('de ana, otra vez'));
  await be.pasaElRato();
  assert.equal(g.ver().estado, 'choque');
  await toca('Ver el otro');
  assert.deepEqual([g.ver().plan.nombre, g.ver().mia.nombre], ['de ana, otra vez', 'un arreglo']);
  g.quedoAtras(nombrado('un arreglo, y otro toque'));
  assert.equal(g.ver().mia.nombre, 'un arreglo, y otro toque', 'lo que llega tarde es de ese mismo');
  await toca('Seguir con este');
  assert.deepEqual([g.ver().mia?.nombre, faltaGuardar(g.ver())], ['mío', true], 'dejar ir uno no deja ir el otro');
  await toca('Volver al mío');
  await toca('Dejar el mío');
  assert.deepEqual([be.plan.nombre, g.ver().estado, g.ver().mia], ['mío', 'guardado', null]);
});

test('si al dejar el mío otra persona volvió a guardar, se elige otra vez', async () => {
  const { be, g, toca } = await unChoque();
  be.otraPersona(nombrado('de ana, más'));
  await toca('Dejar el mío');
  assert.deepEqual([g.ver().estado, g.ver().otra.plan.nombre, be.plan.nombre], ['choque', 'de ana, más', 'de ana, más']);
});

test('un cambio hecho sobre el salón de antes no se guarda encima del nuevo, ni se pierde', async () => {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  recibir(g, { salon: nombrado('uno'), vuelta: 3 }, 3);
  await be.pasaElRato();
  assert.equal(be.plan.nombre, 'uno');
  recibir(g, { salon: nombrado('tarde'), vuelta: 3 }, 4);
  await be.pasaElRato();
  assert.deepEqual([be.plan.nombre, g.ver().plan.nombre, g.ver().mia.nombre], ['uno', 'uno', 'tarde']);
  recibir(g, { salon: { ...nombrado('x'), eq: 'cualquier cosa' }, vuelta: 4 }, 4);
  assert.equal(g.ver().estado, 'no-entra');
});

// ─── Cuándo se lee, se guarda y se olvida ────────────────────────────────────────────────────────────────────────────────

/** La pestaña: se va y vuelve, y se corta y vuelve la conexión. */
function pestana() {
  const oyen = { visibilitychange: new Set(), online: new Set() };
  const escucha = { addEventListener: (que, f) => oyen[que].add(f), removeEventListener: (que, f) => oyen[que].delete(f) };
  const documento = { ...escucha, visibilityState: 'visible' };
  const suena = async (que) => { for (const f of oyen[que]) await f(); await unRato(); };
  return {
    con: { documento, ventana: escucha }, oyen,
    vuelve: () => { documento.visibilityState = 'visible'; return suena('visibilitychange'); },
    seVa: () => { documento.visibilityState = 'hidden'; return suena('visibilitychange'); },
    conexion: () => suena('online'),
  };
}
const fallo = (status, codigo) => ({ ok: false, tipo: 'API', status, codigo, mensaje: 'No.' });
/** La API, con un salón guardado. `responde` cambia lo próximo que contesta. */
async function conLaApi(nombre = 'base') {
  const be = { plan: nombre ? nombrado(nombre) : null, version: nombre ? 1 : 0, pedidos: [], responde: [] };
  const contesta = async (hacer) => { const r = be.responde.shift(); return typeof r === 'function' ? r() : r ?? hacer(); };
  const api = {
    consultarSalon: (token, gymId) => { be.pedidos.push(['leer', token, gymId]); return contesta(() => ({ ok: true, datos: { data: { version: `v${be.version}`, savedAt: null, plan: be.plan } } })); },
    guardarSalon: (token, gymId, { expectedVersion, plan }) => {
      be.pedidos.push(['guardar', token, plan.nombre, expectedVersion]);
      return contesta(() => (expectedVersion !== `v${be.version}` ? fallo(409, 'VERSION_CONFLICT') : (Object.assign(be, { plan, version: be.version + 1 }), { ok: true, datos: { data: { version: `v${be.version}`, savedAt: '2027-01-01T12:00:00.000Z' } } })));
    },
  };
  const salones = salonesAbiertos(api);
  const perdidas = [];
  salones.conectar('t1', (r) => !r.ok && r.codigo === 'SESSION_EXPIRED' && (perdidas.push(salones.quedoSinGuardar()), salones.olvidar(), true));
  const abrir = async () => (await salones.abrir('g1')).guardado;
  const guardados = () => be.pedidos.filter(([que]) => que === 'guardar').map(([, , n]) => n);
  return { be, salones, abrir, guardados, perdidas, otraPersona: (n) => Object.assign(be, { plan: nombrado(n), version: be.version + 1 }) };
}

test('al irse de la pantalla sale ya lo que esperaba la pausa', async () => {
  for (const antes of [() => {}, (g) => g.noEntra('Así no entra.')]) {
    const { salones, abrir, guardados } = await conLaApi();
    const g = await abrir();
    const irse = salones.atender('g1', g, () => {}, pestana().con);
    g.cambio(nombrado('lo último'));
    antes(g);
    irse();
    await unRato();
    assert.deepEqual(guardados(), ['lo último']);
  }
  // Sin nada pendiente, irse no manda nada y deja de escuchar.
  const { salones, abrir, guardados } = await conLaApi();
  const p = pestana();
  salones.atender('g1', await abrir(), () => {}, p.con)();
  assert.deepEqual([guardados(), p.oyen.visibilitychange.size, p.oyen.online.size], [[], 0, 0]);
});

test('al volver a la pestaña se ve lo que guardó otra persona, salvo que acá haya algo sin guardar', async () => {
  const { salones, abrir, otraPersona, be } = await conLaApi();
  const g = await abrir();
  const p = pestana();
  const puestos = [];
  salones.atender('g1', g, (plan) => puestos.push(plan.nombre), p.con);
  otraPersona('de ana');
  await p.seVa();
  assert.equal(be.pedidos.length, 1, 'al irse no se lee');
  await p.vuelve();
  assert.deepEqual([puestos, g.ver().plan.nombre, g.ver().version], [['de ana'], 'de ana', 'v2']);
  await p.vuelve();
  assert.deepEqual(puestos, ['de ana'], 'si no cambió, no se vuelve a poner');
  otraPersona('de ana, más');
  g.cambio(nombrado('mío'));
  await p.vuelve();
  assert.deepEqual([puestos.length, g.ver().plan.nombre], [1, 'mío']);
});

test('al volver la conexión se reintenta solo lo que había fallado', async () => {
  const { salones, abrir, guardados, be } = await conLaApi();
  const g = await abrir();
  const p = pestana();
  salones.atender('g1', g, () => {}, p.con);
  await p.conexion();
  assert.deepEqual(guardados(), []);
  be.responde = [{ ok: false, tipo: 'RED' }, { ok: false, tipo: 'RED' }];
  g.cambio(nombrado('uno'));
  assert.equal(await g.guardarYa(), false);
  assert.deepEqual([g.ver().estado, guardados().length], ['falla', 2], 'no se sabe si quedó: se manda lo mismo otra vez');
  await p.conexion();
  assert.deepEqual([g.ver().estado, be.plan.nombre], ['guardado', 'uno']);
});

test('lo que contesta BE: un choque se elige, y lo que no se acepta se explica', async () => {
  const uno = await conLaApi();
  const g = await uno.abrir();
  uno.otraPersona('de ana');
  g.cambio(nombrado('mío'));
  await g.guardarYa();
  assert.deepEqual([g.ver().estado, g.ver().otra.plan.nombre, g.ver().falla], ['choque', 'de ana', null]);

  const otro = await conLaApi();
  const h = await otro.abrir();
  otro.be.responde = [fallo(400, 'MACHINE_REFERENCE_INVALID')];
  h.cambio(nombrado('mío'));
  assert.equal(await h.guardarYa(), false);
  assert.match(h.ver().falla, /ya no es de este gimnasio/);
});

test('un salón guardado que esta versión no entiende no es «no hay salón»: se dice que está, y no se ofrece armar otro', async () => {
  const { be, salones } = await conLaApi();
  be.responde = [fallo(409, 'FLOOR_PLAN_UNREADABLE')];
  const r = await salones.abrir('g1');
  assert.equal(r.tipo, 'no');
  assert.match(r.texto, /está guardado.*No se perdió nada/);
});

test('al terminar la sesión no queda nada, y lo que esperaba la pausa no sale con la que entra después', async () => {
  const { be, salones, abrir, guardados } = await conLaApi();
  const g = await abrir();
  g.cambio(nombrado('de la cuenta que se fue'));
  assert.equal(salones.quedoSinGuardar(), true);
  salones.olvidar();
  assert.equal(salones.quedoSinGuardar(), false);
  await g.guardarYa();
  assert.deepEqual(guardados(), [], 'sin sesión no se manda');
  salones.conectar('t2', () => false);
  assert.equal((await abrir()).ver().plan.nombre, 'base', 'la que entra lee el suyo de BE');
  assert.deepEqual(be.pedidos.at(-1), ['leer', 't2', 'g1']);
  // Terminó mientras viajaba: la respuesta que llega después no dice nada ni manda a entrar dos veces.
  const otra = await conLaApi();
  const h = await otra.abrir();
  otra.be.responde = [() => (otra.salones.olvidar(), fallo(401, 'SESSION_EXPIRED'))];
  h.cambio(nombrado('uno'));
  await h.guardarYa();
  assert.deepEqual(otra.perdidas, []);
});

test('lo que no se guardó sigue ahí al salir y volver a entrar a la pantalla, también el mío mientras veía el otro', async () => {
  const { be, abrir, otraPersona } = await conLaApi();
  const g = await abrir();
  be.responde = [fallo(503, 'NO'), fallo(503, 'NO')];
  g.cambio(nombrado('mío'));
  await g.guardarYa();
  be.responde = [];
  assert.equal((await abrir()).ver().plan.nombre, 'mío');
  otraPersona('de ana');
  await g.guardarYa();
  g.verLaOtra();
  otraPersona('de ana, más');
  const h = await abrir();
  assert.deepEqual([h.ver().plan.nombre, h.ver().mia.nombre], ['de ana, más', 'mío']);
});

test('si la sesión vence con algo del salón sin guardar, la entrada lo dice', async () => {
  const { be, salones, abrir, perdidas } = await conLaApi();
  const g = await abrir();
  be.responde = [fallo(401, 'SESSION_EXPIRED')];
  g.cambio(nombrado('lo último'));
  await g.guardarYa();
  assert.deepEqual(perdidas, [true], 'cuando se pierde todavía se sabe que quedó algo');
  let queda = true;
  const quitar = siQuedaAlgoSinGuardar('salon', () => queda);
  assert.match(avisoDe(avisoAlPerderla('sesion-vencida', loQueSePierde())), /venció.*en el salón no llegó a guardarse/);
  assert.match(avisoDe(avisoAlPerderla('sesion-no-valida', loQueSePierde())), /ya no es válida.*en el salón no llegó a guardarse/);
  queda = false;
  assert.doesNotMatch(avisoDe(avisoAlPerderla('sesion-vencida', loQueSePierde())), /salón/);
  quitar();
  assert.equal(salones.quedoSinGuardar(), false);
});

// ─── Las máquinas ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('cuáles faltan ubicar y qué equipos no tienen máquina', () => {
  const ms = [maquina(1, 'Prensa'), maquina(2, 'Remo'), maquina(3, 'Vieja', { state: 'RETIRED' })];
  const r = S.comoEstan(salon([eq(1, 'prensa', { maq: id(1) }), eq(2, 'cinta'), eq(3, 'planta')]), ms);
  assert.deepEqual(r.porUbicar.map((m) => m.name), ['Remo'], 'una fuera de uso no se pide ubicar');
  assert.deepEqual(r.sinMaquina.map((q) => q.k), ['cinta'], 'una planta no es una máquina');
  assert.equal(r.equipoDe.get(id(1)), 1);
  assert.deepEqual(S.comoEstan(null, ms).porUbicar.length, 2);
});

test('«cada equipo tiene su máquina» solo cuando se puede escanear cada una', () => {
  const [prensa, remo, vieja] = [maquina(1, 'Prensa'), maquina(2, 'Remo'), maquina(3, 'Vieja', { state: 'RETIRED' })];
  const completo = (eqs, ms) => S.comoEstan(salon(eqs), ms).completo;
  assert.equal(completo([eq(1, 'prensa', { maq: id(1) }), eq(2, 'planta')], [prensa]), true);
  assert.equal(completo([eq(1, 'prensa', { maq: id(1) }), eq(2, 'cinta')], [prensa]), false, 'uno sin máquina');
  assert.equal(completo([eq(1, 'prensa', { maq: id(1) })], [prensa, remo]), false, 'falta ubicar una');
  assert.equal(completo([eq(1, 'prensa', { maq: id(1) }), eq(2, 'cinta', { maq: id(3) })], [prensa, vieja]), false, 'una fuera de uso no es la máquina de nadie');
  assert.equal(completo([eq(1, 'planta')], []), false, 'sin equipos no hay nada que celebrar');
});

test('arriba del salón se ve qué falta, y cada cosa abre lo suyo', () => {
  const [prensa, remo] = [maquina(1, 'Prensa'), maquina(2, 'Remo')];
  const abre = [];
  const dice = (eqs, ms) => { const c = Cuentas({ estan: S.comoEstan(salon(eqs), ms), alElegir: (que) => abre.push(que) }); const b = botones(c); for (const f of Object.values(b)) f(); return [...Object.keys(b), ...(/Cada equipo tiene su máquina/.test(html(() => c)) ? ['completo'] : [])]; };
  assert.deepEqual(dice([eq(1, 'cinta'), eq(2, 'bici')], [prensa, remo]), [S.cuantasFaltanUbicar(2), S.cuantosSinMaquina(2)]);
  assert.deepEqual(abre, ['por-ubicar', 'crear']);
  assert.deepEqual(dice([eq(1, 'prensa', { maq: id(1) })], [prensa]), ['completo']);
});

const CLASES = { cinta: { nombre: 'Cinta', ejercicios: ['Trote en cinta', 'Caminata en cinta'] }, prensa: { nombre: 'Prensa 45°', ejercicios: ['Prensa de piernas'] }, anillas: { nombre: 'Anillas', ejercicios: ['Algo que no está'] } };
const ejercicio = (n, name, mas = {}) => ({ exerciseId: id(n), name, available: true, provenance: 'WGER', ...mas });
const CATALOGO = [ejercicio(1, 'Trote en cinta'), ejercicio(2, 'Caminata en cinta', { provenance: 'PROFESSIONAL_MANUAL' }), ejercicio(3, 'Prensa de Piernas')];

test('crear las máquinas desde el salón: con su nombre, sus ejercicios del catálogo de todos y numeradas si se repiten', () => {
  const r = S.maquinasDesdeElSalon([eq(1, 'cinta'), eq(2, 'cinta'), eq(3, 'prensa'), eq(4, 'anillas')], CLASES, CATALOGO, [{ name: 'Cinta 4' }]);
  assert.deepEqual(r.nuevas.map((n) => [n.equipo, n.maquina.name, n.maquina.exerciseIds]), [[1, 'Cinta 5', [id(1)]], [2, 'Cinta 6', [id(1)]], [3, 'Prensa 45°', [id(3)]]]);
  assert.deepEqual(r.sinEjercicio, ['Anillas']);
  assert.equal(D.SumarMaquinasRequestSchema.safeParse({ machines: r.nuevas.map((n) => n.maquina) }).success, true);
  assert.equal(S.maquinasDesdeElSalon([eq(1, 'prensa')], CLASES, CATALOGO, [{ name: 'prensa 45°' }]).nuevas[0].maquina.name, 'Prensa 45° 2');
  assert.deepEqual(S.enTandas(Array.from({ length: 130 }, (_, i) => i)).map((t) => t.length), [60, 60, 10]);
});

test('dos toques en el mismo instante crean una vez: las máquinas, el gimnasio y los cambios', async () => {
  const { useCambiarGimnasios } = await import('../src/app/nuevo/datos/maquinas.ts');
  const tomar = () => {
    let hace = null;
    html(() => ((hace = useCambiarGimnasios('t', () => false)), null), {});
    return hace;
  };
  const antes = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, { method, headers, body }) => {
    pedidos.push({ que: `${method} ${new URL(url, 'http://be').pathname.replace(/^.*\/gyms/, '/gyms')}`, clave: new Headers(headers).get('Idempotency-Key'), body });
    await unRato();
    return new Response(JSON.stringify({ error: { code: 'VALIDATION_FAILED', message: 'No.' } }), { status: 422, headers: { 'content-type': 'application/json' } });
  };
  try {
    const tanda = Array.from({ length: 39 }, (_, i) => ({ name: `Máquina ${i}`, exerciseIds: [id(i + 1)] }));
    const hace = tomar();
    const [, segundo] = await Promise.all([hace.sumar(id(1), tanda), hace.sumar(id(1), tanda)]);
    assert.equal(segundo, null, 'el segundo toque no hace nada, ni dice nada');
    assert.deepEqual(pedidos.map((p) => p.que), [`POST /gyms/${id(1)}/machines`]);
    assert.ok(pedidos[0].clave);
    assert.notEqual(await hace.sumar(id(1), tanda), null, 'cuando volvió, la misma pantalla puede volver a probar');
    assert.equal(pedidos.length, 2);
    for (const [que, hacer] of [['crear', (h) => h.crear('Mitre')], ['nombrar', (h) => h.cambiarGimnasio(id(1), { name: 'Mitre' })], ['cambiar', (h) => h.cambiar(id(1), id(2), { state: 'RETIRED' })]]) {
      pedidos.length = 0;
      const uno = tomar();
      await Promise.all([hacer(uno), hacer(uno)]);
      assert.equal(pedidos.length, 1, que);
    }
    // Aunque el freno de la pantalla no estuviera —dos ventanas—, la misma tanda viaja una vez.
    pedidos.length = 0;
    await Promise.all([tomar().sumar(id(1), tanda), tomar().sumar(id(1), tanda)]);
    assert.equal(pedidos.length, 1, 'la misma tanda, desde dos ventanas');
    pedidos.length = 0;
    await tomar().sumar(id(1), tanda);
    assert.equal(pedidos.length, 1, 'y después se puede volver a probar');
  } finally {
    globalThis.fetch = antes;
  }
});

test('para unir un equipo se ofrecen primero las que hacen lo mismo', () => {
  const r = S.primeroLasParecidas([maquina(1, 'Remo'), maquina(2, 'La del fondo', { exercises: [{ exerciseId: id(3), name: 'Prensa de piernas' }] }), maquina(3, 'Prensa 45° 2')], CLASES.prensa);
  assert.deepEqual(r.parecidas.map((m) => m.name), ['La del fondo', 'Prensa 45° 2']);
  assert.deepEqual(r.otras.map((m) => m.name), ['Remo']);
});

test('antes de ubicar una máquina se dice si quien la escanee va a ver el plano, según lo que eligió el gimnasio', () => {
  const ventanas = leer('nuevo/maquinas/salon/unir.tsx').match(/bajada=\{[^\n]+/g);
  assert.equal(ventanas.length, 3);
  for (const v of ventanas) assert.match(v, /\$\{siSeVeElPlano\(gimnasio\)\}/);
  assert.match(S.siSeVeElPlano({ floorPlanForScanners: 'VISIBLE' }), /va a ver el plano del salón/);
  assert.match(S.siSeVeElPlano({ floorPlanForScanners: 'HIDDEN' }), /no ve el plano.*Máquinas/);
});

test('al motor le llegan veces, no personas', () => {
  assert.deepEqual(S.paraElMotor(maquina(1, 'Prensa', { spot: '12' })), { id: id(1), codigo: 'K7QM 2XWP', nombre: 'Prensa', lugar: '12', ejercicios: ['Prensa'], veces: 3, enUso: true });
});

// ─── Quien escanea ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('dónde está, dicho como lo ve quien entra', () => {
  // Se entra por la pared de adelante (z = 4,5), en el medio, mirando al fondo (−z): la derecha es +x.
  const en = (x, z, mas = {}) => L.dondeQueda(salon([eq(1, 'prensa', { x, z, ...mas.eq })], mas.salon), 1);
  assert.equal(en(-4, -3), 'Al fondo, a la izquierda');
  assert.equal(en(2, 3), 'Cerca de la entrada, a la derecha');
  assert.equal(en(5.5, 4), 'Del lado de la entrada, a la derecha', 'en la otra punta de la misma pared no es cerca');
  assert.equal(en(0, 0), 'A mitad del salón, de frente');
  // La misma máquina, entrando por la pared de la derecha: lo que era el fondo queda a la derecha.
  const porElCostado = { salon: { T: [{ t: 'listones', c: 1 }, { t: 'vidrio', e: 0.5 }, { t: 'liso' }, { t: 'espejo' }] } };
  assert.equal(en(-4, -3, porElCostado), 'Al fondo, a la derecha');
  assert.equal(en(4, 2, porElCostado), 'Cerca de la entrada, a la izquierda');
  // Con el contorno dibujado al revés, el adentro sigue adentro.
  const alReves = { salon: { P: [[-6, 4.5], [6, 4.5], [6, -4.5], [-6, -4.5]], T: [{ t: 'vidrio', e: 0.5 }, { t: 'liso' }, { t: 'liso' }, { t: 'liso' }] } };
  assert.equal(en(-4, -3, alReves), 'Al fondo, a la izquierda');
  const dosPisos = { eq: { p: 1 }, salon: { pisos: [{}, { P: [[-6, -4.5], [6, -4.5], [6, 0], [-6, 0]] }] } };
  assert.equal(en(-4, -4, dosPisos), 'En el entrepiso, al fondo, a la izquierda');
  const sinEntrada = { salon: { T: [{ t: 'liso' }, { t: 'liso' }, { t: 'liso' }, { t: 'liso' }] } };
  assert.equal(en(0, 0, sinEntrada), null);
  assert.equal(L.dondeQueda(salon([]), 7), null);
});

/** Salones raros, y por cuál pared se entra. */
const cuadro = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
const ELE = [[-10, -8], [10, -8], [10, 0], [0, 0], [0, 8], [-10, 8]];
const FORMAS = {
  'un galpón ancho, entrando por el medio': [cuadro(40, 10), 2, 0.5], 'un galpón ancho, entrando por una punta': [cuadro(40, 10), 2, 0.96],
  'un pasillo': [cuadro(8, 30), 2, 0.5], 'un pasillo, entrando por el costado': [cuadro(8, 30), 1, 0.1],
  'una L con la entrada en el codo': [ELE, 2, 0.5], 'una L con la entrada en el otro lado del codo': [ELE, 3, 0.5], 'una L, entrando por el fondo': [ELE, 0, 0.1],
  'torcido': [[[-8, -3], [5, -9], [9, 2], [-4, 8]], 2, 0.3],
};
const conForma = ([P, pared, e], equipos, mas = {}) => salon(equipos, { P, T: P.map((_, i) => (i === pared ? { t: 'vidrio', e } : { t: 'liso' })), ...mas });
const grilla = (P) => { const l = []; for (let x = -20; x <= 20; x += 1.5) for (let z = -15; z <= 15; z += 1.5) if (dentro(P, x, z)) l.push([x, z]); return l; };
const dentro = (P, x, z) => P.reduce((s, [ax, az], i) => { const [bx, bz] = P[(i + 1) % P.length]; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !s : s; }, false);

test('«cerca de la entrada» es cerca de verdad, en salones de cualquier forma', () => {
  for (const [que, forma] of Object.entries(FORMAS)) {
    const puntos = grilla(forma[0]);
    const s = conForma(forma, puntos.map(([x, z], i) => ({ id: i + 1, k: 'banco', x, z, r: 0, p: 0 })).slice(0, 300));
    const { en } = L.laEntrada(s);
    const lejos = (q) => Math.hypot(q.x - en[0], q.z - en[1]);
    const cerca = s.eq.filter((q) => /^Cerca de la entrada/.test(L.dondeQueda(s, q.id)));
    const masLejos = Math.max(...forma[0].map(([x, z]) => Math.hypot(x - en[0], z - en[1])));
    assert.ok(cerca.length > 0, que);
    for (const q of cerca) assert.ok(lejos(q) <= 7 && lejos(q) < masLejos * 0.35, `${que}: a ${lejos(q).toFixed(1)} m dice «${L.dondeQueda(s, q.id)}»`);
    // Y al revés: lo que está al lado de la puerta lo dice.
    for (const q of s.eq.filter((o) => lejos(o) < 2)) assert.match(L.dondeQueda(s, q.id), /^Cerca de la entrada/, que);
  }
  const galpon = conForma(FORMAS['un galpón ancho, entrando por una punta'], [{ id: 1, k: 'prensa', x: 18.5, z: 3.5, r: 0, p: 0 }]);
  assert.equal(L.dondeQueda(galpon, 1), 'Del lado de la entrada, bien a la derecha', 'a 37 metros');
  const codo = conForma(FORMAS['una L con la entrada en el codo'], [{ id: 1, k: 'prensa', x: -9, z: 7, r: 0, p: 0 }]);
  assert.match(L.dondeQueda(codo, 1), /^Más atrás que la entrada/);
});

test('en otro piso nunca es «cerca»: primero se dice el piso, y después de qué lado queda', () => {
  const pisos = [{}, { P: cuadro(12, 9) }, { P: cuadro(12, 9) }];
  const s = salon([eq(1, 'prensa', { x: 2, z: 4, p: 1 }), eq(2, 'prensa', { x: -5, z: -4, p: 2 }), eq(3, 'prensa', { x: 2, z: 4 })], { pisos });
  assert.deepEqual([1, 2, 3].map((n) => L.dondeQueda(s, n)), ['En el primer piso, del lado de la entrada, a la derecha', 'En el segundo piso, al fondo, a la izquierda', 'Cerca de la entrada, a la derecha']);
});

test('las palabras y el plano nunca se contradicen', () => {
  for (const [que, forma] of Object.entries(FORMAS)) for (const p of [0, 1]) {
    const s = conForma(forma, grilla(forma[0]).slice(0, 300).map(([x, z], i) => ({ id: i + 1, k: 'banco', x, z, r: 0, p })), { pisos: [{}, { P: forma[0] }] });
    for (const q of s.eq) {
      const v = L.elPlano(s, q.id);
      // Con dos pisos se los dibuja uno encima del otro y acostados: de qué lado queda se mira en el suyo, con la entrada justo abajo.
      const alto = p ? 0.6 : 1;
      const enSuPiso = ([a, b]) => [a, b / alto];
      const [ex, ey] = enSuPiso(v.en(L.laEntrada(s).en, p));
      const [x, y] = enSuPiso(v.esta.centro);
      assert.equal(v.entrada[0], ex, 'las entradas de los dos pisos están una arriba de la otra');
      const dice = L.dondeQueda(s, q.id);
      const esta = `${que}, piso ${p}: «${dice}» en ${(x - ex).toFixed(1)}, ${(y - ey).toFixed(1)}`;
      if (/izquierda/.test(dice)) assert.ok(x < ex, esta);
      if (/derecha/.test(dice)) assert.ok(x > ex, esta);
      if (/de frente/.test(dice)) assert.ok(Math.abs(x - ex) < Math.max(1.01, (ey - y) * 0.61), esta);
      const arriba = v.pisos[p].contorno.map((c) => ey - enSuPiso(c)[1]);
      if (/al fondo/i.test(dice)) assert.ok(ey - y > Math.max(...arriba) * 0.6, esta);
      if (/más atrás/i.test(dice)) assert.ok(y > ey, esta);
      if (/a mitad/i.test(dice)) assert.ok(ey - y > 0 && ey - y < Math.max(...arriba) * 0.7, esta);
      // Y todo entra en el cuadro.
      for (const c of v.pisos.flatMap((f) => [...f.contorno, ...(f.abajo ?? [])])) assert.ok(c[0] >= v.marco.x && c[0] <= v.marco.x + v.marco.ancho && c[1] >= v.marco.z && c[1] <= v.marco.z + v.marco.alto, `${que}: se corta`);
    }
  }
});

/** Las puntas de algo del plano, leídas de lo que se dibujó. */
const puntasDe = (t) => / points="([^"]+)"/.exec(t)[1].split(' ').map((q) => q.split(',').map(Number));
const mismasPuntas = (a, b, que) => {
  assert.equal(a.length, b.length, que);
  for (const p of a) assert.ok(b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.011), `${que}: ${JSON.stringify([a, b])}`);
};

test('el plano dibuja cada equipo y cada escalera donde los pone el salón en 3D, y marca la que se escaneó', async () => {
  const s = salon([eq(7, 'prensa', { x: 1, z: -2, r: 30 }), eq(8, 'cinta', { x: -3, z: 1, r: 90 }), eq(9, 'banco', { x: 3, z: 2, r: 200, p: 1 }), eq(10, 'remo-t', { x: -3, z: -2, r: 300, p: 1 })], {
    pisos: [{}, { P: cuadro(12, 9) }, { P: cuadro(12, 9) }],
    escaleras: [{ id: 1, t: 'recta', x: 4, z: 0, r: 25, p: 0 }, { id: 2, t: 'vuelta', x: -4, z: 2, r: 90, p: 1 }, { id: 3, t: 'caracol', x: 0, z: 3, r: 0, p: 1 }],
  });
  const m = await abrirElMotor({ salon: s });
  const suyas = m.ve('{ eq: GYM.eq.map((q) => [q.id, puntasDe(q)]), esc: GYM.escaleras.map((q) => [q.id, ESCAL.puntas(q)]) }');
  const [delEquipo, deLaEscalera] = [new Map(suyas.eq), new Map(suyas.esc)];
  // En cada piso, los equipos y las escaleras: las que salen de ese piso y las que llegan. De una de arriba se dibujan los dos pisos.
  for (const [equipmentId, pisos, cuantas] of [[7, [[[8], [1]]], 1], [8, [[[7], [1]]], 1], [9, [[[7, 8], [1]], [[10], [1, 2, 3]]], 3]]) {
    const t = html(Plano, { donde: { plan: s, equipmentId } });
    const v = L.elPlano(s, equipmentId);
    const suyo = (l, p) => l.map((c) => v.en(c, p));
    const dibujos = (de, clase) => [...de.matchAll(new RegExp(`<polygon class="${clase}"[^>]*>`, 'g'))].map((x) => puntasDe(x[0]));
    assert.equal(dibujos(t, 'maq-plano__esta').length, 1);
    mismasPuntas(dibujos(t, 'maq-plano__esta')[0], suyo(delEquipo.get(equipmentId), pisos.length - 1), 'la que se escaneó');
    const partes = t.split('<g data-piso=').slice(1);
    assert.equal(partes.length, pisos.length);
    pisos.forEach(([otros, escaleras], p) => {
      const equipos = dibujos(partes[p], 'maq-plano__equipo');
      assert.equal(equipos.length, otros.length);
      otros.forEach((n, i) => mismasPuntas(equipos[i], suyo(delEquipo.get(n), p), `equipo ${n}`));
      const dibujadas = [...partes[p].matchAll(/<g class="maq-plano__escalera"[^>]*>(<polygon[^>]*>)/g)].map((x) => puntasDe(x[1]));
      assert.equal(dibujadas.length, escaleras.length, `escaleras desde ${equipmentId}`);
      escaleras.forEach((n, i) => mismasPuntas(dibujadas[i], suyo(deLaEscalera.get(n), p), `escalera ${n}`));
    });
    const aro = /<circle class="maq-plano__aro" cx="(\S+)" cy="(\S+)"/.exec(t);
    const q = s.eq.find((x) => x.id === equipmentId);
    assert.deepEqual([Number(aro[1]), Number(aro[2])], v.en([q.x, q.z], q.p), 'el aro');
    assert.match(t, cuantas === 1 ? />Escalera</ : />Escaleras</);
    assert.match(t, q.p ? /Entrada, en la planta baja/ : />Entrada</);
  }
  assert.doesNotMatch(html(Plano, { donde: { plan: salon([eq(1, 'prensa')]), equipmentId: 1 } }), /Escalera/);
});

test('sin 3D se ve el plano con sus máquinas y la lista, y dicen lo mismo que ve quien escanea', () => {
  const nada = () => undefined;
  const prensa = maquina(1, 'Prensa', { spot: '12' });
  const hack = maquina(2, 'Hack');
  const suelta = maquina(3, 'Remo');
  const vieja = maquina(4, 'Banco', { state: 'RETIRED' });
  const s = salon([eq(1, 'prensa', { x: -4, z: -3, maq: id(1) }), eq(2, 'hack', { x: 4, z: 2, r: 90, maq: id(2) }), eq(3, 'banco', { x: 0, z: 0, maq: id(4) }), eq(4, 'rack', { x: 2, z: -2 }), eq(5, 'planta', { x: 5, z: 4 })]);
  const ver = (mas = {}) => html(SalonSin3D, { plan: s, maquinas: [prensa, hack, suelta, vieja], pedida: null, alAbrir: nada, alProbar: nada, ...mas });
  const t = ver();
  const botones = [...t.matchAll(/<button[^>]*be-unir__una[^>]*>(.*?)<\/button>/g)].map((x) => x[1]);
  assert.deepEqual(botones.map((b) => /<strong>(.*?)<\/strong>/.exec(b)[1]), ['Prensa', 'Hack', 'Banco', 'Remo'], 'cada máquina se abre, también la que no tiene lugar');
  // El mismo lugar, con las mismas palabras y en el mismo punto del dibujo que en la página del QR.
  const puntasDe = (h, clase) => [...h.matchAll(new RegExp(`<polygon class="${clase}"[^>]*points="([^"]*)"`, 'g'))].map((x) => x[1]);
  const aca = puntasDe(t, 'be-plano__maquina');
  assert.equal(aca.length, 3);
  for (const [n, equipo] of [[0, 1], [1, 2]]) {
    const { plan } = D.loQueVeQuienEscanea(s, id(equipo));
    assert.ok(botones[n].includes(L.dondeQueda(plan, equipo)), `${equipo}: ${botones[n]}`);
    assert.ok(aca.includes(puntasDe(html(Plano, { donde: { code: 'K7QM2XWP', plan, equipmentId: equipo } }), 'maq-plano__esta')[0]), `el equipo ${equipo}, en el mismo lugar`);
  }
  assert.match(botones[0], /12 · /);
  assert.match(botones[2], /Fuera de uso/);
  assert.equal(puntasDe(t, 'maq-plano__equipo').length, 2, 'los que no tienen máquina se ven y no se tocan');
  assert.match(t, /1 equipo sin máquina/);
  assert.match(t, /no puede mostrarlo en 3D/);
  // La que se vino a ver ya está prendida, en el plano y en la lista.
  assert.equal(ver({ pedida: id(2) }).match(/data-prendida/g).length, 2);
  assert.doesNotMatch(t, /data-prendida/);
});

test('sin 3D, un salón de dos pisos se mira de a uno; sin salón armado se dice, y las máquinas siguen a mano', () => {
  const nada = () => undefined;
  const dos = salon([eq(1, 'prensa', { maq: id(1) }), eq(2, 'hack', { x: -4, z: -3, p: 1, maq: id(2) })], { pisos: [{}, { P: [[-6, -4.5], [0, -4.5], [0, 0], [-6, 0]] }] });
  const maquinas = [maquina(1, 'Prensa'), maquina(2, 'Hack')];
  const nombres = (t) => [...t.matchAll(/<strong>(.*?)<\/strong>/g)].map((x) => x[1]);
  const abajo = html(SalonSin3D, { plan: dos, maquinas, pedida: null, alAbrir: nada, alProbar: nada });
  assert.match(abajo, /Planta baja/);
  assert.match(abajo, /Entrepiso/);
  assert.deepEqual(nombres(abajo), ['Prensa']);
  const arriba = html(SalonSin3D, { plan: dos, maquinas, pedida: id(2), alAbrir: nada, alProbar: nada });
  assert.deepEqual(nombres(arriba), ['Hack'], 'abre en el piso de la que se vino a ver');
  assert.match(arriba, /En el entrepiso/);
  const nadaArmado = html(SalonSin3D, { plan: null, maquinas, pedida: null, alAbrir: nada, alProbar: nada });
  assert.match(nadaArmado, /Todavía no armaste el salón/);
  assert.deepEqual(nombres(nadaArmado), ['Hack', 'Prensa']);
  assert.doesNotMatch(nadaArmado, /<figure/);
});

test('ningún efecto devuelve lo que contesta correr la página: en los navegadores nuevos es una promesa, y la pantalla se cae al salir', () => {
  const src = new URL('../src/', import.meta.url);
  for (const f of readdirSync(src, { recursive: true }).filter((x) => /\.tsx?$/.test(x))) assert.doesNotMatch(readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8'), /Effect\(\(\) => [^{\n]*\.scroll(?:IntoView|To|By)?\(/, f);
});

test('al salón se entra preguntando si hay 3D, y si el motor dice que no, va el plano', () => {
  const fuente = leer('nuevo/maquinas/salon/salon.tsx');
  assert.match(fuente, /useState\(\(\) => puedeEn3D\(\)\)/);
  assert.match(fuente, /if \(d\.que === 'sin-3d'\) return setEn3D\(false\);/);
  assert.match(fuente, /guardado && en3D \? <Gimnasio3D/);
  assert.match(fuente, /!en3D && hayMaquinas \? <SalonSin3D/);
});

test('la página pública del salón no guarda nada, no pide sesión y no habla de aperturas', () => {
  const pagina = leer('abrir/maquina/donde-esta.tsx') + leer('abrir/maquina/donde.ts');
  assert.doesNotMatch(pagina, /localStorage|sessionStorage|document\.cookie|useSesion|openings|\.maq\b/);
});

// ─── El motor ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** El anfitrión del motor, con lo que usa del resto y sin navegador. */
function anfitrion(como) {
  const mensajes = [];
  const padre = { postMessage: (d, origen) => mensajes.push([d, origen]) };
  const oyen = [];
  const ventana = vm.createContext({ parent: padre, addEventListener: (_, f) => oyen.push(f), document: { documentElement: { dataset: como ? { be: como } : {} } } });
  vm.runInContext('var window = globalThis; var self = { origin: "https://be.example" };', ventana);
  for (const f of ['d-catalogo', 'd-equipos']) vm.runInContext(motor(`js/${f}.js`), ventana);
  const app = motor('js/g-app.js').split('\n');
  const linea = (empieza) => app.find((l) => l.trim().startsWith(empieza)).trim();
  vm.runInContext([linea('const e = '), linea('const nn = '), linea('const nombreSano = '), linea('const enLista = '), 'const I = () => "";', 'const MODELOS = [{ k: "club" }, { k: "vacio" }];'].join('\n'), ventana);
  vm.runInContext(motor('js/g-be.js'), ventana);
  return { A: ventana.ANFITRION, mensajes, oyen, padre, de: (codigo) => JSON.parse(vm.runInContext(`JSON.stringify(${codigo})`, ventana)) };
}

test('el contrato y el motor hablan de los mismos equipos, con las mismas medidas', () => {
  const { de } = anfitrion('salon');
  assert.deepEqual(de('EQUIPOS.map((m) => [m.k, m.w, m.d, esMueble(m.k)])'), Object.entries(D.EQUIPOS_DEL_SALON).map(([k, m]) => [k, m.w, m.d, 'mueble' in m]));
  const suyos = /const TOPES = (\{[^}]+\})/.exec(motor('js/g-be.js'))[1];
  for (const [k, v] of Object.entries(vm.runInNewContext(`(${suyos})`))) assert.equal(v, D.TOPES_DEL_SALON[k], k);
});

test('sin que BE lo diga, el gimnasio es el de la página para instituciones', () => {
  const { A, mensajes } = anfitrion(null);
  assert.equal(A, null);
  assert.deepEqual(mensajes, []);
  assert.match(leer('(entrada)/nuevo/instituciones/gimnasio/el-gimnasio.tsx'), /srcdoc = pagina;/, 'lo abre tal cual');
});

const ATAQUE = '"><img src=x onerror=alert(1)>';
test('lo que viene de afuera queda en los datos del contrato, y nada puede ser código', () => {
  const { A } = anfitrion('salon');
  const sucio = {
    ...salon([eq(1, 'cinta')]),
    nombre: `${ATAQUE}\u200b\u00ad`, acento: ATAQUE, color: ATAQUE, marco: ATAQUE, otra: ATAQUE, noche: 1,
    P: [[ATAQUE, 1], [2, 3], [4, 5]], T: [{ t: ATAQUE, col: ATAQUE }], eq: [{ id: ATAQUE, k: 'cinta', x: ATAQUE, z: 0, r: -90, p: 0, maq: ATAQUE }, { id: 2, k: ATAQUE, x: 0, z: 0, r: 0, p: 0 }],
  };
  const limpio = JSON.parse(JSON.stringify(A.soloSalon(sucio)));
  assert.deepEqual([limpio.acento, limpio.color, limpio.marco, limpio.T[0], limpio.P[0]], ['#27d5f9', null, '', { t: '' }, [0, 1]]);
  assert.deepEqual(limpio.eq, [{ id: 0, x: 0, z: 0, p: 0, k: 'cinta', r: 270 }], 'un equipo que no existe se va, y la máquina que no es un identificador también');
  assert.equal('otra' in limpio || 'noche' in limpio, false);
  assert.equal(D.seLeeEnLaMaquina(limpio.nombre), true);
});

test('un salón del contrato pasa por el motor sin cambiar', () => {
  const { A } = anfitrion('salon');
  const uno = salon([eq(1, 'prensa', { maq: id(1), r: 90 }), eq(2, 'recepcion')], { zonas: [{ id: 1, p: 0, x: 1, z: 1, w: 3, d: 2, h: 0.4, m: 'pasto', acc: 'escalon', l: 2 }], muros: [{ id: 1, p: 0, a: [0, 0], b: [2, 0], g: 0.1, m: 'vidrio', v: [{ id: 1, q: 'paso', k: 1, w: 0.9, h: 2, y: 0 }] }], columnas: [{ id: 1, f: 'redonda', g: 0.4, x: 2, z: 2, p: 0 }] });
  assert.deepEqual(D.SalonSchema.parse(JSON.parse(JSON.stringify(A.soloSalon(uno)))), uno);
  for (const nombre of ['★', '', '\u00ad\u2060']) assert.equal(D.SalonSchema.safeParse(JSON.parse(JSON.stringify(A.soloSalon({ ...uno, nombre })))).success, true, 'un cartel sin letras no frena el guardado');
});

test('lo que el editor deja armar se puede guardar, y lo que se cruza no lo deja ninguno de los dos', async () => {
  const m = await abrirElMotor({ salon: salon([eq(1, 'banco')]) });
  const seGuarda = (s) => D.SalonParaGuardarSchema.safeParse(s).success;
  const FORMAS = m.ve('Object.keys(PLANTA.FORMAS)');
  assert.ok(FORMAS.length >= 5);
  // Cada planta y cada salón de BE, con un entrepiso si entra, achicados hasta lo más chico que dejan los botones: es lo que más los aprieta.
  const casos = [...FORMAS.map((k) => `(() => { const P = PLANTA.FORMAS[${JSON.stringify(k)}].p(18, 13); return { ...GYM, P, T: PLANTA.vestida(P), pisos: [{}], eq: [], ancho: 18, fondo: 13 }; })()`), ...m.ve('MODELOS.map((q) => q.k)').map((k) => `(ponerModelo(${JSON.stringify(k)}), GYM)`)];
  for (const caso of casos)
    for (const [ancho, fondo] of [[4, 4], [48, 4], [4, 36], [48, 36]]) {
      m.corre(`Object.assign(GYM, structuredClone0(${caso})); escalar(0, ${ancho}); escalar(1, ${fondo});`.replace('structuredClone0(', '((o) => JSON.parse(JSON.stringify(o)))('));
      const r = D.SalonParaGuardarSchema.safeParse(m.ve('ANFITRION.soloSalon(GYM)'));
      assert.ok(r.success, `${caso.slice(0, 60)} a ${ancho} × ${fondo}: ${r.error?.issues[0]?.path} ${r.error?.issues[0]?.message}`);
    }
  // Contornos al azar: nada que el editor dé por bueno queda afuera, y ninguno de los dos acepta uno cruzado.
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  let buenos = 0;
  let cruzados = 0;
  for (let i = 0; i < 3000; i++) {
    const n = 3 + Math.floor(azar() * 5);
    const centro = azar() * 6.28;
    const P = Array.from({ length: n }, (_, j) => { const a = centro + (j / n) * 6.28 + (azar() - 0.5) * 1.6; const r = 2 + azar() * 9; if (i % 2) return [Number((azar() * 18 - 9).toFixed(3)), Number((azar() * 12 - 6).toFixed(3))]; return [Number((Math.cos(a) * r).toFixed(3)), Number((Math.sin(a) * r).toFixed(3))]; });
    const { vale, cruza } = m.ve(`((P) => { const W = PLANTA.paredes(P); return { vale: PLANTA.vale(P), cruza: W.some((a, i) => W.some((b, j) => j > i + 1 && !(i === 0 && j === W.length - 1) && PLANTA.cruzan(a.a, a.b, b.a, b.b))) }; })(${JSON.stringify(P)})`);
    const aca = seGuarda(salon([], { P, T: P.map(() => ({ t: 'liso' })) }));
    if (vale) assert.ok(aca, `el editor lo deja: ${JSON.stringify(P)}`);
    if (cruza) assert.equal(aca || vale, false, `se cruza: ${JSON.stringify(P)}`);
    buenos += vale;
    cruzados += cruza;
  }
  assert.ok(buenos > 300 && cruzados > 300, `${buenos} buenos y ${cruzados} cruzados`);
});

test('un contorno cruzado que llega del dibujo no se manda: se dice', () => {
  const dicho = [];
  const guardado = { cambio: () => dicho.push('se guarda'), noEntra: () => dicho.push('no entra'), quedoAtras: () => dicho.push('atrás') };
  recibir(guardado, { salon: salon([]), vuelta: 1 }, 1);
  recibir(guardado, { salon: { ...salon([]), P: [[-5, -5], [5, 5], [5, -5], [-5, 5]] }, vuelta: 1 }, 1);
  assert.deepEqual(dicho, ['se guarda', 'no entra']);
});

test('la ficha escribe el nombre, el lugar y los ejercicios de una máquina como texto', () => {
  const { A } = anfitrion('salon');
  A.pone([{ id: id(1), codigo: ATAQUE, nombre: ATAQUE, lugar: ATAQUE, ejercicios: [ATAQUE, 'Remo'], veces: 2, enUso: true }]);
  for (const html of [A.ficha({ id: 1, k: 'cinta', maq: id(1) }, null), A.ficha({ id: 1, k: 'cinta' }, { id: id(1), nombre: ATAQUE })]) {
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /&lt;img/);
  }
  assert.equal(A.ficha({ id: 1, k: 'planta' }, null), '', 'una planta no lleva máquina');
});

test('el motor escucha solo a la página que lo contiene, y le habla solo a ella', async () => {
  const { A, oyen, padre, mensajes } = anfitrion('salon');
  assert.deepEqual(JSON.parse(JSON.stringify(mensajes)), [[{ be: 'salon', que: 'pide' }, 'https://be.example']]);
  const llegaron = [];
  A.oye((d) => llegaron.push(d.que));
  const mandar = (mas) => oyen[0]({ source: padre, origin: 'https://be.example', data: { be: 'pagina', que: 'unir' }, ...mas });
  mandar({ source: {} });
  mandar({ origin: 'https://otra.example' });
  mandar({ data: { que: 'unir' } });
  assert.deepEqual(llegaron, []);
  mandar({});
  assert.deepEqual(llegaron, ['unir']);
  const marco = readFileSync(new URL('../src/components/gimnasio-3d.tsx', import.meta.url), 'utf8');
  assert.match(marco, /e\.source !== marco\.current\.contentWindow \|\| e\.origin !== window\.location\.origin/);
});

test('el mismo salón no se manda dos veces', () => {
  const { A, mensajes } = anfitrion('salon');
  const uno = salon([eq(1, 'cinta')]);
  A.yaEsta(uno);
  A.cambio(uno);
  assert.equal(mensajes.length, 1);
  A.cambio({ ...uno, nombre: 'Otro' });
  A.cambio({ ...uno, nombre: 'Otro' });
  assert.equal(mensajes.length, 2);
  assert.equal(anfitrion('maquina').A.cambio(uno), undefined);
});

/** El motor de verdad, abierto como lo abre BE, con un salón de un piso. */
const abierto = (equipos, mas = {}) => abrirElMotor({ salon: salon(equipos), ...mas });
const ids = (m) => m.ve('GYM.eq.map((q) => q.id)');
const sinRepetir = (m) => assert.equal(new Set(ids(m)).size, ids(m).length, `números repetidos: ${ids(m)}`);

test('cuando llega el salón de otra persona, deshacer no trae el de antes: la historia se corta y el aviso no lo ofrece', async () => {
  const m = await abierto([eq(1, 'banco', { x: -4 }), eq(2, 'cinta', { x: 0 }), eq(9, 'bici', { x: 4 })]);
  m.toca({ sumar: 'banco' });
  m.toca({ hace: 'deshacer' });
  assert.deepEqual(ids(m), [1, 2, 9], 'lo propio se deshace');
  m.toca({ sumar: 'banco' });
  const antes = m.dijo('cambio').length;
  m.manda('poner', { salon: salon([eq(1, 'banco', { x: -4 })], { nombre: 'De Ana' }), dice: 'Es el que se guardó desde el otro lado.', vuelta: 2 });
  assert.deepEqual(m.aviso(), { dice: 'Es el que se guardó desde el otro lado.', boton: null });
  for (const hace of ['deshacer', 'rehacer', 'deshacer']) m.toca({ hace });
  assert.deepEqual([ids(m), m.ve('GYM.nombre'), m.dijo('cambio').length], [[1], 'De Ana', antes], 'no cambió nada ni se mandó nada');
  // Lo que se hace después sí se deshace, hasta ahí.
  m.toca({ sumar: 'banco' });
  assert.equal(m.dijo('cambio').at(-1).vuelta, 2, 'cada cambio dice sobre cuál salón se hizo');
  m.toca({ hace: 'deshacer' });
  m.toca({ hace: 'deshacer' });
  assert.deepEqual([ids(m), m.ve('GYM.nombre')], [[1], 'De Ana']);
  assert.deepEqual(m.fallas, []);
});

test('el número de un equipo nuevo nunca se repite: ni deshaciendo, ni con el de otra persona, ni cuando no entró', async () => {
  const m = await abierto([eq(1, 'banco', { x: -4 }), eq(40, 'bici', { x: 4 })]);
  m.toca({ sumar: 'banco' });
  assert.deepEqual(ids(m), [1, 40, 41]);
  m.toca({ hace: 'deshacer' });
  m.toca({ sumar: 'banco' });
  sinRepetir(m);
  const hasta = Math.max(...ids(m));
  m.manda('poner', { salon: salon([eq(1, 'banco', { x: -4 })]), vuelta: 2 });
  assert.ok(m.ve('PROX_ID') > hasta, 'no baja, aunque el otro tenga menos');
  m.manda('poner', { salon: salon([eq(1, 'banco', { x: -4 }), eq(90, 'bici', { x: 4 })]), vuelta: 3 });
  m.toca({ sumar: 'banco' });
  sinRepetir(m);
  for (const hace of ['deshacer', 'rehacer']) m.toca({ hace });
  m.toca({ sumar: 'banco' });
  sinRepetir(m);
  assert.equal(D.SalonSchema.safeParse(m.dijo('cambio').at(-1).salon).success, true, 'y se puede guardar');
  // Un salón armado entero también cuenta.
  m.corre("ponerModelo('club')");
  assert.ok(m.ve('PROX_ID') > Math.max(...ids(m)));
});

test('lo que pasa el tope no se pone: se dice, no se manda y no ensucia la historia', async () => {
  const P = cuadro(40, 30);
  const llenos = Array.from({ length: 300 }, (_, i) => ({ id: i + 1, k: 'balones', x: -18 + (i % 25) * 1.5, z: -13 + Math.floor(i / 25) * 1.5, r: 0, p: 0 }));
  const m = await abrirElMotor({ salon: salon(llenos, { ancho: 40, fondo: 30, P }) });
  m.toca({ sumar: 'kettlebells' });
  assert.match(m.aviso().dice, /Hasta 300 equipos/);
  assert.deepEqual([ids(m).length, m.dijo('cambio').length], [300, 0]);
  m.toca({ hace: 'deshacer' });
  assert.match(m.aviso().dice, /No hay nada para deshacer/);
  assert.deepEqual(m.fallas, []);
});

test('unir un equipo con su máquina queda en el salón, se guarda y se puede deshacer', async () => {
  const m = await abierto([eq(1, 'prensa', { x: -3 }), eq(2, 'cinta', { x: 3 })], { maquinas: [] });
  m.manda('unir', { maquinas: [S.paraElMotor(maquina(1, 'Prensa'))], pares: [[1, id(1)]], dice: 'Listo.' });
  assert.deepEqual(m.ve('GYM.eq.map((q) => q.maq ?? null)'), [id(1), null]);
  assert.equal(m.dijo('cambio').at(-1).salon.eq[0].maq, id(1));
  // La misma máquina en otro equipo se muda: no puede estar en dos.
  m.manda('unir', { maquinas: [S.paraElMotor(maquina(1, 'Prensa'))], pares: [[2, id(1)]], dice: 'Listo.' });
  assert.deepEqual(m.ve('GYM.eq.map((q) => q.maq ?? null)'), [null, id(1)]);
  m.tocaElAviso();
  assert.deepEqual(m.ve('GYM.eq.map((q) => q.maq ?? null)'), [id(1), null]);
});

test('tocar la ficha de un equipo que ya no está no rompe nada', async () => {
  const m = await abierto([eq(1, 'prensa', { x: -3 }), eq(2, 'cinta', { x: 3 })], { modo: 'recorrer' });
  m.manda('mostrar', { equipo: 2 });
  assert.equal(m.ve('GA.S.sel'), 2);
  m.manda('poner', { salon: salon([eq(1, 'prensa', { x: -3 })]), vuelta: 2 });
  assert.equal(m.ve('GA.S.sel'), null);
  for (const datos of [{ ej: 'Trote en cinta' }, { solo: 'cuadriceps' }, { hace: 'girar' }, { hace: 'duplicar' }, { hace: 'quitar' }, { junto: '2' }]) m.toca(datos);
  m.manda('mostrar', { equipo: 77 });
  assert.deepEqual([ids(m), m.fallas], [[1], []]);
});

const laFicha = (m) => m.raiz.querySelector('.gy-dere').innerHTML;
test('la ficha de una máquina: su nombre y su código arriba, y cada ejercicio es una foto que se toca', async () => {
  const suya = { ...S.paraElMotor(maquina(1, 'Prensa del fondo', { spot: 'Al lado de las poleas' })), nombre: `${ATAQUE} 7` };
  const m = await abierto([eq(1, 'rack', { x: -3, maq: id(1) }), eq(2, 'cinta', { x: 3 })], { modo: 'recorrer', maquinas: [suya] });
  m.manda('mostrar', { equipo: 1 });
  const todos = m.dijo('listo')[0].clases.rack.ejercicios;
  const t = laFicha(m);
  assert.match(t, /<h2>&quot;&gt;&lt;img src=x onerror=alert\(1\)&gt; 7<\/h2>/);
  assert.match(t, /Al lado de las poleas/);
  assert.match(t, new RegExp(`${suya.codigo}</p>`));
  const fotos = [...t.matchAll(/<button type="button" data-ej="([^"]*)" aria-pressed="(?:true|false)"><span class="f[eq]/g)];
  assert.ok(todos.length > 3);
  assert.deepEqual(fotos.map((f) => f[1]).toSorted(), todos.toSorted(), 'todos los ejercicios, cada uno con su foto');
  m.toca({ ej: todos[2] });
  assert.deepEqual([...laFicha(m).matchAll(/data-ej="([^"]*)" aria-pressed="true"/g)].map((f) => f[1]), [todos[2]]);
  assert.match(laFicha(m), new RegExp(`<h3 aria-live="polite">${todos[2]}</h3>`));
  // Lo que se podía hacer sigue: abrirla, separarla, y elegirla si todavía no tiene.
  for (const d of ['data-be-abre', 'data-be-suelta', 'data-hace="cerrar"', 'data-solo=']) assert.ok(laFicha(m).includes(d), d);
  m.manda('mostrar', { equipo: 2 });
  assert.match(laFicha(m), /data-be-une/);
  assert.doesNotMatch(laFicha(m), /maq__qr/);
});

test('al armar se llega a cada equipo sin mouse: se pasa de uno en uno, el botón dice cuál es, y recién sumado las flechas lo corren', async () => {
  const m = await abierto([eq(1, 'cinta', { x: -3 }), eq(2, 'prensa', { x: 0, maq: id(1) }), eq(3, 'cinta', { x: 3 })], { maquinas: [S.paraElMotor(maquina(1, 'La prensa del fondo'))], modo: 'armar' });
  assert.match(laFicha(m), /data-hace="otro"/, 'sin ninguno elegido, hay por dónde empezar');
  const pasa = (hace) => {
    m.toca({ hace });
    return [m.ve('GA.S.sel'), /aria-label="([^"]*)\. Ir al siguiente"/.exec(laFicha(m))[1]];
  };
  const ida = [pasa('otro'), pasa('otro'), pasa('otro')];
  assert.deepEqual(ida.map((x) => x[0]), [2, 1, 3]);
  assert.match(ida[0][1], /^La prensa del fondo, 1 de 3$/);
  assert.match(ida[1][1], /^Cinta, 2 de 3$/);
  assert.equal(pasa('otro')[0], 2, 'después del último, el primero');
  assert.equal(pasa('otro-antes')[0], 3);
  // Lo que se suma va al piso que se está mirando.
  const club = await abrirElMotor({ modo: 'armar', salon: salon([eq(1, 'cinta', { x: -3 }), eq(2, 'cinta', { x: 3, p: 1 })], { pisos: [{}, { P: salon([]).P }] }) });
  club.toca({ hace: 'otro' });
  assert.equal(club.ve('GA.S.nivel'), 0, 'el de arriba no tapa lo que se mira');
  club.toca({ sumar: 'banco' });
  assert.deepEqual(club.ve("GYM.eq.filter((q) => q.k === 'banco').map((q) => q.p)"), [0]);
  assert.deepEqual(club.fallas, []);

  const enLaLista = (datos) => Object.assign(m.elemento(datos), { closest: () => true, matches: () => 'sumar' in datos });
  const donde = () => m.ve('GYM.eq.find((q) => q.id === 3).x');
  const antes = donde();
  m.tecla('ArrowLeft', enLaLista({ grupo: 'Cardio' }));
  assert.equal(donde(), antes, 'en los demás botones de la lista, las flechas no mueven nada');
  m.tecla('ArrowLeft', enLaLista({ sumar: 'cinta' }));
  assert.ok(donde() < antes);
  assert.deepEqual(m.fallas, []);
});

test('girar un equipo dice que no entra solo cuando de verdad no entra al lado, y nunca lo deja encima de otro', async () => {
  const m = await abrirElMotor({ modo: 'armar', salon: salon([eq(1, 'banco')]) });
  let giran = 0;
  const mal = [];
  for (const k of m.ve('MODELOS.map((q) => q.k)')) {
    m.corre(`ponerModelo(${JSON.stringify(k)})`);
    for (const id of m.ve('GYM.eq.map((q) => q.id)')) {
      const antes = m.ve(`GYM.eq.find((q) => q.id === ${id})`);
      m.corre(`GA.S.sel = ${id}`);
      m.toca({ hace: 'girar' });
      const despues = m.ve(`GYM.eq.find((q) => q.id === ${id})`);
      if (despues.r !== antes.r) {
        giran++;
        assert.ok(m.ve(`libre(GYM.eq.find((q) => q.id === ${id}))`), `${k}: ${antes.k} quedó encima de algo`);
        assert.ok(Math.hypot(despues.x - antes.x, despues.z - antes.z) <= 2.01, `${k}: ${antes.k} se fue lejos`);
        m.toca({ hace: 'deshacer' });
      } else if (m.ve(`(() => { const q = GYM.eq.find((x) => x.id === ${id}); for (let x = -1.3; x <= 1.3; x += 0.1) for (let z = -1.3; z <= 1.3; z += 0.1) if (libre({ ...q, x: q.x + x, z: q.z + z, r: (q.r + 90) % 360 })) return true; return false; })()`)) mal.push(`${k}: ${antes.k}`);
    }
  }
  assert.ok(giran > 30, `giraron ${giran}`);
  assert.deepEqual(mal, [], `${mal.length} decían que no y había lugar; ${giran} giraron`);
  assert.deepEqual(m.fallas, []);
});

test('al armar, con el teclado, hay un atajo del principio del panel a la ficha de una máquina del salón', async () => {
  const laLista = (m) => m.raiz.querySelector('.gy-izq').innerHTML;
  const m = await abierto([eq(1, 'cinta', { x: -3 }), eq(2, 'prensa', { x: 0 })], { modo: 'armar' });
  assert.match(laLista(m), /^<div class="cab"><button[^>]*data-hace="a-los-puestos"/, 'va antes que todo lo que se puede sumar');
  let foco = null;
  const ficha = m.raiz.querySelector('.gy-dere');
  const busca = ficha.querySelector;
  ficha.querySelector = (s) => { const n = busca(s); return n && Object.assign(n, { focus: () => void (foco = s) }); };
  m.toca({ hace: 'a-los-puestos' });
  const primero = m.ve('GA.S.sel');
  assert.ok(primero);
  assert.equal(foco, '[data-hace="otro"]');
  m.toca({ hace: 'a-los-puestos' });
  assert.equal(m.ve('GA.S.sel'), primero, 'con una elegida, vuelve a esa');
  const vacio = await abierto([], { modo: 'armar' });
  assert.doesNotMatch(laLista(vacio), /a-los-puestos/, 'sin máquinas no hay adónde ir');
  assert.deepEqual([...m.fallas, ...vacio.fallas], []);
});

test('al probar varios salones de ejemplo, el nombre del gimnasio sigue siendo el suyo', async () => {
  const m = await abierto([eq(1, 'cinta', { x: -3 }), eq(2, 'prensa', { x: 0 })], { modo: 'armar' });
  m.corre("GYM.nombre = 'Club del Sur'");
  for (const modelo of ['fuerza', 'box', 'grande', 'casa']) {
    m.toca({ modelo });
    assert.deepEqual(m.ve('[GYM.modelo, GYM.nombre]'), [modelo, 'Club del Sur']);
  }
  m.toca({ modelo: 'anterior' });
  assert.deepEqual(m.ve('[GYM.nombre, GYM.eq.length]'), ['Club del Sur', 2], 'y el que tenía vuelve entero');
  assert.deepEqual(m.fallas, []);
});

test('una máquina sin ejercicios de BE no dice «0 ejercicios»: lo que el motor esconde no se ve', async () => {
  const m = await abierto([eq(1, 'cinturon', { x: -3 }), eq(2, 'prensa', { x: 3 })], { modo: 'recorrer' });
  m.toca({ pin: '1' });
  assert.match(laFicha(m), /<section class="fot__s" hidden>/);
  m.toca({ pin: '2' });
  assert.match(laFicha(m), /<section class="fot__s" >/);
  assert.match(readFileSync(new URL('../public/gimnasio-3d/css/gimnasio.css', import.meta.url), 'utf8'), /\.gy \[hidden\] \{ display: none !important; \}/);
  assert.deepEqual(m.fallas, []);
});

test('con el teclado, el foco nunca queda en la nada: al abrir una máquina pasa a su ficha, y al cerrarla, a su grupo', async () => {
  const m = await abierto([eq(1, 'prensa', { x: -3 }), eq(2, 'cinta', { x: 3 })], { modo: 'recorrer' });
  const pagina = m.ventana.document;
  const parte = (s) => m.raiz.querySelector(s);
  const [ficha, abajo, carteles] = ['.gy-dere', '.gy-pie', '.gy-pines'].map(parte);
  // Como en un navegador: lo que está en un panel cerrado no toma el foco, y lo que se borra lo pierde.
  for (const panel of [ficha, abajo]) {
    const busca = panel.querySelector;
    panel.querySelector = (s) => {
      const n = busca(s);
      return n && Object.assign(n, { cual: s, focus: () => void (panel.inert || (pagina.activeElement = n)) });
    };
  }
  const cartel = m.elemento({ pin: '1' });
  carteles.contains = (n) => n === cartel;
  Object.defineProperty(carteles, 'innerHTML', { set: () => void (pagina.activeElement === cartel && (pagina.activeElement = pagina.body)) });
  pagina.activeElement = cartel;
  m.toca({ pin: '1' });
  assert.equal(m.ve('GA.S.sel'), 1);
  assert.match(pagina.activeElement.cual ?? 'nada', /data-hace="cerrar"/);

  const volver = pagina.activeElement;
  Object.assign(ficha, { className: 'gy-dere pa' });
  Object.assign(volver, { attributes: [{ name: 'data-hace', value: 'cerrar' }], closest: (s) => (s.includes('.pa') || (s === '[inert]' && ficha.inert) ? ficha : null) });
  m.raiz.contains = () => true;
  m.toca({ hace: 'cerrar' });
  assert.equal(m.ve('GA.S.sel'), null);
  assert.equal(pagina.activeElement.cual, '[data-zona="Piernas"]');
  assert.deepEqual(m.fallas, []);
});

test('en el teléfono, volver y plegar van en la franja de arriba de la ficha, y nada se desliza por detrás de ellos', async () => {
  const m = await abierto([eq(1, 'rack', { x: -3 }), eq(2, 'cinta', { x: 3 })], { modo: 'recorrer' });
  m.manda('mostrar', { equipo: 1 });
  const franja = () => [...m.raiz.querySelector('.gy-hoja').innerHTML.matchAll(/data-hace="(\w+)"/g)].map((x) => x[1]);
  assert.deepEqual(franja(), ['cerrar', 'hoja']);
  m.toca({ hace: 'cerrar' });
  assert.equal(m.ve('GA.S.sel'), null);
  assert.deepEqual(franja(), ['hoja']);
  const css = readFileSync(new URL('../public/gimnasio-3d/css/gimnasio.css', import.meta.url), 'utf8');
  const [, botones] = /\n {2}\.gy\[data-cual="recorrer"\] \.gy-hoja \.bo--solo[^{]*\{([^}]*)\}/.exec(css);
  assert.doesNotMatch(botones, /absolute/, 'un botón que flota sobre lo que se desliza tapa lo que pasa');
  const alto = (q) => Number(q.exec(css)[1]);
  assert.ok(alto(/\.gy\[data-cual="recorrer"\], \.gy\[data-cual="oferta"\] \{ --tirador: (\d+)px/) >= alto(/\.gy \.gy-hoja \.bo--solo \{[^}]*min-height: (\d+)px/) + 8, 'el botón entra en su franja');
  const bajos = css.slice(css.indexOf('@media (max-width: 819px) and (max-height: 720px) {')).split('\n}\n')[0];
  assert.match(bajos, /\n {2}\.fase \{ left: 0; transform: none; \}/, 'en un teléfono bajo, lo que dice la fuerza no va sobre la figura');
});

test('el QR de la que se mira lo arma la página: se pide una vez, entra solo si es un QR, y una fuera de uso no lo muestra', async () => {
  const camino = 'M0 0h1v1h-1zM20 20h1v1h-1z';
  const m = await abierto([eq(1, 'prensa', { x: -3, maq: id(1) }), eq(2, 'cinta', { x: 3, maq: id(2) })], { modo: 'recorrer', maquinas: [S.paraElMotor(maquina(1, 'Prensa')), S.paraElMotor(maquina(2, 'Cinta', { state: 'RETIRED' }))] });
  m.manda('mostrar', { equipo: 1 });
  m.manda('maquinas', { maquinas: [S.paraElMotor(maquina(1, 'Prensa')), S.paraElMotor(maquina(2, 'Cinta', { state: 'RETIRED' }))] });
  assert.deepEqual(m.dijo('qr').map((d) => d.maquina), [id(1)]);
  for (const malo of [{ lado: 21, camino: `${camino}"/><img src=x>` }, { lado: 3, camino }, { lado: '21', camino }, { lado: 21, camino: null }]) m.manda('qr', { maquina: id(1), ...malo });
  assert.doesNotMatch(laFicha(m), /<path d="M0 0h1/);
  assert.doesNotMatch(laFicha(m), /<img src=x/);
  m.manda('qr', { maquina: id(1), lado: 21, camino });
  assert.ok(laFicha(m).includes(`<path d="${camino}"/>`));
  m.manda('mostrar', { equipo: 2 });
  assert.doesNotMatch(laFicha(m), /maq__qr/);
  assert.match(laFicha(m), /fuera de uso/);
  const { lado, camino: suyo } = dibujoDelQr(D.enlaceDeLaMaquina('https://be.example', 'K7QM2XWP'));
  assert.ok(lado >= 21 && /^(?:M\d{1,3} \d{1,3}h1v1h-1z)+$/.test(suyo), 'el de la página es de los que entran');
  assert.match(leer('nuevo/maquinas/salon/salon.tsx'), /d\.que === 'qr'[^]{0,260}mandar\.current\?\.\('qr', \{ maquina: m\.machineId, \.\.\.dibujoDelQr\(enlaceDeLaMaquina\(window\.location\.origin, m\.code\)\) \}\)/);
});

const primeraVez = (mas = {}) => abrirElMotor({ salon: null, modo: 'recorrer', pide: { primera: true }, ...mas });
const loDeAbajo = (m) => m.raiz.querySelector('.gy-hero').innerHTML;
test('la primera vez se entra a un salón ya andando, con su nombre; se cambia de uno a otro y nada se guarda hasta elegir', async () => {
  const m = await primeraVez();
  assert.equal(m.raiz.hasAttribute('data-primera'), true);
  assert.equal(m.ve('GYM.nombre'), 'Mitre');
  assert.ok(ids(m).length > 10);
  assert.match(loDeAbajo(m), /Empezar con este/);
  for (const k of ['fuerza', 'vacio', 'barrio']) {
    m.toca({ pvDe: k });
    assert.deepEqual([m.ve('GYM.modelo'), m.ve('GYM.nombre')], [k, 'Mitre']);
  }
  assert.equal(m.dijo('cambio').length, 0, 'todavía no es de nadie');
  m.toca({ pvVa: '' });
  assert.equal(m.dijo('cambio').length, 1);
  assert.deepEqual([m.dijo('cambio')[0].salon.modelo, m.dijo('cambio')[0].salon.nombre], ['barrio', 'Mitre']);
  assert.ok(D.SalonSchema.safeParse(m.dijo('cambio')[0].salon).success);
  assert.deepEqual([m.raiz.hasAttribute('data-primera'), m.ve('GA.S.modo')], [false, 'armar']);
  m.toca({ hace: 'deshacer' });
  assert.equal(m.ve('GYM.modelo'), 'barrio', 'no hay nada de antes a lo que volver');
  assert.deepEqual(m.fallas, []);
});

test('la primera vez no dice que el salón que se ve ya es el suyo: es desde donde arranca', async () => {
  const m = await abrirElMotor({ modo: 'recorrer', pide: { primera: true } });
  const dice = m.raiz.querySelector('.gy-hero').innerHTML;
  assert.match(dice, /<h1>Así arranca<em>tu salón\.<\/em><\/h1>/);
  assert.doesNotMatch(dice, /ya es/);
  assert.match(dice, /¿Desde cuál empezás\?/);
});

test('a quien ya tiene su salón no le aparece, tampoco si llega mientras elige; y no se ofrece unir máquinas a uno que no es suyo', async () => {
  const con = await abierto([eq(1, 'prensa')], { modo: 'recorrer', pide: { primera: true } });
  assert.equal(con.raiz.hasAttribute('data-primera'), false, 'con un salón guardado, no');
  const m = await primeraVez();
  m.ve('GA.abrir(GYM.eq.find((q) => !esMueble(q.k)).id)');
  assert.ok(m.raiz.querySelector('.gy-dere').innerHTML.includes('data-ej='), 'tocar una máquina la muestra');
  assert.doesNotMatch(m.raiz.querySelector('.gy-dere').innerHTML, /data-be-/);
  m.manda('poner', { salon: salon([eq(1, 'prensa')]), dice: 'Llegó.', vuelta: 2 });
  assert.equal(m.raiz.hasAttribute('data-primera'), false);
  assert.equal(m.dijo('cambio').length, 0);
  const pantalla = leer('nuevo/maquinas/salon/salon.tsx');
  assert.match(pantalla, /primera: !guardado\.ver\(\)\.plan/);
  assert.doesNotMatch(pantalla, /localStorage|sessionStorage|indexedDB/);
});

test('la escena muestra las tres cosas de a una y termina en el salón entero; cada equipo vuelve a su lugar; tocar la corta', async () => {
  const mas = { EQ3: new Proxy({}, { get: () => ({ gestos: [{ n: 'Prensa de piernas' }] }) }) };
  const m = await primeraVez({ mas });
  const corridos = [];
  m.escena.mover = (q) => corridos.push({ id: q.id, x: q.x, z: q.z });
  const anda = (s) => { for (let i = 0; i < s * 30; i++) for (const f of m.escena.alPaso) f(1 / 30); };
  const va = () => m.ve('GA.S.primera.i');
  const vistas = [va()];
  for (let i = 0; i < 20 && vistas.at(-1) !== null; i++) { anda(0.8); if (va() !== vistas.at(-1)) vistas.push(va()); }
  assert.deepEqual(vistas, [0, 1, 2, null]);
  const suyo = m.ve(`GYM.eq.find((q) => q.id === ${corridos[0].id})`);
  const lejos = Math.max(...corridos.map((q) => Math.hypot(q.x - suyo.x, q.z - suyo.z)));
  assert.ok(lejos >= 1 && lejos < 1.7, `se corre a la vista: ${lejos}`);
  assert.deepEqual([corridos.at(-1).x, corridos.at(-1).z], [suyo.x, suyo.z], 'y vuelve');
  m.toca({ pv: '1' });
  anda(1.6);
  assert.equal(va(), 1);
  m.ve('GA.AL.toca()');
  assert.equal(va(), null);
  assert.deepEqual([corridos.at(-1).x, corridos.at(-1).z], [suyo.x, suyo.z]);
  m.toca({ pv: '0' });
  anda(5);
  assert.equal(va(), null, 'la que se pidió se ve una vez, sin seguir con las demás');
  assert.equal(m.dijo('cambio').length, 0);
  const quieta = await primeraVez({ mas: { ...mas, matchMedia: () => ({ matches: true, addEventListener() {} }) } });
  assert.equal(quieta.ve('GA.S.primera.i'), null, 'con menos movimiento no arranca sola');
});

/** Arma el edificio, con un desnivel contra la pared del fondo. `tira` agarra una manija y la lleva por esos puntos, en metros. */
async function armandoElEdificio() {
  const m = await abierto([eq(1, 'banco', { x: 0, z: 3 })]);
  m.corre('GYM.zonas = [nuevoDesnivel()]');
  m.toca({ sub: 'edificio' });
  const capa = m.creado('pla');
  const svg = capa.querySelector('svg');
  const dibujos = [];
  const mira = () => {
    m.cuadro();
    dibujos.push(...[...svg.innerHTML.matchAll(/<path class="pla__[^>]* d="([^"]*)"/g)].map((x) => x[1]));
  };
  mira();
  const donde = ([x, z]) => ({ clientX: x * 10 + 500, clientY: z * 10 + 300, button: 0, pointerId: 1 });
  const agarra = (datos, punto) => capa.suena('pointerdown', { target: m.elemento(datos), ...donde(punto) });
  const lleva = (punto) => { capa.suena('pointermove', donde(punto)); mira(); };
  return { m, capa, dibujos, agarra, lleva, suelta: () => { capa.suena('pointerup', {}); mira(); } };
}

test('tirar de una pared por encima de un desnivel no deja dibujos rotos', async () => {
  const { m, dibujos, agarra, lleva, suelta } = await armandoElEdificio();
  agarra({ plW: '0' }, [0, -4.5]);
  for (let z = -4.25; z < 4.5; z += 0.25) {
    lleva([0, z]);
    assert.ok(m.ve('GYM.zonas.every((q) => Math.abs(q.z - q.d / 2 - GYM.P[0][1]) < 0.01)'), `el desnivel sigue contra la pared, en ${z}`);
  }
  suelta();
  assert.ok(dibujos.length > 60, 'se dibujó en el camino');
  for (const d of dibujos) assert.match(d, /^(?:M-?[\d.]+ -?[\d.]+(?:L-?[\d.]+ -?[\d.]+)+Z?)*$/, 'un trazo sin puntos o a medio escribir');
  assert.ok(dibujos.some((d) => d !== ''));
  assert.deepEqual(m.fallas, []);
});

test('deshacer con una manija agarrada la suelta: lo que se deshizo no vuelve, y nada queda en la mano', async () => {
  const { m, agarra, lleva, suelta } = await armandoElEdificio();
  agarra({ plW: '1' }, [6, 0]);
  lleva([6.5, 0]);
  lleva([7, 0]);
  suelta();
  const [ancho, hechos] = [m.ve('GYM.ancho'), m.dijo('cambio').length];
  assert.ok(ancho > 12, 'la pared se corrió');
  // Agarrada, y todavía sin moverla; y después, a medio tirar.
  for (const mueve of [false, true]) {
    agarra({ plW: '1' }, [6.5, 0]);
    if (mueve) lleva([8, 0]);
    m.toca({ hace: 'deshacer' });
    assert.equal(m.ve('GYM.ancho'), 12);
    lleva([9, 0]);
    suelta();
    assert.equal(m.ve('GYM.ancho'), 12, 'lo que se arrastró después no se pone');
    m.toca({ hace: 'rehacer' });
    assert.equal(m.ve('GYM.ancho'), ancho);
  }
  assert.equal(m.dijo('cambio').length, hechos + 4);
  assert.deepEqual(m.fallas, []);
});

test('ninguna lista es la del sistema operativo: los planes se eligen con los botones de la casa', async () => {
  const m = await abierto([eq(1, 'banco'), eq(2, 'cinta', { x: 3 })], { modo: 'planificar' });
  const izq = m.raiz.querySelector('.gy-izq');
  const todo = () => [m.raiz, izq, m.raiz.querySelector('.gy-dere')].map((x) => x.innerHTML).join('');
  m.toca({ modo: 'planificar' });
  assert.match(todo(), /data-planes[^>]*aria-expanded="false"/);
  m.toca({ planes: '' });
  assert.match(todo(), /data-planes[^>]*aria-expanded="true"/);
  const planes = [...todo().matchAll(/data-plan="([^"]+)" aria-pressed="(true|false)"/g)];
  assert.ok(planes.length > 1);
  const otro = planes.find((x) => x[2] === 'false')[1];
  m.toca({ plan: otro });
  assert.equal(m.ve('GA.S.plan'), otro);
  assert.match(todo(), /data-planes[^>]*aria-expanded="false"/, 'elegir cierra la lista');
  assert.doesNotMatch(todo(), /<select/);
  for (const f of ['g-app', 'g-planta', 'g-cuentas', 'g-be']) assert.doesNotMatch(motor(`js/${f}.js`), /<select|alert\(|confirm\(/, f);
});

// ─── Las reglas de la web ────────────────────────────────────────────────────────────────────────────────────────────────

test('el salón no queda en el navegador: ni en la web, ni en el motor cuando lo abre BE', () => {
  for (const f of ['nuevo/datos/salon.ts', 'nuevo/datos/salones-abiertos.ts', 'nuevo/maquinas/salon/salon.tsx', 'nuevo/maquinas/salon/unir.tsx', 'nuevo/maquinas/salon/guardado.ts']) assert.doesNotMatch(leer(f), /localStorage|sessionStorage|indexedDB/, f);
  assert.doesNotMatch(motor('js/g-be.js'), /localStorage|sessionStorage|indexedDB/);
  for (const l of motor('js/g-app.js').split('\n')) for (const m of l.matchAll(/(.{0,160})localStorage/g)) assert.match(m[1], /ANFI/, `sin mirar quién lo abre: …${m[1].slice(-90)}`);
});

test('si la sesión vence armando el salón, al entrar se vuelve al mismo', () => {
  for (const ruta of ['/nuevo/maquinas', '/nuevo/maquinas/salon']) {
    assert.equal(destinoSeguro(ruta), ruta);
    assert.equal(retornoDeLaPagina(ruta, `?gimnasio=${id(1)}&maquina=${id(2)}`, '/pro'), `${ruta}?gimnasio=${id(1)}`);
    assert.equal(destinoSeguro(`${ruta}?gimnasio=${ATAQUE}`), '/account/home');
  }
});

test('ningún color se escribe a mano', () => {
  for (const f of ['nuevo/maquinas/salon/salon.css', 'abrir/maquina/maquina.css', 'abrir/maquina/piso.css', '../components/gimnasio-3d.css']) assert.doesNotMatch(leer(f), /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|color-mix)\(|:\s*(?:white|black|red)\b/i, f);
});
