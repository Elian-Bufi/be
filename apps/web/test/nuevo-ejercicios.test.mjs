/**
 * Ejercicios, en la versión nueva: cómo se juntan, se cuentan y se eligen (`app/nuevo/ejercicios/lectura.ts`), dónde cae un toque
 * en el cuerpo (`piezas/que-musculo.ts`) y lo que la pantalla no puede perder.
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

const L = await import('../src/app/nuevo/ejercicios/lectura.ts');
const M = await import('../src/app/nuevo/piezas/que-musculo.ts');
const { crearEstantePorLotes } = await import('../src/app/nuevo/datos/estante.ts');
const D = await import('@be/domain');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = readdirSync(new URL('../src/app/nuevo/ejercicios/', import.meta.url)).map((a) => ({ archivo: a, codigo: sinComentarios(leer(`app/nuevo/ejercicios/${a}`)) }));
const codigoDe = (archivo) => PANTALLA.find((p) => p.archivo === archivo).codigo;

// ─── Una muestra chica, con la forma que devuelve la API ──────────────────────────────────────

const P = (zoneId) => ({ zoneId, role: 'PRIMARY' });
const S = (zoneId) => ({ zoneId, role: 'SECONDARY' });
const clase = (muscleGroup, movementPattern, equipment = [], joints = null) => ({ muscleGroup, movementPattern, equipment, joints });
const deBe = (exerciseId, name, muscleZones, classification, mas = {}) => ({
  exerciseId,
  versionId: `v-${exerciseId}`,
  name,
  provenance: 'CONTROLLED_IMPORT',
  externalSource: null,
  muscleZones,
  didacticResources: [],
  available: true,
  matchedAlternativeName: null,
  origin: { loadedBy: null, approximateCorrespondence: false },
  classification,
  loadedByProfessional: false,
  ...mas,
});
const propio = (exerciseId, name, mas = {}) => ({ exerciseId, versionId: `v-${exerciseId}`, name, available: true, createdAt: '2026-12-24T12:00:00.000Z', imageVersion: 0, image: null, classificationVersion: 0, classification: undefined, ...mas });

const CATALOGO = [
  deBe('dominadas', 'Dominadas con agarre prono', [P('dorsal'), S('biceps'), S('trapecio')], clase('BACK', 'PULL', ['PULL_UP_BAR'], 'MULTI')),
  deBe('jalon', 'Jalón al pecho', [P('dorsal'), S('biceps')], clase('BACK', 'PULL', ['CABLE', 'MACHINE'], 'MULTI')),
  deBe('curl', 'Curl con barra', [P('biceps'), S('antebrazo')], clase('ARMS', 'PULL', ['BARBELL'], 'SINGLE')),
  deBe('remo', 'Remo con barra', [P('romboides'), P('dorsal'), S('biceps')], clase('BACK', 'PULL', ['BARBELL'], 'MULTI')),
  deBe('press-sin', 'Press de banca', [], clase('CHEST', 'PUSH', ['BARBELL', 'BENCH'], 'MULTI')),
  deBe('press', 'Press de banca plano con barra', [P('pectoral'), S('deltoides'), S('triceps')], clase('CHEST', 'PUSH', ['BARBELL', 'BENCH'], 'MULTI')),
  deBe('dominadas-sin', 'Dominadas', [], clase('BACK', 'PULL', ['PULL_UP_BAR'], 'MULTI')),
  deBe('sin-nada', 'Caminata', [], undefined),
];
const todos = L.juntar(CATALOGO, []);
const ids = (lista) => lista.map((e) => e.exerciseId);
const con = (mas) => ({ ...L.SIN_FILTROS, ...mas });
const NADIE = new Set();

// ─── Juntar ───────────────────────────────────────────────────────────────────────────────────

test('el catálogo y los tuyos van en una sola lista, cada uno una vez y por orden alfabético', () => {
  const lista = L.juntar([...CATALOGO, deBe('mio', 'Buenos días', [P('isquios')], undefined, { provenance: 'PROFESSIONAL_MANUAL', origin: { loadedBy: 'YOU', approximateCorrespondence: false }, loadedByProfessional: true })], [propio('mio', 'Buenos días'), propio('retirado', 'Aperturas viejas', { available: false })]);
  assert.equal(lista.length, CATALOGO.length + 2);
  assert.deepEqual(
    lista.map((e) => e.name),
    lista.map((e) => e.name).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
  );
  const mio = lista.find((e) => e.exerciseId === 'mio');
  assert.equal(mio.de, 'TUYO');
  assert.deepEqual(ids(L.encontrar(lista, 'aperturas viejas', []).encontrados), ['retirado'], 'uno retirado también se encuentra');
  assert.deepEqual(mio.muscleZones, [P('isquios')], 'uno tuyo que está en el catálogo conserva los músculos que vinieron');
  assert.ok(mio.propio && mio.delCatalogo);
});

test('de uno tuyo manda lo que dice tu lista, y los que no están en el catálogo no se dan por sin músculos', () => {
  const lista = L.juntar([deBe('mio', 'Buenos días', [], clase('LEGS', null), { origin: { loadedBy: 'YOU', approximateCorrespondence: false } })], [propio('mio', 'Buenos días', { classification: clase('LEGS', 'HINGE', ['BARBELL'], 'MULTI') }), propio('retirado', 'Viejo', { available: false })]);
  assert.equal(lista.find((e) => e.exerciseId === 'mio').classification.movementPattern, 'HINGE', 'la clasificación que se acaba de cambiar');
  const retirado = lista.find((e) => e.exerciseId === 'retirado');
  assert.equal(retirado.muscleZones, null);
  assert.equal(retirado.available, false);
  assert.equal(L.sinMusculosCargados(retirado), false, 'no se sabe todavía: no se dice que no tiene');
});

test('los músculos de uno tuyo son los de su ficha, que es lo último que cambiaste', () => {
  const suya = { origin: { loadedBy: 'YOU', approximateCorrespondence: null }, provenance: 'PROFESSIONAL_MANUAL', loadedByProfessional: true };
  const catalogo = [deBe('mio', 'Buenos días', [P('isquios')], undefined, suya), ...CATALOGO];
  const lista = L.juntar(catalogo, [propio('mio', 'Buenos días'), propio('retirado', 'Viejo', { available: false })], new Map([['mio', [P('gluteos')]], ['retirado', []]]));
  assert.deepEqual(lista.find((e) => e.exerciseId === 'mio').muscleZones, [P('gluteos')], 'la tarjeta, el cuerpo y los filtros cuentan lo mismo');
  assert.equal(L.sinMusculosCargados(lista.find((e) => e.exerciseId === 'retirado')), true, 'con su ficha leída ya se sabe que no tiene');
  assert.deepEqual(L.cualesSonTuyos(catalogo, [propio('retirado', 'Viejo', { available: false })]), ['mio', 'retirado'], 'también los que dice el catálogo, si tu lista no se pudo leer');
  assert.deepEqual(L.cualesSonTuyos(catalogo, [propio('mio', 'Buenos días')]), ['mio'], 'cada uno una vez');
});

test('de quién es, con lo que dice la API: de uno traído de wger no se sabe quién lo trajo, y no se dice', () => {
  const uno = (provenance, loadedBy, loadedByProfessional) => L.deQuienEs({ provenance, origin: { loadedBy, approximateCorrespondence: null }, loadedByProfessional });
  // Las cuatro formas que arma `origenEnElBuscador` (apps/api/src/http/busqueda.ts), más lo que traen un profesional o BE.
  assert.equal(uno('PROFESSIONAL_MANUAL', 'YOU', true), 'TUYO');
  assert.equal(uno('PROFESSIONAL_MANUAL', 'ANOTHER_PROFESSIONAL', true), 'OTRO', 'del profesional de un plan tuyo');
  assert.equal(uno('BE_SYNTHETIC_SEED', null, false), 'BE');
  assert.equal(uno('CONTROLLED_IMPORT', null, false), 'BE', 'lo que importó BE');
  assert.equal(uno('CONTROLLED_IMPORT', null, true), 'WGER', 'también si lo trajiste vos: es de todos (DL-141 D-1)');
  assert.equal(uno('CONTROLLED_IMPORT', null, undefined), 'BE');
  assert.doesNotMatch(codigoDe('detalle.tsx'), /otro profesional/);
});

test('una clasificación con todo sin indicar es lo mismo que ninguna', () => {
  assert.equal(L.loClasificado(clase(null, null)), null);
  assert.equal(L.loClasificado(undefined), null);
  assert.deepEqual(L.loClasificado(clase(null, null, ['BARBELL'])), clase(null, null, ['BARBELL']));
  assert.equal(L.mismaClasificacion(null, clase(null, null)), true);
  assert.equal(L.mismaClasificacion(clase(null, null, ['BARBELL', 'BENCH']), clase(null, null, ['BENCH', 'BARBELL'])), true, 'el orden del equipo no cuenta');
  assert.equal(L.mismaClasificacion(clase('LEGS', null), clase('CALVES', null)), false);
});

// ─── Elegir ───────────────────────────────────────────────────────────────────────────────────

test('con un músculo quedan los que lo trabajan, primero los que lo tienen de principal', () => {
  assert.deepEqual(ids(L.conSusMusculos(todos, con({ musculos: ['biceps'] }))), ['curl', 'dominadas', 'jalon', 'remo']);
  assert.deepEqual(ids(L.conSusMusculos(todos, con({ musculos: ['dorsal'] }))), ['dominadas', 'jalon', 'remo']);
});

test('con dos músculos quedan los que trabajan los dos, y nunca uno de más', () => {
  assert.deepEqual(ids(L.conSusMusculos(todos, con({ musculos: ['dorsal', 'romboides'] }))), ['remo']);
  assert.deepEqual(ids(L.conSusMusculos(todos, con({ musculos: ['dorsal', 'pectoral'] }))), []);
});

test('el número de cada músculo es cuántos quedarían: el que dice 0 no lleva a ninguno', () => {
  const cuantos = L.cuantosPorMusculo(todos, ['dorsal']);
  for (const { zoneId } of D.ZONAS_MUSCULARES) {
    const quedarian = L.conSusMusculos(todos, con({ musculos: zoneId === 'dorsal' ? ['dorsal'] : ['dorsal', zoneId] })).length;
    assert.equal(cuantos.get(zoneId), quedarian, zoneId);
  }
  assert.equal(cuantos.size, D.ZONAS_MUSCULARES.length, 'todos los músculos llevan su número');
  assert.equal(cuantos.get('dorsal'), 3, 'el elegido dice los que se ven');
});

test('el color del mapa sale de esos números, y lo elegido va aparte', () => {
  const niveles = L.nivelesDelMapa(L.cuantosPorMusculo(todos, []), []);
  assert.equal(niveles.get('biceps'), 4, 'el que más tiene');
  assert.equal(niveles.get('dorsal'), 4);
  assert.equal(niveles.get('gemelos'), 0, 'sin ninguno no se enciende');
  assert.equal(niveles.get('pectoral'), 2);
  const conUno = L.nivelesDelMapa(L.cuantosPorMusculo(todos, ['dorsal']), ['dorsal']);
  assert.equal(conUno.has('dorsal'), false);
  assert.equal(conUno.get('biceps'), 3, 'con algo elegido no se usa el más fuerte: se confundiría con lo elegido');
  assert.deepEqual(new Set(L.nivelesDelMapa(L.cuantosPorMusculo([], []), []).values()), new Set([0]), 'sin ejercicios no hay nada encendido');
});

test('los que no tienen músculos cargados tienen su cuenta, y al buscar pecho se ofrecen aparte', () => {
  assert.deepEqual(ids(L.conSusMusculos(todos, con({ sinCargar: true }))), ['sin-nada', 'dominadas-sin', 'press-sin']);
  const pecho = L.delGrupoSinCargar(todos, ['pectoral']);
  assert.deepEqual(ids(pecho.ejercicios), ['press-sin'], '«Press de banca» no desaparece porque nadie le cargó los músculos');
  assert.equal(pecho.deQue, 'pecho');
  const dos = L.delGrupoSinCargar(todos, ['pectoral', 'dorsal']);
  assert.deepEqual(ids(dos.ejercicios), ['dominadas-sin', 'press-sin']);
  assert.equal(dos.deQue, 'pecho o espalda');
  assert.deepEqual(L.delGrupoSinCargar(todos, []).ejercicios, []);
});

test('se muestran de a tantos, y lo último entra solo si no pasa de una fila', () => {
  assert.equal(L.cuantosSeVen(24, 239), 24);
  assert.equal(L.cuantosSeVen(24, 30), 24);
  assert.equal(L.cuantosSeVen(24, 29), 29, 'cinco más entran de una vez');
  assert.equal(L.cuantosSeVen(24, 25), 25, 'nunca «Ver 1 más»');
  assert.equal(L.cuantosSeVen(24, 3), 3);
  assert.equal(L.cuantosSeVen(24, 0), 0);
});

test('cada músculo tiene su grupo, y es uno que existe', () => {
  for (const { zoneId } of D.ZONAS_MUSCULARES) assert.ok(D.GRUPOS_MUSCULARES.includes(L.grupoDelMusculo(zoneId)), zoneId);
  assert.equal(L.grupoDelMusculo('cuello'), null);
});

test('elegir un músculo suelta «sin músculos cargados», y al revés', () => {
  const uno = L.alternarMusculo(con({ sinCargar: true }), 'dorsal');
  assert.deepEqual([uno.musculos, uno.sinCargar], [['dorsal'], false]);
  const otra = L.alternarSinCargar(uno);
  assert.deepEqual([otra.musculos, otra.sinCargar], [[], true]);
  assert.deepEqual(L.alternarMusculo(uno, 'dorsal').musculos, [], 'tocarlo de nuevo lo suelta');
});

test('de quién, lo escrito y la clase se suman', () => {
  const lista = L.juntar(CATALOGO, [propio('retirado', 'Remo viejo', { available: false })]);
  const de = (parte, texto = '', marcados = NADIE) => ids(L.encontrar(lista, texto, []).encontrados.filter((e) => L.esDe(e, parte, marcados)));
  assert.equal(de('todos').length, CATALOGO.length, 'uno retirado no se ofrece');
  assert.deepEqual(de('tuyos'), ['retirado'], 'y sigue entre los tuyos');
  assert.deepEqual(de('favoritos', '', new Set(['curl', 'retirado'])), ['curl']);
  assert.deepEqual(de('todos', 'JALON'), ['jalon'], 'sin mirar tildes ni mayúsculas');
  assert.deepEqual(ids(L.conSuClase(lista, con({ equipo: 'BARBELL', movimiento: 'PULL' }))), ['curl', 'remo']);
  assert.deepEqual(ids(L.conSuClase(lista, con({ articulaciones: 'SINGLE' }))), ['curl']);
  assert.deepEqual(ids(L.conSuClase(lista, con({ grupo: 'CHEST' }))), ['press-sin', 'press']);
});

test('lo escrito se busca en el nombre, en cómo se hace y en los músculos, en singular o en plural, y BE suma los otros nombres', () => {
  const que = (texto, deBe = []) => L.encontrar(todos, texto, deBe);
  assert.deepEqual(ids(que('dominada').encontrados), ['dominadas-sin', 'dominadas']);
  assert.deepEqual(ids(que('remos').encontrados), ['remo']);
  assert.deepEqual(ids(que('tracciones').encontrados), ids(todos.filter((e) => e.classification?.movementPattern === 'PULL')));
  assert.deepEqual(ids(que('pecho barra').encontrados), ['press-sin', 'press'], 'las palabras pueden estar en lugares distintos');
  assert.ok(ids(que('dorsal').encontrados).includes('jalon'));
  const deOtroNombre = que('lat pulldown', [{ exerciseId: 'jalon', matchedAlternativeName: 'Lat pulldown' }]);
  assert.deepEqual([deOtroNombre.encontrados.map((e) => e.name), deOtroNombre.sonParecidos], [['Jalón al pecho (lat pulldown)'], false]);
  assert.deepEqual(que('jalom', [{ exerciseId: 'jalon', matchedAlternativeName: null }]).sonParecidos, true, 'uno que solo se parece se dice que se parece');
});

test('los que llevan lo escrito en el nombre van antes que los que lo llevan en otro lado', () => {
  const lista = L.encontrar(todos, 'dominadas', []).encontrados;
  assert.equal(L.conSusMusculos(lista, L.SIN_FILTROS, 'dominadas')[0].exerciseId, 'dominadas-sin');
});

// ─── Los parecidos ────────────────────────────────────────────────────────────────────────────

test('los parecidos tienen el mismo movimiento y un principal en común; primero, los que más comparten', () => {
  const jalon = todos.find((e) => e.exerciseId === 'jalon');
  const { ejercicios, porQue } = L.parecidosA(jalon, todos);
  assert.deepEqual(ids(ejercicios), ['dominadas', 'remo']);
  assert.match(porQue, /músculo principal en común/);
  assert.ok(!ids(ejercicios).includes('curl'), 'que comparta uno que acompaña no alcanza');
});

test('sin músculos cargados, los parecidos salen del grupo y se dice; sin movimiento no se inventan', () => {
  const press = todos.find((e) => e.exerciseId === 'press-sin');
  const { ejercicios, porQue } = L.parecidosA(press, todos);
  assert.deepEqual(ids(ejercicios), ['press']);
  assert.match(porQue, /mismo grupo muscular/);
  assert.deepEqual(L.parecidosA(todos.find((e) => e.exerciseId === 'sin-nada'), todos).ejercicios, []);
});

test('los parecidos no ofrecen uno retirado', () => {
  const lista = L.juntar(CATALOGO, []).map((e) => (e.exerciseId === 'dominadas' ? { ...e, available: false } : e));
  assert.deepEqual(ids(L.parecidosA(lista.find((e) => e.exerciseId === 'jalon'), lista).ejercicios), ['remo']);
});

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

test('lo que se elige va y vuelve por la dirección, entero', () => {
  const casos = [
    L.SIN_FILTROS,
    con({ de: 'tuyos' }),
    con({ musculos: ['dorsal', 'biceps'], grupo: 'BACK', equipo: 'BARBELL', movimiento: 'PULL', articulaciones: 'MULTI' }),
    con({ de: 'favoritos', sinCargar: true }),
    ...D.GRUPOS_MUSCULARES.map((grupo) => con({ grupo })),
    ...D.EQUIPAMIENTOS.map((equipo) => con({ equipo })),
    ...D.PATRONES_DE_MOVIMIENTO.map((movimiento) => con({ movimiento })),
    ...D.ARTICULACIONES.map((articulaciones) => con({ articulaciones })),
  ];
  for (const f of casos) {
    const href = L.hrefDeEjercicios(f);
    assert.deepEqual(L.leerFiltros(new URL(href, 'http://be.test').searchParams), f, href);
    assert.match(href, /^\/nuevo\/ejercicios(\?[a-z0-9=&,-]+)?$/, 'legible y sin nada que escapar');
  }
  assert.equal(L.hrefDeEjercicios(L.SIN_FILTROS), '/nuevo/ejercicios');
  assert.equal(L.hrefDeEjercicios(con({ musculos: ['dorsal'] }), 'abc'), '/nuevo/ejercicios?musculos=dorsal&ejercicio=abc');
});

test('un enlace viejo o mal copiado abre la lista igual', () => {
  const leidos = L.leerFiltros(new URLSearchParams('de=marcianos&musculos=dorsal,cuello,dorsal&grupo=cuello&equipo=escoba&movimiento=&articulaciones=tres'));
  assert.deepEqual(leidos, con({ musculos: ['dorsal'] }));
});

// ─── Elegirle los músculos a uno tuyo ─────────────────────────────────────────────────────────

test('el primero que se toca es el principal; otro toque le cambia el papel y otro más lo saca', () => {
  let e = L.tocarUnMusculo([], 'dorsal');
  e = L.tocarUnMusculo(e, 'biceps');
  assert.deepEqual(L.loElegido(e), [P('dorsal'), S('biceps')]);
  e = L.tocarUnMusculo(e, 'biceps');
  assert.deepEqual(L.loElegido(e), [P('dorsal'), P('biceps')], 'puede haber más de un principal');
  e = L.tocarUnMusculo(e, 'biceps');
  assert.deepEqual(L.loElegido(e), [P('dorsal')]);
  e = L.tocarUnMusculo(e, 'dorsal');
  assert.deepEqual(L.loElegido(e), [S('dorsal')]);
  e = L.tocarUnMusculo(e, 'dorsal');
  assert.deepEqual(L.loElegido(e), []);
});

test('lo que viaja va en el orden del cuerpo, y abrir sin cambiar nada no es un cambio', () => {
  const tenia = L.eleccionDe([S('gemelos'), P('trapecio'), S('dorsal')]);
  assert.deepEqual(L.loElegido(tenia), [P('trapecio'), S('dorsal'), S('gemelos')]);
  assert.equal(L.sonLosMismos(tenia, L.eleccionDe([P('trapecio'), S('dorsal'), S('gemelos')])), true);
  const idaYVuelta = ['gemelos', 'gemelos', 'gemelos'].reduce(L.tocarUnMusculo, tenia);
  assert.equal(L.sonLosMismos(tenia, idaYVuelta), true, 'volver a lo que estaba no es un cambio');
});

test('el grupo se propone según el principal, y sin principal no se inventa', () => {
  assert.equal(L.grupoPropuesto(L.eleccionDe([P('gemelos'), S('cuadriceps')])), 'CALVES');
  assert.equal(L.grupoPropuesto(L.eleccionDe([S('cuadriceps')])), null);
});

test('clasificar: tocar una elegida la suelta, y el equipo se guarda en el orden del dominio', () => {
  assert.equal(L.alternar(null, 'PULL'), 'PULL');
  assert.equal(L.alternar('PULL', 'PULL'), null);
  assert.deepEqual(L.alternarEquipo(['BENCH'], 'BARBELL'), D.EQUIPAMIENTOS.filter((e) => ['BENCH', 'BARBELL'].includes(e)));
  assert.deepEqual(L.alternarEquipo(['BENCH', 'BARBELL'], 'BENCH'), ['BARBELL']);
});

test('avisa si ya hay uno que se llama igual, sin mirar tildes ni mayúsculas', () => {
  assert.equal(L.yaHayUnoQueSeLlama(' jalon AL pecho ', todos), true);
  assert.equal(L.yaHayUnoQueSeLlama('Jalón', todos), false);
  assert.equal(L.yaHayUnoQueSeLlama('  ', todos), false);
});

// ─── En palabras ──────────────────────────────────────────────────────────────────────────────

test('el título dice cuántos hay y de qué', () => {
  // El número y lo que cuenta van unidos por un espacio que no se parte.
  assert.equal(L.tituloDeLaLista(0, L.SIN_FILTROS), 'Ningún ejercicio');
  assert.equal(L.tituloDeLaLista(1, con({ musculos: ['dorsal'] })), '1\u00a0ejercicio de dorsal ancho');
  assert.equal(L.tituloDeLaLista(6, con({ musculos: ['pectoral', 'triceps'] })), '6\u00a0ejercicios de pectoral y tríceps');
  assert.equal(L.tituloDeLaLista(46, con({ sinCargar: true })), '46\u00a0ejercicios sin músculos cargados');
});

test('la tarjeta dice cómo se hace y, si no se sabe, de qué grupo es', () => {
  const dice = (mas) => L.claseEnCorto({ classification: mas && { ...D.CLASIFICACION_VACIA, ...mas } });
  assert.deepEqual(dice({ movementPattern: 'PULL', equipment: ['BARBELL', 'BENCH'], muscleGroup: 'BACK' }), ['Tracción', 'Barra']);
  assert.deepEqual(dice({ equipment: ['BARBELL'], muscleGroup: 'BACK' }), ['Barra']);
  assert.deepEqual(dice({ movementPattern: 'OTHER', muscleGroup: 'CARDIO' }), ['Cardio'], '«Otro» no dice nada');
  assert.deepEqual([dice({}), dice(null)], [[], []]);
  assert.equal(L.queMovimiento({ ...D.CLASIFICACION_VACIA, movementPattern: 'PULL', equipment: ['BARBELL'] }), 'Tracción · Barra');
  assert.equal(L.queMovimiento(null), null);
});

test('el título nombra lo que se buscó y, si no quedó ninguno, todo lo elegido', () => {
  assert.equal(L.tituloDeLaLista(3, con({ musculos: ['dorsal'] }), 'remo'), '3\u00a0ejercicios de dorsal ancho con «remo»');
  assert.equal(L.tituloDeLaLista(0, con({ musculos: ['dorsal'], equipo: 'BARBELL' })), 'Ningún ejercicio de dorsal ancho con esos filtros', '«Ningún ejercicio de dorsal ancho» a secas no es cierto');
  assert.equal(L.tituloDeLaLista(0, con({ grupo: 'CHEST' }), 'remo'), 'Ningún ejercicio con «remo» y esos filtros');
  assert.equal(L.tituloDeLaLista(2, con({ grupo: 'CHEST' })), '2\u00a0ejercicios');
});

test('el movimiento se dice con el equipo principal, y «Otro» no se dice', () => {
  assert.equal(L.queMovimiento(clase('BACK', 'PULL', ['BENCH', 'DUMBBELL'])), 'Tracción · Mancuernas');
  assert.equal(L.queMovimiento(clase('BACK', 'OTHER', [])), null);
  assert.equal(L.queMovimiento(null), null);
});

// ─── Dónde cae un toque ───────────────────────────────────────────────────────────────────────

/** Una capa de 10 × 10 con los puntos pedidos encendidos, como la da un lienzo (cuatro valores por punto). */
const capa = (zona, puntos, ancho = 10, alto = 10) => {
  const datos = new Uint8ClampedArray(ancho * alto * 4);
  for (const [x, y] of puntos) datos[(y * ancho + x) * 4 + 3] = 255;
  return { zona, ancho, alto, puntos: datos };
};

