/** Website · versión nueva: cómo se dice lo de tu cuenta (`nuevo/cuenta/lectura.ts`), sin red. */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function resolve(s, c, n) { try { return await n(s, c); } catch (e) { if (s.startsWith('.')) return await n(s + '.ts', c); throw e; } }",
    ),
);
const L = await import('../src/app/nuevo/cuenta/lectura.ts');

test('solo lo que se mira va en la dirección; lo inventado no abre nada', () => {
  assert.equal(L.hrefDeLaCuenta('pedidos'), '/nuevo/cuenta?ver=pedidos');
  for (const v of [null, '', 'clave', 'cerrar', 'recorrido']) assert.equal(L.hrefDeLaCuenta(v), '/nuevo/cuenta');
});

test('cómo te ven: el profesional primero, y el otro solo si es distinto', () => {
  assert.deepEqual(L.comoTeVen('Juli', 'Julieta A.'), { nombre: 'Julieta A.', otro: 'Juli' });
  assert.deepEqual(L.comoTeVen('Juli', 'Juli'), { nombre: 'Juli', otro: null });
  assert.deepEqual(L.comoTeVen('Juli', null), { nombre: 'Juli', otro: null });
  assert.deepEqual(L.comoTeVen(null, null), { nombre: null, otro: null });
});

test('a la contraseña que se escribe se le dice cuánto le falta', () => {
  assert.equal(L.cuantoFalta('').alcanza, false);
  assert.match(L.cuantoFalta('').dice, /^Tiene que tener \d+/);
  const largo = Number(/\d+/.exec(L.cuantoFalta('').dice)[0]);
  assert.deepEqual(L.cuantoFalta('ñ'.repeat(largo - 1)), { alcanza: false, dice: 'Falta 1.' });
  assert.deepEqual(L.cuantoFalta('k'.repeat(largo)), { alcanza: true, dice: 'Alcanza.' });
  assert.match(L.cuantoFalta('k'.repeat(500)).dice, /demasiado larga/);
});

test('sin la respuesta del cambio de contraseña, solo «esa no es» dice que no cambió', async () => {
  const { comoQuedoElCambio: q } = await import('../src/app/nuevo/datos/cambio-de-clave.ts');
  assert.equal(q('no-se-sabe', 'entro'), 'cambio-y-entro');
  assert.equal(q('no-se-sabe', 'no-es-la-clave'), 'no-cambio');
  assert.equal(q('no-se-sabe', 'no-se-pudo-probar'), 'no-se-sabe', 'un límite de intentos o un corte no dicen nada');
  for (const entrada of ['no-es-la-clave', 'no-se-pudo-probar']) assert.equal(q('llego', entrada), 'cambio');
});

test('la ventana de la contraseña acepta los códigos que da BE, y no los del segundo factor', async () => {
  const { readFileSync } = await import('node:fs');
  const ventana = readFileSync(new URL('../src/app/nuevo/cuenta/clave.tsx', import.meta.url), 'utf8');
  const [, usa] = /const limpio = (\w+)\(codigo\)/.exec(ventana);
  const dominio = await import('@be/domain');
  const deBe = dominio.codigoDeRecuperacionEnGrupos('ABCDEFGHJK');
  assert.equal(dominio[usa](deBe), 'ABCDEFGHJK');
  assert.equal(dominio[usa]('abcde fghjk'), 'ABCDEFGHJK');
  assert.equal(dominio[usa]('ABCD-EFGH-JKMN'), null);
});

test('después de un corte, la clave se conserva hasta que una respuesta lo aclara', async () => {
  const { enviosSinRepetir } = await import('../src/app/nuevo/datos/una-vez.ts');
  let n = 0;
  const usadas = [];
  const e = enviosSinRepetir(() => `k${(n += 1)}`, { esIncierto: (r) => r === 'corte', noAclara: (r) => r === 500 || r === 429 }, async () => {});
  const con = async (cual, ...respuestas) => (await e.mandar(cual, async (clave) => (usadas.push(clave), respuestas.shift()))).enDuda;
  assert.equal(await con('a', 'corte', 500), true, 'un 500 después de un corte no dice si lo primero quedó');
  assert.equal(await con('a', 429), true, 'tampoco un límite de intentos en el reintento');
  assert.ok(e.hayDuda('a'));
  assert.equal(await con('b', 500), false, 'sin corte, un 500 es un no');
  assert.equal(await con('a', 'ok'), false);
  assert.ok(!e.hayDuda('a'));
  await con('a', 'ok');
  assert.deepEqual(usadas, ['k1', 'k1', 'k1', 'k2', 'k1', 'k3'], 'otra cosa va con otra clave, y la misma cosa otra vez también');
});

test('los pedidos y los avisos: primero lo que espera', () => {
  const pedido = (state, deadline = '2027-01-10') => ({ state, deadline });
  assert.match(L.comoVanLosPedidos([pedido('RECEIVED', '2027-01-20'), pedido('RECEIVED')]), /^2 esperan respuesta; el primero, .*10/);
  assert.match(L.comoVanLosPedidos([pedido('RECEIVED'), pedido('RESOLVED')]), /^1 espera respuesta/);
  assert.equal(L.comoVanLosPedidos([pedido('REJECTED')]), 'Tiene su respuesta');
  assert.equal(L.comoVanLosAvisos([{ state: 'OPEN' }, { state: 'IN_PROGRESS' }, { state: 'RESOLVED' }]), '2 sin resolver');
  assert.equal(L.comoVanLosAvisos([{ state: 'RESOLVED' }]), 'Está resuelto');
});

test('al avisar va la pantalla, nunca de quién era', () => {
  const dicho = L.conLaPantalla('  No abre. ', '/nuevo/personas/ficha/nutricion?id=f81ba43a&dia=2026-12-20');
  assert.equal(dicho, 'No abre.\n\n(Estaba en /nuevo/personas/ficha/nutricion)');
  assert.equal(L.conLaPantalla(' Algo ', null), 'Algo');
  assert.equal(L.comoSeLlama('/nuevo/personas/ficha/nutricion'), 'la ficha, en Nutrición');
  assert.equal(L.comoSeLlama('/nuevo/otra'), '/nuevo/otra');
  assert.deepEqual(L.loAvisado(dicho), { texto: 'No abre.', estabas: '/nuevo/personas/ficha/nutricion' });
  assert.deepEqual(L.loAvisado('Algo (Estaba en casa)'), { texto: 'Algo (Estaba en casa)', estabas: null });
  assert.ok(L.conLaPantalla('x'.repeat(L.LARGO_DEL_AVISO), `/${'y'.repeat(300)}`).length <= L.LARGO_DEL_AVISO + 120);
});

test('cerrar la cuenta pide las tres palabras, da igual cómo se escriban', () => {
  for (const si of ['cerrar mi cuenta', ' Cerrar  mi CUENTA ']) assert.ok(L.loEscribio(si), si);
  for (const no of ['', 'cerrar', 'cerrar mi cuenta ya']) assert.ok(!L.loEscribio(no), no);
});
