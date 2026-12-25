/**
 * Lo que comparten las listas de la versión nueva donde se busca: cómo se busca lo escrito (`piezas/como-se-busca.ts`), cómo se dice lo
 * que se encontró (`piezas/encontrados.ts`), «atrás» con una ventana abierta (`piezas/atras.ts`), que un corte de red no termine en dos
 * iguales (`datos/una-vez.ts`) y lo que se suma a lo ya leído (`datos/estante.ts`).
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

const B = await import('../src/app/nuevo/piezas/como-se-busca.ts');
const E = await import('../src/app/nuevo/piezas/encontrados.ts');
const { guardiaDeAtras } = await import('../src/app/nuevo/piezas/atras.ts');
const { cuidarAtras, SCRIPT_DE_ATRAS } = await import('../src/lib/ir-atras.ts');
const { deQueFuente, importadoDe } = await import('../src/app/nuevo/piezas/de-donde-sale.ts');
const { altasSinRepetir, insistirSi } = await import('../src/app/nuevo/datos/una-vez.ts');
const { crearEstante, crearEstantePorLotes } = await import('../src/app/nuevo/datos/estante.ts');
const { normalizarTexto } = await import('@be/domain');

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const unMomento = () => new Promise((r) => setTimeout(r, 5));

// ─── Buscar ───────────────────────────────────────────────────────────────────────────────────

test('se busca con la misma regla que BE: si una cambia, la otra también', () => {
  const [aca, enLaApi] = [leer('../src/app/nuevo/piezas/como-se-busca.ts'), leer('../../api/src/http/busqueda.ts')];
  const tramo = (codigo, desde, hasta) => {
    const i = codigo.indexOf(desde);
    assert.ok(i >= 0, `no está «${desde}»`);
    return codigo.slice(i, codigo.indexOf(hasta, i));
  };
  for (const [desde, hasta] of [
    ['CONECTORES: ReadonlySet<string> = ', ';'],
    ['SIGNOS_DE_LOS_BORDES = ', ';\n'],
    ['function formasDeLaPalabra(', '\n}'],
  ]) {
    assert.equal(tramo(aca, desde, hasta), tramo(enLaApi, desde, hasta), desde);
  }
  const letras = (nombre) => [...new RegExp(`export const ${nombre} = '([^']+)'`).exec(enLaApi)[1]];
  const sinMarca = letras('SIN_MARCA');
  for (const [i, letra] of letras('CON_MARCA').entries()) assert.equal(normalizarTexto(letra), sinMarca[i].toLowerCase(), letra);
});

test('lo escrito en plural encuentra el singular, y al revés', () => {
  const encuentra = (escrito, nombre) => B.loDice(nombre, B.loBuscado(escrito));
  for (const [escrito, nombre] of [
    ['sentadillas', 'Sentadilla con barra'],
    ['extensiones', 'Extensión de tríceps en polea'],
    ['elevaciones laterales', 'Elevación lateral'],
    ['abdominales', 'Abdominal en máquina'],
    ['press', 'Press de banca'],
    ['nueces', 'Nuez pecán'],
    ['nuez', 'Nueces de Castilla'],
    ['sentadilla', 'Sentadillas en pared'],
  ]) {
    assert.ok(encuentra(escrito, nombre), `«${escrito}» encuentra «${nombre}»`);
  }
  assert.equal(encuentra('gas', 'Gaseosa'), true, 'una palabra corta va entera');
  assert.equal(encuentra('pies', 'Pastel'), false);
});

test('en cualquier orden, sin tildes ni signos, y sin exigir los conectores', () => {
  const encuentra = (escrito, nombre) => B.loDice(nombre, B.loBuscado(escrito));
  assert.ok(encuentra('pollo, pechuga', 'Pechuga de pollo'));
  assert.ok(encuentra('«JALÓN»', 'Jalon al pecho'));
  assert.ok(encuentra('arroz con pollo', 'Pollo y arroz al horno'));
  assert.equal(encuentra('pollo arroz', 'Pechuga de pollo'), false, 'tienen que estar todas');
  assert.equal(B.loBuscado('de la').length, 2, 'si solo hay conectores, se buscan ellos');
  assert.deepEqual(B.loBuscado('pan pan'), [['pan']], 'repetida cuenta una vez');
  assert.deepEqual(B.loBuscado(' ¡! '), [['¡!']]);
  assert.deepEqual(B.loBuscado('   '), []);
});

const TODOS = [
  { id: 'sentadilla', name: 'Sentadilla', grupo: 'Piernas' },
  { id: 'palta', name: 'Palta', grupo: 'Frutas' },
  { id: 'press', name: 'Press de banca', grupo: 'Pecho' },
];
const fila = (id, matchedAlternativeName = null) => ({ id, matchedAlternativeName });
const COMO = { cual: (x) => x.id, donde: (e) => e.name, siNo: (e) => e.grupo };
const nombres = ({ encontrados }) => encontrados.map((e) => e.name);

test('los que en BE también se llaman así se suman, con ese nombre al lado y una sola vez', () => {
  const squat = B.encontrarEn(TODOS, 'squat', [fila('sentadilla', 'squat')], COMO);
  assert.deepEqual(nombres(squat), ['Sentadilla (squat)']);
  assert.equal(squat.sonParecidos, false);
  assert.deepEqual(nombres(B.encontrarEn(TODOS, 'sentadillas', [fila('sentadilla'), fila('press', 'sentadilla de banco')], COMO)), ['Sentadilla', 'Press de banca (sentadilla de banco)'], 'primero los que lo llevan en el nombre');
  assert.deepEqual(nombres(B.encontrarEn(TODOS, 'squat', [fila('otro', 'squat')], COMO)), [], 'uno que acá no está no se inventa');
});

test('el otro nombre va en minúscula, y una sigla queda como está', () => {
  for (const [otro, dicho] of [
    ['Overhead Squat', 'Sentadilla (overhead squat)'],
    ['squat Jumps', 'Sentadilla (squat jumps)'],
    ['TRX Row', 'Sentadilla (TRX row)'],
    ['Pull-Up', 'Sentadilla (pull-up)'],
    ['Cable Lateral Raises (Single Arm)', 'Sentadilla (cable lateral raises, single arm)'],
    ['Ñoquis de Ángel', 'Sentadilla (ñoquis de ángel)'],
    [null, 'Sentadilla'],
  ]) {
    assert.equal(B.conElOtroNombre('Sentadilla', otro), dicho);
  }
});

test('lo que solo se parece se dice que se parece, también si lo parecido es su otro nombre', () => {
  const conUnaLetraMenos = B.encontrarEn(TODOS, 'sentadila', [fila('sentadilla')], COMO);
  assert.deepEqual([nombres(conUnaLetraMenos), conUnaLetraMenos.sonParecidos], [['Sentadilla'], true]);
  const deSuOtroNombre = B.encontrarEn(TODOS, 'agacate', [fila('palta', 'aguacate')], COMO);
  assert.deepEqual([nombres(deSuOtroNombre), deSuOtroNombre.sonParecidos], [['Palta (aguacate)'], true]);
  assert.deepEqual(B.encontrarEn(TODOS, 'zzz', [], COMO), { encontrados: [], sonParecidos: true });
});

test('lo que se llama así no se mezcla con lo que lo lleva en otra parte', () => {
  assert.deepEqual(nombres(B.encontrarEn(TODOS, 'fruta', [], COMO)), ['Palta'], 'si nada se llama así, los de ese grupo');
  assert.deepEqual(nombres(B.encontrarEn([...TODOS, { id: 'pechuga', name: 'Pechuga', grupo: 'Carnes' }], 'pech', [], COMO)), ['Pechuga'], 'y no «Press de banca», que es de pecho');
  assert.equal(B.encontrarEn(TODOS, '  ', [], COMO).encontrados, TODOS, 'sin nada escrito, todos');
});

// ─── Decir lo que se encontró ─────────────────────────────────────────────────────────────────

const HAY = { buscado: '', leyendo: false, preguntando: false, sinRespuesta: false, sonParecidos: false, leido: 'todo', quedan: 3, sinFiltros: 3, enTodos: null };
const comoSeDice = (mas) => E.comoSeDice({ ...HAY, ...mas }, { cuenta: '3 cosas', laParte: 'Tus cosas', enCuantos: (n) => `${n} cosas` });
const porQueNoHay = (mas) => E.porQueNoHay({ ...HAY, quedan: 0, sinFiltros: 0, ...mas });

test('lo que ya está se cuenta en el acto; que nada se llama así se dice recién cuando BE contesta', () => {
  assert.deepEqual(comoSeDice({}), { titulo: '3 cosas', hayParecidos: false, seOye: '3 cosas' });
  assert.deepEqual(comoSeDice({ buscado: 'palta', preguntando: true }), { titulo: '3 cosas', hayParecidos: false, seOye: '' }, 'se ve, y se oye una sola vez: cuando ya se sabe');
  assert.deepEqual(comoSeDice({ buscado: 'zzz', sonParecidos: true, preguntando: true, quedan: 0 }), { titulo: 'Buscando «zzz»…', hayParecidos: false, seOye: '' });
  assert.deepEqual(comoSeDice({ buscado: 'zzz', sonParecidos: true, quedan: 0 }), { titulo: 'Nada se llama «zzz»', hayParecidos: false, seOye: 'Nada se llama «zzz»' });
  assert.deepEqual(comoSeDice({ buscado: 'zzz', sonParecidos: true, quedan: 4 }), { titulo: 'Nada se llama «zzz»', hayParecidos: true, seOye: 'Nada se llama «zzz». 4 cosas que se le parecen.' });
  assert.match(comoSeDice({ buscado: 'zzz', sonParecidos: true, quedan: 1 }).seOye, /que se le parece\.$/);
  assert.equal(comoSeDice({ buscado: 'zzz', sonParecidos: true, sinRespuesta: true, quedan: 0 }).titulo, 'No pudimos buscar «zzz»', 'sin respuesta no se sabe si hay');
  assert.equal(comoSeDice({ leyendo: true }).seOye, '');
});

test('lo que no se pudo leer no es cero, y lo que se leyó por la mitad se dice', () => {
  assert.equal(comoSeDice({ leido: 'nada', quedan: 0 }).titulo, 'Tus cosas');
  assert.equal(comoSeDice({ leido: 'nada' }).titulo, '3 cosas, de los que se leyeron');
  assert.equal(comoSeDice({ leido: 'parte' }).titulo, '3 cosas, de los que se leyeron');
  assert.equal(comoSeDice({ leido: 'parte', quedan: 0 }).titulo, '3 cosas, de los que se leyeron');
});

test('sin ninguno a la vista se dice por qué, y nunca un consejo que no sirve', () => {
  assert.equal(E.porQueNoHay(HAY), null, 'hay alguno');
  assert.equal(porQueNoHay({ leyendo: true }), null);
  assert.equal(porQueNoHay({}), 'esta-vacia');
  assert.equal(porQueNoHay({ leido: 'nada' }), 'no-se-leyo', 'no se dice que está vacía');
  assert.equal(porQueNoHay({ leido: 'parte' }), 'faltan-leer');
  assert.equal(porQueNoHay({ sinFiltros: 5 }), 'los-filtros', 'sacarlos sirve');
  assert.equal(porQueNoHay({ buscado: 'palta', sinFiltros: 5 }), 'los-filtros');
  assert.equal(porQueNoHay({ buscado: 'palta', enTodos: 2 }), 'esta-en-todos');
  assert.equal(porQueNoHay({ buscado: 'palta', enTodos: 0 }), 'otra-palabra', 'en «Todos» tampoco: no se lo manda ahí');
  assert.equal(porQueNoHay({ buscado: 'zzz', sonParecidos: true }), 'otra-palabra');
  assert.equal(porQueNoHay({ buscado: 'zzz', sonParecidos: true, preguntando: true }), null, 'todavía no se sabe');
  assert.equal(porQueNoHay({ buscado: 'zzz', sonParecidos: true, sinRespuesta: true }), null, 'ya lo dice el aviso, con cómo reintentar');
});

test('la cuenta nombra lo que se buscó y, si no quedó ninguno, que hay filtros puestos', () => {
  assert.equal(E.conQue('palta', false), ' con «palta»');
  assert.equal(E.conQue('palta', true), ' con «palta» y esos filtros');
  assert.equal(E.conQue('', true), ' con esos filtros');
  assert.equal(E.conQue('', false), '');
});

test('de dónde vino algo se dice en una frase, con su fecha y su licencia', () => {
  assert.match(importadoDe({ provider: 'WGER', receivedAt: '2026-09-24T12:00:00.000Z', license: { label: 'CC BY-SA 4.0' } }), /^Importado de wger el 24 sept? 2026\. Licencia: CC BY-SA 4\.0\.$/);
});

test('un candidato dice su fuente y su licencia una sola vez; si ya está en BE, cuándo entró y no cuándo vence', () => {
  const candidato = { provider: 'WGER', externalId: '56', receivedAt: '2026-12-25T12:00:00.000Z', expiresAt: '2027-01-24T12:00:00.000Z', provenance: { license: { label: 'CC BY-SA 4.0', attribution: 'wger.de' } } };
  const nuevo = deQueFuente(candidato, 'ejercicio', null);
  assert.match(nuevo, /^Fuente: wger, ejercicio 56\. Licencia: CC BY-SA 4\.0 \(wger\.de\)\. Recibido el 25 dic 2026\. Si no lo resolvés, vence el 24 ene 2027\. Dato de un proveedor externo/);
  const yaEsta = deQueFuente(candidato, 'ejercicio', { entro: '2026-09-24T12:00:00.000Z' });
  assert.match(yaEsta, /^Fuente: wger, ejercicio 56\. Licencia: CC BY-SA 4\.0 \(wger\.de\)\. Importado el 24 sept? 2026\. Dato de un proveedor externo/);
  assert.doesNotMatch(yaEsta, /Recibido|vence/);
  assert.doesNotMatch(deQueFuente({ ...candidato, provenance: { license: { label: 'ODbL 1.0', attribution: null } } }, 'producto', { entro: null }), /Importado|\(|null/);
});

// ─── «Atrás» ──────────────────────────────────────────────────────────────────────────────────

/** Un historial como el del navegador: se mueve después de que se lo piden, y lo que se le pide se cuenta desde adonde ya estaba yendo. */
function unHistorial(lugar = 5, dice = true) {
  let ahora = lugar;
  let yendoA = null;
  const moverse = (n) => {
    yendoA = (yendoA ?? ahora) + n;
  };
  const guardia = guardiaDeAtras({ lugar: () => (dice ? ahora : null), moverse });
  return {
    guardia,
    lugar: () => ahora,
    moverse,
    /** Llega adonde iba y avisa. Devuelve si el aviso se frenó; `undefined` si no iba a ningún lado. */
    llegar: () => {
      if (yendoA === null) return undefined;
      ahora = yendoA;
      yendoA = null;
      return guardia.alMoverse();
    },
  };
}

