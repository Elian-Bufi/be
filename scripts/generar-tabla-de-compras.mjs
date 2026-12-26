/**
 * Genera `apps/mobile/src/tabla-de-compras.ts`: cómo se compra cada alimento del catálogo base de BE.
 *
 *   node scripts/generar-tabla-de-compras.mjs            escribe el archivo
 *   node scripts/generar-tabla-de-compras.mjs --revisar  falla si el archivo no es el que sale del catálogo
 *
 * La app de la persona recibe de cada ingrediente del plan su nombre, su cantidad y si está pesado crudo o cocido, y nada
 * más. Con esta tabla sabe en qué parte del negocio está, cómo se lo pide y, si está pesado cocido, cuánto crudo es.
 *
 * **De cocido a crudo.** Al hervir entra agua y a la parrilla sale: el peso cambia, y casi todo lo demás queda. Por eso un
 * peso cocido se pasa a crudo con la proteína de los dos (carnes, aves, pescados, huevos y legumbres) o con su energía
 * (cereales y verduras), cada 100 g, de la misma tabla (USDA FoodData Central · SR Legacy). Es una cuenta aproximada para
 * comprar: no se usa para nada más. Cada pareja está escrita acá, no se adivina por el nombre.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = (r) => fileURLToPath(new URL(`../${r}`, import.meta.url));
const SALIDA = raiz('apps/mobile/src/tabla-de-compras.ts');
const leer = (r) => JSON.parse(readFileSync(raiz(`prisma/datos/catalogo-base/${r}`), 'utf8')).alimentos;
/** Los ocho de la demostración de octubre: la misma fuente, en otro archivo y con otros nombres de campo. */
const DE_OCTUBRE = Object.values(JSON.parse(readFileSync(raiz('docs/fuente_nutricion/BE_Nutricion_Demo_2026-10-05/datos/alimentos_usda_100g.json'), 'utf8')).foods).map((a) => ({
  fdcId: String(a.source.fdc_id ?? JSON.stringify(a.source).match(/\d{6}/)[0]),
  nombre: a.name_es,
  grupo: /Papa|Zanahoria|Brócoli/.test(a.name_es) ? 'Verduras y hortalizas' : /Arroz/.test(a.name_es) ? 'Cereales, harinas y panificados' : /Lentejas/.test(a.name_es) ? 'Legumbres y derivados' : /Aceite/.test(a.name_es) ? 'Aceites y grasas' : /Salmón/.test(a.name_es) ? 'Pescados y mariscos' : 'Aves',
  preparacion: a.preparation_state,
  composicion: { energyKcal: Number(a.nutrients_per_100g.energy_kcal), proteinG: Number(a.nutrients_per_100g.protein_g) },
}));
const ALIMENTOS = [...leer('alimentos.json'), ...leer('alimentos-del-recetario.json'), ...DE_OCTUBRE];
const DE = new Map(ALIMENTOS.map((a) => [a.fdcId, a]));

/** Cocido → crudo del que sale. Lo cocido que no está acá se compra como dice el plan. */
const CRUDO_DE = {
  169967: 170379, 170394: 170393, 170438: 170026, 171477: 171077, 175168: 175167,
  173905: 173904, 168878: 168877, 168880: 168877, 169704: 169703, 169737: 169736, 168910: 169736, 169732: 169731, 168917: 168874, 170287: 170688,
  172421: 172420, 173757: 173756, 173735: 173734, 175203: 175202, 175194: 173744, 174271: 174270, 172429: null, 170378: 170377,
  170401: 169991, 168463: 168462, 170397: 169986, 169296: 169295, 168449: 168448, 169292: 169291, 169146: 169145, 169141: 169961, 169999: 169998, 170093: 170026, 170440: 170026, 168483: 168482, 168484: 168482,
  170641: 171767, 171813: 173116, 172142: 172143, 168634: 174055, 170633: 173998, 168649: 171757, 168733: 169563, 174028: 171790, 171799: 174036, 171797: 174036, 168627: 169451, 174769: 170599, 170598: 170196, 173822: 175269,
  174314: 174313, 172495: 172493, 175304: 175303, 168250: 168249, 168240: 167829, 167854: 167853,
  171534: 171077, 171478: 171077, 171075: 171474, 173625: 172385, 173630: 172390, 171450: 171447, 174491: 171060, 171496: 171098,
  175161: 173713, 171982: 174223, 174217: 174216, 174249: 174218, 171971: 174210,
  173424: 171287, 173423: 171287, 172187: 171287, 172186: 171287, 172185: 171287,
};
/** Un jugo exprimido sale de cerca del doble de fruta: una naranja mediana entera (180 g) rinde 86 g (la misma fuente). */
const JUGO = { 169098: 2.1, 167747: 2.1 };
/**
 * Los nombres cortos de la primera demostración («Arroz blanco», «Papa»). El nombre no dice si está cocido: lo dice el plan,
 * y solo entonces se pasa a crudo, con la cuenta del alimento del catálogo que se nombra al lado.
 */
