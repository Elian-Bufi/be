/**
 * Alimentos, en la versión nueva: cómo se juntan, se eligen y se cargan (`app/nuevo/alimentos/lectura.ts`), con qué se reemplaza
 * cada uno (`reemplazos.ts`), las cuentas del mapa (`piezas/cuentas-del-mapa.ts`) y lo que la pantalla no puede perder.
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

const L = await import('../src/app/nuevo/alimentos/lectura.ts');
const R = await import('../src/app/nuevo/alimentos/reemplazos.ts');
const C = await import('../src/app/nuevo/piezas/cuentas-del-mapa.ts');
const D = await import('@be/domain');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = readdirSync(new URL('../src/app/nuevo/alimentos/', import.meta.url)).map((a) => ({ archivo: a, codigo: sinComentarios(leer(`app/nuevo/alimentos/${a}`)) }));
const codigoDe = (archivo) => PANTALLA.find((p) => p.archivo === archivo).codigo;
/** El número y su unidad van unidos por un espacio que no se parte. */
const U = ' ';

// ─── Una muestra chica, con la forma que devuelve la API y valores de la tabla del USDA ───────

const cada100 = (energyKcal, proteinG, carbohydrateG, fatG, fiberG, referenceAmount = '100g') => ({ referenceAmount, energyKcal, proteinG, carbohydrateG, fatG, ...(fiberG === undefined ? {} : { fiberG }) });
const deBe = (catalogItemId, name, foodGroup, composition, mas = {}) => ({
  catalogItemId,
  versionId: `v-${catalogItemId}`,
  name,
  itemType: 'FOOD',
  composition,
  provenance: 'CONTROLLED_IMPORT',
  externalSource: { provider: 'USDA_FDC_SR_LEGACY', externalId: '1', receivedAt: '2026-10-01T12:00:00.000Z', license: { id: 'CC0', label: 'CC0', url: 'https://example.test', attribution: '' } },
  available: true,
  matchedAlternativeName: null,
  origin: { loadedBy: null, approximateCorrespondence: null },
  foodGroup,
  originLevel: 'VERIFIED',
  ...mas,
});
const propio = (catalogItemId, name, composition, mas = {}) => ({
  catalogItemId,
  versionId: `v1-${catalogItemId}`,
  version: 'v1',
  versionNumber: 1,
  name,
  composition,
  foodGroup: null,
  available: true,
  review: { state: 'PENDING', certification: null, equivalent: null },
  createdAt: '2026-12-24T12:00:00.000Z',
  updatedAt: '2026-12-24T12:00:00.000Z',
  ...mas,
});

const CATALOGO = [
  deBe('pollo', 'Pechuga de pollo sin piel, a la parrilla', 'MEAT', cada100(151, 30.54, 0, 3.17, 0)),
  deBe('nalga', 'Nalga vacuna magra, asada', 'MEAT', cada100(163, 29.8, 0, 4.1, 0)),
  deBe('pollo-crudo', 'Pechuga de pollo cruda', 'MEAT', cada100(120, 22.5, 0, 2.62, 0)),
  deBe('panceta', 'Panceta frita', 'MEAT', cada100(548, 35.7, 1.4, 43.3, 0)),
  deBe('arroz', 'Arroz blanco largo cocido', 'GRAINS', cada100(130, 2.69, 28.17, 0.28, 0.4)),
  deBe('arroz-crudo', 'Arroz blanco largo crudo', 'GRAINS', cada100(365, 7.13, 79.95, 0.66, 1.3)),
  deBe('burgol', 'Burgol cocido', 'GRAINS', cada100(83, 3.08, 18.58, 0.24, 4.5)),
  deBe('pan', 'Pan francés', 'GRAINS', cada100(272, 10.75, 51.88, 2.42, 2.2)),
  deBe('budin', 'Budín inglés', 'GRAINS', cada100(270, 5, 52, 4, 1)),
  deBe('oliva', 'Aceite de oliva', 'FATS', cada100(884, 0, 0, 100, 0)),
  deBe('girasol', 'Aceite de girasol', 'FATS', cada100(884, 0, 0, 100, 0)),
  deBe('manteca', 'Manteca', 'FATS', cada100(717, 0.85, 0.06, 81.11, 0)),
  deBe('ajo', 'Ajo crudo', 'VEGETABLES', cada100(149, 6.36, 33.06, 0.5, 2.1)),
  deBe('papa', 'Papa hervida con piel, solo pulpa comestible', 'VEGETABLES', cada100(87, 1.87, 20.13, 0.1, 1.8)),
  deBe('jugo', 'Jugo de naranja', 'DRINKS', cada100(45, 0.7, 10.4, 0.2, undefined, '100ml')),
  deBe('vino', 'Vino tinto', 'DRINKS', cada100(85, 0.07, 2.61, 0, undefined, '100ml')),
  deBe('queso', 'Queso cremoso', 'DAIRY', cada100(300, 21, 2.5, 23)),
];
const PROPIOS = [
  propio('guiso', 'Guiso de lentejas casero', cada100(98, 6.2, 12.1, 2.4, 3.8), { householdMeasures: [{ kind: 'CUP', amount: 240 }] }),
  propio('viejo', 'Barritas viejas', cada100(420, 7, 62, 15), { available: false, versionNumber: 2, version: 'v2' }),
];
const todos = L.juntar(CATALOGO, PROPIOS);
const uno = (id) => todos.find((a) => a.catalogItemId === id);
const ids = (lista) => lista.map((a) => a.catalogItemId);
const con = (mas) => ({ ...L.SIN_FILTROS, ...mas });
const NADIE = new Set();

// ─── Juntar ───────────────────────────────────────────────────────────────────────────────────

test('el catálogo y los tuyos van en una sola lista, cada uno una vez y por orden alfabético', () => {
  assert.equal(todos.length, CATALOGO.length + PROPIOS.length);
  assert.deepEqual(
    todos.map((a) => a.name),
    todos.map((a) => a.name).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
  );
  assert.equal(uno('viejo').available, false, 'uno retirado solo viene de tu lista');
});

test('de uno tuyo manda lo que dice tu lista, que es lo último que cambiaste', () => {
  const [a] = L.juntar([deBe('guiso', 'Guiso', null, cada100(90, 6, 12, 2), { provenance: 'PROFESSIONAL_MANUAL', externalSource: null, origin: { loadedBy: 'YOU', approximateCorrespondence: null } })], [propio('guiso', 'Guiso de lentejas casero', cada100(98, 6.2, 12.1, 2.4), { foodGroup: 'LEGUMES' })]);
  assert.deepEqual([a.name, a.grupo, a.composition.energyKcal, a.de], ['Guiso de lentejas casero', 'LEGUMES', 98, 'TUYO']);
  assert.ok(a.propio && a.delCatalogo);
});

