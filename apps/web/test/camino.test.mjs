/**
 * DL-273 · el camino hasta la máquina: que el del plano y el del 3D sean el mismo, que vaya por donde se puede caminar, que no contradiga a
 * las palabras, y que «Llevame» no maree. Corre el código de verdad: el del motor y el del otro hilo.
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

const L = await import('../src/app/abrir/maquina/donde.ts');
const { prenderLaCuenta } = await import('../src/app/abrir/maquina/camino.ts');
const { Plano } = await import('../src/app/abrir/maquina/donde-esta.tsx');
const { puedeEn3D } = await import('../src/lib/puede-3d.ts');
const { Hoja } = await import('../src/app/abrir/maquina/la-maquina.tsx');
const D = await import('../../../packages/domain/dist/index.js');
const html = (que, props) => renderToStaticMarkup(createElement(que, props));
const CARPETA = new URL('../public/gimnasio-3d/js/', import.meta.url);
const js = (n) => readFileSync(new URL(`${n}.js`, CARPETA), 'utf8');

/** Las reglas del edificio, como las corre el 3D. */
const motor = (() => {
  const c = vm.createContext({ Math });
  const piezas = js('t-piezas').split('\n').filter((l) => /^const (lim|suave|PI) = /.test(l)).join('\n');
  vm.runInContext([piezas, ...['d-catalogo', 'd-laminas', 'd-planes', 'd-iconos', 'd-equipos', 't-planta', 'g-salon', 'g-edificio', 'g-zonas', 'g-muros', 'g-camino', 'g-llevar'].map(js), 'globalThis.M = { MODELOS, ponerModelo, ponerSalon, alDia, GYM, caminoHasta, frenteDe, solidosDe, ESCAL, LLEVAR, CHATOS, PLANTA, alturaDe, pisoDe, entrada };'].join('\n'), c);
  return c.M;
})();
/** El otro hilo: la versión liviana que baja el plano. */
const hilo = (() => {
  const dichos = [];
  const c = vm.createContext({ self: { postMessage: (d) => dichos.push(d) }, structuredClone });
  vm.runInContext(js('caminos'), c);
  return (salon, equipo) => {
    c.self.onmessage({ data: { n: 1, salon: structuredClone(salon), equipo } });
    return deUna(dichos.pop().camino);
  };
})();
const deUna = (x) => JSON.parse(JSON.stringify(x ?? null));
/** Un salón de los de BE, con la forma que tiene al llegar a la página. */
const modelo = (k) => {
  motor.ponerModelo(k);
  // Los números van redondeados, como los manda el motor a BE.
  const { noche: _, ...o } = JSON.parse(JSON.stringify(motor.GYM), (_k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
  return D.SalonPublicoSchema.parse({ ...o, color: o.color ?? null, zonas: o.zonas ?? [], muros: o.muros ?? [], columnas: o.columnas ?? [], escaleras: o.escaleras ?? [], eq: o.eq.map(({ maq: _m, ...q }) => ({ p: 0, ...q })) });
};
const poner = (salon) => motor.ponerSalon(motor.alDia(structuredClone(salon)));
const MODELOS = ['club', 'barrio', 'fuerza', 'box', 'grande', 'casa'].map((k) => [k, modelo(k)]);
const eq = (id, k, x, z, mas = {}) => ({ id, k, x, z, r: 0, p: 0, ...mas });
const aMano = (equipos, mas = {}) =>
  D.SalonPublicoSchema.parse({ modelo: null, nombre: 'Mitre', ancho: 20, fondo: 16, alto: 3.2, acento: '#27d5f9', marco: 'grafito', color: null, P: [[-10, -8], [10, -8], [10, 8], [-10, 8]], T: [{ t: 'liso' }, { t: 'liso' }, { t: 'vidrio', e: 0.5 }, { t: 'liso' }], pisos: [{}], escaleras: [], columnas: [], zonas: [], muros: [], eq: equipos, ...mas });
const muro = (id, a, b) => ({ id, p: 0, a, b, g: 0.15, m: 'durlock' });
const unMuro = (...m) => aMano([eq(1, 'prensa', -7, -5), eq(2, 'cinta', 6, 4)], { muros: m.map(([a, b], i) => muro(i + 1, a, b)) });
const ENCERRADA = unMuro([[-10, -1], [-3, -1]], [[-3, -1], [-3, -8]]);
const RAROS = [
  ['una pared en el medio', unMuro([[-10, 0], [6, 0]])],
  ['encerrada', ENCERRADA],
  ['una L', aMano([eq(1, 'prensa', 7, -5), eq(2, 'rack', -7, -5)], { P: [[-10, -8], [10, -8], [10, 0], [0, 0], [0, 8], [-10, 8]], T: [{ t: 'liso' }, { t: 'liso' }, { t: 'liso' }, { t: 'liso' }, { t: 'vidrio', e: 0.5 }, { t: 'liso' }] })],
  ['sin escalera para subir', aMano([eq(1, 'prensa', 0, 0, { p: 1 })], { pisos: [{}, { P: [[-10, -8], [10, -8], [10, 8], [-10, 8]] }] })],
];
const TODOS = [...MODELOS, ...RAROS];
const algunas = (s) => s.eq.filter((_, i) => i % 5 === 0 || s.eq.length < 8);

test('todo el motor se entiende: un archivo con un error de escritura deja el salón sin abrir', () => {
  for (const f of readdirSync(CARPETA).filter((n) => n.endsWith('.js'))) assert.doesNotThrow(() => new vm.Script(readFileSync(new URL(f, CARPETA), 'utf8')), f);
});

test('el camino del plano es el mismo que camina el 3D', () => {
  let con = 0;
  for (const [que, s] of TODOS) for (const q of algunas(s)) {
    poner(s);
    const delMotor = deUna(motor.caminoHasta(motor.GYM.eq.find((o) => o.id === q.id)));
    assert.deepEqual(hilo(s, q.id), delMotor, `${que}, ${q.k} ${q.id}`);
    if (delMotor) con++;
  }
  assert.ok(con > 40, `${con} caminos`);
});

test('va de la entrada al frente de la máquina, seguido, por los pisos en orden, y no atraviesa nada', () => {
  for (const [que, s] of TODOS) for (const q of algunas(s)) {
    const camino = hilo(s, q.id);
    if (!camino) continue;
    poner(s);
    const suya = motor.GYM.eq.find((o) => o.id === q.id);
    const aca = `${que}, ${q.k} ${q.id}`;
    const cerca = (a, b, m, dice) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < m, `${aca}: ${dice} ${a} ${b}`);
    cerca(camino.T[0].P[0], motor.entrada(0), 0.05, 'empieza en la puerta');
    cerca(camino.T.at(-1).P.at(-1), motor.frenteDe(suya), 0.05, 'termina en el frente');
    assert.equal(camino.T.at(-1).p, q.p, aca);
    camino.T.forEach((t, i) => i && cerca(camino.T[i - 1].P.at(-1), t.P[0], 0.05, 'no se corta'));
    let metros = 0;
    for (const t of camino.T) for (let i = 1; i < t.P.length; i++) {
      const [a, b] = [t.P[i - 1], t.P[i]];
      const largo = Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] ?? 0) - (b[2] ?? 0));
      metros += largo;
      for (let k = 0; k <= 1; k += 0.1 / Math.max(0.1, largo)) {
        const en = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        if (t.e) {
          // Los escalones, por adentro de la escalera; antes y después hay medio metro para llegar y para salir.
          assert.ok(motor.PLANTA.dentro(motor.ESCAL.puntas(motor.GYM.escaleras.find((e) => e.id === t.e), a[2] === b[2] ? 0.6 : 0.05), ...en), `${aca}: la escalera se sube por la escalera`);
          continue;
        }
        // Cinco centímetros de menos: pararse pegado a lo de al lado no es atravesarlo.
        const choca = motor.GYM.eq.find((o) => o !== suya && motor.pisoDe(o) === t.p && !motor.CHATOS.has(o.k) && motor.solidosDe(o, -0.05).some((F) => motor.PLANTA.dentro(F, ...en)));
        assert.equal(choca?.k, undefined, `${aca}: pasa por adentro de otro equipo`);
        for (const m of s.muros.filter((w) => w.p === t.p)) assert.ok(!cruza(a, b, m.a, m.b), `${aca}: atraviesa una pared`);
      }
    }
    assert.ok(Math.abs(metros - camino.m) < 0.5, `${aca}: dice ${camino.m} y son ${metros}`);
  }
});
const lado = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const cruza = (a, b, c, d) => lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0;