const CORTOS = [
  ['Arroz blanco', 'ALMACEN', 'Arroz blanco', 168878], ['Arroz integral', 'ALMACEN', 'Arroz integral', 169704], ['Fideos secos', 'ALMACEN', 'Fideos secos', 169737],
  ['Papa', 'VERDULERIA', 'Papas', 170440], ['Batata', 'VERDULERIA', 'Batatas', 168484], ['Avena arrollada', 'ALMACEN', 'Avena arrollada', 173905], ['Pan integral', 'ALMACEN', 'Pan integral'], ['Pan francés', 'ALMACEN', 'Pan francés'],
  ['Pechuga de pollo', 'CARNICERIA', 'Pechuga de pollo sin piel', 171534], ['Carne vacuna magra', 'CARNICERIA', 'Carne vacuna magra', 168649], ['Merluza', 'PESCADERIA', 'Merluza', 175161], ['Huevo', 'LACTEOS', 'Huevos', 173424],
  ['Lentejas', 'ALMACEN', 'Lentejas', 172421], ['Garbanzos', 'ALMACEN', 'Garbanzos', 173757], ['Tofu', 'LACTEOS', 'Tofu'], ['Leche descremada', 'LACTEOS', 'Leche descremada'], ['Yogur natural', 'LACTEOS', 'Yogur natural'], ['Queso fresco', 'LACTEOS', 'Queso fresco'], ['Ricota', 'LACTEOS', 'Ricota'],
  ['Manzana', 'VERDULERIA', 'Manzanas'], ['Banana', 'VERDULERIA', 'Bananas'], ['Naranja', 'VERDULERIA', 'Naranjas'], ['Frutillas', 'VERDULERIA', 'Frutillas'], ['Lechuga', 'VERDULERIA', 'Lechuga'], ['Tomate', 'VERDULERIA', 'Tomates'], ['Zanahoria', 'VERDULERIA', 'Zanahorias', 170394], ['Zapallo', 'VERDULERIA', 'Zapallo', 168449], ['Brócoli', 'VERDULERIA', 'Brócoli', 169967], ['Espinaca', 'VERDULERIA', 'Espinaca', 168463], ['Cebolla', 'VERDULERIA', 'Cebollas'], ['Palta', 'VERDULERIA', 'Paltas'],
  ['Nueces', 'ALMACEN', 'Nueces'], ['Almendras', 'ALMACEN', 'Almendras'], ['Mantequilla de maní', 'ALMACEN', 'Pasta de maní'], ['Miel', 'EN_CASA', 'Miel'],
  ['Café sin azúcar', 'EN_CASA', 'Café'], ['Té sin azúcar', 'EN_CASA', 'Té'], ['Agua', 'NADA', 'Agua'], ['Jugo de naranja exprimido', 'VERDULERIA', 'Naranjas para jugo', 169098],
];
const COCIDO = /hervid|cocid|horno(?!ear)|parrilla|grill|plancha|brasead|sart[ée]n|dorad|\bfrit|revuelt|poché|omelette/i;

