/**
 * Con qué se puede cambiar un alimento, sin React (`test/nuevo-alimentos.test.mjs`).
 *
 * - **Por uno que ocupe el mismo lugar en la comida.** Lo que se va a cocinar, por algo que también está crudo; una fruta, por otra y
 *   no por su jugo; un queso, por otro y no por leche en polvo; lo dulce, por algo dulce. Lo dicen su grupo y su nombre, que es lo
 *   único que hay.
 * - **Que se le parezca.** Un reparto parecido de sus calorías, y que haga falta una cantidad parecida: 100 g de garbanzos por 265 de
 *   habas dan las mismas calorías, y no es un cambio que alguien pueda hacer.
 * - **Si no hay ninguno, no se ofrece otra cosa:** la pantalla lo dice.
 *
 * Los topes y las excepciones salen de mirar, uno por uno, lo que se ofrece para los 445 del catálogo.
 */
import { claveDeNombreParecido, normalizarTexto, type Composicion, type GrupoDeAlimento } from '@be/domain';
import { MACROS, NUTRIENTE, palabrasDe, type Alimento } from './lectura';

export interface Reemplazo {
  readonly alimento: Alimento;
  /** Cuánto de este da las mismas calorías que 100 del otro, cada uno en su unidad. */
  readonly por100: number;
}
const CUANTOS = 5;

type PorSuNombre = Pick<Alimento, 'name' | 'grupo' | 'composition'>;
const dice = (a: Pick<Alimento, 'name'>, que: RegExp): boolean => que.test(normalizarTexto(a.name));

// ─── Qué lugar ocupa en una comida ────────────────────────────────────────────────────────────

/** Una harina, un almidón, un salvado: no se comen solos, y crudos es como están siempre. */
const DE_COCINAR_CON = 'de cocinar con';
/** Los que no van con todo su grupo, y con quién van. Vale el primero que coincide; con `null`, no se cambian por nada. */
const APARTE: Readonly<Partial<Record<GrupoDeAlimento, readonly (readonly [RegExp, string | null])[]>>> = {
  // En estos hay de todo: «jugo» y «cerveza», «orégano» y «kétchup».
  DRINKS: [[/^/, null]],
  OTHER: [[/^/, null]],
  VEGETABLES: [
    // De condimentar, o para la salsa: nadie cambia una papa por un diente de ajo.
    [/^(aji picante|ajo|albahaca|ciboulette|cilantro|(extracto|pure) de tomate|jengibre|perejil)\b/, null],
    // Como en las guías alimentarias argentinas (mensaje 8): estas van con los cereales y con las legumbres, no con las hojas.
    [/^(papas?|batatas?|choclos?|mandiocas?|pure de (papas?|batatas?))\b/, 'GRAINS'],
    [/^arvejas?\b/, 'LEGUMES'],
  ],
  FRUITS: [
    [/^(jugo de )?limon(es)?\b/, null],
    [/^(jugo|licuado)\b/, 'jugos'],
  ],
  // Una harina se cambia por otra, no por arroz. La de maíz es la polenta, que es un plato.
  GRAINS: [[/^(almidon|fecula|harina(?! de maiz)|masa|pan rallado|salvado)\b/, DE_COCINAR_CON]],
  LEGUMES: [[/^bebida\b/, 'bebidas']],
  DAIRY: [
    [/\ben polvo\b/, 'en polvo'],
    [/^crema\b/, 'cremas'],
    [/^(leche(?! condensada)|yogur)\b/, 'leches'],
    [/^(queso|ricota)\b/, 'quesos'],
  ],
};

/** Con menos calorías que estas cada 100, la cuenta de cuánto hace falta no dice nada. */
const KCAL_MINIMAS = 5;

/** Lo que se cocina antes de comer. */
const SE_COCINAN: ReadonlySet<GrupoDeAlimento> = new Set(['MEAT', 'FISH', 'EGGS', 'GRAINS', 'LEGUMES']);
/** Y de las verduras, estas. A las demás, y a las frutas, crudas es como se las come. */
const VERDURA_QUE_SE_COCINA = /^(alcaucil(es)?|arvejas?|batatas?|berenjenas?|chauchas?|choclos?|esparragos?|mandiocas?|papas?|puerros?|repollitos?|zapallos?)\b/;
const CRUDO = /\bcrud[oa]s?\b/;
const SECO = /\bsec[oa]s?\b/;
const YA_COCIDO = /\b(hervid|cocid|asad|tostad|frit)[oa]s?\b/;
/** Unos fideos, unas lentejas o un bacalao secos pasan las 280 kcal: con menos que esto, los valores son de cocidos. */
const KCAL_DE_LO_SECO = 200;