test('un toque cae en el músculo que se ve; si le erra por poco, en el más cercano', () => {
  const mapa = M.armarElMapa([capa('dorsal', [[2, 2], [2, 3]]), capa('biceps', [[7, 2]])]);
  assert.equal(M.musculoEn(mapa, 0.25, 0.25), 'dorsal');
  assert.equal(M.musculoEn(mapa, 0.75, 0.25), 'biceps');
  assert.equal(M.musculoEn(mapa, 0.35, 0.25), null, 'sin tolerancia, al lado no hay nada');
  assert.equal(M.musculoEn(mapa, 0.35, 0.25, 2), 'dorsal');
  assert.equal(M.musculoEn(mapa, 0.65, 0.25, 4), 'biceps', 'el más cercano, no el primero');
  assert.equal(M.musculoEn(mapa, 0.05, 0.95, 2), null, 'lejos de todos no elige ninguno');
  assert.equal(M.musculoEn(mapa, -0.2, 0.5, 1), null, 'afuera del dibujo');
});

test('sin ninguna máscara no hay mapa', () => {
  assert.equal(M.armarElMapa([]), null);
});

// ─── Lo que se guarda ─────────────────────────────────────────────────────────────────────────

test('la ficha que se acaba de cambiar no la pisa una lectura que ya estaba en camino', async () => {
  const estante = crearEstantePorLotes(24, (hacer) => setTimeout(hacer, 0));
  let responder;
  const leerLote = (claves) => new Promise((r) => (responder = () => r({ tipo: 'lista', valor: new Map(claves.map((c) => [c, 'vieja'])) })));
  const unMomento = () => new Promise((r) => setTimeout(r, 5));
  estante.pedir(['uno', 'dos'], leerLote);
  await unMomento();
  const dejar = estante.paraDejar();
  dejar('uno', 'nueva');
  responder();
  await unMomento();
  assert.deepEqual(estante.ver('uno'), { tipo: 'lista', valor: 'nueva' });
  assert.deepEqual(estante.ver('dos'), { tipo: 'lista', valor: 'vieja' }, 'las demás del mismo lote sí llegan');
  estante.olvidar();
  dejar('uno', 'de la cuenta anterior');
  assert.equal(estante.ver('uno'), undefined, 'al salir, un cambio que venía de antes no deja nada');
});

