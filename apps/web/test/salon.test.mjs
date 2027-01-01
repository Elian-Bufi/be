/**
 * DL-273 · el salón de un gimnasio en 3D: cómo se guarda, qué máquina es cada equipo y qué entiende el motor de lo que BE le da.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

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

const S = await import('../src/app/nuevo/maquinas/salon/reglas.ts');
const L = await import('../src/app/abrir/maquina/donde.ts');
const { guardadoDelSalon, esElMismo, PAUSA_ANTES_DE_GUARDAR } = await import('../src/app/nuevo/maquinas/salon/guardado.ts');
const D = await import('../../../packages/domain/dist/index.js');
const { destinoSeguro, retornoDeLaPagina } = await import('../src/lib/copy.ts');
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

test('un salón que no cumple no se manda, y se dice', async () => {
  const be = beDeMentira({ plan: nombrado('base'), version: 'v1' });
  const g = be.abrir();
  g.cambio(nombrado('a medias'));
  g.noEntra('No entra.');
  await be.pasaElRato();
  assert.deepEqual(be.mandados, []);
  assert.equal(await g.guardarYa(), false);
  g.cambio(nombrado('bien'));
  await be.pasaElRato();
  assert.equal(g.ver().estado, 'guardado');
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

test('para unir un equipo se ofrecen primero las que hacen lo mismo', () => {
  const r = S.primeroLasParecidas([maquina(1, 'Remo'), maquina(2, 'La del fondo', { exercises: [{ exerciseId: id(3), name: 'Prensa de piernas' }] }), maquina(3, 'Prensa 45° 2')], CLASES.prensa);
  assert.deepEqual(r.parecidas.map((m) => m.name), ['La del fondo', 'Prensa 45° 2']);
  assert.deepEqual(r.otras.map((m) => m.name), ['Remo']);
});

test('al motor le llegan veces, no personas', () => {
  assert.deepEqual(S.paraElMotor(maquina(1, 'Prensa', { spot: '12' })), { id: id(1), codigo: 'K7QM 2XWP', nombre: 'Prensa', lugar: '12', ejercicios: ['Prensa'], veces: 3, enUso: true });
});

// ─── Quien escanea ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('dónde está, dicho como lo ve quien entra', () => {
  // Se entra por la pared de adelante (z = 4,5), en el medio, mirando al fondo (−z): la derecha es +x.
  const en = (x, z, mas = {}) => L.dondeQueda(salon([eq(1, 'prensa', { x, z, ...mas.eq })], mas.salon), 1);
  assert.equal(en(-4, -3), 'Al fondo, a la izquierda');
  assert.equal(en(4, 3), 'Cerca de la entrada, a la derecha');
  assert.equal(en(0, 0), 'A mitad del salón, de frente');
  // La misma máquina, entrando por la pared de la derecha: lo que era el fondo queda a la derecha.
  const porElCostado = { salon: { T: [{ t: 'listones', c: 1 }, { t: 'vidrio', e: 0.5 }, { t: 'liso' }, { t: 'espejo' }] } };
  assert.equal(en(-4, -3, porElCostado), 'Al fondo, a la derecha');
  assert.equal(en(4, 3, porElCostado), 'Cerca de la entrada, a la izquierda');
  // Con el contorno dibujado al revés, el adentro sigue adentro.
  const alReves = { salon: { P: [[-6, 4.5], [6, 4.5], [6, -4.5], [-6, -4.5]], T: [{ t: 'vidrio', e: 0.5 }, { t: 'liso' }, { t: 'liso' }, { t: 'liso' }] } };
  assert.equal(en(-4, -3, alReves), 'Al fondo, a la izquierda');
  const dosPisos = { eq: { p: 1 }, salon: { pisos: [{}, { P: [[-6, -4.5], [6, -4.5], [6, 0], [-6, 0]] }] } };
  assert.equal(en(-4, -4, dosPisos), 'En el entrepiso, al fondo, a la izquierda');
  const sinEntrada = { salon: { T: [{ t: 'liso' }, { t: 'liso' }, { t: 'liso' }, { t: 'liso' }] } };
  assert.equal(en(0, 0, sinEntrada), null);
  assert.equal(L.dondeQueda(salon([]), 7), null);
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

// ─── Las reglas de la web ────────────────────────────────────────────────────────────────────────────────────────────────

test('el salón no queda en el navegador: ni en la web, ni en el motor cuando lo abre BE', () => {
  for (const f of ['nuevo/datos/salon.ts', 'nuevo/maquinas/salon/salon.tsx', 'nuevo/maquinas/salon/unir.tsx', 'nuevo/maquinas/salon/guardado.ts']) assert.doesNotMatch(leer(f), /localStorage|sessionStorage|indexedDB/, f);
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
  assert.doesNotMatch(leer('nuevo/maquinas/salon/salon.css'), /#[0-9a-f]{3,8}\b|rgba?\(/i);
});