/** Lo dice el nombre: un arroz cocido no se cambia por uno crudo. */
export function estaSinCocinar(a: PorSuNombre): boolean {
  const seCocina = a.grupo !== null && (SE_COCINAN.has(a.grupo) || (a.grupo === 'VEGETABLES' && dice(a, VERDURA_QUE_SE_COCINA)));
  return seCocina && !dice(a, YA_COCIDO) && (dice(a, CRUDO) || (dice(a, SECO) && a.composition.energyKcal >= KCAL_DE_LO_SECO));
}
/** «Fideos secos», con 158 kcal: dice que se pesa seco y trae los valores de cocido. No se ofrece, porque se serviría más del doble. */
const seContradice = (a: PorSuNombre): boolean => a.grupo !== null && SE_COCINAN.has(a.grupo) && dice(a, SECO) && !dice(a, YA_COCIDO) && !estaSinCocinar(a);

/** Dos se cambian solo si ocupan el mismo. `null`: no se cambia por nada. */
function lugarDe(a: PorSuNombre): string | null {
  if (a.grupo === null || a.composition.energyKcal < KCAL_MINIMAS) return null;
  const aparte = APARTE[a.grupo]?.find(([como]) => dice(a, como));
  const con = aparte ? aparte[1] : a.grupo;
  return con === null || con === DE_COCINAR_CON ? con : `${con}, ${estaSinCocinar(a) ? 'sin cocinar' : 'para comer'}`;
}
/** Si tiene sentido buscarle con qué cambiarlo, aunque después no aparezca ninguno. */
export const seCambia = (a: PorSuNombre): boolean => lugarDe(a) !== null;

/** Lo dulce que está en el mismo grupo que el pan, la leche o la fruta fresca. «Sin azúcar» no cuenta. */
const DULCE = /^(alfajor|arroz con leche|barrita|bizcochuelo|brownie|budin|croissant|dulce|factura|flan|gallet(as|itas) (de chocolate|de manteca|dulces)|gelatina|granola|helado|leche condensada|medialuna|muffin|postre|torta)|\b(azucarad[oa]s?|chocolatad[oa]s?|en almibar|con (azucar|cacao|chocolate|dulce|frutas?|miel))\b/;
const esDulce = (a: PorSuNombre): boolean => a.grupo !== 'SWEETS' && dice(a, DULCE);

/** «Duraznos en almíbar» y «Durazno crudo» son de la misma: la dice la primera palabra. */
const claseDe = (a: Pick<Alimento, 'name'>): string => claveDeNombreParecido(a.name).split(' ')[0] ?? '';

// ─── Cuánto se parece ─────────────────────────────────────────────────────────────────────────

interface Margen {
  /** Cuánto puede cambiar de qué macronutriente salen sus calorías. */
  readonly lejos: number;
  /** Cuántas veces más puede hacer falta de uno que del otro. */
  readonly veces: number;
}
/** Más lejos que esto, un tercio de las calorías cambió de macronutriente. */
const PARECIDOS: Margen = { lejos: 0.3, veces: 2.3 };
/** Si no hay ninguno tan parecido, vale uno de su misma clase: una mayonesa liviana, por una común. */
const DE_SU_CLASE: Margen = { lejos: 0.5, veces: 3 };
/** Cuánto pesa que uno sea más concentrado que el otro: va después de los que piden una cantidad parecida. */
const PESO_DE_LA_CONCENTRACION = 0.12;
/** Más cerca que esto, y con el mismo nombre, son el mismo: «Banana» y «Banana cruda». */
const CASI_IGUAL = 0.06;
/** Entre dos casi iguales, primero el que dice de qué fuente salen sus valores. */
const SIN_FUENTE = 0.01;