test('«atrás» con una ventana abierta es lo mismo que la cruz, y no se va de la página', () => {
  const h = unHistorial();
  let veces = 0;
  const cerrar = h.guardia.abrir(() => (veces += 1));
  h.moverse(-1);
  assert.equal(h.llegar(), true, 'el enrutador no se entera');
  assert.equal(veces, 1);
  assert.equal(h.llegar(), true, 'tampoco de la vuelta');
  assert.deepEqual([h.lugar(), h.llegar(), veces], [5, undefined, 1]);
  cerrar();
  h.moverse(-1);
  assert.equal(h.llegar(), false, 'sin ventanas, «atrás» es «atrás»');
  assert.deepEqual([h.lugar(), veces], [4, 1]);
});

test('apretar «atrás» dos veces seguidas es un solo pedido, y se queda donde estaba', () => {
  const h = unHistorial();
  let veces = 0;
  h.guardia.abrir(() => (veces += 1));
  h.moverse(-1);
  h.llegar();
  h.moverse(-1); // antes de que termine de volver
  while (h.llegar() !== undefined);
  assert.deepEqual([h.lugar(), veces], [5, 1]);
  const deUnaVez = unHistorial();
  deUnaVez.guardia.abrir(() => (veces += 1));
  deUnaVez.moverse(-2);
  while (deUnaVez.llegar() !== undefined);
  assert.deepEqual([deUnaVez.lugar(), veces], [5, 2]);
});

