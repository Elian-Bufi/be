/**
 * La versión nueva del espacio profesional: tus habituales, sin pantalla (`app/nuevo/plantillas/habituales`), y las piezas que
 * trajo: sacarle el fondo blanco a una foto y cambiar una lista que ya está en pantalla.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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

const H = await import('../src/app/nuevo/plantillas/habituales/lectura.ts');
const E = await import('../src/app/nuevo/plantillas/lectura.ts');
const { sacarElFondoBlanco } = await import('../src/app/nuevo/piezas/recorte.ts');
const { conUno, sinUno } = await import('../src/app/nuevo/datos/listas.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const deCorrido = (texto) => texto.replaceAll(' ', ' ');

// ─── Un reparto ───────────────────────────────────────────────────────────────────────────────

test('un reparto de macros dice las calorías que suman sus gramos', () => {
  const g = (value) => ({ value, unit: 'g/day' });
  const { total, partes } = H.leerReparto({ distribution: { protein: g(150), carbohydrate: g(200), fat: g(60) } });
  assert.deepEqual(total, { energyKcal: '1940', proteinG: '150', carbohydrateG: '200', fatG: '60' });
  assert.equal(partes.length, 3);
});

// ─── Una sesión ───────────────────────────────────────────────────────────────────────────────

const deReps = (min, max, mas = {}) => ({ repetitions: { min, max }, rir: 2, ...mas });
const CURL = { sets: [deReps(10, 12), deReps(10, 12), deReps(10, 12)], intensity: { criterion: 'RIR', target: { value: 2 } }, loadBasis: 'PER_IMPLEMENT', exerciseGroupId: 'vueltas', exerciseVersionId: 'v-curl' };
const SOGA = { ...CURL, loadBasis: undefined, exerciseVersionId: 'v-soga' };
const CAMINATA = { sets: [{ repetitions: null }], intensity: null, exerciseVersionId: 'v-caminata', professionalParameters: [{ label: 'Duración', value: 10, unit: 'min' }] };
const PLANCHA = { sets: [{ repetitions: null, restSeconds: 45 }, { repetitions: null, restSeconds: 45 }], intensity: null, exerciseVersionId: 'v-plancha', professionalParameters: [{ label: 'Tiempo', value: 30, unit: 's' }] };
const PERRO = { sets: [deReps(8, 10, { restSeconds: 45 }), deReps(8, 10, { restSeconds: 45 })], intensity: { criterion: 'RIR', target: { value: 2 } }, repetitionBasis: 'PER_SIDE', exerciseVersionId: 'v-perro' };
const NOMBRES = { 'v-curl': 'Curl de bíceps', 'v-soga': 'Extensión con soga', 'v-caminata': 'Caminata', 'v-plancha': 'Plancha', 'v-perro': 'Bird dog' };

const guardada = (prescriptions, mas = {}, sinEstos = []) => ({
  presetId: 'p1',
  structure: { label: 'De prueba', prescriptions, ...mas },
  exercises: Object.fromEntries(prescriptions.map((p) => [p.exerciseVersionId, { exerciseId: `e-${p.exerciseVersionId}`, exerciseName: NOMBRES[p.exerciseVersionId], available: !sinEstos.includes(p.exerciseVersionId) }])),
});

test('una sesión habitual dice cuánto lleva: sus ejercicios, sus series y el cardio aparte', () => {
  const lleva = (...p) => deCorrido(H.cuantoLleva(H.leerSesionHabitual(guardada(p))));
  assert.equal(lleva(CURL, SOGA), '2 ejercicios · 6 series', 'sin descansos no se dice un tiempo');
  assert.equal(lleva(CAMINATA, PERRO), '2 ejercicios · 2 series · 10 min de cardio · unos 15 min', '180 s de series, porque van por lado, y 90 de descansos: BE redondea cada parte');
  assert.equal(lleva(CAMINATA), '1 ejercicio · 10 min de cardio', 'un cardio no tiene series: no son cero, y lo que dura ya está dicho');
  assert.equal(lleva(CURL, { ...SOGA, sets: [] }), '2 ejercicios · más de 3 series');
});

test('una en vueltas dice cuánto dura, con el descanso que va al terminar cada una', () => {
  const enVueltas = guardada([CURL, SOGA], { exerciseGroups: [{ kind: 'ROUNDS', label: 'Brazos', rounds: 3, groupId: 'vueltas', restAfterRoundSeconds: 90 }] });
  // 6 series de 11 repeticiones a 5 segundos, 330 s; y 3 vueltas con 90 s, 270 s.
  assert.equal(deCorrido(H.cuantoLleva(H.leerSesionHabitual(enVueltas))), '2 ejercicios · 6 series · unos 11 min', 'trabajo y descansos se redondean por separado');
});

test('las aproximaciones no se cuentan', () => {
  const con = { ...CURL, sets: [{ ...deReps(10, 10), setKind: 'WARM_UP' }, ...CURL.sets] };
  assert.equal(deCorrido(H.cuantoLleva(H.leerSesionHabitual(guardada([con])))), '1 ejercicio · 3 series');
});

test('lo que se indica por tiempo o de cada lado se dice: no se pierde nada de lo guardado', () => {
  const [plancha, perro] = H.leerSesionHabitual(guardada([PLANCHA, PERRO])).ejercicios;
  assert.deepEqual(plancha.aparte.map(deCorrido), ['Tiempo: 30 s']);
  assert.deepEqual([deCorrido(E.loQueSeHace(plancha).cuanto), deCorrido(E.loQueSeHace(plancha).como)], ['2 series', 'tiempo 30 s']);
  assert.equal(perro.porLado, true);
  assert.equal(deCorrido(E.loQueSeHace(perro).cuanto), '2 × 8–10 por lado');
  assert.equal(deCorrido(E.filasDeSeries(perro)[0].repeticiones), '8–10 por lado');
});

test('la carga dice de qué es solo si hay una carga', () => {
  const [sin] = H.leerSesionHabitual(guardada([CURL])).ejercicios;
  assert.deepEqual(sin.aparte, [], 'sin una carga guardada, «por mancuerna» no agrega nada');
  const [con] = H.leerSesionHabitual(guardada([{ ...CURL, suggestedLoad: { value: 12.5, unit: 'kg' } }])).ejercicios;
  assert.equal(con.series[0].carga, '12,5 kg');
  assert.match(con.aparte[0], /^La carga: /);
});

test('un bloque al que no se le puso nombre se dice una sola vez', () => {
  const bloque = (label) => H.leerSesionHabitual(guardada([CURL, SOGA], { exerciseGroups: [{ kind: 'ROUNDS', label, rounds: 3, groupId: 'vueltas', restAfterRoundSeconds: 90 }] })).partes[0].bloque;
  const sinNombre = bloque('En vueltas');
  assert.equal(sinNombre.nombre, 'En vueltas');
  assert.doesNotMatch(sinNombre.detalle, /En vueltas/);
  assert.match(sinNombre.detalle, /3 vueltas/);
  assert.equal(sinNombre.descanso, 90);
  const conNombre = bloque('Brazos');
  assert.equal(conNombre.nombre, 'Brazos');
  assert.match(conNombre.detalle, /^En vueltas · /);
});

test('una que lleva algo que ya no está en el catálogo no se puede volver a guardar: se pregunta antes de quitarla', () => {
  assert.equal(H.sesionEntera(guardada([CURL, SOGA])), true);
  assert.equal(H.sesionEntera(guardada([CURL, SOGA], {}, ['v-soga'])), false);
  assert.equal(H.sesionEntera({ structure: { prescriptions: [CURL] }, exercises: {} }), false, 'si no se sabe, no se promete');
  assert.equal(H.comidaEntera(COMIDA([['pan', 80]], [['queso', 30]])), true);
  assert.equal(H.comidaEntera({ ...COMIDA([['pan', 80]], [['queso', 30]]), items: { pan: { name: 'Pan', available: true }, queso: { name: 'Queso', available: false } } }), false);
});

// ─── Una comida ───────────────────────────────────────────────────────────────────────────────

const COMPOSICION = { pan: { referenceAmount: '100g', energyKcal: '200', proteinG: '10', carbohydrateG: '40', fatG: '0' }, queso: { referenceAmount: '100g', energyKcal: '300', proteinG: '20', carbohydrateG: '0', fatG: '24' }, leche: { referenceAmount: '100ml', energyKcal: '60', proteinG: '3', carbohydrateG: '5', fatG: '3' } };
const enElCatalogo = (id) => (COMPOSICION[id] ? { composition: COMPOSICION[id], foodGroup: 'CEREALS', retired: false } : null);
/** Cada lista es una opción: sus alimentos, con los gramos (o `null`). */
const COMIDA = (...opciones) => ({
  name: 'Desayuno de siempre',
  structure: { label: 'Desayuno', prescriptionMode: 'DISH_OPTIONS', options: opciones.map((o, i) => ({ label: `Opción ${i + 1}`, items: o.map(([catalogItemId, g]) => ({ catalogItemId, quantity: g === null ? null : { value: g, unit: catalogItemId === 'leche' ? 'ml' : 'g' }, preparationState: null, note: null })) })) },
  items: Object.fromEntries(opciones.flat().map(([id]) => [id, { name: id, available: true }])),
});