const LUGAR = {
  'Verduras y hortalizas': 'VERDULERIA', Frutas: 'VERDULERIA',
  'Carnes vacunas': 'CARNICERIA', 'Otras carnes': 'CARNICERIA', 'Cerdo y fiambres': 'CARNICERIA', Aves: 'CARNICERIA', 'Pescados y mariscos': 'PESCADERIA',
  Huevos: 'LACTEOS', 'Leches, yogures y postres': 'LACTEOS', Quesos: 'LACTEOS',
  'Aceites y grasas': 'EN_CASA', 'Condimentos, especias y otros': 'EN_CASA', 'Azúcares y dulces': 'EN_CASA',
};
const FIAMBRES = new Set(['168277', '173864', '174573', '174603', '172968', '171624']);
const ENVASADO = /en lata|envasad|salmuera|vinagre|en polvo|deshidratad|^secas?|^secos?|sin cocinar|exprimido/i;
/** Lo que no sigue la regla de su grupo. */
const EXCEPCIONES = {
  173410: ['LACTEOS', 'Manteca'], 173430: ['LACTEOS', 'Manteca'], 172346: ['LACTEOS', 'Margarina'],
  169098: ['VERDULERIA', 'Naranjas para jugo'], 167747: ['VERDULERIA', 'Limones para jugo'], 170416: ['VERDULERIA', 'Perejil'], 172232: ['VERDULERIA', 'Albahaca'],
  169596: ['EN_CASA', 'Gelatina para preparar'], 173647: ['NADA', 'Agua'], 171890: ['EN_CASA', 'Café'], 171891: ['EN_CASA', 'Café'], 173227: ['EN_CASA', 'Té negro'], 171917: ['EN_CASA', 'Té verde'],
  168555: ['VERDULERIA', 'Papas'], 170017: ['ALMACEN', 'Arvejas congeladas'], 170118: ['ALMACEN', 'Papas fritas congeladas'],
  169957: ['VERDULERIA', 'Brotes de soja'], 169282: ['VERDULERIA', 'Edamame'], 170377: ['VERDULERIA', 'Habas frescas'], 172475: ['LACTEOS', 'Tofu'], 172476: ['LACTEOS', 'Tofu blando'], 174289: ['LACTEOS', 'Hummus'],
  171287: ['LACTEOS', 'Huevos'], 172183: ['LACTEOS', 'Claras de huevo'], 172184: ['LACTEOS', 'Yemas de huevo'], 172191: ['LACTEOS', 'Huevos de codorniz'],
  168877: ['ALMACEN', 'Arroz blanco'], 169703: ['ALMACEN', 'Arroz integral'], 169736: ['ALMACEN', 'Fideos secos'], 169731: ['ALMACEN', 'Fideos al huevo'], 168867: ['ALMACEN', 'Polenta'], 173904: ['ALMACEN', 'Avena arrollada'],
  168936: ['ALMACEN', 'Harina 000'], 168895: ['ALMACEN', 'Harina leudante'], 168893: ['ALMACEN', 'Harina integral'], 172675: ['ALMACEN', 'Pan francés'], 174924: ['ALMACEN', 'Pan lactal'], 172688: ['ALMACEN', 'Pan integral de molde'], 174928: ['ALMACEN', 'Pan rallado'], 175037: ['ALMACEN', 'Tortillas de trigo'], 175036: ['ALMACEN', 'Tortillas de maíz'], 175024: ['ALMACEN', 'Masa para tarta'],
  170051: ['ALMACEN', 'Tomate en lata'], 170460: ['ALMACEN', 'Puré de tomate'], 170459: ['ALMACEN', 'Extracto de tomate'], 169214: ['ALMACEN', 'Choclo en lata'], 173800: ['ALMACEN', 'Garbanzos en lata'], 172429: ['ALMACEN', 'Arvejas secas partidas'],
  170457: ['VERDULERIA', 'Tomates'], 170393: ['VERDULERIA', 'Zanahorias'], 170000: ['VERDULERIA', 'Cebollas'], 170108: ['VERDULERIA', 'Morrones rojos'], 170427: ['VERDULERIA', 'Morrones verdes'], 169383: ['VERDULERIA', 'Morrones amarillos'], 169230: ['VERDULERIA', 'Ajo'], 170026: ['VERDULERIA', 'Papas'], 168482: ['VERDULERIA', 'Batatas'], 169228: ['VERDULERIA', 'Berenjenas'], 169291: ['VERDULERIA', 'Zucchini'], 169998: ['VERDULERIA', 'Choclo'], 168409: ['VERDULERIA', 'Pepinos'], 169145: ['VERDULERIA', 'Remolachas'],
  173944: ['VERDULERIA', 'Bananas'], 171688: ['VERDULERIA', 'Manzanas'], 171689: ['VERDULERIA', 'Manzanas'], 169097: ['VERDULERIA', 'Naranjas'], 169105: ['VERDULERIA', 'Mandarinas'], 169118: ['VERDULERIA', 'Peras'], 169928: ['VERDULERIA', 'Duraznos'], 168153: ['VERDULERIA', 'Kiwis'], 171705: ['VERDULERIA', 'Paltas'], 167746: ['VERDULERIA', 'Limones'],
  171265: ['LACTEOS', 'Leche entera'], 171267: ['LACTEOS', 'Leche parcialmente descremada'], 170872: ['LACTEOS', 'Leche parcialmente descremada'], 171269: ['LACTEOS', 'Leche descremada'], 170859: ['LACTEOS', 'Crema de leche'],
  170845: ['LACTEOS', 'Muzzarella'], 171244: ['LACTEOS', 'Muzzarella semidescremada'], 171247: ['LACTEOS', 'Parmesano rallado'], 170851: ['LACTEOS', 'Ricota'], 171248: ['LACTEOS', 'Ricota descremada'],
  173864: ['LACTEOS', 'Jamón cocido'], 171077: ['CARNICERIA', 'Pechuga de pollo sin piel'], 167902: ['CARNICERIA', 'Carne picada de cerdo'], 171505: ['CARNICERIA', 'Carne picada de pavo'],
  173709: ['ALMACEN', 'Atún al natural'], 173708: ['ALMACEN', 'Atún en aceite'], 174210: ['PESCADERIA', 'Langostinos o camarones'], 175167: ['PESCADERIA', 'Salmón'], 173717: ['PESCADERIA', 'Trucha'], 175159: ['PESCADERIA', 'Atún fresco'],
  174536: ['EN_CASA', 'Caldo de pollo'], 171538: ['EN_CASA', 'Caldo de carne'],
  168910: ['ALMACEN', 'Fideos integrales'], 174665: ['ALMACEN', 'Higos secos'], 172223: ['LACTEOS', 'Queso fresco'], 174915: ['ALMACEN', 'Pan árabe'], 170187: ['ALMACEN', 'Nueces'], 174603: ['LACTEOS', 'Salame'], 169677: ['ALMACEN', 'Papas fritas de paquete'],
  174852: ['ALMACEN', 'Gaseosa cola'], 173205: ['ALMACEN', 'Gaseosa lima-limón'], 168746: ['ALMACEN', 'Cerveza'], 169655: ['EN_CASA', 'Azúcar'], 171646: ['ALMACEN', 'Granola'], 172470: ['ALMACEN', 'Pasta de maní'],
  169949: ['VERDULERIA', 'Ciruelas'], 171697: ['VERDULERIA', 'Damascos'], 169276: ['VERDULERIA', 'Rabanitos'], 169246: ['VERDULERIA', 'Puerros'], 169205: ['VERDULERIA', 'Alcauciles'],
  173454: ['ALMACEN', 'Leche en polvo entera'], 170877: ['ALMACEN', 'Leche en polvo descremada'], 171275: ['ALMACEN', 'Leche condensada'], 170879: ['LACTEOS', 'Leche chocolatada'],
};

