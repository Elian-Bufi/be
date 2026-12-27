/**
 * DL-259 · Lo que la persona tiene que evitar, frente a los alimentos del plan.
 *
 * El formulario de inicio de Nutrición pregunta por las alergias (`nut_alergias`, `nut_alergias_cuales`) y por lo que hay que
 * evitar por una intolerancia o una condición (`nut_intolerancias`). Acá se compara eso con el **nombre** de cada alimento.
 * - **Avisa, nunca aprueba.** Sin aviso no quiere decir que se pueda comer: BE mira el nombre, no la etiqueta ni la receta
 *   del fabricante. Ningún texto dice «apto», «seguro» ni «sin riesgo», y ninguno bloquea: decide el profesional.
 * - **Dos grados.** «Tiene»: el nombre lo dice (Queso cheddar, leche). «Puede tener»: se suele hacer con eso, o la etiqueta lo
 *   tiene que decir (Pan lactal, leche). Ante la duda se avisa de más.
 * - **Lo que no se reconoce se dice.** Si lo escrito no es de ningún grupo, `sinGrupo` lo marca y quedan las palabras de la
 *   persona: no se da por leído.
 * Lógica pura, sin React ni base (`lo-que-la-persona-evita.test.ts`, con todo el catálogo verificado).
 */
import type { GrupoDeAlimento } from './alimentos-del-catalogo';
import type { FormularioEnElContexto, RespuestaEnElContexto } from './contratos-contexto-de-la-persona';
import { normalizarTexto } from './linea-de-tiempo';

export type GradoDelAviso = 'TIENE' | 'PUEDE_TENER';
export type MotivoParaEvitar = 'ALERGIA' | 'CONDICION';
export type FamiliaParaEvitar = 'GLUTEN' | 'LECHE' | 'LACTOSA' | 'HUEVO' | 'MANI' | 'FRUTOS_SECOS' | 'SOJA' | 'PESCADO' | 'MARISCOS' | 'SESAMO';

interface Familia {
  readonly nombre: string;
  /** Cómo la nombra quien responde. */
  readonly seEscribe: RegExp;
  /** Los grupos del catálogo que lo tienen siempre. */
  readonly grupos?: readonly GrupoDeAlimento[];
  readonly tiene: RegExp;
  readonly puede: RegExp;
  /** Lo que se le parece y no es: baja de «tiene» a «puede tener». */
  readonly salvo?: RegExp;
  /** Lo que se saca del nombre antes de mirar, porque engaña («nuez moscada», «leche de coco»). */
  readonly engana?: RegExp;
}

const LECHES_QUE_NO_SON = /\b(leche|bebida|crema|yogur|queso) de (coco|almendras?|soja|avena|arroz|mani|caju)\b|\bmanteca de (mani|cacao|almendras?|caju)\b/g;
const PANIFICADOS = /\bpan(es|ecillos?|cito)?\b|galletit|bizcoch|croissant|medialuna|factura|budin|\btortas?\b|\btartas?\b|empanada|pizza|muffin|waffle|panqueque|\bbrownie|alfajor|magdalena|vainillas/;
/** Lo dulce o con semillas de la panadería: donde el maní y los frutos secos son un ingrediente habitual. */
const PASTELERIA = /galletit|bizcoch|croissant|medialuna|factura|budin|\btortas?\b|muffin|\bbrownie|alfajor|magdalena|multicereal|pan dulce/;
const EMBUTIDOS = /salchich|mortadela|salame|(?<!bife de )\bchorizo|\bjamon|fiambre|pate\b|hamburguesa|medallon|albondiga|nuggets?|kanikama/;
const o = (...r: readonly RegExp[]): RegExp => new RegExp(r.map((x) => x.source).join('|'));