test('una comida habitual se cuenta igual que una de una plantilla, y sin cantidades no es cero', () => {
  const una = H.leerComidaHabitual(COMIDA([['pan', 100], ['queso', 50]]), enElCatalogo);
  assert.equal(una.comidas.length, 1);
  assert.equal(Number(una.promedio.energyKcal), 350);
  const dos = H.leerComidaHabitual(COMIDA([['pan', 100]], [['queso', 100]]), enElCatalogo);
  assert.deepEqual([dos.rango.energyKcal.min, dos.rango.energyKcal.max].map(Number), [200, 300], 'dos opciones no se suman');
  assert.equal(H.leerComidaHabitual(COMIDA([['pan', null]]), enElCatalogo).promedio.energyKcal, null);
});

test('antes de buscar se proponen los alimentos de tus comidas, primero los que más se repiten', () => {
  const comidas = [COMIDA([['leche', 200], ['pan', 80]]), COMIDA([['queso', 30], ['pan', 60]]), COMIDA([['pan', 50]], [['queso', 40]])];
  assert.deepEqual(H.alimentosDeLasComidas(comidas), ['pan', 'queso', 'leche']);
  assert.deepEqual(H.alimentosDeLasComidas([]), []);
});

test('un alimento se dice cada 100 g, y uno líquido, cada 100 ml', () => {
  assert.deepEqual(H.cadaCien(COMPOSICION.pan), { total: { energyKcal: '200', proteinG: '10', carbohydrateG: '40', fatG: '0' }, de: '100\u00a0g' });
  assert.equal(deCorrido(H.cadaCien(COMPOSICION.leche).de), '100 ml');
});