test('de quién es, con lo que dice la API', () => {
  const es = (provenance, loadedBy, provider) => L.deQuienEs({ provenance, externalSource: provider ? { provider } : null, origin: { loadedBy, approximateCorrespondence: null } });
  assert.equal(es('PROFESSIONAL_MANUAL', 'YOU'), 'TUYO');
  assert.equal(es('PROFESSIONAL_MANUAL', 'ANOTHER_PROFESSIONAL'), 'OTRO', 'del profesional de un plan tuyo');
  assert.equal(es('CONTROLLED_IMPORT', null, 'USDA_FDC_SR_LEGACY'), 'BE');
  assert.equal(es('CONTROLLED_IMPORT', null), 'BE', 'lo que sumó Administración no tiene proveedor');
  assert.equal(es('BE_SYNTHETIC_SEED', null), 'BE');
  assert.equal(es('CONTROLLED_IMPORT', null, 'OPEN_FOOD_FACTS'), 'TRAIDO', 'lo trajo un profesional y es de todos');
});

// ─── Lo que trae ──────────────────────────────────────────────────────────────────────────────

test('lo que no se sabe es una raya, nunca un cero', () => {
  assert.equal(L.valorDe(uno('queso'), 'fibra'), null);
  assert.equal(L.valorDe({ composition: { ...cada100(1, 1, 1, 1), fiberG: null } }, 'fibra'), null);
  assert.equal(L.conSuUnidad(null, 'fibra'), L.RAYA);
  assert.equal(L.enNumeros(null, 'fibra'), L.RAYA);
  assert.equal(L.conSuUnidad(0, 'fibra'), `0${U}g`, 'uno que se sabe que no tiene sí es cero');
  assert.equal(L.loQueTrae(uno('queso'), 50).fibra, null);
});

test('las calorías van enteras y los gramos, con un decimal', () => {
  assert.equal(L.conSuUnidad(151.4, 'kcal'), `151${U}kcal`);
  assert.equal(L.conSuUnidad(30.54, 'proteinas'), `30,5${U}g`);
  assert.equal(L.conSuUnidad(30, 'proteinas'), `30${U}g`);
});

test('lo que trae una cantidad sale de lo que trae cada 100', () => {
  const v = L.loQueTrae(uno('pollo'), 150);
  assert.equal(v.kcal, 226.5);
  assert.ok(Math.abs(v.proteinas - 45.81) < 1e-9);
  assert.equal(L.loQueTrae(uno('pollo')).kcal, 151);
});

test('lo que queda de una cantidad es agua y otros; si no se sabe cuánto pesa, no se dice', () => {
  assert.ok(Math.abs(L.aguaYOtros(L.loQueTrae(uno('pollo')), 100, 'g') - 66.29) < 1e-9);
  assert.equal(L.aguaYOtros(L.loQueTrae(uno('jugo')), 100, 'ml'), null, '100 ml no dicen cuánto pesan');
  assert.equal(L.aguaYOtros({ kcal: 100, proteinas: 1, carbohidratos: null, grasas: 1, fibra: null }, 100, 'g'), null);
  assert.equal(L.aguaYOtros({ kcal: 900, proteinas: 0, carbohidratos: 0.4, grasas: 100, fibra: null }, 100, 'g'), 0, 'nunca menos que cero');
});

test('si los tres suman más que la cantidad, alguno está mal: no se dice que no tiene agua', () => {
  const v = { kcal: 9000, proteinas: 150, carbohidratos: 300, grasas: 200, fibra: null };
  assert.equal(L.loQueNoEntra(v, 'g'), 650);
  assert.equal(L.loQueNoEntra(v, 'ml'), null, '100 ml pueden pesar más de 100 g');
  assert.equal(L.loQueNoEntra({ ...v, grasas: null }, 'g'), null);
  assert.equal(L.loQueNoEntra({ ...v, proteinas: 0.4, carbohidratos: 0.3, grasas: 100 }, 'g'), null, 'es el redondeo de cada uno');
  assert.equal(L.aguaYOtros(v, 100, 'g'), null);
  assert.equal(L.aguaYOtros(L.loQueTrae({ composition: cada100(9000, 150, 300, 200) }, 30), 30, 'g'), null, 'en cualquier cantidad');
  assert.equal(L.elMasGrande(v), 'carbohidratos');
});

test('se dice de cuánto son los números de la lista, también si hay de los dos', () => {
  assert.equal(L.cadaCuantoLaLista([uno('pollo'), uno('arroz')]), `cada 100${U}g`);
  assert.equal(L.cadaCuantoLaLista([uno('jugo')]), `cada 100${U}ml`);
  assert.equal(L.cadaCuantoLaLista([uno('jugo'), uno('pollo')]), `cada 100${U}g o ml`);
});

test('las cantidades para elegir son las que se sirven de cada cosa, y uno tuyo suma sus medidas caseras', () => {
  assert.deepEqual(L.atajosDe(uno('oliva')).map((x) => x.cantidad), [5, 10, 15, 100]);
  assert.deepEqual(L.atajosDe(uno('pollo')).map((x) => x.cantidad), [50, 100, 150, 200]);
  assert.equal(L.atajosDe(uno('jugo'))[0].texto, `50${U}ml`);
  assert.deepEqual(L.atajosDe(uno('guiso')).at(-1), { valor: 'CUP', texto: `1${U}taza`, dice: `240${U}g`, cantidad: 240 });
});

// ─── Cargar uno ───────────────────────────────────────────────────────────────────────────────

test('lo que trae una porción se lleva a 100, y con 100 no se toca nada', () => {
  assert.deepEqual(L.llevarACien(cada100(130, 2.5, 18, 5, 1.5), 30), cada100(433.33, 8.33, 60, 16.67, 5));
  const como = cada100(151.234, 30.543, 0, 3.171);
  assert.deepEqual(L.llevarACien(como, 100), como);
  assert.equal('fiberG' in L.llevarACien(cada100(130, 2.5, 18, 5), 30), false, 'la fibra que no se escribió no aparece');
});

test('lo que se está escribiendo se ve cada 100; lo que falta o no se entiende es una raya', () => {
  const escrito = { kcal: '130', p: '2,5', c: '', g: '1.850', fibra: '-3' };
  assert.deepEqual(L.valoresEscritos(escrito, 30), { kcal: 433.33, proteinas: 8.33, carbohidratos: null, grasas: null, fibra: null });
  assert.deepEqual(Object.values(L.valoresEscritos(escrito, null)), [null, null, null, null, null], 'sin saber de cuánto son, ninguno');
});

test('unos kilojoules puestos como calorías se reconocen y se pasan', () => {
  assert.equal(L.deKilojoules(544), 130);
  const [aviso, ...otros] = L.paraRevisar({ kcal: 1813, proteinas: 8.33, carbohidratos: 60, grasas: 16.67, fibra: null }, 'g');
  assert.equal(aviso.que, 'kilojoules');
  assert.deepEqual(otros, []);
});