const FAMILIAS: Readonly<Record<FamiliaParaEvitar, Familia>> = {
  GLUTEN: {
    nombre: 'gluten (TACC)',
    seEscribe: /\btrigo|gluten|\btacc\b|celiac|celiaq|\bharinas?\b|\bavena|\bcebada|\bcenteno/,
    tiene: o(PANIFICADOS, /\btrigo|\bcenteno|\bcebada|\bmalta|\bavena|burgol|cuscus|couscous|semola|\bfideos|tallarin|raviol|sorrentin|\bnoquis?\b|lasana|\bmasa para|tortilla de harina|cerveza|\bsalvado|\bseitan|granola|rebozad|empanad|milanesa|\bfrit[oa]s? (rebozad|con harina)|calamar(es)? frito|rabas|multicereal|salsa de soja|\bharina leudante/),
    puede: o(EMBUTIDOS, /\bharina|almidon|polenta|tortilla de maiz|\barroz inflado|galletas? de arroz|pochoclo|quinoa|caldo|sopa|salsa|chocolat|cacao|helado|yogur con|postre|\bflan\b|dulce de leche|mostaza|ketchup|mayonesa|aderezo|hummus|papas? fritas|pure\b|polvo de hornear|levadura|caramelo|azucar impalpable|queso (crema|rallado|azul|parmesano rallado)|mermelada|pimenton|pimienta|comino|canela|condimento|especia|barrita|cereal|proteina en polvo|suplemento|bebida de|chocolatada|cafe instantaneo|margarina/),
    salvo: /de (arroz|maiz|garbanzos?|mandioca|almendras?|quinoa|trigo sarraceno)\b|sin (tacc|gluten)/,
  },
  LECHE: {
    nombre: 'leche',
    seEscribe: /\bleche|\blacte|caseina|\bqueso|yogur|\baplv\b|\bmanteca\b|proteina de vaca/,
    grupos: ['DAIRY'],
    tiene: /\bleche\b|chocolatada|\bquesos?\b|yogur|\bricota|\bmanteca\b|\bcrema (de leche|chantilly|pastelera)|muzzarella|mozzarella|parmesan|cheddar|\bwhey\b|suero (de leche|lacteo)|caseina|\bhelado|\bflan\b|salsa blanca|bechamel|kefir|casancrem/,
    puede: o(PANIFICADOS, EMBUTIDOS, /\bmasa para|margarina|\bpure de papa|chocolat|caramelo|granola|omelette|huevos? revuelto|milanesa|empanad|salsa(?! de soja)|sopa|barrita|proteina en polvo|raviol|sorrentin|\bnoquis?\b|lasana|postre|aderezo|\bcrema\b|gelatina/),
    engana: LECHES_QUE_NO_SON,
  },
  LACTOSA: {
    nombre: 'lactosa',
    seEscribe: /lactosa/,
    grupos: ['DAIRY'],
    tiene: /\bleche\b|chocolatada|\bquesos?\b|yogur|\bricota|\bcrema (de leche|chantilly|pastelera)|\bhelado|\bflan\b|salsa blanca|bechamel|kefir|\bwhey\b|suero (de leche|lacteo)/,
    puede: o(PANIFICADOS, EMBUTIDOS, /\bmanteca\b|margarina|\bpure de papa|chocolat|caramelo|granola|omelette|huevos? revuelto|salsa(?! de soja)|sopa|barrita|proteina en polvo|raviol|sorrentin|lasana|postre|\bcrema\b|gelatina/),
    salvo: /deslactosad|sin lactosa|reducid[ao] en lactosa/,
    engana: LECHES_QUE_NO_SON,
  },
  HUEVO: {
    nombre: 'huevo',
    seEscribe: /\bhuevo|\bclara de|\bclaras\b|\byema|albumina/,
    grupos: ['EGGS'],
    tiene: /\bhuevos?\b|\bclaras?\b|\byemas?\b|omelette|mayonesa|\bflan\b|merengue|bizcoch|tortilla (de papas?|espanola)|revuelto gramajo|panqueque/,
    puede: o(PANIFICADOS, EMBUTIDOS, /\bfideos|tallarin|raviol|sorrentin|\bnoquis?\b|lasana|\bmasa para|helado|rebozad|milanesa|calamar(es)? frito|rabas|pan rallado|granola|croqueta|aderezo|salsa(?! de soja)|crema pastelera/),
  },
  MANI: {
    nombre: 'maní',
    seEscribe: /\bmani(es)?\b|cacahu/,
    tiene: /\bmani(es)?\b|cacahu|mantecol/,
    puede: o(PASTELERIA, /granola|chocolat|barrita|helado|turron|praline|frutos secos|mix de|cereal|almendra|nue(z|ces)\b|avellana|castana|pistacho|\bcaju/),
    engana: /\bnuez moscada\b/g,
  },
  FRUTOS_SECOS: {
    nombre: 'frutos secos',
    seEscribe: /frutos? secos?|almendra|\bnue(z|ces)\b(?! moscada)|avellana|pistacho|castana|\bcaju|\bpecan|macadamia|\bpinones/,
    tiene: /frutos? secos?|almendra|\bnue(z|ces)\b|avellana|pistacho|castana|\bcaju|\bpecan|macadamia|\bpinones|praline|turron|mazapan|nutella/,
    puede: o(PASTELERIA, /\bmani\b|granola|chocolat|barrita|helado|\bpesto\b|mix de|cereal|mantecol/),
    engana: /\bnuez moscada\b/g,
  },
  SOJA: {
    nombre: 'soja',
    seEscribe: /\bsoja|\btofu|edamame/,
    tiene: /\bsoja\b|\btofu|edamame|\bmiso\b|tempeh/,
    puede: o(PANIFICADOS, EMBUTIDOS, /chocolat|margarina|mayonesa|caldo|sopa|helado|barrita|proteina en polvo|salsa|aderezo|granola/),
    salvo: /aceite de soja|brotes de soja/,
  },
  PESCADO: {
    nombre: 'pescado',
    seEscribe: /\bpescad|\batun|\bsalmon|merluza|anchoa|sardina|caballa|bacalao|trucha|tilapia/,
    tiene: /\bpescad|\batun|\bsalmon|merluza|anchoa|boqueron|sardina|caballa|bacalao|trucha|tilapia|lenguado|surimi|kanikama|\bcorvina|pejerrey|\babadejo|brotola|\bcazon|\bsushi/,
    puede: /salsa (inglesa|caesar|cesar)|paella|cazuela de mariscos|calamar(es)? frito|rabas|omega 3/,
  },
  MARISCOS: {
    nombre: 'mariscos',
    seEscribe: /\bmarisco|camaron|langost|crustace|molusco|almeja|mejillon|calamar|\bpulpo|cangrejo|\bostra|vieira|\brabas/,
    tiene: /\bmarisco|camaron|langost|almeja|mejillon|calamar|\bpulpo|\bcangrejo|\bostra|vieira|\brabas|berberecho/,
    puede: /surimi|kanikama|paella|\bsushi|cazuela de/,
    salvo: /imitacion|surimi|kanikama/,
  },
  SESAMO: {
    nombre: 'sésamo',
    seEscribe: /sesamo|ajonjoli|\btahin/,
    tiene: /sesamo|ajonjoli|\btahin|hummus|gomasio/,
    puede: o(PANIFICADOS, /granola|multicereal|falafel|barrita|semillas mixtas|mix de/),
  },
};
const CLAVES = Object.keys(FAMILIAS) as FamiliaParaEvitar[];

