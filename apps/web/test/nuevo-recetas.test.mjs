/**
 * Recetas, en la versión nueva: cómo se juntan, se eligen y se leen de la dirección (`app/nuevo/recetas/lectura.ts`), y lo que la
 * pantalla no puede perder.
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

const L = await import('../src/app/nuevo/recetas/lectura.ts');
const A = await import('../src/app/nuevo/alimentos/lectura.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const PANTALLA = readdirSync(new URL('../src/app/nuevo/recetas/', import.meta.url)).map((a) => ({ archivo: a, codigo: sinComentarios(leer(`app/nuevo/recetas/${a}`)) }));
const codigoDe = (archivo) => PANTALLA.find((p) => p.archivo === archivo).codigo;

// ─── Una muestra chica, con la forma que devuelve la API ──────────────────────────────────────

const POLLO = '11111111-1111-4111-8111-111111111111';
const ARROZ = '22222222-2222-4222-8222-222222222222';
const LENTEJAS = '33333333-3333-4333-8333-333333333333';
const REPOLLO = '44444444-4444-4444-8444-444444444444';
const MAIZ = '55555555-5555-4555-8555-555555555555';
const NOMBRES = { [POLLO]: 'Pollo, pechuga sin piel', [ARROZ]: 'Arroz blanco', [LENTEJAS]: 'Lentejas secas', [REPOLLO]: 'Repollo blanco', [MAIZ]: 'Maíz blanco en grano, seco' };
const dato = (v) => (v === null ? { value: null, missing: [{ key: '1', reason: 'SIN_DATO_DEL_NUTRIENTE' }] } : { value: String(v), missing: [] });
const cuenta = (kcal, p, c, g, f, porciones) => {
  const de = (por) => ({ energyKcal: dato(kcal * por), proteinG: dato(p * por), carbohydrateG: dato(c * por), fatG: dato(g * por), fiberG: dato(f === null ? null : f * por) });
  return { method: 'SUM_SOURCE_PER_100G_V1', perServing: de(1), total: de(porciones) };
};
let n = 0;
const receta = (name, origen, [kcal, p, c, g, f], llevan, mas = {}) => {
  n += 1;
  const servings = mas.servings ?? 2;
  return {
    recipeId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    version: 'v1',
    recipeVersionId: `90000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    versionNumber: 1,
    name,
    description: '',
    servings,
    ingredients: llevan.map((id, i) => ({ name: NOMBRES[id], order: i + 1, quantity: { unit: 'g', value: 100 * (i + 1) }, catalogItemId: id, preparationState: 'RAW', catalogItemVersionId: id })),
    steps: ['Cocinar.'],
    calculation: cuenta(kcal, p, c, g, f, servings),
    image: null,
    createdAt: '2026-12-13T21:29:35.034Z',
    updatedAt: mas.updatedAt ?? '2026-12-13T21:29:35.034Z',
    origin: origen === 'BE' ? 'BE_RECIPE_BOOK' : 'OWN',
    copiedFrom: null,
    proposal: null,
    mealTypes: mas.mealTypes ?? ['LUNCH_OR_DINNER'],
    usedInPlans: mas.usedInPlans ?? 0,
  };
};
const DE_BE = [
  receta('Pollo con arroz', 'BE', [520, 42, 55, 12, 2], [POLLO, ARROZ]),
  receta('Guiso de lentejas', 'BE', [430, 24, 60, 9, 14], [LENTEJAS, ARROZ]),
  receta('Ensalada de repollo', 'BE', [180, 4, 18, 10, 5], [REPOLLO], { mealTypes: [] }),
  receta('Locro', 'BE', [515, 31, 56, 20, null], [MAIZ]),
];
const TUYAS = [receta('Pollo al horno', 'TUYA', [380, 45, 6, 18, 1], [POLLO], { usedInPlans: 3, updatedAt: '2026-12-20T10:00:00.000Z', mealTypes: ['LUNCH_OR_DINNER', 'SNACK'] })];
const todas = L.juntar(DE_BE, TUYAS);
const nombres = (lista) => lista.map((r) => r.name);
const laDe = (nombre) => todas.find((r) => r.name === nombre);

// ─── La lectura ───────────────────────────────────────────────────────────────────────────────

test('se juntan las del Recetario y las tuyas, y cada una dice de quién es', () => {
  assert.equal(todas.length, 5);
  assert.deepEqual(todas.filter((r) => r.de === 'TUYA').map((r) => r.name), ['Pollo al horno']);
  assert.equal(laDe('Pollo con arroz').porcion.kcal, 520);
  assert.ok(laDe('Pollo con arroz').lleva.has(POLLO));
});

test('lo que no se pudo calcular queda sin dato, nunca en cero', () => {
  const locro = laDe('Locro');
  assert.equal(locro.porcion.fibra, null);
  assert.equal(locro.porcion.kcal, 515);
  const faltan = L.faltantesDe(locro.receta.calculation, locro.receta.ingredients);
  assert.equal(faltan.length, 1);
  assert.match(faltan[0].que, /Maíz blanco/);
  assert.deepEqual(faltan[0].afecta, ['fibra']);
  // Con una zona de fibra, la que no tiene el dato no entra: no se sabe si está ahí.
  assert.ok(!nombres(L.conSusValores(todas, { fibra: { desde: 0, hasta: 100 } })).includes('Locro'));
});

test('el aro del plato reparte las calorías entre los tres macros', () => {
  const reparto = L.repartoDeKcal(laDe('Pollo con arroz').porcion);
  assert.deepEqual(reparto.map((p) => p.clave), ['proteinas', 'carbohidratos', 'grasas']);
  assert.ok(Math.abs(reparto.reduce((s, p) => s + p.parte, 0) - 100) < 0.01);
  assert.deepEqual(L.repartoDeKcal({ kcal: null, proteinas: null, carbohidratos: null, grasas: null, fibra: null }), []);
});

test('ningún eje queda sin ancho: con una sola receta, con todas iguales o sin ninguna', () => {
  for (const nutriente of A.NUTRIENTES) {
    for (const valores of [[], [null], [0], [500], [500, 500, 500], [3], [300, 99999]]) {
      const eje = L.ejeDe(nutriente, valores);
      assert.ok(eje.tope > eje.desde, `${nutriente} con ${JSON.stringify(valores)}: ${JSON.stringify(eje)}`);
      assert.ok(Number.isFinite(eje.tope) && Number.isFinite(eje.desde));
      assert.ok(eje.guias.every((g) => g >= eje.desde && g <= eje.tope));
    }
  }
  assert.ok(L.ejeDe('kcal', [300, 520]).desde > 0, 'las calorías empiezan donde empiezan las recetas');
  assert.equal(L.ejeDe('proteinas', [20, 45]).desde, 0);
});

test('por ingrediente: llevan todo lo que se pide y nada de lo que se saca', () => {
  const conPollo = L.conIngrediente(L.SIN_FILTROS, POLLO, 'con');
  assert.deepEqual(nombres(L.conEsosIngredientes(todas, conPollo)).sort(), ['Pollo al horno', 'Pollo con arroz']);
  const sinArroz = L.conIngrediente(conPollo, ARROZ, 'sin');
  assert.deepEqual(nombres(L.conEsosIngredientes(todas, sinArroz)), ['Pollo al horno']);
  // Uno no puede ir de las dos maneras: la última vale.
  const alReves = L.conIngrediente(sinArroz, POLLO, 'sin');
  assert.deepEqual([alReves.con, alReves.sin.slice().sort()], [[], [POLLO, ARROZ].sort()]);
  assert.equal(L.comoVa(L.conIngrediente(alReves, POLLO, null), POLLO), null);
  assert.ok(L.hayFiltros(conPollo));
});

test('los ingredientes para elegir son los que lleva alguna, con en cuántas; «pollo» no trae primero al repollo', () => {
  const ingredientes = L.ingredientesDe(todas);
  assert.equal(ingredientes.length, 5);
  assert.equal(ingredientes.find((i) => i.catalogItemId === POLLO).enCuantas, 2);
  const conPollo = L.ingredientesCon(ingredientes, 'pollo').map((i) => i.catalogItemId);
  assert.deepEqual(conPollo, [POLLO, REPOLLO]);
});

test('se busca por nombre y, si ninguna se llama así, por lo que llevan', () => {
  const porNombre = L.encontrar(todas, 'pollo');
  assert.equal(porNombre.porLoQueLlevan, false);
  // «Repollo» también lo dice, adentro de otra palabra: queda, y va después de las que lo dicen entero.
  assert.deepEqual(nombres(L.ordenar(porNombre.encontrados, L.SIN_FILTROS, new Set(), 'pollo')), ['Pollo al horno', 'Pollo con arroz', 'Ensalada de repollo']);
  const porIngrediente = L.encontrar(todas, 'maíz');
  assert.deepEqual(nombres(porIngrediente.encontrados), ['Locro']);
  assert.equal(porIngrediente.porLoQueLlevan, true);
  assert.equal(L.encontrar(todas, '').encontrados.length, 5);
});

test('para qué comida: con más de una quedan las de cualquiera, y la que no dice tiene su lugar', () => {
  const porComida = L.cuantasPorComida(todas);
  assert.equal(porComida.get('LUNCH_OR_DINNER'), 4);
  assert.equal(porComida.get('SNACK'), 1);
  const sinIndicar = L.COMIDAS.at(-1);
  assert.equal(porComida.get(sinIndicar), 1);
  assert.deepEqual(nombres(L.deSusComidas(todas, [sinIndicar, 'SNACK'])).sort(), ['Ensalada de repollo', 'Pollo al horno']);
  assert.equal(L.deSusComidas(todas, []).length, 5);
});

test('un atajo marca su zona de un toque y otro toque la suelta', () => {
  const [livianas] = L.ATAJOS;
  const puesto = L.alternarAtajo(L.SIN_FILTROS, livianas);
  assert.ok(L.estaPuesto(puesto, livianas));
  assert.deepEqual(nombres(L.conSusValores(todas, puesto.rangos)), ['Pollo al horno']);
  assert.deepEqual(L.alternarAtajo(puesto, livianas).rangos, {});
  assert.ok(!L.estaPuesto(L.SIN_FILTROS, livianas));
});

test('de quién: todas, favoritas, tuyas y las de BE', () => {
  const favoritas = new Set([L.claveDeFavorita(laDe('Locro').recipeId)]);
  const de = (cual) => nombres(todas.filter((r) => L.esDe(r, cual, favoritas)));
  assert.equal(de('todas').length, 5);
  assert.deepEqual(de('favoritas'), ['Locro']);
  assert.deepEqual(de('tuyas'), ['Pollo al horno']);
  assert.equal(de('be').length, 4);
});

test('los órdenes: por nombre van primero las favoritas; lo que no tiene el dato va al final', () => {
  const favoritas = new Set([L.claveDeFavorita(laDe('Pollo con arroz').recipeId)]);
  const por = (orden, ver = 'proteinas') => nombres(L.ordenar(todas, { orden, ver }, favoritas));
  assert.equal(por('nombre')[0], 'Pollo con arroz');
  assert.deepEqual(por('nombre').slice(1), ['Ensalada de repollo', 'Guiso de lentejas', 'Locro', 'Pollo al horno']);
  assert.equal(por('mas')[0], 'Pollo al horno');
  assert.equal(por('menos')[0], 'Ensalada de repollo');
  assert.equal(por('mas-kcal')[0], 'Pollo con arroz');
  assert.equal(por('menos-kcal')[0], 'Ensalada de repollo');
  assert.equal(por('uso')[0], 'Pollo al horno');
  assert.equal(por('recientes')[0], 'Pollo al horno');
  assert.equal(por('mas', 'fibra').at(-1), 'Locro');
  assert.equal(por('menos', 'fibra').at(-1), 'Locro');
});

test('las cantidades se ven para las porciones que se quieran, y la receta no cambia', () => {
  assert.equal(L.cantidadPara(250, 4, 1), 62.5);
  assert.equal(L.cantidadPara(250, 4, 4), 250);
  assert.equal(L.cantidadPara(250, 4, 6), 375);
  assert.match(L.enCantidad(62.5, 'g'), /^63\sg$/);
  assert.match(L.enCantidad(7.5, 'ml'), /^7,5\sml$/);
  assert.equal(L.enPorciones(1), '1 porción');
  assert.equal(L.enCuantosPlanes(0), 'En ningún plan tuyo');
});

test('lo elegido viaja en la dirección y vuelve igual; lo escrito en el buscador, no', () => {
  const f = { de: 'tuyas', comidas: ['LUNCH_OR_DINNER', 'SNACK'], ver: 'fibra', orden: 'uso', rangos: { kcal: { desde: null, hasta: 400 }, fibra: { desde: 2.5, hasta: 9 } }, con: [POLLO], sin: [ARROZ, MAIZ] };
  const href = L.hrefDeRecetas(f, laDe('Locro').recipeId);
  assert.ok(href.startsWith('/nuevo/recetas?'));
  const p = new URL(href, 'http://be.test').searchParams;
  assert.deepEqual(L.leerFiltros(p), f);
  assert.equal(p.get('receta'), laDe('Locro').recipeId);
  assert.equal(L.hrefDeRecetas(L.SIN_FILTROS), '/nuevo/recetas');
  assert.doesNotMatch(sinComentarios(leer('app/nuevo/recetas/lectura.ts')), /texto=|buscar=|q=/);
});

test('un enlace roto se ignora: queda lo de siempre', () => {
  const roto = L.leerFiltros(new URLSearchParams('de=nadie&comida=cena,brunch&ver=vitaminas&orden=azar&kcal=muchas&con=<b>,"x"&sin=../etc'));
  assert.deepEqual(roto, L.SIN_FILTROS);
});

test('no se eligen más de doce ingredientes por lado', () => {
  let f = L.SIN_FILTROS;
  for (let i = 0; i < 20; i += 1) f = L.conIngrediente(f, `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, '0')}`, 'con');
  assert.equal(f.con.length, 12);
});

test('los títulos dicen cuántas y por qué', () => {
  assert.equal(L.enRecetas(0), 'Ninguna receta');
  assert.equal(L.enRecetas(1), '1 receta');
  assert.match(L.tituloDeLaLista(3, L.SIN_FILTROS, 'pollo'), /^3 recetas.*pollo/);
});

// ─── Lo que la pantalla no puede perder ───────────────────────────────────────────────────────

test('Recetas está en la barra de la versión nueva y ya no manda a la anterior', () => {
  const secciones = sinComentarios(leer('app/nuevo/marco/secciones.ts'));
  assert.match(secciones, /\{ href: '\/nuevo\/recetas', texto: 'Recetas', icono: 'receta' \}/);
  assert.equal(L.RUTA_DE_RECETAS, '/nuevo/recetas');
});

test('toda receta se ve con su foto o con su plato: ninguna queda con un hueco', () => {
  assert.match(codigoDe('lista.tsx'), /<FotoOPlato receta=\{r\}/);
  assert.match(codigoDe('detalle.tsx'), /<FotoOPlato receta=\{r\}[^>]*variante="large"/);
  assert.match(codigoDe('plato.tsx'), /siFalta=\{plato\}/, 'si la foto no se puede traer, queda el plato');
});

test('donde hay calorías están los tres macros, y se puede mirar uno solo', () => {
  const lista = codigoDe('lista.tsx');
  assert.match(lista, /\{MACROS\.map\(macro\)\}/);
  assert.match(lista, /etiqueta="Qué se cruza con las calorías"/);
  assert.match(lista, /<CamposDeLaZona nutrientes=\{\['kcal', ver\]\}/, 'la zona también se escribe');
});

test('la receta abierta no pierde nada de la pantalla anterior', () => {
  const detalle = codigoDe('detalle.tsx');
  for (const que of ['ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN', 'image.authorship', 'receta.description', 'comoSePesa(', 'receta.steps', 'COPY_RECETAS.sinDato', 'COPY_RECETAS.metodo', 'receta.versionNumber', 'receta.usedInPlans', 'receta.copiedFrom', 'propuesta.reason', 'versions']) assert.ok(detalle.includes(que), que);
  assert.match(codigoDe('lectura.ts'), /ETIQUETA_DE_PREPARACION\[i\.preparationState\]/, 'crudo o cocido');
  assert.match(detalle, /r\.de === 'BE' \?[\s\S]*alCopiar[\s\S]*alHacer\('corregir'\)/, 'la de BE se copia; la tuya se edita');
  for (const que of ['copia', 'foto', 'sin-foto', 'proponer']) assert.ok(detalle.includes(`alHacer('${que}')`), que);
});

test('la lista no pierde ningún filtro de la pantalla anterior', () => {
  const lista = codigoDe('lista.tsx');
  for (const que of ['etiqueta="Buscar una receta"', 'etiqueta="De quién"', 'etiqueta="En qué orden"', '<PorIngrediente', 'SIN_TIPO_DE_COMIDA', "valor: 'uso'", "valor: 'recientes'", "valor: 'nombre'"]) assert.ok(lista.includes(que), que);
});