test('las palabras, el plano y el camino cuentan lo mismo', () => {
  for (const [que, s] of TODOS) for (const q of algunas(s)) {
    const camino = hilo(s, q.id);
    const dice = L.dondeQueda(s, q.id, camino);
    const metros = L.cuantoSeCamina(camino);
    const aca = `${que}, ${q.k} ${q.id}: «${dice}» «${metros}»`;
    if (/^Cerca/.test(dice)) assert.equal(metros, null, aca);
    if (metros) assert.ok(Math.abs(Number(/\d+/.exec(metros)[0]) - camino.m) <= 2.5, aca);
    const v = L.elPlano(s, q.id, camino);
    if (!camino) {
      assert.equal(v.camino, null);
      continue;
    }
    assert.ok(Math.hypot(v.camino[0][0] - v.entrada[0], v.camino[0][1] - v.entrada[1]) < 0.05, aca);
    const fin = v.camino.at(-1);
    assert.ok(Math.hypot(fin[0] - v.esta.centro[0], fin[1] - v.esta.centro[1]) < v.esta.radio + 1.2, aca);
    assert.ok(fin[0] !== v.esta.centro[0] || fin[1] !== v.esta.centro[1], `${aca}: termina en el frente, no en el centro`);
    for (const [x, y] of v.camino) assert.ok(x >= v.marco.x && x <= v.marco.x + v.marco.ancho && y >= v.marco.z && y <= v.marco.z + v.marco.alto, `${aca}: se corta`);
    // De abajo hacia arriba: en el dibujo no se vuelve a bajar de piso.
    assert.equal(v.pisos.length, q.p + 1);
  }
});

