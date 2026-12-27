/**
 * Qué alimentos son de algo que la persona contestó que no come (`nut_alimentos_no`).
 *
 * - **Las opciones del formulario tienen cada una su regla.** «Pescado» o «Quesos duros» no están escritos en el nombre de ningún
 *   alimento: comparar palabras no encontraba la merluza ni el parmesano, y el plan parecía revisado.
 * - **Lo que escribió a mano se busca por sus palabras:** «pepino» marca «Pepino con cáscara, crudo».
 * - **Es un gusto, no una alergia.** Mira lo que el alimento es, no sus trazas: «Leche» no marca el puré con leche. Lo que no puede
 *   comer es `lo-que-la-persona-evita.ts`, que avisa de más.
 * - Que no encuentre nada no quiere decir que no lo lleve.
 * Lógica pura (`lo-que-no-come.test.ts`, con todas las opciones contra el catálogo).
 */
import type { GrupoDeAlimento } from './alimentos-del-catalogo';
import { normalizarTexto } from './linea-de-tiempo';
import { avisosDelAlimento, type FamiliaParaEvitar } from './lo-que-la-persona-evita';
import { SUGERENCIAS_DE_ALIMENTOS } from './plantillas-de-inicio';

interface Regla {
  readonly es: RegExp;
  /** Lo que se le parece y no es. */
  readonly salvo?: RegExp;
}
type DeUnaOpcion = Regla | { readonly familia: FamiliaParaEvitar };

const QUESO_BLANDO = /\b(crema|cottage|feta|frescos?|untables?|cremoso|blando|blanco|port salut|por salut|cuartirolo)\b|mu?zz?arell?a|mozzarella|casancrem/;
/** Sobre el nombre normalizado. La opción que no está acá se busca por sus palabras. */
const POR_OPCION: Readonly<Record<string, DeUnaOpcion>> = {
  'Lechuga y hojas verdes': { es: /\blechugas?\b|\brucula|\bberros?\b|\bradicheta|\bkale\b|\bespinacas?\b|\bacelgas?\b|hojas verdes/ },
  'Zapallo y calabaza': { es: /\bzapallos?\b|\bcalabazas?\b/, salvo: /semillas?/ },
  Zapallito: { es: /\bzapallitos?\b|\bzucchinis?\b/ },
  'Brócoli y coliflor': { es: /\bbrocoli|\bcoliflor/ },
  'Morrón': { es: /\bmorron(es)?\b|\bpimientos?\b/ },
  'Papa y batata': { es: /\bpapas?\b|\bbatatas?\b/ },
  'Espinaca y acelga': { es: /\bespinacas?\b|\bacelgas?\b/ },
  Manzana: { es: /\bmanzanas?\b/, salvo: /vinagre/ },
  'Naranja y mandarina': { es: /\bnaranjas?\b|\bmandarinas?\b/ },
  'Frutillas y frutos rojos': { es: /\bfrutillas?\b|\barandanos?\b|\bframbuesas?\b|\bmoras?\b|frutos rojos/ },
  Garbanzos: { es: /\bgarbanzos?\b|\bhummus\b/ },
  Porotos: { es: /\bporotos?\b/, salvo: /brotes/ },
  Soja: { es: /\bsoja\b|\btofu\b|edamame/, salvo: /aceite|brotes/ },
  Fideos: { es: /\bfideos?\b|tallarin|espagueti|spaghetti|macarron|mostachol/ },
  'Pan blanco': { es: /\bpan(es|cito|citos)?\b/, salvo: /integral|centeno|multicereal|salvado|rallado/ },
  'Pan integral': { es: /\bpan(es|cito|citos)?\b.*\b(integral|salvado)/ },
  'Galletitas de agua o de arroz': { es: /\bgallet(it)?as? (saladas?|de agua|de arroz)|\bcrackers?\b/ },
  // El corte casi nunca dice «vacuna»: el bife de chorizo, el vacío, el peceto.
  'Carne vacuna': { es: /\bvacun[oa]s?\b|\bterneras?\b|\bcarne picada\b|\bcaldo de carne\b|\bbife\b|\bcuadril\b|\bpeceto\b|\bnalga\b|bola de lomo|\bvacio\b|\bentrana\b|\bosobuco\b|\bmatambre\b|asado de tira|tapa de asado|roast beef|\b(milanesas?|hamburguesas?|albondigas?|medallon(es)?) de carne\b/, salvo: /\bde (cerdo|pollo|pavo|cordero|chivo)\b/ },
  Cerdo: { es: /\bcerdo\b|\bpanceta\b|\bbondiola\b|\bjamon\b|\bmortadela\b|\bsalame\b|\bsalchichas?\b|\blechon\b/, salvo: /\bde (pollo|pavo)\b/ },
  Pescado: { familia: 'PESCADO' },
  Mariscos: { familia: 'MARISCOS' },
  'Atún o caballa en lata': { es: /\batun\b|\bcaballa\b/, salvo: /\bfresc[oa]\b|\bcrud[oa]\b/ },
  Huevo: { es: /\bhuevos?\b|\bclaras?\b|\byemas?\b|\bomelette\b/, salvo: /\bfideos?\b|tallarin|\bpasta\b/ },
  Fiambres: { es: /\bfiambres?\b|\bjamon\b|\bmortadela\b|\bsalame\b|\bsalamin|\bsalchichon|\bleberwurst\b|\bpastron\b/ },
  'Hígado y achuras': { es: /\bhigado|\bachuras?\b|\bmondongo\b|\bmollejas?\b|\bchinchulin|\brinon(es)?\b|\blengua\b|\bsesos\b/ },
  Leche: { es: /\bleche\b/, salvo: /\bpure\b|\bqueso\b|\bricota\b|\bchocolate con|\b(dulce|crema) de leche|\bleche de (coco|almendras?|soja|avena|arroz)\b/ },
  // El formulario separa los quesos en dos: el que no es fresco ni untable va con los duros.
  'Queso fresco o untable': { es: new RegExp(`\\bquesos?\\b.*(${QUESO_BLANDO.source})|\\bmu?zz?arell?a\\b|\\bmozzarella\\b|casancrem`) },
  'Quesos duros': { es: /\bquesos?\b|\bparmesano\b|\bprovolone\b|\breggianito\b/, salvo: QUESO_BLANDO },
  'Frutos secos': { es: /frutos? secos?|\balmendras?\b|\bnue(z|ces)\b|avellana|pistacho|\bcaju\b|\bpecan\b|\bmani\b/, salvo: /nuez moscada|\b(pasta|manteca|crema) de mani\b/ },
  Semillas: { es: /\bsemillas?\b|\btahini?\b|\bsesamo\b|\bchia\b|\blino\b/, salvo: /sin semillas?|comino/ },
  'Manteca de maní': { es: /\b(manteca|mantequilla|pasta|crema) de mani\b/ },
};

