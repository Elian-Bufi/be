/**
 * Aprender, sin pantalla: qué trae un tema, cómo se busca y qué sigue. Los dibujos y los textos son los mismos de la web
 * (`public/aprender`), menos los temas que piden que alguien los lea antes de contarlos (`espera`): esos acá no están.
 */
export type Certeza = 'firme' | 'estudio' | 'flojo';
export interface Fuente {
  readonly t: string;
  readonly url?: string;
  readonly dice?: string;
}
/** Con lo que se arma un dibujo. Lo de cada pieza lo revisa el motor. */
export interface DatosDelDibujo {
  readonly pieza: string;
}
export interface Ejemplo {
  readonly n: string;
}
export interface Tema {
  readonly id: string;
  readonly n: string;
  readonly bloque: string;
  /** Lo que va entre asteriscos se destaca. */
  readonly pregunta: string;
  readonly idea: string;
  readonly certeza: Certeza;
  readonly partes: readonly { readonly n: string; readonly idea: string; readonly datos?: DatosDelDibujo }[];
  readonly ejemplos: readonly Ejemplo[];
  readonly dicen: readonly { readonly frase: string; readonly respuesta: 'si' | 'en-parte' | 'no' | 'no-se-sabe'; readonly por: string }[];
  readonly cuidado?: string;
  /** Lo que quedó sin comprobar. */
  readonly falta?: string;
  readonly fuentes: readonly Fuente[];
}
export type EnLaLista = Pick<Tema, 'id' | 'n' | 'pregunta' | 'certeza'>;
export interface Bloque {
  readonly id: string;
  readonly n: string;
  readonly temas: readonly EnLaLista[];
}
export interface Indice {
  readonly bloques: readonly Bloque[];
}
export interface ParteDeLaLeccion {
  readonly n: string;
  readonly abre: string;
  /** Un dibujo propio, o el de un tema: `[tema, número de parte]`. */
  readonly dato: DatosDelDibujo | { readonly delTemario: readonly [string, number] };
  readonly ej?: Ejemplo;
}
export interface Leccion {
  readonly id: string;
  readonly n: string;
  readonly titulo: string;
  readonly baja: string;
  readonly corta?: string;
  readonly partes: readonly ParteDeLaLeccion[];
  readonly llevate: readonly (readonly [glifo: string, texto: string])[];
  readonly cuidado: string;
}

export const HONDURAS = ['ves', 'entendes', 'hondo'] as const;
export type Hondura = (typeof HONDURAS)[number];
export const NOMBRE_DE_LA_HONDURA: Readonly<Record<Hondura, string>> = { ves: 'Lo ves', entendes: 'Lo entendés', hondo: 'A fondo' };
export const CERTEZA: Readonly<Record<Certeza, { readonly nombre: string; readonly dice: string }>> = {
  firme: { nombre: 'Firme', dice: 'Lo sostienen varios estudios en personas que coinciden.' },
  estudio: { nombre: 'En estudio', dice: 'Hay datos, pero todavía son pocos o no coinciden.' },
  flojo: { nombre: 'Sin respaldo', dice: 'Se dice, pero los estudios no lo muestran.' },
};
export const RESPUESTA = { si: 'Sí', 'en-parte': 'En parte', no: 'No', 'no-se-sabe': 'No se sabe' } as const;

/** «¿Dónde se absorbe *un pan*?», en tramos: los destacados y los otros. */
export const enTramos = (t: string): readonly { readonly texto: string; readonly destacado: boolean }[] =>
  t
    .split('*')
    .map((texto, i) => ({ texto, destacado: i % 2 === 1 }))
    .filter((x) => x.texto !== '');
export const sinAsteriscos = (t: string): string => t.replaceAll('*', '');

const paraComparar = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
/** Los temas de un bloque, o de todos (`null`), con todas las palabras escritas. Un bloque sin ninguno no va. */
export function losQueVan(indice: Indice, bloque: string | null, texto: string): readonly Bloque[] {
  const palabras = paraComparar(texto).split(/\s+/).filter(Boolean);
  return indice.bloques
    .filter((b) => bloque === null || b.id === bloque)
    .map((b) => ({ ...b, temas: b.temas.filter((t) => palabras.every((p) => paraComparar(`${t.n} ${sinAsteriscos(t.pregunta)}`).includes(p))) }))
    .filter((b) => b.temas.length > 0);
}
/** El que viene después en la lista; después del último, ninguno. */
export function elQueSigue(indice: Indice, id: string): EnLaLista | null {
  const todos = indice.bloques.flatMap((b) => b.temas);
  const i = todos.findIndex((t) => t.id === id);
  return i < 0 ? null : (todos[i + 1] ?? null);
}
export const estaEnLaLista = (indice: Indice, id: string): boolean => indice.bloques.some((b) => b.temas.some((t) => t.id === id));
