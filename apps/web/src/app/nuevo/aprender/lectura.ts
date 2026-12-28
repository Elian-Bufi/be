/** Aprender, sin React: direcciones, qué se busca y qué sigue. Con su prueba. */
import { loBuscado, loDice } from '../piezas/como-se-busca';
import type { Certeza, EnLaLista, Indice, Leccion } from './motor';

export const RUTA_DE_APRENDER = '/nuevo/aprender';
export const hrefDelTema = (id: string): string => `${RUTA_DE_APRENDER}?tema=${encodeURIComponent(id)}`;
export const hrefDeLaLeccion = (id: string): string => `${RUTA_DE_APRENDER}?leccion=${encodeURIComponent(id)}`;

/** Cuánto se cuenta de cada dibujo. El orden es el de los niveles del motor: 1, 2 y 3. */
export const HONDURAS = ['ves', 'entendes', 'hondo'] as const;
export type Hondura = (typeof HONDURAS)[number];
export const NOMBRE_DE_LA_HONDURA: Readonly<Record<Hondura, string>> = { ves: 'Lo ves', entendes: 'Lo entendés', hondo: 'A fondo' };

/** Qué tan firme es lo que se dice. Es lo mismo que dice el trazo de cada dibujo. */
export const CERTEZA: Readonly<Record<Certeza, { readonly nombre: string; readonly dice: string }>> = {
  firme: { nombre: 'Firme', dice: 'Lo sostienen varios estudios en personas que coinciden.' },
  estudio: { nombre: 'En estudio', dice: 'Hay datos, pero todavía son pocos o no coinciden.' },
  flojo: { nombre: 'Sin respaldo', dice: 'Se dice, pero los estudios no lo muestran.' },
};
export const RESPUESTA = { si: 'Sí', 'en-parte': 'En parte', no: 'No', 'no-se-sabe': 'No se sabe' } as const;

export const sinAsteriscos = (t: string): string => t.replaceAll('*', '');
/** «¿Dónde se absorbe *un pan*?», en tramos: los destacados y los otros. */
export const enTramos = (t: string): readonly { readonly texto: string; readonly destacado: boolean }[] =>
  t
    .split('*')
    .map((texto, i) => ({ texto, destacado: i % 2 === 1 }))
    .filter((x) => x.texto !== '');

/** Los temas de un bloque, o de todos, que llevan lo escrito en el nombre o en la pregunta. Un bloque sin ninguno no va. */
export function losQueVan(indice: Indice, bloque: string, texto: string): Indice['bloques'] {
  const buscado = loBuscado(texto);
  return indice.bloques
    .filter((b) => bloque === 'todos' || b.id === bloque)
    .map((b) => ({ ...b, temas: b.temas.filter((t) => loDice(`${t.n} ${sinAsteriscos(t.pregunta)}`, buscado)) }))
    .filter((b) => b.temas.length > 0);
}

/** El que viene después en la lista; después del último, ninguno. */
export function elQueSigue(indice: Indice, id: string): EnLaLista | null {
  const todos = indice.bloques.flatMap((b) => b.temas);
  const i = todos.findIndex((t) => t.id === id);
  return i < 0 ? null : (todos[i + 1] ?? null);
}
export const estaEnLaLista = (indice: Indice, id: string): boolean => indice.bloques.some((b) => b.temas.some((t) => t.id === id));

/** Las lecciones en orden: las cuatro palabras de BE y, después, la larga. */
export const lasLecciones = ({ USAR, LECCION }: { readonly USAR: readonly Leccion[]; readonly LECCION: Leccion }): readonly Leccion[] => [...USAR, LECCION];