for (const id of [...Object.keys(EXCEPCIONES), ...Object.keys(CRUDO_DE), ...Object.keys(JUGO)]) if (!DE.has(id)) console.warn(`No está en el catálogo: ${id}`);

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** El nombre del catálogo, como se lo pide en un negocio: sin el estado ni la letra chica. */
const enElNegocio = (a) => {
  const magra = /Carne picada vacuna (\d+) % magra/.exec(a.nombre);
  if (magra) return `Carne picada vacuna ${magra[1]} % magra`;
  return mayuscula(
    a.nombre
      .replace(/\s*\(.*?\)/g, '')
      .replace(/,\s*(crud|sec|hervid|escurrid|asad|al horno|a la parrilla|brasead|magr|sin |con |de baja|enriquecid|natural|listo|dorad|de cultivo|peladas?|en su jugo|deshuesado|común).*$/i, '')
      .replace(/\s+(crud[oa]s?|frescos?|frescas?|secos?|secas?|hervid[oa]s?|cocid[oa]s?|feteado|de mesa|envasado|preparad[oa]|listo para consumir|comercial|sin fortificar)$/i, '')
      .trim(),
  );
};

function lugarYNombre(a) {
  const e = EXCEPCIONES[a.fdcId];
  if (e) return e;
  const nombre = enElNegocio(a);
  if (FIAMBRES.has(a.fdcId)) return ['LACTEOS', nombre];
  const lugar = LUGAR[a.grupo] ?? 'ALMACEN';
  return [lugar !== 'EN_CASA' && lugar !== 'LACTEOS' && lugar !== 'ALMACEN' && ENVASADO.test(a.preparacion) && !/crud/.test(a.preparacion) ? 'ALMACEN' : lugar, nombre];
}