// ─── Lo que la pantalla no puede perder ───────────────────────────────────────────────────────

test('todo lo que se hacía en la pantalla anterior está en la nueva', () => {
  const datos = sinComentarios(leer('app/nuevo/datos/ejercicios.ts'));
  for (const operacion of ['ejerciciosPropios', 'paginaDelCatalogoDeEjercicios', 'crearEjercicio', 'cambiarZonasDeEjercicio', 'cambiarClasificacionDeEjercicio', 'asociarImagenDeEjercicio', 'retirarImagenDeEjercicio', 'crearCandidatoDeEjercicio', 'resolverCandidatoDeEjercicio']) {
    assert.match(datos, new RegExp(`api\\.${operacion}\\(`), operacion);
  }
  const pantalla = codigoDe('ejercicios.tsx');
  for (const pieza of ['CrearUno', 'TraerDeWger', 'Clasificar', 'CambiarMusculos', 'PonerImagen', 'RetirarImagen', 'Detalle', 'ListaDeEjercicios']) assert.match(pantalla, new RegExp(`<${pieza}\\b`), pieza);
  // No alcanza con las operaciones: también cada filtro de aquella (`pro/exercises/catalogo-de-be.tsx`) y lo que dice cada tarjeta.
  const lista = codigoDe('lista.tsx');
  for (const filtro of ['Grupo muscular', 'Con qué se hace', 'Movimiento', 'Articulaciones que mueve']) assert.match(lista, new RegExp(`<Desplegable\\s+etiqueta="${filtro}"`), filtro);
  assert.match(lista, /clase=\{claseEnCorto\(e\)\}/);
});