test('con dos ventanas, «atrás» le pregunta a la de arriba', () => {
  const h = unHistorial();
  const quien = [];
  h.guardia.abrir(() => quien.push('abajo'));
  const cerrar = h.guardia.abrir(() => quien.push('arriba'));
  const atras = () => {
    h.moverse(-1);
    while (h.llegar() !== undefined);
  };
  atras();
  cerrar();
  atras();
  assert.deepEqual([quien, h.lugar()], [['arriba', 'abajo'], 5]);
});

test('cuando la que vuelve es la página, nadie pregunta nada', () => {
  const h = unHistorial();
  let veces = 0;
  h.guardia.abrir(() => (veces += 1));
  h.guardia.volver();
  assert.equal(h.llegar(), false, 'el enrutador se entera, y dibuja lo que corresponde');
  assert.deepEqual([h.lugar(), veces], [4, 0]);
});

test('la guardia se entera antes que el enrutador: se anota en la cabeza de la página, antes que cualquier módulo', () => {
  // En la ventana los avisos llegan en el orden en que se anotaron, aunque alguno pida ir primero: igual que acá.
  const ventana = new EventTarget();
  new Function('window', 'addEventListener', SCRIPT_DE_ATRAS)(ventana, ventana.addEventListener.bind(ventana));
  let elEnrutador = 0;
  ventana.addEventListener('popstate', () => (elEnrutador += 1));
  const moverse = () => ventana.dispatchEvent(new Event('popstate'));
  moverse();
  assert.equal(elEnrutador, 1, 'si nadie cuida la salida, no hace nada');
  const antes = globalThis.window;
  globalThis.window = ventana;
  try {
    let frenar = true;
    cuidarAtras(() => frenar);
    moverse();
    assert.equal(elEnrutador, 1, 'el que la cuida lo frena');
    frenar = false;
    moverse();
    assert.equal(elEnrutador, 2, 'y si no, sigue');
  } finally {
    globalThis.window = antes;
  }
  const raiz = leer('../src/app/layout.tsx');
  assert.match(raiz.slice(raiz.indexOf('<head>'), raiz.indexOf('</head>')), /__html: SCRIPT_DE_ATRAS/);
  assert.match(leer('../src/app/nuevo/piezas/usar-atras.ts'), /cuidarAtras\(guardia\.alMoverse\);/);
});