test('si hay que dar toda la vuelta, no está «cerca de la entrada», aunque esté del otro lado de la pared', () => {
  const s = aMano([eq(1, 'prensa', 3, 4)], { muros: [muro(1, [1, 8], [1, -5])] });
  const camino = hilo(s, 1);
  assert.ok(camino.m > 12, `${camino.m}`);
  assert.match(L.dondeQueda(s, 1), /^Cerca/, 'en línea recta sí');
  assert.doesNotMatch(L.dondeQueda(s, 1, camino), /Cerca/);
  assert.match(L.cuantoSeCamina(camino), /^Son unos \d+ metros caminando\.$/);
  assert.equal(L.cuantoSeCamina({ T: [], m: 9 }), null);
  assert.equal(L.cuantoSeCamina({ T: [], m: 18.1 }), 'Son unos 20 metros caminando.');
});

test('sin camino posible no hay trazo, y las palabras siguen', () => {
  assert.equal(hilo(ENCERRADA, 1), null);
  const t = html(Plano, { donde: { code: 'K7QM2XWP', plan: ENCERRADA, equipmentId: 1 }, camino: null });
  assert.doesNotMatch(t, /maq-camino/);
  assert.match(t, /maq-plano__esta/);
  assert.equal(L.dondeQueda(ENCERRADA, 1, null), 'Al fondo, a la izquierda');
});

test('en otro piso se dibujan los dos: el trazo empieza abajo, sube por la escalera y termina arriba', () => {
  const club = MODELOS[0][1];
  const q = club.eq.find((o) => o.p === 1 && o.k === 'eliptico');
  const camino = hilo(club, q.id);
  const v = L.elPlano(club, q.id, camino);
  const y = (p) => v.pisos[p].abajo ?? v.pisos[p].contorno;
  const [arriba, abajo] = [Math.max(...y(1).map((c) => c[1])), Math.min(...y(0).map((c) => c[1]))];
  assert.ok(arriba < abajo, 'un piso no pisa al otro');
  assert.ok(v.camino[0][1] > abajo && v.camino.at(-1)[1] < arriba);
  for (let i = 1; i < v.camino.length; i++) assert.ok(!(v.camino[i - 1][1] < arriba && v.camino[i][1] > abajo), 'no vuelve a bajar');
  const t = html(Plano, { donde: { code: 'K7QM2XWP', plan: club, equipmentId: q.id }, camino });
  assert.deepEqual([...t.matchAll(/data-piso="(\d)"/g)].map((m) => m[1]), ['0', '1']);
  assert.match(t, /class="maq-camino__linea" points="[^"]{40,}"/);
});

