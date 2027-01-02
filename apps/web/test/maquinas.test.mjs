/**
 * DL-272 · las máquinas de un gimnasio en el website: lo que se abre al escanear (`app/abrir/maquina`) y su carga (`app/nuevo/maquinas`).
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

const P = await import('../src/app/abrir/maquina/lectura.ts');
const M = await import('../src/app/nuevo/maquinas/lectura.ts');
const G = await import('../src/app/nuevo/maquinas/grabar.ts');
const D = await import('../../../packages/domain/dist/index.js');
const leer = (ruta) => readFileSync(new URL(`../src/app/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const maquina = (mas = {}) =>
  D.MaquinaSchema.parse({ machineId: id(1), code: 'K7QM2XWP', name: 'Prensa', spot: null, state: 'ACTIVE', exercises: [{ exerciseId: id(9), name: 'Prensa de piernas' }], openings: { last7Days: 0, last30Days: 0, total: 0 }, createdAt: '2026-12-30T12:00:00.000Z', ...mas });

test('la dirección trae un código, algo que no lo es, o nada', () => {
  assert.deepEqual(P.loPedido('K7QM2XWP'), { tipo: 'codigo', codigo: 'K7QM2XWP' });
  assert.deepEqual(P.loPedido(' k7qm-2xwp '), { tipo: 'codigo', codigo: 'K7QM2XWP' }, 'escrito a mano');
  assert.deepEqual(P.loPedido('HOLA'), { tipo: 'mal-escrito' });
  assert.deepEqual(P.loPedido('K7QM2XW0'), { tipo: 'mal-escrito' }, 'el cero no se usa');
  for (const nada of [null, '', '  ']) assert.deepEqual(P.loPedido(nada), { tipo: 'nada' });
});

test('los músculos: el principal, entero; el que acompaña, a media luz; y el que figura de las dos formas, una vez', () => {
  const r = P.susMusculos([{ zoneId: 'cuadriceps', role: 'SECONDARY' }, { zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }]);
  assert.deepEqual(r.encendidos, { cuadriceps: 1, gluteos: 0.5 });
  assert.deepEqual([r.principales.length, r.acompanan.length], [1, 1]);
  assert.deepEqual(P.susMusculos([]), { principales: [], acompanan: [], encendidos: {} });
});

test('no se pone el ejercicio de un profesional: la página de la máquina la abre cualquiera', () => {
  assert.equal(M.sePuedePoner({ provenance: 'PROFESSIONAL_MANUAL', available: true }), false);
  assert.equal(M.sePuedePoner({ provenance: 'WGER', available: false }), false);
  assert.equal(M.sePuedePoner({ provenance: 'WGER', available: true }), true);
  assert.equal(M.esDeMaquina({ classification: { equipment: ['BENCH', 'CABLE'] } }), true);
  assert.equal(M.esDeMaquina({ classification: { equipment: ['BARBELL'] } }), false);
  assert.equal(M.esDeMaquina({}), false);
});

test('cada ejercicio marcado es una máquina que BE acepta, también con un nombre larguísimo', () => {
  const pedido = { machines: M.comoMaquinas([{ exerciseId: id(1), name: 'Remo en polea baja' }, { exerciseId: id(2), name: 'x'.repeat(120) }]) };
  assert.equal(D.SumarMaquinasRequestSchema.safeParse(pedido).success, true);
});

test('en orden: por su número, después las que no tienen lugar, y aparte las que están fuera de uso', () => {
  const de = (name, spot, state = 'ACTIVE') => maquina({ name, spot, state });
  const { enUso, retiradas } = M.enOrden([de('Remo', null), de('Polea', '10'), de('Camilla', '2'), de('Abductores', null), de('Vieja', '1', 'RETIRED')]);
  assert.deepEqual(enUso.map((m) => m.name), ['Camilla', 'Polea', 'Abductores', 'Remo']);
  assert.deepEqual(retiradas.map((m) => m.name), ['Vieja']);
});

test('mostrar el plano lo elige el gimnasio: la marca sigue lo que contestó BE, y cada caso dice qué ve quien escanea', () => {
  assert.match(M.loQueVeQuienEscanea('HIDDEN').ahora, /sin el plano/);
  assert.match(M.loQueVeQuienEscanea('VISIBLE').ahora, /el plano del salón y el camino/);
  const pantalla = leer('nuevo/maquinas/maquinas.tsx');
  assert.match(pantalla, /marcada=\{gimnasio\.floorPlanForScanners === 'VISIBLE'\}/);
  assert.match(pantalla, /cambiarGimnasio\(gimnasio\.gymId, \{ floorPlanForScanners: si \? 'VISIBLE' : 'HIDDEN' \}\)/, 'va solo eso: no pisa el nombre');
});

test('se dicen veces, no personas; y un nombre no se repite', () => {
  assert.equal(M.cuantoSeAbrio(1), 'Se abrió 1 vez en 30 días');
  assert.doesNotMatch(M.cuantoSeAbrio(12), /persona/);
  assert.equal(M.queSeHace(maquina({ name: 'Prensa de Piernas' })), '');
  assert.equal(M.queSeHace(maquina({ name: 'Prensa de piernas', exercises: [{ exerciseId: id(9), name: 'Prensa de piernas' }, { exerciseId: id(8), name: 'Gemelos en prensa' }] })), 'Gemelos en prensa');
  // Las que se crean desde el salón llegan a doce: en la lista se nombran tres.
  const de = (n) => maquina({ name: 'Rack', exercises: Array.from({ length: n }, (_, i) => ({ exerciseId: id(i + 1), name: `E${i + 1}` })) });
  assert.deepEqual([M.queSeHace(de(4)), M.queSeHace(de(5))], ['E1 · E2 · E3 · E4', 'E1 · E2 · E3 y 2 más']);
});

test('la página de la máquina no guarda nada en el navegador, no pide sesión y no se ofrece a los buscadores', () => {
  const pagina = leer('abrir/maquina/la-maquina.tsx') + leer('abrir/maquina/lectura.ts');
  assert.doesNotMatch(pagina, /localStorage|sessionStorage|document\.cookie|useSesion/);
  assert.match(leer('abrir/maquina/page.tsx'), /robots: \{ index: false, follow: false \}/);
  assert.ok(pagina.includes(`be:/${D.RUTA_DE_LA_MAQUINA}?c=`), 'el botón abre en la app la misma dirección del QR');
  assert.match(pagina, /CREDITO_DEL_CUERPO/, 'sus licencias piden nombrar las obras');
  assert.match(pagina, /if \(mirando \|\| contadas\.has\(codigo\)\) return;/, 'quien la administra la mira sin sumar, y una visita cuenta una vez');
});

test('la hoja impresa va sola, clara en los dos temas, y ningún color se escribe a mano', () => {
  const css = leer('nuevo/maquinas/maquinas.css');
  assert.match(css, /body:has\(> \.be-codigos-impresos\) > :not\(\.be-codigos-impresos\) \{\s*display: none !important;/);
  assert.match(css, /color-scheme: light/);
  for (const hoja of [css, leer('abrir/maquina/maquina.css')]) assert.doesNotMatch(hoja, /#[0-9a-f]{3,8}\b|rgba?\(/i);
});

test('al corregir una máquina va solo lo que se tocó: si otra persona la sacó de uso, guardar el nombre no la revive', () => {
  const antes = maquina({ spot: '12' });
  const igual = { nombre: ' Prensa ', lugar: '12', ejercicios: antes.exercises };
  assert.equal(M.loQueCambio(antes, igual), null);
  assert.deepEqual(M.loQueCambio(antes, { ...igual, nombre: 'Prensa grande' }), { name: 'Prensa grande' });
  assert.deepEqual(M.loQueCambio(antes, { ...igual, lugar: '  ' }), { spot: null });
  assert.deepEqual(M.loQueCambio(antes, { ...igual, ejercicios: [{ exerciseId: id(8), name: 'x' }] }), { exerciseIds: [id(8)] });
  const una = leer('nuevo/maquinas/una.tsx');
  assert.match(una, /if \(enDuda && ultimo\.current\) return void mandar\(ultimo\.current\.como/, 'con la duda en pie se reintenta lo mismo que se mandó');
});

test('sin conexión se habla de la conexión, no de confirmar nada', () => {
  assert.match(P.porQueNoAbre({ tipo: 'RED' }), /internet/);
  for (const r of [{ tipo: 'RED' }, { tipo: 'API', status: 429 }, { tipo: 'API', status: 500 }]) assert.doesNotMatch(P.porQueNoAbre(r), /confirm|resultado/);
});

test('la hoja de los códigos sale aunque antes se haya abierto un informe, que al imprimir esconde lo que no es suyo', () => {
  const css = leer('nuevo/maquinas/maquinas.css');
  assert.match(css, /\.be-codigos-impresos,\s*\.be-codigos-impresos \* \{\s*visibility: visible;/);
  assert.match(css, /@page codigos-de-maquinas \{\s*size: auto;\s*margin: 12mm 10mm;/);
  assert.match(css, /page: codigos-de-maquinas;/);
});

test('la etiqueta NFC se graba con la misma dirección del QR, y cada falla dice qué hacer', async () => {
  const senal = new AbortController();
  const grabados = [];
  const con = (write) => ({ NDEFReader: class { write = write; } });
  const enlace = D.enlaceDeLaMaquina('https://be.example', 'K7QM2XWP');
  assert.equal(G.sePuedeGrabar({}), false);
  assert.equal(G.sePuedeGrabar(con(async () => {})), true);
  assert.equal(await G.grabarEtiqueta(con(async (m) => void grabados.push(m)), enlace, senal.signal), 'grabada');
  assert.deepEqual(grabados, [{ records: [{ recordType: 'url', data: enlace }] }]);
  const falla = async (name) => G.grabarEtiqueta(con(async () => Promise.reject(Object.assign(new Error('x'), { name }))), enlace, senal.signal);
  assert.match((await falla('NotReadableError')).falla, /apagado/);
  assert.match((await falla('NotAllowedError')).falla, /permiso/);
  assert.match((await falla('Otro')).falla, /No se pudo/);
  assert.match((await G.grabarEtiqueta({}, enlace, senal.signal)).falla, /NFC/);
  senal.abort();
  assert.equal(await falla('AbortError'), 'cancelada');
  assert.doesNotMatch(leer('nuevo/maquinas/grabar.ts'), /makeReadOnly\(/, 'no se bloquea: es para siempre');
});