test('un navegador que no dice en qué lugar está sigue como siempre', () => {
  const h = unHistorial(5, false);
  let veces = 0;
  h.guardia.abrir(() => (veces += 1));
  h.moverse(-1);
  assert.deepEqual([h.llegar(), h.lugar(), veces], [false, 4, 0]);
});

// ─── Que un corte no termine en dos iguales ───────────────────────────────────────────────────

const lasAltas = () => {
  let n = 0;
  return altasSinRepetir(
    () => `clave ${(n += 1)}`,
    (a, b) => a.nombre === b.nombre,
  );
};
const NO_SE_VE = () => false;

test('lo que quedó en duda se vuelve a mandar igual y con la misma clave, aunque se haya cambiado algo', () => {
  const altas = lasAltas();
  const ventana = {};
  const primera = altas.paraMandar({ nombre: 'Yogur', kcal: 60 }, ventana, NO_SE_VE);
  assert.deepEqual([primera.lo.nombre, primera.clave], ['Yogur', 'clave 1']);
  altas.registrar(primera, false);
  const otraVez = altas.paraMandar({ nombre: 'Yogur natural', kcal: 61 }, ventana, () => true);
  assert.deepEqual([otraVez.lo, otraVez.clave], [{ nombre: 'Yogur', kcal: 60 }, 'clave 1'], 'en la misma ventana es siempre el mismo');
  altas.registrar(otraVez, true);
  assert.equal(altas.enDuda(), null);
  assert.equal(altas.paraMandar({ nombre: 'Yogur', kcal: 60 }, ventana, NO_SE_VE).clave, 'clave 2', 'con una respuesta ya no hay duda');
});