const SUELTAS = new Set(['con', 'sin', 'del', 'los', 'las', 'una', 'por']);
/** Las palabras que nombran, en singular: «Porotos negros» y «poroto negro» son las mismas. */
export const palabrasDelAlimento = (t: string): readonly string[] =>
  (normalizarTexto(t).match(/[a-zñ]{3,}/g) ?? []).filter((p) => !SUELTAS.has(p)).map((p) => (p.length > 4 && /[^aeiou]es$/.test(p) ? p.slice(0, -2) : p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p));
const claveDe = (t: string): string => [...new Set(palabrasDelAlimento(t))].sort().join(' ');
const OPCIONES = new Map(SUGERENCIAS_DE_ALIMENTOS.flatMap((s) => (POR_OPCION[s] ? [[claveDe(s), POR_OPCION[s]] as const] : [])));

/** Si un alimento es de lo que contestó que no come: `contesto`, una opción del formulario o lo que escribió. */
export function esDeLoQueNoCome(contesto: string, alimento: { readonly name: string; readonly group?: GrupoDeAlimento | null }): boolean {
  const regla = OPCIONES.get(claveDe(contesto));
  if (regla && 'familia' in regla) return avisosDelAlimento(alimento, [{ motivo: 'CONDICION', familias: [regla.familia], enSusPalabras: null, palabras: [], sinGrupo: false }]).some((a) => a.grado === 'TIENE');
  if (regla) {
    const nombre = normalizarTexto(alimento.name);
    return regla.es.test(nombre) && !regla.salvo?.test(nombre);
  }
  const suyas = palabrasDelAlimento(contesto);
  const tiene = new Set(palabrasDelAlimento(alimento.name));
  return suyas.length > 0 && suyas.every((p) => tiene.has(p));
}