// ─── Un ejercicio ─────────────────────────────────────────────────────────────────────────────

test('los músculos van por su papel, y el que figura de las dos formas es principal', () => {
  const zonas = [{ zoneId: 'aductores', role: 'SECONDARY' }, { zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }, { zoneId: 'gluteos', role: 'PRIMARY' }];
  const { principales, acompanan } = H.porPapel(zonas);
  assert.deepEqual([new Set(principales), acompanan], [new Set(['gluteos', 'cuadriceps']), ['aductores']]);
  const corto = H.musculosEnCorto(zonas);
  assert.ok(['Glúteos, cuádriceps', 'Cuádriceps, glúteos'].includes(corto.principales), `mayúscula solo al empezar: ${corto.principales}`);
  assert.equal(corto.acompanan, 'aductores', 'los que acompañan van en minúscula: se distinguen sin el color');
  assert.deepEqual(H.musculosEnCorto([]), { principales: '', acompanan: '' });
});

test('al buscar, primero los que se llaman así; los demás quedan, después y en su orden', () => {
  const de = (...nombres) => nombres.map((name) => ({ name }));
  const encontrados = de('Extensión de cuádriceps', 'Prensa de piernas', 'Sentadilla trasera', 'Salto', 'Sentadilla búlgara');
  assert.deepEqual(H.porSuNombrePrimero(encontrados, 'sentadilla').map((e) => e.name), ['Sentadilla trasera', 'Sentadilla búlgara', 'Extensión de cuádriceps', 'Prensa de piernas', 'Salto']);
  assert.equal(H.porSuNombrePrimero(encontrados, ' BULGARA  sentadilla ')[0].name, 'Sentadilla búlgara', 'sin tildes, en cualquier orden');
  assert.equal(H.porSuNombrePrimero(encontrados, '  '), encontrados, 'sin nada escrito no se ordena nada');
});