test('se avisa cuando suman más de 100 g, sobran o faltan calorías, y nada de eso si están cerca', () => {
  const que = (v, unidad = 'g') => L.paraRevisar({ fibra: null, ...v }, unidad).map((x) => x.que);
  assert.deepEqual(que({ kcal: 400, proteinas: 40, carbohidratos: 60, grasas: 10 }), ['suman'], '110 g no entran en 100');
  assert.deepEqual(que({ kcal: 400, proteinas: 40, carbohidratos: 60, grasas: 10 }, 'ml'), [], '100 ml pueden pesar más de 100 g');
  assert.deepEqual(que({ kcal: 300, proteinas: 5, carbohidratos: 20, grasas: 2 }), ['sobran']);
  assert.deepEqual(que({ kcal: 13, proteinas: 5, carbohidratos: 20, grasas: 2 }), ['faltan']);
  assert.deepEqual(que({ kcal: 2, proteinas: 0.12, carbohidratos: 0, grasas: 0.02 }), [], 'un café: el triple de lo que se espera, y son dos calorías');
  assert.deepEqual(que({ kcal: null, proteinas: 5, carbohidratos: 20, grasas: 2 }), [], 'mientras se escribe, nada');
  assert.deepEqual(que({ kcal: 300, proteinas: null, carbohidratos: 20, grasas: 2 }), []);
});

test('los del catálogo no despiertan avisos, salvo lo que tiene alcohol, que se dice', () => {
  for (const a of todos) {
    const avisos = L.paraRevisar(L.loQueTrae(a), L.unidadDe(a.composition));
    if (a.catalogItemId === 'vino') assert.match(avisos[0].dice, /el alcohol/);
    else assert.deepEqual(avisos, [], a.name);
  }
  // Los que más se apartan de los 445: salvados y cacao, por la fibra; el polvo de hornear.
  for (const c of [cada100(246, 17.3, 66.22, 7.03, 15.4), cada100(216, 15.55, 64.51, 4.25, 42.8), cada100(228, 19.6, 57.9, 13.7, 37), cada100(53, 0, 27.7, 0, 0.2)]) assert.deepEqual(L.paraRevisar(L.loQueTrae({ composition: c }), 'g'), [], JSON.stringify(c));
});

test('avisa si ya hay uno que se llama igual, y ofrece el verificado', () => {
  assert.equal(L.elQueSeLlamaAsi('  PAN frances ', todos)?.catalogItemId, 'pan');
  assert.equal(L.elQueSeLlamaAsi('', todos), null);
  assert.equal(L.elVerificadoIgual('manteca', todos)?.catalogItemId, 'manteca');
  assert.equal(L.elVerificadoIgual('guiso de lentejas casero', todos), null, 'uno tuyo no es el verificado');
  assert.equal(L.elVerificadoIgual('', todos), null);
});

// ─── Elegir ───────────────────────────────────────────────────────────────────────────────────

test('cada grupo tiene su nombre corto y su dibujo, y los que no tienen grupo también se pueden elegir', () => {
  assert.deepEqual(new Set(L.GRUPOS), new Set([...D.GRUPOS_DE_ALIMENTO, 'SIN_GRUPO']));
  for (const g of L.GRUPOS) assert.ok(L.GRUPO_EN_CORTO[g] && L.iconoDelGrupo(g), g);
  assert.equal(L.grupoDe(uno('guiso')), 'SIN_GRUPO');
});

test('de quién: uno retirado solo está entre los tuyos', () => {
  const de = (d, marcados = NADIE) => ids(todos.filter((a) => L.esDe(a, d, marcados)));
  assert.equal(de('todos').includes('viejo'), false);
  assert.deepEqual(de('tuyos'), ['viejo', 'guiso']);
  assert.equal(de('be').length, CATALOGO.length);
  assert.deepEqual(de('favoritos', new Set(['pan', 'viejo'])), ['pan']);
});

test('lo escrito se busca en el nombre, sin tildes y en cualquier orden; si nada se llama así, en el grupo', () => {
  const que = (texto, deBe = []) => L.encontrar(todos, texto, deBe);
  assert.deepEqual(ids(que('FRANCES pan').encontrados), ['pan']);
  assert.deepEqual(ids(que('panes franceses').encontrados), ['pan'], 'en plural también');
  assert.deepEqual([ids(que('lacteos').encontrados), que('lacteos').sonParecidos], [['queso'], false]);
  assert.deepEqual(que('zzz'), { encontrados: [], sonParecidos: true });
  assert.equal(que('  ').encontrados.length, todos.length);
  assert.deepEqual(que('olive oil', [{ catalogItemId: 'oliva', matchedAlternativeName: 'Olive oil' }]).encontrados.map((a) => a.name), ['Aceite de oliva (olive oil)'], 'los otros nombres los sabe BE');
});

test('el título nombra lo que se buscó y, si no quedó ninguno, que hay filtros puestos', () => {
  assert.equal(L.tituloDeLaLista(3, con({ grupos: ['MEAT'] }), 'pollo'), '3 alimentos con «pollo»');
  assert.equal(L.tituloDeLaLista(0, con({ grupos: ['MEAT'] }), 'palta'), 'Ningún alimento con «palta» y esos filtros');
  assert.equal(L.tituloDeLaLista(0, con({ de: 'tuyos' })), 'Ningún alimento', 'de quién son no es un filtro');
});

test('un rango deja los que están adentro, y uno sin el dato no entra en ninguno', () => {
  const r = (rangos) => ids(L.conSusValores(todos, rangos));
  assert.deepEqual(r({ proteinas: { desde: 30, hasta: null } }), ['panceta', 'pollo']);
  assert.deepEqual(r({ proteinas: { desde: 30, hasta: null }, grasas: { desde: null, hasta: 5 } }), ['pollo'], 'se suman');
  assert.equal(r({ fibra: { desde: null, hasta: 1000 } }).includes('queso'), false, 'no se sabe si cumple');
  assert.deepEqual(r({ kcal: { desde: 151, hasta: 151 } }), ['pollo'], 'con los bordes adentro');
});

test('de los que un rango deja afuera por no tener el dato se sabe cuántos son', () => {
  const r = (rangos) => ids(L.sinSaberSiCumplen(todos, rangos));
  assert.deepEqual(r({ fibra: { desde: null, hasta: 2 } }), ['viejo', 'jugo', 'queso', 'vino']);
  assert.deepEqual(r({ fibra: { desde: null, hasta: 2 }, grasas: { desde: 20, hasta: null } }), ['queso'], 'solo los que están bien en lo demás');
  assert.deepEqual(r({ grasas: { desde: 20, hasta: null } }), []);
});

test('uno que pasa del tope de un eje no va al mapa: en el borde diría que trae menos', () => {
  const raro = { composition: cada100(9000, 150, 300, 200) };
  for (const ver of L.MACROS) assert.equal(L.entraEnElMapa(raro, ver), false, ver);
  assert.deepEqual(['proteinas', 'grasas'].map((ver) => L.entraEnElMapa({ composition: cada100(900, 101, 0, 0) }, ver)), [false, true]);
  assert.equal(L.entraEnElMapa(uno('queso'), 'fibra'), false, 'sin el dato no se sabe dónde va');
  for (const a of todos) for (const ver of L.MACROS) assert.ok(L.entraEnElMapa(a, ver), a.name);
});

test('el número de cada grupo es cuántos quedarían', () => {
  const cuantos = L.cuantosPorGrupo(todos);
  for (const g of L.GRUPOS) assert.equal(cuantos.get(g) ?? 0, L.deSusGrupos(todos, [g]).length, g);
  assert.equal(L.deSusGrupos(todos, []).length, todos.length);
});