/** Cuánto crudo hace falta para un gramo cocido. */
export function factorDe(cocido, crudo) {
  const porEnergia = /Cereales|Verduras/.test(cocido.grupo);
  const de = (x) => (porEnergia ? x.composicion.energyKcal : x.composicion.proteinG);
  return Math.round((de(cocido) / de(crudo)) * 100) / 100;
}

/** Los cocidos sin su crudo en el catálogo: en la lista van con el peso del plan, y se dice que es ya cocido. */
export const sinCrudo = [];
export function tabla() {
  const filas = [];
  sinCrudo.length = 0;
  for (const a of ALIMENTOS) {
    const id = CRUDO_DE[a.fdcId];
    const crudo = id ? DE.get(String(id)) : null;
    if (id && !crudo) throw new Error(`No está el crudo de ${a.nombre}`);
    const [lugar, nombre] = lugarYNombre(EXCEPCIONES[a.fdcId] ? a : (crudo ?? a));
    const factor = crudo ? factorDe(a, crudo) : (JUGO[a.fdcId] ?? null);
    if (factor !== null && !(factor > 0.15 && factor < 2.2)) throw new Error(`${a.nombre}: ${factor}`);
    if (COCIDO.test(a.preparacion) && !(a.fdcId in CRUDO_DE)) sinCrudo.push(a.nombre);
    if (filas.some((f) => f[0] === a.nombre)) continue;
    filas.push([a.nombre, lugar, nombre, factor, false]);
  }
  for (const [nombre, lugar, compra, id] of CORTOS) {
    if (filas.some((f) => f[0] === nombre)) continue;
    const cocido = id ? DE.get(String(id)) : null;
    const factor = !cocido ? null : (JUGO[id] ?? factorDe(cocido, DE.get(String(CRUDO_DE[id]))));
    filas.push([nombre, lugar, compra, factor, factor !== null && !JUGO[id]]);
  }
  return filas;
}

const LETRA = { VERDULERIA: 'V', CARNICERIA: 'C', PESCADERIA: 'P', LACTEOS: 'L', ALMACEN: 'A', EN_CASA: 'E', NADA: 'N' };
const texto = (t) => `'${t.replace(/'/g, "\\'")}'`;
function archivo() {
  const filas = tabla().map(([nombre, lugar, compra, factor, siDiceCocido]) => `  ${texto(nombre)}: [${[texto(LETRA[lugar]), texto(compra), ...(factor === null ? [] : [factor]), ...(siDiceCocido ? [true] : [])].join(', ')}],`);
  return `/**
 * Cómo se compra cada alimento del catálogo base de BE. **No se edita a mano:** la escribe
 * \`scripts/generar-tabla-de-compras.mjs\`, que dice de dónde sale cada dato, y una prueba mira que siga igual.
 *
 * Por el nombre que trae el plan: dónde está (V verdulería, C carnicería, P pescadería, L lácteos, huevos y fiambres,
 * A almacén, E lo que suele haber en casa, N no se compra), cómo se lo pide y, si el plan lo pesa cocido o exprimido,
 * cuántos gramos crudos hacen falta para uno. Con \`true\`, el nombre no dice que esté cocido: vale solo si lo dice el plan.
 */
export type LugarDeCompra = ${Object.values(LETRA).map(texto).join(' | ')};
export type ComoSeCompra = readonly [lugar: LugarDeCompra, nombre: string, crudoPorCocido?: number, siElPlanDiceCocido?: true];

export const TABLA_DE_COMPRAS: Readonly<Record<string, ComoSeCompra>> = {
${filas.join('\n')}
};
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const nuevo = archivo();
  if (process.argv.includes('--revisar')) {
    if (readFileSync(SALIDA, 'utf8').replace(/\r\n/g, '\n') !== nuevo) {
      console.error('La tabla de compras no es la que sale del catálogo: corré `node scripts/generar-tabla-de-compras.mjs`.');
      process.exit(1);
    }
  } else {
    writeFileSync(SALIDA, nuevo);
    console.log(`Escrito ${SALIDA} (${ALIMENTOS.length} alimentos). Cocidos sin su crudo: ${sinCrudo.join(' · ')}`);
  }
}