/** Qué parte de las calorías sale de cada macronutriente. */
function deDondeSalen(c: Composicion): readonly number[] | null {
  const kcal = MACROS.map((m) => (c[NUTRIENTE[m].campo] ?? 0) * (NUTRIENTE[m].kcalPorGramo ?? 0));
  const suma = kcal.reduce((s, x) => s + x, 0);
  return suma > 0 ? kcal.map((x) => x / suma) : null;
}
export function queTanLejos(a: Composicion, b: Composicion): number {
  const [x, y] = [deDondeSalen(a), deDondeSalen(b)];
  if (!x || !y) return Infinity;
  const reparto = Math.hypot(...x.map((v, i) => v - (y[i] ?? 0)));
  return reparto + PESO_DE_LA_CONCENTRACION * Math.abs(Math.log(a.energyKcal / b.energyKcal));
}

/** El mismo: se llama igual, o uno dice todo lo que dice el otro y traen casi lo mismo. */
function esElMismo(a: Alimento, b: Alimento): boolean {
  if (normalizarTexto(a.name) === normalizarTexto(b.name)) return true;
  const [x, y] = [palabrasDe(a), palabrasDe(b)];
  const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
  return corto.every((p) => largo.includes(p)) && queTanLejos(a.composition, b.composition) <= CASI_IGUAL;
}

// ─── Los que se ofrecen ───────────────────────────────────────────────────────────────────────

/**
 * Los que se pueden poner en su lugar, del más parecido al menos. Para que haya de dónde elegir, primero entra uno de cada clase
 * (un pan, unas galletitas, un arroz) y después el resto; con los aceites, al revés: otro aceite va antes que la manteca. Sin su
 * grupo no se sabe con qué compararlo.
 */
export function reemplazosDe(a: Alimento, todos: readonly Alimento[]): readonly Reemplazo[] {
  const lugar = lugarDe(a);
  if (lugar === null) return [];
  const [clase, dulce, kcal] = [claseDe(a), esDulce(a), a.composition.energyKcal];
  const posibles = todos
    // Lo dulce se cambia por algo dulce o por lo mismo sin endulzar; nunca al revés.
    .filter((b) => b.catalogItemId !== a.catalogItemId && b.available && lugarDe(b) === lugar && !seContradice(b) && (esDulce(b) === dulce || (dulce && claseDe(b) === clase)))
    .map((b) => ({ b, lejos: queTanLejos(a.composition, b.composition) + (b.delCatalogo?.originLevel === 'VERIFIED' ? 0 : SIN_FUENTE), veces: Math.max(kcal / b.composition.energyKcal, b.composition.energyKcal / kcal) }))
    .sort((x, y) => x.lejos - y.lejos);
  const dentroDe = ({ lejos, veces }: Margen, entre: typeof posibles): readonly Alimento[] => {
    const sirven: Alimento[] = [];
    for (const { b } of entre.filter((x) => x.lejos <= lejos && x.veces <= veces)) if (![a, ...sirven].some((otro) => esElMismo(otro, b))) sirven.push(b);
    return sirven;
  };
  const parecidos = dentroDe(PARECIDOS, posibles);
  const sirven = parecidos.length > 0 ? parecidos : dentroDe(DE_SU_CLASE, posibles.filter(({ b }) => claseDe(b) === clase));

  const clases = new Set([clase]);
  const [losDeOtra, losDeLaMisma] = [sirven.filter((b) => claseDe(b) !== clase), sirven.filter((b) => claseDe(b) === clase)];
  const unoDeCada = losDeOtra.filter((b) => !clases.has(claseDe(b)) && Boolean(clases.add(claseDe(b))));
  const elegidos = new Set([...new Set(a.grupo === 'FATS' ? [...losDeLaMisma, ...unoDeCada] : [...unoDeCada, ...sirven])].slice(0, CUANTOS));
  return sirven.filter((b) => elegidos.has(b)).map((alimento) => ({ alimento, por100: (100 * kcal) / alimento.composition.energyKcal }));
}

/** Una cantidad para servir: de a 5 g desde los 20, que es lo que se puede pesar en una cocina. */
export const paraServir = (cantidad: number): number => (cantidad >= 20 ? Math.round(cantidad / 5) * 5 : Math.max(1, Math.round(cantidad)));