test('un cambio que no quedó se dice con el nombre de lo que se tocó', () => {
  assert.equal(H.conSuNombre('Prensa de piernas', 'No pudimos confirmar el resultado. Reintentá.'), '«Prensa de piernas»: no pudimos confirmar el resultado. Reintentá.');
});

// ─── La lista que ya está en pantalla ─────────────────────────────────────────────────────────

test('quitar uno y ponerlo de nuevo lo deja donde estaba, y nunca queda dos veces', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const claveDe = (x) => x.id;
  const ids = (l) => l.map(claveDe).join('');
  const sin = sinUno(lista, 'b', claveDe);
  assert.equal(ids(sin), 'ac');
  assert.equal(ids(conUno(sin, { id: 'b' }, 1, claveDe)), 'abc');
  assert.equal(ids(conUno(sin, { id: 'b' }, 0, claveDe)), 'bac');
  assert.equal(ids(conUno(lista, { id: 'c' }, 0, claveDe)), 'cab', 'si ya estaba, se muda');
  assert.equal(ids(conUno([], { id: 'a' }, 7, claveDe)), 'a');
  assert.equal(ids(lista), 'abc', 'la lista que se estaba mostrando no se toca');
});

// ─── La foto sin su fondo ─────────────────────────────────────────────────────────────────────

const AZUL = [30, 50, 90];
/** Un lienzo blanco de 100 × 100 al que se le pinta encima, y cómo se mira cada punto. */
function lienzo(...pintadas) {
  const lado = 100;
  const rgba = new Uint8ClampedArray(lado * lado * 4).fill(255);
  for (const { x, y, ancho, alto, color } of pintadas) {
    for (let b = y; b < y + alto; b += 1) for (let a = x; a < x + ancho; a += 1) rgba.set(typeof color === 'function' ? color(a, b) : color, (b * lado + a) * 4);
  }
  return { rgba, lado, punto: (x, y) => [...rgba.slice((y * lado + x) * 4, (y * lado + x) * 4 + 4)] };
}
const FIGURA = { x: 30, y: 20, ancho: 30, alto: 50, color: AZUL };
const sacar = (l) => sacarElFondoBlanco(l.rgba, l.lado, l.lado);

test('el blanco de alrededor se va, la figura queda entera y se sabe dónde está', () => {
  const l = lienzo(FIGURA);
  assert.deepEqual(sacar(l), { x: 30, y: 20, ancho: 30, alto: 50 });
  assert.equal(l.punto(5, 5)[3], 0);
  assert.deepEqual(l.punto(45, 45), [...AZUL, 255]);
  assert.deepEqual(l.punto(30, 20), [...AZUL, 255], 'un borde sin mezcla no pierde nada');
});

test('una foto con su lugar atrás queda como está', () => {
  const pieza = lienzo({ x: 0, y: 0, ancho: 100, alto: 60, color: [120, 110, 100] }, FIGURA);
  const antes = pieza.rgba.slice();
  assert.equal(sacar(pieza), null);
  assert.deepEqual(pieza.rgba, antes);
  assert.equal(sacar(lienzo()), null, 'una foto en blanco no es una figura');
  assert.equal(sacarElFondoBlanco(new Uint8ClampedArray(16), 100, 100), null, 'ni una que no calza con sus medidas');
  assert.equal(sacarElFondoBlanco(new Uint8ClampedArray(0), 0, 0), null);
});

test('lo blanco encerrado entre un brazo y el cuerpo también es fondo; un brillo de la figura, no', () => {
  const l = lienzo(FIGURA, { x: 38, y: 30, ancho: 8, alto: 12, color: [255, 255, 255] }, { x: 38, y: 55, ancho: 8, alto: 6, color: [247, 247, 247] });
  sacar(l);
  assert.equal(l.punto(42, 36)[3], 0);
  assert.equal(l.punto(42, 58)[3], 255);
});