test('cerrar la ventana y volver a crearlo no crea otro; uno más que se llama igual, sí', () => {
  const altas = lasAltas();
  altas.registrar(altas.paraMandar({ nombre: 'Yogur' }, {}, NO_SE_VE), false);
  const deNuevo = {};
  const mismo = altas.paraMandar({ nombre: 'Yogur' }, deNuevo, NO_SE_VE);
  assert.deepEqual([mismo.clave, mismo.ventana === deNuevo], ['clave 1', true]);
  assert.equal(altas.paraMandar({ nombre: 'Avena' }, {}, NO_SE_VE).clave, 'clave 2', 'otro nombre es otro');
  assert.equal(altas.paraMandar({ nombre: 'Yogur' }, {}, () => true).clave, 'clave 3', 'si el que quedó en duda ya se ve, este es otro');
  altas.olvidar();
  assert.equal(altas.enDuda(), null, 'al salir de la sesión no queda nada');
});

test('si la respuesta no llega se insiste una sola vez; con una respuesta, no', async () => {
  const mandadas = async (...respuestas) => {
    let n = 0;
    const esperas = [];
    const r = await insistirSi(
      async () => respuestas[n++],
      (x) => x === 'corte',
      async (ms) => esperas.push(ms),
    );
    return { r, n, esperas: esperas.length };
  };
  assert.deepEqual(await mandadas('quedó'), { r: 'quedó', n: 1, esperas: 0 });
  assert.deepEqual(await mandadas('no se pudo'), { r: 'no se pudo', n: 1, esperas: 0 });
  assert.deepEqual(await mandadas('corte', 'quedó'), { r: 'quedó', n: 2, esperas: 1 });
  assert.deepEqual(await mandadas('corte', 'corte'), { r: 'corte', n: 2, esperas: 1 });
});