test('la entrada del plano es la puerta del 3D, también cerca de una punta', () => {
  for (const e of [0, 0.05, 0.22, 0.5, 0.9, 1]) for (const [x, z] of [[10, 8], [2, 2]]) {
    const s = aMano([], { P: [[-x, -z], [x, -z], [x, z], [-x, z]], T: [{ t: 'liso' }, { t: 'liso' }, { t: 'vidrio', e }, { t: 'liso' }] });
    poner(s);
    const [a, b] = [L.laEntrada(s).en, motor.entrada(0)];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.001, `${e}: ${a} y ${b}`);
  }
});

test('lo que se pisa va en contorno, y es lo mismo que pisa el camino', () => {
  assert.deepEqual([...L.SE_PISAN].sort(), [...motor.CHATOS].sort());
});

test('el plano no dice cuáles son las otras máquinas', () => {
  const t = html(Plano, { donde: { code: 'K7QM2XWP', plan: MODELOS[0][1], equipmentId: 1 }, camino: hilo(MODELOS[0][1], 1) });
  for (const k of new Set(MODELOS[0][1].eq.map((q) => q.k))) assert.ok(!t.includes(`"${k}"`), k);
  assert.doesNotMatch(t, /<title|data-k|data-clase/);
});

// ─── El otro hilo ───────────────────────────────────────────────────────────────────────────────────────────────────────────

function hiloDeMentira() {
  const oyen = new Set();
  return { mandados: [], apagado: false, addEventListener: (_, f) => oyen.add(f), removeEventListener: (_, f) => oyen.delete(f), postMessage(d) { this.mandados.push(d); }, contesta: (d) => [...oyen].forEach((f) => f({ data: d })), terminate() { this.apagado = true; }, get oyen() { return oyen.size; } };
}

test('la cuenta contesta a quien la pidió, y si no puede se sigue sin el camino', async () => {
  const w = hiloDeMentira();
  const cuenta = prenderLaCuenta(() => w);
  const [a, b] = [cuenta.pensar({}, 1), cuenta.pensar({}, 2)];
  w.contesta({ n: 2, camino: { T: [], m: 2 } });
  w.contesta({ n: 1, camino: { T: [], m: 1 } });
  assert.deepEqual([(await a).m, (await b).m], [1, 2]);
  const c = cuenta.pensar({}, 3);
  const desde = performance.now();
  w.onerror();
  assert.equal(await c, null);
  assert.ok(performance.now() - desde < 1000, 'no se queda esperando');
  assert.equal(await cuenta.pensar({}, 4), null, 'ya se sabe que no anda');
  assert.equal(w.oyen, 0);
  const otro = hiloDeMentira();
  const otra = prenderLaCuenta(() => otro);
  const d = otra.pensar({}, 1);
  otra.apagar();
  assert.equal(await d, null);
  assert.ok(otro.apagado);
  assert.equal(await prenderLaCuenta(() => { throw new Error('sin hilos'); }).pensar({}, 1), null);
});