test('lo que no se pudo leer no se cuenta ni se da por vacío, y lo demás se puede usar igual', () => {
  const pantalla = codigoDe('ejercicios.tsx');
  assert.match(pantalla, /const hayLista = catalogo\.lectura\.tipo !== 'falla' \|\| todos\.length > 0;/, 'con el catálogo caído quedan los tuyos');
  assert.match(pantalla, /\{hayLista \? \(\s*<ListaDeEjercicios/);
  assert.match(pantalla, /tuyosLeidos=\{losTuyos !== null\}/);
  assert.match(pantalla, /<NoEsta [^>]*reintentar=\{faltaLeer \? reintentar : null\}/, 'si falta leer no se dice que no está');
  const lista = codigoDe('lista.tsx');
  assert.match(lista, /leido: sinLeer\(filtros\.de\) \? 'nada' : filtros\.de === 'tuyos' \? 'todo' : leido,/, '«Todavía no creaste ninguno» solo si se sabe');
  assert.match(lista, /=> \(leyendo \|\| sinLeer\(de\) \|\| \(leido === 'parte' && de === 'favoritos'\) \? null : /);
  assert.match(lista, /dice: leyendo \? POR_VENIR : numero\(n\)/, 'mientras se lee no dice 0');
});

test('lo escrito en el buscador no viaja en la dirección', () => {
  assert.doesNotMatch(sinComentarios(leer('app/nuevo/ejercicios/lectura.ts')), /texto=|buscar=|q=/);
  assert.doesNotMatch(codigoDe('lista.tsx'), /cambiarLaDireccion|hrefDeEjercicios\([^)]*texto/);
});

test('el cuerpo que se toca es un dibujo: cada músculo tiene su botón al lado', () => {
  assert.match(sinComentarios(leer('app/nuevo/piezas/cuerpo-que-se-toca.tsx')), /be-cuerpo--se-toca[^>]*aria-hidden="true"/);
  for (const archivo of ['lista.tsx', 'elegir-musculos.tsx']) {
    const codigo = codigoDe(archivo);
    assert.match(codigo, /<CuerpoQueSeToca/, archivo);
    assert.match(codigo, /ZONAS_MUSCULARES\.map\(/, `${archivo}: los mismos músculos, como botones`);
  }
});

test('lo que devuelve wger se muestra como candidato y nunca se copia como músculo de BE', () => {
  const codigo = codigoDe('wger.tsx');
  assert.match(codigo, /candidatoAviso/);
  assert.match(codigo, /deQueFuente\(candidato, /);
  assert.doesNotMatch(codigo, /muscleZones|cambiarZonas/);
});

test('la imagen se declara entera: ningún dato viene completo', () => {
  const codigo = codigoDe('imagen.tsx');
  assert.match(codigo, /useState<ProcedenciaDeMedio \| null>\(null\)/);
  assert.match(codigo, /useState<DeLicencia \| null>\(null\)/);
  assert.match(codigo, /setRevisada\] = useState\(false\)/);
});
