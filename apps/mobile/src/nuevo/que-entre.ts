/**
 * Que un texto entre donde va, sin partirse por donde no se lee: los números con su unidad, las pestañas de una zona y los
 * nombres de la tira de comidas. Es lógica pura (`que-entre.test.ts`): las medidas son estimadas, con margen.
 */
/** Un número no se separa de su unidad ni de sus repeticiones al cambiar de renglón: «47,5 kg», «14 kg × 12», «Guiso × 4». */
export const sinPartirLaMedida = (texto: string): string =>
  texto.replace(/(\d) (?=(?:kg|g|mg|lb|cm|mm|kcal|ml|l|rep|reps|min|seg|%)(?![\p{L}\d]))/gu, '$1\u00a0').replace(/ × (?=\d)/g, '\u00a0×\u00a0');

/** «23 oct» no se parte entre dos renglones. */
export const sinPartirLaFecha = (texto: string): string => texto.replace(/(\d{1,2}) (?=(?:ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)\b)/g, '$1\u00a0');

/** Lo que mide, en promedio, una letra de las pestañas. */
const LETRA_DE_LA_PESTANA = 8.75;

/** Si las pestañas entran en un renglón con su letra de siempre. Si no, van más juntas y con la letra de una nota. */
export function entranLasPestanas(textos: readonly string[], disponible: number, separacion: number, escala: number): boolean {
  const letras = textos.reduce((n, t) => n + t.length, 0);
  return letras * LETRA_DE_LA_PESTANA * escala + (textos.length - 1) * separacion <= disponible;
}

/** Hasta cuántas comidas entran a lo ancho; con más, la tira se desliza. */
const SIN_DESLIZAR = 5;
/** El ancho de una comida cuando la tira se desliza: entran cuatro y media en un teléfono de 412. Crece con la letra de la persona. */
const ANCHO_AL_DESLIZAR = 82;
/** Lo que necesita «Merienda» para no partirse, y lo que necesita en negrita. */
const ANCHO_DEL_NOMBRE = 66;
const ANCHO_EN_NEGRITA = 74;

/** Cómo va la tira de comidas: si se desliza, cuánto mide cada una y si la elegida puede ir en negrita sin partirse. */
export function repartoDeLaTira(cuantas: number, ancho: number, letra: number): { readonly desliza: boolean; readonly cada: number; readonly enNegrita: boolean } {
  const pareja = Math.floor(ancho / Math.max(1, cuantas));
  const desliza = cuantas > SIN_DESLIZAR || pareja < ANCHO_DEL_NOMBRE * letra;
  const cada = desliza ? Math.round(ANCHO_AL_DESLIZAR * letra) : pareja;
  return { desliza, cada, enNegrita: cada >= ANCHO_EN_NEGRITA * letra };
}