// ─── «Llevame» ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('«Llevame» dura entre 6 y 12 segundos, no gira de golpe, no atraviesa nada y termina justo en la toma', () => {
  const R = Math.PI / 180;
  const { paseo, OJO, GIRO } = motor.LLEVAR;
  for (const [que, s] of MODELOS) for (const q of algunas(s)) {
    poner(s);
    const suya = motor.GYM.eq.find((o) => o.id === q.id);
    const camino = motor.caminoHasta(suya);
    if (!camino) continue;
    for (const grados of [0, 90, 180, 270]) {
      const toma = { a: [q.x, motor.alturaDe(q.p) + 1, q.z], th: grados * R, ph: 1.35, r: 3.3, fov: 38 };
      const { dura, desde, C } = paseo(camino.T, toma);
      const aca = `${que}, ${q.k} ${q.id}, ${grados}°`;
      assert.ok(dura >= 6 && dura <= 12, `${aca}: ${dura}`);
      const cada = dura / (C.length - 1);
      const [x, y, z, th, ph] = C.at(-1);
      const quiere = [q.x + 3.3 * Math.sin(1.35) * Math.sin(toma.th), toma.a[1] + 3.3 * Math.cos(1.35), q.z + 3.3 * Math.sin(1.35) * Math.cos(toma.th)];
      assert.ok(Math.hypot(x - quiere[0], y - quiere[1], z - quiere[2]) < 0.03 && Math.abs(Math.sin((th - toma.th) / 2)) < 0.01 && Math.abs(ph - 1.35) < 0.02, `${aca}: no termina en la toma`);
      C.forEach((c, i) => {
        if (!i) return;
        const giro = Math.abs(c[3] - C[i - 1][3]) / cada / R;
        assert.ok(giro <= GIRO + 1, `${aca}: gira a ${giro.toFixed(0)}° por segundo`);
        if (i * cada >= desde) return;
        assert.ok(Math.hypot(c[0] - C[i - 1][0], c[2] - C[i - 1][2]) / cada < 3.5, `${aca}: va muy rápido`);
        const pies = c[1] - OJO;
        const piso = motor.GYM.pisos.findIndex((_, p) => pies - motor.alturaDe(p) > -0.12 && pies - motor.alturaDe(p) < 0.7);
        if (motor.GYM.escaleras.some((e) => motor.PLANTA.dentro(motor.ESCAL.puntas(e, 0.05), c[0], c[2]))) return;
        assert.ok(piso >= 0, `${aca}: flota a ${pies.toFixed(2)} m fuera de la escalera`);
        const choca = motor.GYM.eq.find((o) => motor.pisoDe(o) === piso && o !== suya && !motor.CHATOS.has(o.k) && motor.solidosDe(o, -0.01).some((F) => motor.PLANTA.dentro(F, c[0], c[2])));
        assert.equal(choca?.k, undefined, `${aca}: atraviesa un equipo`);
      });
    }
  }
});

/** La página de una máquina con el 3D abierto, y una cámara que se puede mirar. `anda(s)`: pasan esos segundos, cuadro por cuadro. */
async function conLaCamara({ quieta = false, lleva = false } = {}) {
  const s = aMano([eq(1, 'rack', -7, -6), eq(2, 'cinta', 6, 4)]);
  const m = await abrirElMotor({ como: 'maquina', salon: s, pide: { equipo: 1, ejercicio: 'Sentadilla trasera con barra', lleva } });
  const camara = () => ({ t: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, th: 0, ph: 1, r: 9, fov: 40 });
  Object.assign(m.escena, { C: camara(), Mt: camara() });
  Object.assign(m.escena.cine, { quieta, toma: () => ({ a: [-7, 1, -6], th: 0.4, ph: 1.35, r: 3.3, fov: 38 }) });
  const ojo = () => { const { t, th, ph, r } = m.escena.C; return [t.x + r * Math.sin(ph) * Math.sin(th), t.y + r * Math.cos(ph), t.z + r * Math.sin(ph) * Math.cos(th)]; };
  const anda = (segundos) => { for (let i = 0; i < segundos * 30; i++) for (const f of m.escena.alPaso) f(1 / 30); };
  const va = () => m.ve('GA.S.va') === true;
  const tocar = async (d) => { m.toca(d); await new Promise((r) => setTimeout(r, 20)); };
  /** Se apaga, y a oscuras recorre todo una vez: recién después sale. */
  const aOscuras = async () => { anda(0.5); await new Promise((r) => setTimeout(r, 400)); };
  return { m, s, ojo, anda, va, tocar, aOscuras };
}