test('tocar un grupo lo suma y tocarlo de nuevo lo saca, siempre en el mismo orden', () => {
  const dos = L.alternarGrupo(L.alternarGrupo(L.SIN_FILTROS, 'NUTS'), 'MEAT');
  assert.deepEqual(dos.grupos, ['MEAT', 'NUTS']);
  assert.deepEqual(L.alternarGrupo(dos, 'MEAT').grupos, ['NUTS']);
});

test('los que no tienen el dato van al final, se ordene como se ordene; los que empatan, por nombre', () => {
  const porFibra = (orden) => ids(L.ordenar(todos, con({ ver: 'fibra', orden })));
  for (const orden of ['mas', 'menos']) assert.deepEqual(porFibra(orden).slice(-4), ['viejo', 'jugo', 'queso', 'vino'], orden);
  assert.equal(porFibra('mas')[0], 'burgol');
  assert.deepEqual(ids(L.ordenar(todos, con({ orden: 'mas-kcal' }))).slice(0, 2), ['girasol', 'oliva']);
  assert.deepEqual(ids(L.ordenar(todos, con({ orden: 'nombre' }))), ids(todos));
});

test('con algo escrito van primero los que se llaman así', () => {
  const enOrden = (escrito, lista = L.encontrar(todos, escrito, []).encontrados) => ids(L.ordenar(lista, con({}), escrito));
  assert.deepEqual(enOrden('pan'), ['pan', 'panceta'], 'la panceta tiene más proteínas y solo empieza parecido');
  assert.deepEqual(enOrden('panes'), ['pan', 'panceta']);
  assert.deepEqual(enOrden('panc'), ['panceta']);
  const arroz = [uno('arroz'), { ...uno('pan'), catalogItemId: 'leche', name: 'Leche de arroz' }, { ...uno('pan'), catalogItemId: 'harina', name: 'Harinarroz' }];
  assert.deepEqual(enOrden('arroz', arroz), ['arroz', 'leche', 'harina'], 'aunque los otros tengan más');
});

test('tocar una columna ordena por ella, y otra vez, al revés; las que se cruzan con las calorías van al mapa', () => {
  const grasas = L.ordenarPor(L.SIN_FILTROS, 'grasas');
  assert.deepEqual([grasas.ver, grasas.orden, L.ordenDeLaColumna(grasas, 'grasas')], ['grasas', 'mas', 'descending']);
  assert.equal(L.ordenDeLaColumna(L.ordenarPor(grasas, 'grasas'), 'grasas'), 'ascending');
  const kcal = L.ordenarPor(grasas, 'kcal');
  assert.deepEqual([kcal.ver, kcal.orden], ['grasas', 'mas-kcal'], 'las calorías ya están en el mapa');
  assert.equal(L.ordenDeLaColumna(kcal, 'grasas'), undefined);
  assert.equal(L.ordenDeLaColumna(L.ordenarPor(kcal, 'nombre'), 'nombre'), 'ascending');
});

test('un rango al revés se da vuelta, y sin ningún límite deja de estar', () => {
  assert.deepEqual(L.conRango(L.SIN_FILTROS, 'kcal', { desde: 200, hasta: 100 }).rangos, { kcal: { desde: 100, hasta: 200 } });
  const puesto = L.conRango(con({ rangos: { grasas: { desde: null, hasta: 3 } } }), 'kcal', { desde: 10, hasta: null });
  assert.deepEqual(L.conRango(puesto, 'kcal', { desde: null, hasta: null }).rangos, { grasas: { desde: null, hasta: 3 } });
  assert.equal(L.hayFiltros(L.limpios({ ...puesto, grupos: ['MEAT'] })), false);
  assert.deepEqual(L.limpios({ ...puesto, de: 'tuyos', ver: 'fibra' }), con({ de: 'tuyos', ver: 'fibra' }), 'limpiar no cambia de quién ni qué se mira');
});

test('lo que dice la caja mientras se la mueve es lo que queda: redondear dos veces no cambia nada', () => {
  for (const n of L.NUTRIENTES) {
    let antes = 0;
    for (let v = 0; v <= L.NUTRIENTE[n].tope; v += 0.137) {
      const r = L.redondo(v, n);
      assert.equal(L.redondo(r, n), r, `${n} ${v}`);
      assert.ok(r >= antes, `${n}: con más no puede dar menos (${v})`);
      antes = r;
    }
  }
});

test('un rango se dice en palabras', () => {
  assert.equal(L.rangoEnPalabras('kcal', { desde: 100, hasta: 200 }), `100 a 200${U}kcal`);
  assert.equal(L.rangoEnPalabras('proteinas', { desde: 20.5, hasta: null }), `20,5${U}g o más de proteínas`);
  assert.equal(L.rangoEnPalabras('grasas', { desde: null, hasta: 5 }), `hasta 5${U}g de grasas`);
  assert.deepEqual([L.enAlimentos(0), L.enAlimentos(1), L.enAlimentos(1445)], ['Ningún alimento', '1 alimento', '1.445 alimentos']);
});

test('para el mapa, el nombre se corta donde se puede leer', () => {
  assert.equal(L.nombreCorto('Papa hervida con piel, solo pulpa comestible'), 'Papa hervida con piel');
  assert.equal(L.nombreCorto('Yogur (natural)'), 'Yogur');
  for (const nombre of ['Galletitas de avena integral con miel', 'Extraordinariamentelargoysinespacios']) assert.ok(L.nombreCorto(nombre).length <= 24 && L.nombreCorto(nombre).endsWith('…'), L.nombreCorto(nombre));
});

test('se muestran de a tantos, y nunca «Ver 2 más»', () => {
  assert.equal(L.cuantosSeVen(24, 445), 24);
  assert.equal(L.cuantosSeVen(24, 29), 29);
  assert.equal(L.cuantosSeVen(24, 30), 24);
});

// ─── Con qué reemplazarlo ─────────────────────────────────────────────────────────────────────