test('las motas que deja la compresión alrededor no son parte de la figura', () => {
  const l = lienzo(FIGURA, { x: 80, y: 80, ancho: 2, alto: 1, color: [225, 230, 228] });
  assert.deepEqual(sacar(l), { x: 30, y: 20, ancho: 30, alto: 50 });
  assert.equal(l.punto(80, 80)[3], 0);
});

test('la sombra suave del piso oscurece lo que tenga detrás, en vez de ser una mancha clara', () => {
  const l = lienzo(FIGURA, { x: 28, y: 72, ancho: 40, alto: 10, color: (_x, y) => Array(3).fill(255 - 3 * (5 - Math.abs(77 - y)) - 3).concat(255) });
  sacar(l);
  const [r, g, b, a] = l.punto(45, 77);
  assert.deepEqual([r, g, b], [0, 0, 0]);
  assert.ok(a > 0 && a < 40, `una sombra apenas: ${a}`);
});

test('el contorno mezclado con el blanco queda transparente y con el color de la figura, sin un hilo claro', () => {
  const mitad = AZUL.map((c) => Math.round((c + 255) / 2)).concat(255);
  const l = lienzo(FIGURA, { x: 29, y: 20, ancho: 1, alto: 50, color: mitad });
  sacar(l);
  const [r, g, b, a] = l.punto(29, 45);
  assert.ok(Math.abs(a - 128) <= 4, `la mitad: ${a}`);
  assert.ok([r, g, b].every((c, i) => Math.abs(c - AZUL[i]) <= 4), `el azul de la figura: ${[r, g, b]}`);
});

// ─── Las reglas de la pantalla ────────────────────────────────────────────────────────────────

const CARPETA = 'app/nuevo/plantillas/habituales';
const PANTALLAS = readdirSync(new URL(`../src/${CARPETA}/`, import.meta.url)).filter((a) => a.endsWith('.tsx'));

test('todo lo que se quita se puede deshacer; si no se puede volver a guardar, se pregunta antes', () => {
  for (const archivo of ['ejercicios.tsx', 'alimentos.tsx', 'guardados.tsx']) assert.match(leer(`${CARPETA}/${archivo}`), /texto: 'Deshacer'/, archivo);
  const guardados = sinComentarios(leer(`${CARPETA}/guardados.tsx`));
  assert.match(guardados, /tieneVuelta/);
  assert.match(leer(`${CARPETA}/sesiones.tsx`), /tieneVuelta: sesionEntera/);
  assert.match(leer(`${CARPETA}/comidas.tsx`), /tieneVuelta: comidaEntera/);
});

test('la lista cambia recién cuando BE contesta que quedó', () => {
  const datos = sinComentarios(leer('app/nuevo/datos/habituales.ts'));
  for (const tramo of datos.split('mientras(').slice(1)) {
    const contesta = tramo.search(/if \(!r\.ok\)/);
    const cambia = tramo.search(/\bdejar\(TODOS/);
    assert.ok(cambia === -1 || (contesta !== -1 && contesta < cambia), 'primero se mira la respuesta y después se cambia la lista');
  }
});

test('un interruptor dice si está puesto, y un campo se nombra', () => {
  const agregar = leer(`${CARPETA}/agregar.tsx`);
  assert.equal(agregar.match(/aria-pressed=/g)?.length, 2, 'los ejercicios y los alimentos');
  assert.doesNotMatch(agregar, /aria-pressed=[^>]*\sdisabled=/, 'mientras se guarda no pierde el foco');
  assert.match(agregar, /<Buscar etiqueta=/);
  assert.match(leer('app/nuevo/piezas/buscar.tsx'), /<label htmlFor=\{id\}[\s\S]*<input [^>]*id=\{id\}/);
  for (const archivo of PANTALLAS) assert.doesNotMatch(sinComentarios(leer(`${CARPETA}/${archivo}`)), /\stitle=|<select|<abbr|\b(?:alert|confirm|prompt)\(/, `${archivo}: nada del sistema operativo a la vista`);
});
