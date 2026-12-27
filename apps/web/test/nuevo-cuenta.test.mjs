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
  assert.ok(L.conLaPantalla('x'.repeat(L.LARGO_DEL_AVISO), `/${'y'.repeat(300)}`).length <= L.LARGO_DEL_AVISO + 120);
});

test('cerrar la cuenta pide las tres palabras, da igual cómo se escriban', () => {
  for (const si of ['cerrar mi cuenta', ' Cerrar  mi CUENTA ']) assert.ok(L.loEscribio(si), si);
  for (const no of ['', 'cerrar', 'cerrar mi cuenta ya']) assert.ok(!L.loEscribio(no), no);
});