test('«Llevame» sale de la puerta a la altura de los ojos y termina frente a la máquina', async () => {
  const { m, s, ojo, anda, va, tocar, aOscuras } = await conLaCamara();
  const velos = [];
  m.escena.velo = (v) => velos.push(v);
  await tocar({ beLleva: '' });
  assert.ok(va());
  await aOscuras();
  assert.equal(velos.at(-1), 1, 'mientras se prepara no se ve nada');
  anda(0.1);
  assert.ok(velos.at(-1) < 1, 'y después aclara');
  const [x, y, z] = ojo();
  const { en } = L.laEntrada(s);
  assert.ok(Math.hypot(x - en[0], z - en[1]) < 1.2 && Math.abs(y - 1.62) < 0.1, String([x, y, z]));
  let segundos = 0.5;
  for (; va() && segundos < 20; segundos += 0.1) anda(0.1);
  assert.ok(segundos >= 6 && segundos <= 13, `${segundos}`);
  assert.equal(m.dijo('llego').length, 1);
  assert.equal(m.ve('GA.S.cerca'), 1);
  const fin = ojo();
  assert.ok(Math.hypot(fin[0] + 7, fin[2] + 6) < 3.5, String(fin));
});

test('pedido desde el plano, el salón se muestra recién en la puerta, con el recorrido ya probado', async () => {
  const { m, s, ojo, anda, va } = await conLaCamara({ lleva: true });
  // Con la cámara de mentira puesta después de abrir, se pide otra vez como lo pide la página.
  assert.equal(m.dijo('listo').length, 1);
  for (let i = 0; i < 60 && m.dijo('se-ve').length === 0; i++) { anda(0.1); await new Promise((r) => setTimeout(r, 10)); }
  assert.equal(m.dijo('se-ve').length, 1);
  assert.ok(va());
  const [x, , z] = ojo();
  const { en } = L.laEntrada(s);
  assert.ok(Math.hypot(x - en[0], z - en[1]) < 1.2, 'todavía no caminó');
  const sin = await conLaCamara();
  assert.equal(sin.m.dijo('se-ve').length, 1, 'sin recorrido, se muestra apenas está la gente');
  assert.equal(sin.va(), false);
});

test('mientras el 3D se prepara, el plano sigue a la vista y no se toca; sin 3D no hay punto que camine', () => {
  const salon = aMano([eq(1, 'rack', -7, -6), eq(2, 'cinta', 6, 4)]);
  const donde = { code: 'K7QM2XWP', plan: salon, equipmentId: 1 };
  const camino = hilo(salon, 1);
  const t = html(Plano, { donde, camino, camina: true, tocable: false });
  assert.match(t, /<svg/);
  assert.match(t, /maq-plano__andante/);
  assert.doesNotMatch(t, /<button/);
  assert.doesNotMatch(html(Plano, { donde, camino }), /andante/);
  const fuente = readFileSync(new URL('../src/app/abrir/maquina/donde-esta.tsx', import.meta.url), 'utf8');
  assert.match(readFileSync(new URL('../src/app/abrir/maquina/maquina.css', import.meta.url), 'utf8'), /\.maq-lugar__3d \{[^}]*will-change: opacity/, 'al terminar el fundido no se vuelve a pintar');
  assert.match(fuente, /setSeVe\(\(ya\) => d\.que !== 'pide' && \(ya \|\| d\.que === 'se-ve'\)\)/, 'el plano deja el lugar solo cuando el 3D se ve');
  assert.match(readFileSync(new URL('../src/components/gimnasio-3d.tsx', import.meta.url), 'utf8'), /oye\.current\(\{ que: 'falla' \}\)/);
});