// ─── Sumar a lo ya leído ──────────────────────────────────────────────────────────────────────

test('lo que se supo por otro lado se suma a lo que hay, y si no hay nada no se inventa', async () => {
  const estante = crearEstante(1);
  let avisos = 0;
  estante.suscribir(() => (avisos += 1));
  estante.retocar('uno', () => ['nuevo']);
  assert.equal(estante.ver('uno'), undefined);
  estante.pedir('uno', async () => ({ tipo: 'lista', valor: ['a'] }));
  await unMomento();
  const antes = avisos;
  estante.retocar('uno', (v) => v);
  assert.equal(avisos, antes, 'si no cambia nada no avisa');
  estante.retocar('uno', (v) => [...v, 'b']);
  assert.deepEqual([estante.ver('uno').valor, avisos], [['a', 'b'], antes + 1]);
});

test('una lectura en camino manda sobre lo que se sumó', async () => {
  const estante = crearEstante(1);
  estante.pedir('uno', async () => ({ tipo: 'lista', valor: ['a'] }));
  await unMomento();
  let responder;
  estante.pedir('uno', () => new Promise((r) => (responder = () => r({ tipo: 'lista', valor: ['a', 'b', 'c'] }))), 'de-nuevo');
  estante.retocar('uno', (v) => [...v, 'b']);
  responder();
  await unMomento();
  assert.deepEqual(estante.ver('uno').valor, ['a', 'b', 'c']);
});

test('por lotes, lo que se vuelve a leer sigue a la vista, y si falla queda como estaba', async () => {
  const estante = crearEstantePorLotes(24, (hacer) => setTimeout(hacer, 0));
  const lote = (valor) => async (claves) => ({ tipo: 'lista', valor: new Map(claves.map((c) => [c, valor])) });
  estante.pedir(['uno'], lote('viejo'));
  await unMomento();
  let pedidos = 0;
  estante.pedir(['uno'], async () => ((pedidos += 1), null));
  await unMomento();
  assert.equal(pedidos, 0, 'lo que ya está no se pide otra vez');
  estante.pedir(['uno'], lote('nuevo'), true);
  assert.equal(estante.ver('uno').valor, 'viejo', 'no parpadea');
  await unMomento();
  assert.equal(estante.ver('uno').valor, 'nuevo');
  estante.pedir(['uno', 'dos'], async () => ({ tipo: 'falla', motivo: 'RED' }), true);
  await unMomento();
  assert.deepEqual([estante.ver('uno').valor, estante.ver('dos').tipo], ['nuevo', 'falla']);
});