/** Una alergia o una condición que la persona declaró: lo que BE reconoce y sus palabras, que van siempre. */
export interface LoQueEvita {
  readonly motivo: MotivoParaEvitar;
  readonly familias: readonly FamiliaParaEvitar[];
  /** Lo que escribió, tal cual; `null` si eligió una opción de la lista. */
  readonly enSusPalabras: string | null;
  /** Las palabras con las que se busca lo que no es de ningún grupo («kiwi», «frutilla»). */
  readonly palabras: readonly string[];
  /** Nada de lo que escribió es de un grupo que BE reconozca: hay que leerlo y mirar el plan a mano. */
  readonly sinGrupo: boolean;
}

// Lo que no nombra un alimento: síntomas, partes del cuerpo, preparaciones y palabras sueltas.
const NO_NOMBRAN = new Set(
  `alergia alergico alergica alimento alimentos alimentario algo algun alguna ahora antes aparece aparecen aire asma bien boca brote brotes cada cara casi cierra cocida cocido cocidos comen comer como comi con cosa cosas creo cruda crudo crudas crudos cual cuando cuello cuerpo cualquier dan dar del desde despues diagnosticada dolor doctor donde edema ejemplo ella emergencia enteros entera entero epinefrina erupcion esta estan esto estomago falta fresca fresco frescas frescos fuerte fuertes garganta grave hace hago harina hasta hidrocortisona higado hincha hinchan hinchazon hospital igual inflama intolerancia jugo labio labios leve lengua los las libre luego mal manchas mano manos medico medica mediano mejor menos mis mucha mucho muchos muy nada nariz natural nauseas ninguna ningun nino ojos otra otras otro otros paleta panza para pasta pata pecho pero pica pican picazon piel poco polvo por porque propia puedo que queda rojas rojo roja ronchas salpullido sale salen salsa semilla semillas seca seco secas secos sin sobre solo son sus tambien tengo tipo toda todas todo todos trago una unas uno unos urticaria veces vez vomito vomitos agua aceite sal sola hoja hojas pan negro negra blanco blanca verde verdes amarillo amarilla colorado`.split(/\s+/),
);
const raiz = (p: string): string => (p.length > 4 && p.endsWith('es') && !/[aeiou]es$/.test(p) ? p.slice(0, -2) : p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p);
const enPalabras = (t: string, salvo: (p: string) => boolean = () => false): string[] => [
  ...new Set((normalizarTexto(t).match(/[a-zñ]{3,}/g) ?? []).filter((p) => !NO_NOMBRAN.has(p) && !salvo(p)).map(raiz)),
];