test('sin 3D no se ofrece «Llevame», y si se pidió y no salió, el plano se queda', () => {
  const fuente = readFileSync(new URL('../src/app/abrir/maquina/donde-esta.tsx', import.meta.url), 'utf8');
  assert.match(fuente, /puede3D: puedeEn3D\(\)/, 'se pregunta antes de mostrar el botón');
  assert.match(fuente, /\{lista\.puede3D && noSalio !== 'no-puede' \? \(\s*<button/);
  assert.match(fuente, /if \(d\.que === 'sin-3d' \|\| d\.que === 'falla'\) \{\s*setNoSalio\([^)]*\);\s*return setEn3D\('no'\);/);
});

test('si se puede dibujar en 3D se prueba de verdad, y lo que se prendió para probar se suelta', () => {
  let sueltos = 0;
  const lienzo = (gl) => () => ({ getContext: (que) => (assert.equal(que, 'webgl2', 'el que usa el motor'), gl) });
  assert.equal(puedeEn3D(lienzo({ getExtension: () => ({ loseContext: () => (sueltos += 1) }) })), true);
  assert.equal(sueltos, 1);
  assert.equal(puedeEn3D(lienzo({ getExtension: () => null })), true);
  assert.equal(puedeEn3D(lienzo(null)), false);
  assert.equal(puedeEn3D(() => { throw new Error('no hay'); }), false);
});

test('tocar lo corta y la vista queda ahí; «Saltear» lleva al final', async () => {
  const { m, ojo, anda, va, tocar, aOscuras } = await conLaCamara();
  await tocar({ beLleva: '' });
  await aOscuras();
  anda(3);
  const antes = ojo();
  m.raiz.suena('pointerdown', { target: m.elemento() });
  assert.equal(va(), false);
  anda(2);
  assert.deepEqual(ojo(), antes, 'la cámara no sigue sola');
  assert.equal(m.dijo('llego').length, 0);
  await tocar({ beLleva: '' });
  anda(1);
  await tocar({ beSaltea: '' });
  assert.equal(va(), false);
  assert.equal(m.dijo('llego').length, 1);
  const fin = ojo();
  assert.ok(Math.hypot(fin[0] + 7, fin[2] + 6) < 3.5, String(fin));
});

test('con «menos movimiento» no hay viaje: queda de cerca', async () => {
  const { m, va, tocar } = await conLaCamara({ quieta: true });
  await tocar({ beLleva: '' });
  assert.equal(va(), false);
  assert.equal(m.ve('GA.S.cerca'), 1);
});

test('quien usa la máquina en el salón hace el ejercicio que se eligió en la página', async () => {
  const { m } = await conLaCamara();
  assert.equal(m.ve('ANFITRION.ejercicio'), 'Sentadilla trasera con barra');
  m.manda('ejercicio', { nombre: 'Zancadas con barra' });
  assert.equal(m.ve('ANFITRION.ejercicio'), 'Zancadas con barra');
});

// ─── La página ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

const ejercicio = (n, name) => ({ exerciseId: `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`, name, muscleZones: [{ zone: 'QUADRICEPS', role: 'PRIMARY' }], image: null });
const maquina = (...nombres) => ({ code: 'K7QM2XWP', name: 'Rack 1', spot: null, gym: { name: 'Mitre' }, onFloorPlan: false, exercises: nombres.map((n, i) => ejercicio(i + 1, n)) });

test('el movimiento va primero y los ejercicios son una sola elección, con su nombre; con uno solo no hay tira', () => {
  const t = html(Hoja, { maquina: maquina('Sentadilla trasera con barra', 'Peso muerto con barra', 'Zancadas con barra'), enfocar: false });
  const orden = ['<h1', 'maq-escenario', 'maq-tira', 'maq-dice', 'maq-seguir'].map((x) => t.indexOf(x));
  assert.ok(orden.every((n, i) => n > 0 && (!i || n > orden[i - 1])), String(orden));
  const tira = /<fieldset[^>]*maq-tira.*?<\/fieldset>/s.exec(t)[0];
  const radios = [...tira.matchAll(/<input[^>]*type="radio"[^>]*>/g)].map((m) => m[0]);
  assert.equal(radios.length, 3);
  assert.equal(new Set(radios.map((r) => / name="([^"]+)"/.exec(r)[1])).size, 1, 'un solo grupo: una parada con el teclado');
  assert.equal(radios.filter((r) => /checked/.test(r)).length, 1);
  assert.match(tira, /<legend/);
  for (const n of ['Sentadilla trasera con barra', 'Peso muerto con barra', 'Zancadas con barra']) assert.ok(tira.includes(n), n);
  assert.doesNotMatch(tira, /<button/);
  assert.doesNotMatch(html(Hoja, { maquina: maquina('Sentadilla trasera con barra'), enfocar: false }), /maq-tira/);
});