const cambios = (id) => R.reemplazosDe(uno(id), todos);
/** Los que hicieron falta para ver cada falla, con sus valores de verdad. */
const COCINA = L.juntar(
  [
    ...CATALOGO,
    deBe('mandioca-cruda', 'Mandioca cruda', 'VEGETABLES', cada100(160, 1.36, 38.06, 0.28, 1.8)),
    deBe('batata', 'Batata hervida sin cáscara', 'VEGETABLES', cada100(76, 1.37, 17.72, 0.14, 2.5)),
    deBe('arvejas', 'Arvejas hervidas', 'VEGETABLES', cada100(84, 5.36, 15.63, 0.22, 5.5)),
    deBe('lentejas', 'Lentejas hervidas', 'LEGUMES', cada100(116, 9.02, 20.13, 0.38, 7.9)),
    deBe('lentejas-crudas', 'Lentejas secas, crudas', 'LEGUMES', cada100(352, 24.63, 63.35, 1.06, 10.7)),
    deBe('habas', 'Habas frescas, crudas', 'LEGUMES', cada100(72, 5.6, 11.7, 0.6, 4.2)),
    deBe('avena', 'Avena arrollada', 'GRAINS', cada100(379, 13.15, 67.7, 6.52, 10.1)),
    deBe('quinoa', 'Quinoa cocida', 'GRAINS', cada100(120, 4.4, 21.3, 1.92, 2.8)),
    deBe('harina', 'Harina de trigo', 'GRAINS', cada100(364, 10.33, 76.31, 0.98, 2.7)),
    deBe('almidon', 'Almidón de maíz', 'GRAINS', cada100(381, 0.26, 91.27, 0.05, 0.9)),
    deBe('fideos-raros', 'Fideos secos', 'GRAINS', cada100(158, 5.8, 30.9, 0.9)),
    deBe('leche', 'Leche entera (3,25 % de grasa)', 'DAIRY', cada100(61, 3.15, 4.8, 3.25, 0)),
    deBe('chocolatada', 'Leche chocolatada entera', 'DAIRY', cada100(83, 3.17, 10.34, 3.39, 0.8)),
    deBe('yogur', 'Yogur natural entero', 'DAIRY', cada100(61, 3.47, 4.66, 3.25, 0)),
    deBe('banana', 'Banana', 'FRUITS', cada100(89, 1.09, 22.84, 0.33, 2.6)),
    deBe('pera', 'Pera', 'FRUITS', cada100(57, 0.36, 15.23, 0.14, 3.1)),
    deBe('almibar', 'Duraznos en almíbar', 'FRUITS', cada100(74, 0.45, 19.94, 0.1, 1.3)),
    deBe('mayonesa', 'Mayonesa', 'FATS', cada100(680, 0.96, 0.57, 74.85, 0)),
    deBe('mayonesa-liviana', 'Mayonesa liviana', 'FATS', cada100(238, 0.37, 9.23, 22.22, 0)),
  ],
  [],
);
const enLugarDe = (id) => ids(R.reemplazosDe(COCINA.find((a) => a.catalogItemId === id), COCINA).map((r) => r.alimento));

test('un reemplazo da las mismas calorías, y no es el mismo', () => {
  for (const a of COCINA) {
    for (const { alimento, por100 } of R.reemplazosDe(a, COCINA)) {
      assert.ok(Math.abs((alimento.composition.energyKcal * por100) / 100 - a.composition.energyKcal) < 1e-9, `${a.name} por ${alimento.name}`);
      assert.notEqual(alimento.catalogItemId, a.catalogItemId);
    }
  }
  assert.equal(Math.round(cambios('arroz').find((r) => r.alimento.catalogItemId === 'burgol').por100), 157);
});

test('crudo con crudo y cocido con cocido; lo de postre, solo por algo de postre', () => {
  assert.deepEqual(ids(cambios('pollo').map((r) => r.alimento)), ['nalga'], 'ni la pechuga cruda ni la panceta, que es casi toda grasa');
  assert.deepEqual(cambios('pollo-crudo'), []);
  assert.deepEqual(new Set(ids(cambios('arroz').map((r) => r.alimento))), new Set(['burgol', 'pan', 'papa']), 'ni el arroz crudo ni el budín; la papa va con los cereales');
  assert.equal(R.estaSinCocinar(uno('ajo')), false, 'una verdura cruda es como se come');
});

test('ninguno crudo por uno cocido: tampoco en las verduras que no se comen crudas', () => {
  for (const a of COCINA) for (const { alimento } of R.reemplazosDe(a, COCINA)) assert.equal(R.estaSinCocinar(alimento), R.estaSinCocinar(a), `${a.name} por ${alimento.name}`);
  assert.equal(enLugarDe('papa').includes('mandioca-cruda'), false);
  assert.ok(enLugarDe('papa').includes('batata'));
});

test('lo dulce, solo por algo dulce o por lo mismo sin endulzar', () => {
  assert.equal(enLugarDe('leche').includes('chocolatada'), false);
  assert.ok(enLugarDe('leche').includes('yogur'));
  assert.ok(enLugarDe('chocolatada').includes('leche'));
  assert.equal(enLugarDe('banana').includes('almibar'), false);
  assert.ok(enLugarDe('banana').includes('pera'));
});

test('hace falta una cantidad parecida: ni 315 g de quinoa por 100 de avena, ni medio kilo de habas por 100 g de lentejas', () => {
  for (const a of COCINA) for (const { alimento, por100 } of R.reemplazosDe(a, COCINA)) assert.ok(por100 > 33 && por100 < 301, `${a.name} por ${alimento.name}: ${por100}`);
  assert.equal(enLugarDe('avena').includes('quinoa'), false);
  assert.equal(enLugarDe('lentejas-crudas').includes('habas'), false);
  assert.equal(enLugarDe('habas').includes('lentejas-crudas'), false);
});

test('cada uno por lo que ocupa su lugar: una harina por otra, un queso por otro, las arvejas con las legumbres', () => {
  assert.deepEqual(enLugarDe('harina'), ['almidon']);
  assert.equal(enLugarDe('queso').includes('leche'), false);
  assert.ok(enLugarDe('arvejas').includes('lentejas'));
});

test('uno que dice que está seco y trae los valores de cocido no se ofrece', () => {
  for (const a of COCINA) assert.equal(enLugarDe(a.catalogItemId).includes('fideos-raros'), false, a.name);
});

