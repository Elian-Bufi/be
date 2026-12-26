/**
 * Antropometría, en la versión nueva: la copia de lo escrito en la mesa (`ficha/antropometria/copia-de-la-mesa.ts`). Si la sesión vence a
 * mitad de la carga, lo escrito queda en la pestaña y se ofrece al volver a entrar; es de quien lo escribió, dura doce horas y se borra
 * al cerrar la sesión a propósito.
 */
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

const C = await import('../src/app/nuevo/personas/ficha/antropometria/copia-de-la-mesa.ts');
const S = await import('../src/lib/al-salir-de-la-sesion.ts');

/** Un cajón de mentira, con la misma forma que el de la pestaña. */
const cajon = () => {
  const m = new Map();
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    claves: () => [...m.keys()],
  };
};
const AHORA = Date.parse('2026-12-26T18:00:00.000Z');
const MESA = { dia: '2026-12-26', hora: '14:30', protocolo: 'p1', origen: 'DIRECT_CAPTURE', contexto: '', elegidas: ['peso', 'talla'], otras: [{ nombre: 'Cuello', unidad: 'cm' }], unidades: { talla: 'cm' }, escritos: { peso: ['70,1'], talla: ['161,5', ''] } };
const copia = (cambio = {}) => ({ mesa: MESA, cuando: '2026-12-26T17:40:00.000Z', base: { id: 'toma-1', version: 'v3' }, ...cambio });

test('lo guardado se lee igual, con la toma sobre la que se escribía', () => {
  const c = cajon();
  C.guardarLaCopia('ana', 'tomas', copia(), c);
  assert.deepEqual(C.leerLaCopia('ana', 'tomas', AHORA, c), copia());
  C.guardarLaCopia('ana', 'tomas', copia({ base: null }), c);
  assert.equal(C.leerLaCopia('ana', 'tomas', AHORA, c).base, null, 'todavía no se había guardado ninguna');
});

test('es de quien la escribió y de esa persona', () => {
  const c = cajon();
  C.guardarLaCopia('ana', 'tomas', copia(), c);
  assert.equal(C.leerLaCopia('ana', 'silvia', AHORA, c), null, 'otra persona de la misma cuenta');
  assert.notEqual(C.leerLaCopia('ana', 'tomas', AHORA, c), null, 'buscar la de otra persona no borra esta');
  assert.equal(C.leerLaCopia('beto', 'tomas', AHORA, c), null, 'otra cuenta no la ve');
  assert.deepEqual(c.claves(), [], 'y al entrar otra cuenta, lo de la anterior se borra de la pestaña');
});

test('dura doce horas; una vieja o con fecha de mañana no se ofrece y se borra', () => {
  const c = cajon();
  C.guardarLaCopia('ana', 'tomas', copia(), c);
  assert.notEqual(C.leerLaCopia('ana', 'tomas', Date.parse('2026-12-27T05:39:00.000Z'), c), null, 'a las 11 h 59 min');
  assert.equal(C.leerLaCopia('ana', 'tomas', Date.parse('2026-12-27T05:41:00.000Z'), c), null, 'a las 12 h 1 min');
  assert.deepEqual(c.claves(), []);
  C.guardarLaCopia('ana', 'tomas', copia({ cuando: '2026-12-27T17:40:00.000Z' }), c);
  assert.equal(C.leerLaCopia('ana', 'tomas', AHORA, c), null, 'del futuro: no se cree');
});

test('sin nada escrito no hay nada que ofrecer', () => {
  assert.equal(C.tieneAlgo({ ...MESA, escritos: {} }), false);
  assert.equal(C.tieneAlgo({ ...MESA, escritos: { peso: ['', '  '] } }), false);
  assert.equal(C.tieneAlgo({ ...MESA, escritos: {}, contexto: 'en ayunas' }), true, 'la nota sola también vale');
  const c = cajon();
  C.guardarLaCopia('ana', 'tomas', copia({ mesa: { ...MESA, escritos: {} } }), c);
  assert.equal(C.leerLaCopia('ana', 'tomas', AHORA, c), null);
});

test('lo que no tiene la forma de la mesa no se usa', () => {
  const c = cajon();
  const clave = C.claveDeLaCopia('ana', 'tomas');
  for (const roto of ['', 'no es json', '[]', JSON.stringify({ cuando: copia().cuando }), JSON.stringify(copia({ mesa: { ...MESA, escritos: { peso: [70.1] } } })), JSON.stringify(copia({ mesa: { ...MESA, origen: 'OTRO' } })), JSON.stringify(copia({ mesa: { ...MESA, otras: [{ nombre: 'Cuello' }] } }))]) {
    c.setItem(clave, roto);
    assert.equal(C.leerLaCopia('ana', 'tomas', AHORA, c), null, roto.slice(0, 40));
  }
  c.setItem(clave, JSON.stringify(copia({ base: { id: 'toma-1', version: 3 } })));
  assert.equal(C.leerLaCopia('ana', 'tomas', AHORA, c).base, null, 'una versión que no se entiende no se da por buena: se trata como sin base');
});

test('sin cajón (modo privado estricto) no rompe: la mesa sigue sin copia', () => {
  const queFalla = { length: 0, key: () => null, getItem: () => null, setItem: () => { throw new Error('lleno'); }, removeItem: () => { throw new Error('no'); } };
  assert.doesNotThrow(() => C.guardarLaCopia('ana', 'tomas', copia(), queFalla));
  assert.doesNotThrow(() => C.borrarLaCopia('ana', 'tomas', queFalla));
  assert.equal(C.leerLaCopia('ana', 'tomas', AHORA, null), null);
  assert.doesNotThrow(() => C.borrarTodasLasCopias(null));
});

test('al cerrar la sesión a propósito se borran todas, y solo las de la mesa', () => {
  const c = cajon();
  C.guardarLaCopia('ana', 'tomas', copia(), c);
  C.guardarLaCopia('ana', 'silvia', copia(), c);
  c.setItem('be-apariencia', 'oscuro');
  C.borrarTodasLasCopias(c);
  assert.deepEqual(c.claves(), ['be-apariencia']);
});

test('una sesión que vence no borra la copia; cerrarla a propósito, sí', () => {
  let alVencer = 0;
  let alCerrar = 0;
  const a = S.alSalirDeLaSesion(() => alVencer++);
  const b = S.alCerrarLaSesion(() => alCerrar++);
  S.vaciarLoDeLaSesion('comun');
  assert.deepEqual([alVencer, alCerrar], [1, 0], 'vencer o perder la sesión no llama a lo del cierre');
  S.vaciarLoDelCierre();
  assert.deepEqual([alVencer, alCerrar], [1, 1]);
  a();
  b();
  S.vaciarLoDelCierre();
  assert.equal(alCerrar, 1, 'desanotado, no se llama más');
});
