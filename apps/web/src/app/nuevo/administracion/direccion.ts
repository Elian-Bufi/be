/**
 * Lo que se mira, en la dirección. En todas las páginas de Administración lo abierto se llama igual —`?abierto=incidencia.<id>`— y es
 * lo mismo abrirlo desde Hoy que desde su sección. Un correo o un nombre escrito en un buscador no viaja nunca.
 */
import { ALCANCES, CATEGORIAS_DE_INCIDENCIA, SITUACIONES_DE_AREA, type Alcance, type CategoriaDeIncidencia, type SituacionDeArea } from '@be/domain';
import type { EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { TIPOS, type Tipo } from './cola';
import { HOY, INCIDENCIAS, PEDIDOS_DE_DATOS, PROFESIONALES } from './secciones';

const ABIERTO = 'abierto';
const unoDe = <V extends string>(opciones: readonly V[], dice: string | null): V | null => opciones.find((o) => o === dice) ?? null;
function hrefDe(ruta: string, partes: Readonly<Record<string, string | null>>): string {
  const q = new URLSearchParams();
  for (const [nombre, valor] of Object.entries(partes)) if (valor) q.set(nombre, valor);
  const dice = q.toString();
  return dice ? `${ruta}?${dice}` : ruta;
}

export interface FiltrosDeHoy {
  readonly tipo: Tipo | null;
}
export const EN_HOY: EnLaDireccion<FiltrosDeHoy> = {
  parametro: ABIERTO,
  leer: (p) => ({ tipo: unoDe(TIPOS, p.get('que')) }),
  href: (f, abierto) => hrefDe(HOY, { que: f.tipo, abierto }),
};

export const ESTADOS_DE_LOS_PEDIDOS = ['por-responder', 'hechos', 'no-se-pudo', 'todos'] as const;
export type EstadoQueSeMira = (typeof ESTADOS_DE_LOS_PEDIDOS)[number];
export const EN_PEDIDOS_DE_DATOS: EnLaDireccion<{ readonly estado: EstadoQueSeMira }> = {
  parametro: ABIERTO,
  leer: (p) => ({ estado: unoDe(ESTADOS_DE_LOS_PEDIDOS, p.get('estado')) ?? 'por-responder' }),
  href: (f, abierto) => hrefDe(PEDIDOS_DE_DATOS, { estado: f.estado === 'por-responder' ? null : f.estado, abierto }),
};

export const ESTADOS_DE_LAS_INCIDENCIAS = ['pendientes', 'abiertas', 'en-curso', 'resueltas', 'todas'] as const;
export type IncidenciasQueSeMiran = (typeof ESTADOS_DE_LAS_INCIDENCIAS)[number];
export const EN_INCIDENCIAS: EnLaDireccion<{ readonly estado: IncidenciasQueSeMiran; readonly categoria: CategoriaDeIncidencia | null }> = {
  parametro: ABIERTO,
  leer: (p) => ({ estado: unoDe(ESTADOS_DE_LAS_INCIDENCIAS, p.get('estado')) ?? 'pendientes', categoria: unoDe(CATEGORIAS_DE_INCIDENCIA, p.get('categoria')) }),
  href: (f, abierto) => hrefDe(INCIDENCIAS, { estado: f.estado === 'pendientes' ? null : f.estado, categoria: f.categoria, abierto }),
};

export interface FiltrosDeProfesionales {
  /** Los que ya lo son, o las cuentas que lo pidieron. */
  readonly quienes: 'lo-son' | 'quieren-serlo';
  readonly area: Alcance | null;
  readonly situacion: SituacionDeArea | null;
}
export const EN_PROFESIONALES: EnLaDireccion<FiltrosDeProfesionales> = {
  parametro: ABIERTO,
  leer: (p) => ({ quienes: p.get('ver') === 'quieren-serlo' ? 'quieren-serlo' : 'lo-son', area: unoDe(ALCANCES, p.get('area')), situacion: unoDe(SITUACIONES_DE_AREA, p.get('situacion')) }),
  href: (f, abierto) => hrefDe(PROFESIONALES, f.quienes === 'quieren-serlo' ? { ver: 'quieren-serlo', abierto } : { area: f.area, situacion: f.situacion, abierto }),
};