test('si no hay ninguno tan parecido, vale uno de su misma clase; si tampoco, se dice', () => {
  assert.deepEqual(enLugarDe('mayonesa-liviana'), ['mayonesa']);
  assert.equal(R.seCambia(uno('pollo-crudo')), true, 'tiene sentido buscarle, y no hay ninguno');
  for (const id of ['ajo', 'jugo', 'vino', 'guiso']) assert.equal(R.seCambia(uno(id)), false, id);
  const cajon = codigoDe('detalle.tsx');
  assert.match(cajon, /if \(!seCambia\(a\)\) return null;/);
  assert.match(cajon, /\{entero \? '/, 'con el catálogo a medias no se afirma que no hay');
});

test('un aceite se cambia por otro aceite antes que por manteca', () => {
  const [primero] = cambios('oliva');
  assert.equal(primero.alimento.catalogItemId, 'girasol');
  assert.equal(primero.por100, 100);
});

test('no se ofrecen reemplazos de lo que no los tiene: condimentos, bebidas, uno sin grupo, uno sin calorías', () => {
  for (const id of ['ajo', 'jugo', 'vino', 'guiso']) assert.deepEqual(cambios(id), [], id);
  assert.ok(!ids(cambios('papa').map((r) => r.alimento)).includes('ajo'), 'nadie cambia una papa por ajo');
  assert.deepEqual(R.reemplazosDe({ ...uno('papa'), composition: cada100(2, 0.1, 0.3, 0) }, todos), []);
});

test('no se ofrece el mismo con otro nombre, ni uno retirado', () => {
  const otra = { ...uno('nalga'), catalogItemId: 'nalga-2', name: 'Nalga vacuna magra' };
  const retirada = { ...uno('nalga'), catalogItemId: 'nalga-3', name: 'Cuadril asado', available: false };
  assert.deepEqual(ids(R.reemplazosDe(uno('pollo'), [...todos, otra, retirada]).map((r) => r.alimento)), ['nalga']);
});

test('la cantidad de un reemplazo se redondea para poder pesarla', () => {
  assert.deepEqual([157.3, 21, 12.4, 0.2].map(R.paraServir), [155, 20, 12, 1]);
});

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

test('lo que se elige va y vuelve por la dirección, entero', () => {
  const casos = [
    L.SIN_FILTROS,
    con({ de: 'favoritos', grupos: ['LEGUMES', 'NUTS'], ver: 'carbohidratos', orden: 'menos' }),
    con({ rangos: { kcal: { desde: 100, hasta: 200 }, proteinas: { desde: 20.5, hasta: null }, grasas: { desde: null, hasta: 0 } } }),
    ...L.GRUPOS.map((g) => con({ grupos: [g] })),
    ...L.APORTES.map((ver) => con({ ver })),
    ...['mas', 'menos', 'mas-kcal', 'menos-kcal', 'nombre'].map((orden) => con({ orden })),
    ...L.NUTRIENTES.map((n) => con({ rangos: { [n]: { desde: 0, hasta: 12.5 } } })),
  ];
  for (const f of casos) {
    const href = L.hrefDeAlimentos(f);
    assert.deepEqual(L.leerFiltros(new URL(href, 'http://be.test').searchParams), f, href);
    assert.match(href, /^\/nuevo\/alimentos(\?[a-z0-9=&,.-]+)?$/, 'legible y sin nada que escapar');
  }
  assert.equal(L.hrefDeAlimentos(L.SIN_FILTROS), '/nuevo/alimentos');
  assert.equal(L.hrefDeAlimentos(con({ grupos: ['NUTS'] }), 'abc'), '/nuevo/alimentos?grupo=frutos-secos&alimento=abc');
});

test('un enlace viejo o mal copiado abre la lista igual', () => {
  assert.deepEqual(L.leerFiltros(new URLSearchParams('de=nadie&grupo=piedras,legumbres&ver=vitaminas&orden=azar&kcal=muchas&proteinas=-&grasas=10-3')), con({ grupos: ['LEGUMES'], rangos: { grasas: { desde: 3, hasta: 10 } } }));
});

// ─── El mapa ──────────────────────────────────────────────────────────────────────────────────

const MARCO = { x0: 40, y0: 10, x1: 640, y1: 410 };

test('en el eje, ida y vuelta da lo mismo; el cero es cero y nada se sale', () => {
  for (const v of [0, 1, 45, 150, 920]) assert.ok(Math.abs(C.valorEnElEje(C.lugarEnElEje(v, 920), 920) - v) < 1e-9);
  assert.equal(C.lugarEnElEje(0, 920), 0);
  assert.equal(C.lugarEnElEje(5000, 920), 1);
  assert.equal(C.lugarEnElEje(-3, 920), 0);
});

test('todos los valores del catálogo entran en los ejes, y cada guía es un valor del eje', () => {
  for (const n of L.NUTRIENTES) {
    const { tope, guias } = L.NUTRIENTE[n];
    assert.ok(guias.every((g, i) => g <= tope && (i === 0 || g > guias[i - 1])), n);
    for (const a of todos) assert.ok((L.valorDe(a, n) ?? 0) <= tope, `${a.name}: ${n}`);
  }
});

test('se apunta al punto más cercano, si está a mano', () => {
  const [cerca, lejos] = [{ x: 14, y: 10 }, { x: 10, y: 10 }];
  for (const puntos of [[cerca, lejos], [lejos, cerca]]) assert.equal(C.masCercano(puntos, 13, 10, 13), cerca, 'el más cercano, no el primero ni el último');
  assert.equal(C.masCercano([cerca, lejos], 60, 60, 13), null);
});

test('la caja se agarra de un borde, de una esquina o de adentro; afuera, no', () => {
  const c = { x0: 100, y0: 100, x1: 200, y1: 180 };
  assert.deepEqual(C.queSeAgarra(c, { x: 101, y: 140 }), ['x0']);
  assert.deepEqual(C.queSeAgarra(c, { x: 203, y: 177 }), ['x1', 'y1']);
  assert.equal(C.queSeAgarra(c, { x: 150, y: 140 }).length, 4);
  assert.equal(C.queSeAgarra(c, { x: 220, y: 140 }), null);
  assert.deepEqual([['x0'], ['y1'], ['x0', 'y0'], ['x1', 'y0'], null].map(C.punteroPara), ['ew-resize', 'ns-resize', 'nwse-resize', 'nesw-resize', 'crosshair']);
  assert.equal(C.punteroPara(C.queSeAgarra(c, { x: 150, y: 140 })), 'move');
});

test('la caja entera se corre sin cambiar de tamaño ni salirse; un borde que pasa al otro la da vuelta', () => {
  const c = { x0: 100, y0: 100, x1: 200, y1: 180 };
  const entera = C.queSeAgarra(c, { x: 150, y: 140 });
  assert.deepEqual(C.arrastrar(c, entera, 1000, -1000, MARCO), { x0: 540, y0: 10, x1: 640, y1: 90 });
  assert.deepEqual(C.arrastrar(c, ['x0'], 150, 40, MARCO), { x0: 200, y0: 100, x1: 250, y1: 180 }, 'y lo que no se agarró queda igual');
  assert.deepEqual(C.arrastrar(c, ['x1', 'y1'], 1000, 1000, MARCO), { x0: 100, y0: 100, x1: 640, y1: 410 });
});

test('los que sacan todas sus calorías de un macronutriente caen sobre la línea', () => {
  for (const n of L.MACROS) {
    const { tope, kcalPorGramo } = L.NUTRIENTE[n];
    const fin = C.finDeLaRecta(kcalPorGramo, 920, tope, MARCO);
    assert.ok(fin.x <= MARCO.x1 + 1e-9 && fin.y >= MARCO.y0 - 1e-9, `${n}: la línea termina en el borde`);
    for (const gramos of [1, 10, 40]) {
      const [x, y] = [MARCO.x0 + C.lugarEnElEje(gramos * kcalPorGramo, 920) * 600, MARCO.y1 - C.lugarEnElEje(gramos, tope) * 400];
      const cruz = (fin.x - MARCO.x0) * (y - MARCO.y1) - (fin.y - MARCO.y1) * (x - MARCO.x0);
      assert.ok(Math.abs(cruz) < 1e-6, `${n} ${gramos}`);
    }
  }
});

test('un nombre no pisa a otro, ni a un punto, ni a lo escrito, ni se sale', () => {
  // Muchos puntos apretados, siempre los mismos: los da una cuenta y no el azar.
  const puntos = Array.from({ length: 160 }, (_, i) => ({ clave: `p${i}`, texto: `Alimento ${i}`, x: 40 + ((i * 197) % 600), y: 10 + ((i * 331) % 400), primero: i === 77 }));
  const ocupado = [{ x0: 40, y0: 10, x1: 240, y1: 70 }];
  const puestos = C.rotular(puntos, { limites: MARCO, cuantos: 40, letra: 11, radio: 4.5, ocupado });
  assert.ok(puestos.length > 5 && puestos.length <= 40, String(puestos.length));
  const cajaDe = (r) => {
    const ancho = r.texto.length * 11 * 0.58;
    const x0 = r.ancla === 'start' ? r.x : r.ancla === 'end' ? r.x - ancho : r.x - ancho / 2;
    return { x0, x1: x0 + ancho, y0: r.y - 6.82, y1: r.y + 6.82 };
  };
  const seTocan = (a, b) => a.x0 < b.x1 - 0.01 && a.x1 > b.x0 + 0.01 && a.y0 < b.y1 - 0.01 && a.y1 > b.y0 + 0.01;
  const cajas = puestos.map((r) => ({ clave: r.clave, caja: cajaDe(r) }));
  for (const [i, { clave, caja }] of cajas.entries()) {
    assert.ok(caja.x0 >= MARCO.x0 - 0.01 && caja.x1 <= MARCO.x1 + 0.01 && caja.y0 >= MARCO.y0 - 0.01 && caja.y1 <= MARCO.y1 + 0.01, `${clave} se sale`);
    for (const otra of [...cajas.slice(i + 1).map((x) => x.caja), ...ocupado]) assert.equal(seTocan(caja, otra), false, clave);
    for (const p of puntos) if (p.clave !== clave) assert.equal(seTocan(caja, { x0: p.x - 4.5, x1: p.x + 4.5, y0: p.y - 4.5, y1: p.y + 4.5 }), false, `${clave} pisa a ${p.clave}`);
  }
});

test('los destacados llevan su nombre antes que nadie, y dos que se llaman igual lo dicen una vez', () => {
  const dos = [
    { clave: 'a', texto: 'Queso fresco', x: 100, y: 100 },
    { clave: 'b', texto: 'Queso fresco', x: 400, y: 300 },
    { clave: 'c', texto: 'Yogur', x: 103, y: 104, primero: true },
  ];
  assert.deepEqual(C.rotular(dos, { limites: MARCO, cuantos: 1, letra: 11, radio: 4.5 }).map((r) => r.clave), ['c']);
  assert.equal(C.rotular(dos, { limites: MARCO, cuantos: 9, letra: 11, radio: 4.5 }).filter((r) => r.texto === 'Queso fresco').length, 1);
});

// ─── Lo que se guarda ─────────────────────────────────────────────────────────────────────────

test('después de un corte se sabe si ya quedó como se quería', () => {
  const guardado = propio('guiso', 'Guiso de lentejas casero', cada100(98, 6.2, 12.1, 2.4, 3.8), { foodGroup: 'LEGUMES', householdMeasures: [{ kind: 'CUP', amount: 240 }, { kind: 'PORTION', amount: 300 }] });
  const lo = (mas = {}) => ({ nombre: guardado.name, composicion: guardado.composition, grupo: 'LEGUMES', medidas: [{ kind: 'PORTION', amount: 300 }, { kind: 'CUP', amount: 240 }], ...mas });
  assert.equal(L.yaEstaAsi(guardado, lo()), true, 'el orden de las medidas no cuenta');
  assert.equal(L.yaEstaAsi(guardado, lo({ grupo: null })), true, 'sin elegir un grupo, el que tiene se queda');
  assert.equal(L.yaEstaAsi(guardado, lo({ nombre: 'Guiso de lentejas' })), false);
  assert.equal(L.yaEstaAsi(guardado, lo({ grupo: 'OTHER' })), false);
  assert.equal(L.yaEstaAsi(guardado, lo({ medidas: [] })), false);
  assert.equal(L.yaEstaAsi(guardado, lo({ medidas: [{ kind: 'CUP', amount: 200 }, { kind: 'PORTION', amount: 300 }] })), false);
  assert.equal(L.yaEstaAsi(guardado, lo({ composicion: cada100(98, 6.2, 12.1, 2.4) })), false, 'sin el dato de fibra no es lo mismo que con 3,8');
  assert.equal(L.yaEstaAsi(guardado, lo({ composicion: cada100(98, 6.2, 12.1, 2.4, 3.8, '100ml') })), false);
});

test('al corregir uno tuyo, el grupo y las medidas viajan solo si se los tocó', () => {
  const abierto = propio('guiso', 'Guiso', cada100(98, 6.2, 12.1, 2.4), { foodGroup: 'LEGUMES', householdMeasures: [{ kind: 'CUP', amount: 120 }] });
  const lo = (mas = {}) => ({ nombre: 'Guiso casero', composicion: abierto.composition, grupo: 'LEGUMES', medidas: [{ kind: 'CUP', amount: 120 }], ...mas });
  const { grupo, medidas } = L.loQueSeCorrige(lo(), abierto);
  assert.deepEqual([grupo, medidas], [null, null]);
  assert.deepEqual(L.loQueSeCorrige(lo({ medidas: [] }), abierto).medidas, [], 'quitarlas es tocarlas');
  assert.equal(L.loQueSeCorrige(lo({ grupo: 'OTHER' }), abierto).grupo, 'OTHER');
  // En otra pestaña cambiaron las medidas en el medio: corregir el nombre no las pisa.
  const ahora = { ...abierto, name: 'Guiso casero', householdMeasures: [{ kind: 'CUP', amount: 250 }, { kind: 'PORTION', amount: 60 }] };
  assert.equal(L.yaEstaAsi(ahora, L.loQueSeCorrige(lo(), abierto)), true);
  assert.equal(L.yaEstaAsi(ahora, lo()), false);
});

test('lo que trae uno se dice en una frase', () => {
  assert.equal(L.enUnaFrase(cada100(95, 10, 4.25, 3)), `95${U}kcal, 10${U}g de proteínas, 4,3${U}g de carbohidratos y 3${U}g de grasas`);
});

// ─── Lo que la pantalla no puede perder ───────────────────────────────────────────────────────

test('todo lo que se hacía en la pantalla anterior está en la nueva', () => {
  const datos = sinComentarios(leer('app/nuevo/datos/alimentos.ts'));
  for (const operacion of ['paginaDelCatalogoDeAlimentos', 'alimentosPropios', 'crearElementoDeCatalogo', 'corregirAlimento', 'retirarAlimento', 'crearCandidatoDeAlimento', 'resolverCandidatoDeAlimento', 'consultarAlimentos']) assert.match(datos, new RegExp(`api\\.${operacion}\\(`), operacion);
  const pantalla = codigoDe('alimentos.tsx');
  for (const pieza of ['CargarUno', 'CorregirUno', 'RetirarUno', 'TraerPorCodigo', 'Detalle', 'ListaDeAlimentos']) assert.match(pantalla, new RegExp(`<${pieza}\\b`), pieza);
});

test('lo que no se pudo leer no se cuenta ni se da por vacío, y lo demás se puede usar igual', () => {
  const pantalla = codigoDe('alimentos.tsx');
  assert.match(pantalla, /const hayLista = catalogo\.lectura\.tipo !== 'falla' \|\| todos\.length > 0;/, 'con el catálogo caído quedan los tuyos');
  assert.match(pantalla, /\{hayLista \? \(\s*<ListaDeAlimentos/);
  assert.match(pantalla, /tuyosLeidos=\{losTuyos !== null\}/);
  assert.match(pantalla, /<NoEsta [^>]*reintentar=\{faltaLeer \? reintentar : null\}/, 'si falta leer no se dice que no está');
  const lista = codigoDe('lista.tsx');
  assert.match(lista, /leido: sinLeer\(filtros\.de\) \? 'nada' : filtros\.de === 'tuyos' \? 'todo' : leido,/, '«Todavía no cargaste ninguno» solo si se sabe');
  assert.match(lista, /=> \(leyendo \|\| sinLeer\(de\) \|\| \(leido === 'parte' && de === 'favoritos'\) \? null : /);
  assert.match(codigoDe('grupos.tsx'), /leyendo \? POR_VENIR : numero\(n\)/, 'mientras se lee no dice 0');
});

test('lo escrito en el buscador no viaja en la dirección', () => {
  assert.doesNotMatch(sinComentarios(leer('app/nuevo/alimentos/lectura.ts')), /texto=|buscar=|q=/);
  assert.doesNotMatch(codigoDe('lista.tsx'), /cambiarLaDireccion|hrefDeAlimentos\([^)]*texto/);
});

test('dos cambios seguidos no se pisan: cada uno parte de lo que ya dice la dirección', () => {
  const pieza = sinComentarios(leer('app/nuevo/piezas/usar-en-la-direccion.ts'));
  assert.match(pieza, /cambiarLaDireccion\(como\.href\(cambio\(como\.leer\(loQueDiceLaDireccion\(\)\)\), null\)\)/);
  assert.doesNotMatch(pieza, /como\.href\(filtros/, 'lo que se ve puede estar un paso atrás');
  for (const ruta of ['alimentos/alimentos.tsx', 'ejercicios/ejercicios.tsx', 'recetas/recetas.tsx', 'personas/personas.tsx']) {
    const codigo = sinComentarios(leer(`app/nuevo/${ruta}`));
    assert.match(codigo, /= useEnLaDireccion\(EN_LA_DIRECCION, parametros\)/, ruta);
    assert.doesNotMatch(codigo, /cambiarLaDireccion|history\./, `${ruta}: nadie la cambia por su cuenta`);
  }
  for (const ruta of ['alimentos/lista.tsx', 'ejercicios/lista.tsx', 'recetas/lista.tsx', 'personas/lista.tsx']) {
    const codigo = sinComentarios(leer(`app/nuevo/${ruta}`));
    assert.doesNotMatch(codigo, /alFiltrar\((?!\(f\) => |limpios\)|alternarSinCargar\)|\(\) => SIN_FILTROS\))/, `${ruta}: se dice qué cambia, no cómo queda todo`);
    assert.doesNotMatch(codigo, /alFiltrar\(\(f\) => [^};]*\bfiltros\b/, ruta);
  }
});

test('el mapa es un dibujo con su descripción, y lo mismo se puede hacer sin el mouse', () => {
  assert.match(sinComentarios(leer('app/nuevo/piezas/mapa.tsx')), /className="be-mapa" role="img" aria-label=\{etiqueta\}/);
  const lista = codigoDe('lista.tsx');
  assert.match(lista, /<CamposDeLaZona nutrientes=\{\['kcal', ver\]\}/, 'la zona también se escribe');
  assert.match(lista, /<Planilla lista=\{seVen\}/);
});

test('de un producto traído por su código, lo que no vino queda vacío y se dice', () => {
  const codigo = codigoDe('barras.tsx');
  assert.match(codigo, /NO_VINO/);
  assert.match(codigo, /candidatoAviso/);
  assert.match(codigo, /deQueFuente\(candidato, /);
  assert.doesNotMatch(codigo, /\?\? 0\b|\|\| 0\b/, 'nunca un cero en su lugar');
  assert.match(codigo, /setPendiente\(quedo\.por === 'INCIERTO' \? d : null\)/, 'si no se sabe si quedó, se reintenta la misma decisión');
  assert.match(codigo, /length > TOPE_DEL_NOMBRE\) problemas\.nombre = COPY\.nombreLargo;/);
  assert.match(sinComentarios(leer('app/nuevo/piezas/campo.tsx')), /Sobran /, 'nunca «Quedan -80 letras»');
});

test('al traer uno, el de antes no queda para importar si la consulta de otro falla, ni uno vencido cuando se cierra su aviso', () => {
  for (const [ruta, contesta] of [
    ['alimentos/barras.tsx', 'contesto'],
    ['ejercicios/wger.tsx', 'r'],
  ]) {
    const codigo = sinComentarios(leer(`app/nuevo/${ruta}`));
    assert.match(codigo, new RegExp(`soltar\\(\\);\\s*if \\('por' in ${contesta}\\) return setFalla\\(${contesta}\\);`), ruta);
    assert.match(codigo, /if \(cerrado\) soltar\(\);\s*setFalla\(null\);/, ruta);
    assert.match(codigo, /COPY\.nombreLargo/, `${ruta}: un nombre que no entra se dice antes de mandarlo`);
  }
  for (const ruta of ['alimentos', 'ejercicios']) assert.match(sinComentarios(leer(`app/nuevo/datos/${ruta}.ts`)), /esDeLaApi\(r, 'INVALID_REQUEST', /, `${ruta}: así contesta BE un nombre que no entra`);
});

test('si no se sabe si quedó, la pregunta al cerrar no dice que se pierde', () => {
  assert.match(sinComentarios(leer('app/nuevo/piezas/ventana.tsx')), /const dice = enDuda \? CON_DUDA : \(alPerderlo \?\? COPY_CUADRO_ENFOCADO\);/);
  for (const ruta of ['alimentos/cargar.tsx', 'alimentos/barras.tsx', 'ejercicios/crear.tsx', 'ejercicios/clasificacion.tsx', 'ejercicios/musculos.tsx', 'ejercicios/imagen.tsx', 'ejercicios/wger.tsx']) {
    const codigo = sinComentarios(leer(`app/nuevo/${ruta}`));
    assert.match(codigo, /\benDuda=\{/, ruta);
    // La duda no se va al cerrar el aviso: solo la cambia otra respuesta.
    assert.doesNotMatch(codigo, /setEnDuda\(true\)|alCerrar=\{[^}]*setEnDuda/, ruta);
  }
});

test('se corrige la versión que se abrió; una que llegó después se pisa recién cuando se dijo qué tiene', () => {
  const codigo = codigoDe('cargar.tsx');
  assert.match(codigo, /const \[propio, setPropio\] = useState\(ahora\)/);
  assert.deepEqual(codigo.match(/setPropio\([^)]*\);\s*return r;/g)?.length, 1);
  assert.match(codigo, /corregir\(propio, lo, abierto\)/, 'solo viaja lo que se tocó desde que se la abrió');
  assert.equal(codigo.match(/setPropio\(/g).length, 1);
  assert.match(sinComentarios(leer('app/nuevo/datos/alimentos.ts')), /expectedVersion: propio\.version/);
});