/** Lee un texto libre: qué grupos nombra y con qué otras palabras buscar. */
export function leerLoQueEvita(texto: string, motivo: MotivoParaEvitar): LoQueEvita {
  const t = normalizarTexto(texto).replace(/\bnuez moscada\b/g, 'moscada');
  const familias = CLAVES.filter((c) => FAMILIAS[c].seEscribe.test(t.replace(LECHES_QUE_NO_SON, (x) => x.replace(/^\S+ de /, ''))));
  const palabras = enPalabras(t, (p) => CLAVES.some((c) => FAMILIAS[c].seEscribe.test(p)));
  return { motivo, familias, enSusPalabras: texto.trim(), palabras, sinGrupo: familias.length === 0 };
}

/** Un formulario respondido, con lo justo: el del contexto del profesional o el propio de la persona, en su app. */
export type FormularioParaComparar = Pick<FormularioEnElContexto, 'scope' | 'answeredAt'> & {
  readonly sections: readonly { readonly answers: readonly Pick<RespuestaEnElContexto, 'fieldCode' | 'answer'>[] }[];
};
/** Los de Nutrición, del más nuevo al más viejo, cada uno con sus respuestas por pregunta. */
const porPregunta = (forms: readonly FormularioParaComparar[]) =>
  forms
    .filter((f) => f.scope === 'NUTRICION')
    .map((f) => ({ cuando: f.answeredAt, por: new Map(f.sections.flatMap((s) => s.answers).map((a) => [a.fieldCode, a.answer])) }))
    .sort((a, b) => b.cuando.localeCompare(a.cuando));

/** Cuál de las dos preguntas todavía no respondió: una sin responder no es un «no». */
export function loQueFaltaResponder(forms: readonly FormularioParaComparar[]): readonly MotivoParaEvitar[] {
  const respuestas = porPregunta(forms);
  return ([['nut_alergias', 'ALERGIA'], ['nut_intolerancias', 'CONDICION']] as const).flatMap(([codigo, motivo]) => (respuestas.some((f) => f.por.has(codigo)) ? [] : [motivo]));
}

