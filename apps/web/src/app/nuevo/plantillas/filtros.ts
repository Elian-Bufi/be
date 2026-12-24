/**
 * La lista de plantillas, de entrenamiento o de comidas, sin React (`test/nuevo-plantillas.test.mjs`): con qué se filtra,
 * cómo se escribe en la dirección y cuáles se ven.
 */
export type DeQuien = 'todas' | 'favoritas' | 'tuyas' | 'be';
export type EnQueEstado = 'en-uso' | 'retiradas' | 'cualquiera';
export const DE_QUIEN: readonly { readonly valor: DeQuien; readonly texto: string }[] = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'favoritas', texto: 'Favoritas' },
  { valor: 'tuyas', texto: 'Tuyas' },
  { valor: 'be', texto: 'De BE' },
];
export const EN_QUE_ESTADO: readonly { readonly valor: EnQueEstado; readonly texto: string }[] = [
  { valor: 'en-uso', texto: 'En uso' },
  { valor: 'retiradas', texto: 'Retiradas' },
  { valor: 'cualquiera', texto: 'Todas' },
];

/** La opción que pide la dirección, o la primera si pide una que no existe. */
export const unoDe = <V extends string>(opciones: readonly { readonly valor: V }[], pedido: string | null): V => (opciones.find((o) => o.valor === pedido) ?? opciones[0]).valor;

/** La dirección de una lista con sus filtros; los de siempre no se escriben. */
export function hrefDeLaLista(ruta: string, de: DeQuien, ver: EnQueEstado): string {
  const p = new URLSearchParams();
  if (de !== DE_QUIEN[0].valor) p.set('de', de);
  if (ver !== EN_QUE_ESTADO[0].valor) p.set('ver', ver);
  const texto = p.toString();
  return texto ? `${ruta}?${texto}` : ruta;
}

/** Lo que la lista sabe de cada plantilla antes de leerla entera. */
export interface PlantillaDeLaLista {
  /** `t:<templateId>` una de entrenamiento, `be:<clave>` una de BE, `c:<templateId>` una de comidas: la de sus favoritas. */
  readonly clave: string;
  readonly de: 'BE' | 'TUYA';
  readonly nombre: string;
  readonly retirada: boolean;
}

export const estaEnElEstado = (p: PlantillaDeLaLista, estado: EnQueEstado): boolean => estado === 'cualquiera' || p.retirada === (estado === 'retiradas');
export const esDe = (p: PlantillaDeLaLista, de: DeQuien, favoritas: ReadonlySet<string>): boolean =>
  de === 'todas' || (de === 'favoritas' ? favoritas.has(p.clave) : de === 'be' ? p.de === 'BE' : p.de === 'TUYA');

/** Las que se ven: las favoritas primero, y adentro de cada parte, en el orden en que llegaron (las tuyas, la última que tocaste antes). */
export function lasQueSeVen<P extends PlantillaDeLaLista>(todas: readonly P[], estado: EnQueEstado, de: DeQuien, favoritas: ReadonlySet<string>): P[] {
  const quedan = todas.filter((p) => estaEnElEstado(p, estado) && esDe(p, de, favoritas));
  return [...quedan.filter((p) => favoritas.has(p.clave)), ...quedan.filter((p) => !favoritas.has(p.clave))];
}