/**
 * Lo que declaró, con la respuesta más nueva de cada una de las dos preguntas: pueden venir en pedidos distintos (DL-260). El
 * «¿Cuál?» sale siempre del mismo formulario que su «Sí». `null`: todavía no respondió ninguna.
 */
export function loQueEvitaSegunElFormulario(forms: readonly FormularioParaComparar[]): readonly LoQueEvita[] | null {
  const respuestas = porPregunta(forms);
  const conAlergias = respuestas.find((f) => f.por.has('nut_alergias'))?.por;
  const conIntolerancias = respuestas.find((f) => f.por.has('nut_intolerancias'))?.por;
  if (!conAlergias && !conIntolerancias) return null;
  const evita: LoQueEvita[] = [];
  const alergias = conAlergias?.get('nut_alergias');
  if (alergias?.type === 'BOOLEAN' && alergias.yes) {
    const cuales = conAlergias?.get('nut_alergias_cuales');
    evita.push(cuales?.type === 'TEXT' && cuales.text.trim() ? leerLoQueEvita(cuales.text, 'ALERGIA') : { motivo: 'ALERGIA', familias: [], enSusPalabras: null, palabras: [], sinGrupo: true });
  }
  const otras = conIntolerancias?.get('nut_intolerancias');
  if (otras?.type === 'MULTI_CHOICE') {
    const deLaLista = otras.options.flatMap((x): FamiliaParaEvitar[] => (x === 'celiaquia' ? ['GLUTEN'] : x === 'lactosa' ? ['LACTOSA'] : []));
    if (deLaLista.length > 0) evita.push({ motivo: 'CONDICION', familias: deLaLista, enSusPalabras: null, palabras: [], sinGrupo: false });
    if (otras.options.includes('otra')) evita.push(otras.otherText?.trim() ? leerLoQueEvita(otras.otherText, 'CONDICION') : { motivo: 'CONDICION', familias: [], enSusPalabras: null, palabras: [], sinGrupo: true });
  }
  return evita;
}

export interface AvisoDelAlimento {
  readonly grado: GradoDelAviso;
  readonly motivo: MotivoParaEvitar;
  /** «maní», «leche», o la palabra de la persona («kiwi»). */
  readonly que: string;
}

function gradoEn(f: Familia, nombre: string, grupo: GrupoDeAlimento | null): GradoDelAviso | null {
  const n = f.engana ? nombre.replace(f.engana, ' ') : nombre;
  const tiene = f.tiene.test(n) || (grupo !== null && f.grupos?.includes(grupo) === true && !/gelatina/.test(n) && n === nombre);
  if (tiene) return f.salvo?.test(n) ? 'PUEDE_TENER' : 'TIENE';
  return f.puede.test(n) ? 'PUEDE_TENER' : null;
}

/** Los avisos de un alimento, los que lo tienen primero; uno por cosa, con el motivo más serio. */
export function avisosDelAlimento(alimento: { readonly name: string; readonly group?: GrupoDeAlimento | null }, evita: readonly LoQueEvita[]): readonly AvisoDelAlimento[] {
  const nombre = normalizarTexto(alimento.name);
  const palabras = new Set(enPalabras(nombre));
  const avisos = new Map<string, AvisoDelAlimento>();
  for (const e of [...evita].sort((a, b) => a.motivo.localeCompare(b.motivo))) {
    for (const c of e.familias) {
      // Con alergia a la leche, la lactosa no agrega nada.
      if (c === 'LACTOSA' && avisos.has(FAMILIAS.LECHE.nombre)) continue;
      const grado = gradoEn(FAMILIAS[c], nombre, alimento.group ?? null);
      const que = FAMILIAS[c].nombre;
      if (grado && !avisos.has(que)) avisos.set(que, { grado, motivo: e.motivo, que });
    }
    for (const p of e.palabras) if (palabras.has(p) && !avisos.has(p)) avisos.set(p, { grado: 'TIENE', motivo: e.motivo, que: p });
  }
  return [...avisos.values()].sort((a, b) => (a.grado === b.grado ? 0 : a.grado === 'TIENE' ? -1 : 1));
}

export const nombreDeLaFamilia = (f: FamiliaParaEvitar): string => FAMILIAS[f].nombre;

/** El aviso más serio de varios alimentos (los de una opción, una comida o una receta), y cuántos lo tienen. */
export function resumenDeAvisos(porAlimento: readonly (readonly AvisoDelAlimento[])[]): { readonly tienen: number; readonly pueden: number } {
  const tienen = porAlimento.filter((a) => a.some((x) => x.grado === 'TIENE')).length;
  return { tienen, pueden: porAlimento.filter((a) => a.length > 0).length - tienen };
}

const lista = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

export const COPY_LO_QUE_EVITA = {
  titulo: 'Para evitar',
  motivo: { ALERGIA: 'Alergia', CONDICION: 'Intolerancia o condición' } as Readonly<Record<MotivoParaEvitar, string>>,
  aviso: (a: AvisoDelAlimento) => (a.grado === 'TIENE' ? `Tiene ${a.que}` : `Puede tener ${a.que}`),
  enLaFila: (as: readonly AvisoDelAlimento[]) => {
    const [tiene, puede] = (['TIENE', 'PUEDE_TENER'] as const).map((g) => as.filter((a) => a.grado === g).map((a) => a.que)) as [string[], string[]];
    return [tiene.length > 0 ? `Tiene ${lista(tiene)}` : '', puede.length > 0 ? `${tiene.length > 0 ? 'puede' : 'Puede'} tener ${lista(puede)}` : ''].filter(Boolean).join(' · ');
  },
  sinGrupo: 'BE no reconoce a qué grupo de alimentos corresponde: avisa solo si el nombre lo dice. Revisá el plan a mano.',
  sinDetalle: 'No dijo a qué alimento. Preguntale antes de armar el plan.',
  /** Va siempre: que no haya avisos no es una aprobación. */
  alcance: 'BE mira el nombre de cada alimento, no la etiqueta. Sin aviso no quiere decir que se pueda comer.',
  enElPlan: ({ tienen, pueden }: { readonly tienen: number; readonly pueden: number }) => {
    const n = (x: number, uno: string, varios: string) => (x === 1 ? `1 alimento del plan ${uno}` : `${x} alimentos del plan ${varios}`);
    if (tienen === 0 && pueden === 0) return 'Ningún nombre del plan coincide.';
    return [tienen > 0 ? n(tienen, 'lo tiene', 'lo tienen') : '', pueden > 0 ? (tienen > 0 ? `${pueden} más ${pueden === 1 ? 'puede' : 'pueden'} tenerlo` : n(pueden, 'puede tenerlo', 'pueden tenerlo')) : ''].filter(Boolean).join('; ') + '.';
  },
  sinResponder: 'Todavía no respondió por alergias ni intolerancias.',
  /** Con una sola de las dos respondida, no afirma la otra. */
  nada: (faltan: readonly MotivoParaEvitar[]) =>
    faltan.includes('CONDICION') ? 'Respondió que no tiene alergias.' : faltan.includes('ALERGIA') ? 'Respondió que no evita nada por una intolerancia o una condición.' : 'Respondió que no tiene alergias ni nada que evitar por una condición.',
  faltaResponder: { ALERGIA: 'Por alergias todavía no respondió.', CONDICION: 'Por intolerancias o condiciones todavía no respondió.' } as Readonly<Record<MotivoParaEvitar, string>>,
  verCuales: (n: number) => (n === 1 ? 'Ver cuál' : `Ver cuáles (${n})`),
  irA: (nombre: string) => `Ir a ${nombre}`,
  reintentar: 'Volver a leer',
  noSeLeyo: 'No se pudo leer lo que tiene que evitar: BE no está avisando. Miralo en el contexto.',
} as const;
