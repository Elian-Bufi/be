/**
 * Lo que se mira, en la dirección. En todas las páginas de Administración lo abierto se llama igual —`?abierto=incidencia.<id>`— y es
 * lo mismo abrirlo desde Hoy que desde su sección. Un correo o un nombre escrito en un buscador no viaja nunca.
 */
import { ALCANCES, CATEGORIAS_DE_INCIDENCIA, GRUPOS_DE_ALIMENTO, ORIGENES_DE_ALIMENTO_DE_BE, SITUACIONES_DE_AREA, type Alcance, type CategoriaDeIncidencia, type GrupoDeAlimento, type OrigenDeAlimentoDeBe, type SituacionDeArea } from '@be/domain';
import type { EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { TIPOS, type Tipo } from './cola';
import { LO_QUE_FALTA, type LoQueFalta } from './catalogo';
import { ALIMENTOS, EJERCICIOS, HOY, INCIDENCIAS, PEDIDOS_DE_DATOS, PLANTILLAS, PROFESIONALES, RECETAS } from './secciones';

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

export const VISTAS_DE_ALIMENTOS = ['cargados', 'parecidos', 'de-be'] as const;
export const ESTADOS_DE_LOS_CARGADOS = ['sin-revisar', 'verificados', 'equivalentes', 'todos'] as const;
export const CUALES_DE_BE = ['disponibles', 'de-baja', 'todos'] as const;
export interface FiltrosDeAlimentos {
  /** Los que cargaron a mano, juntos por nombre parecido, o los que ven todos. */
  readonly ver: (typeof VISTAS_DE_ALIMENTOS)[number];
  readonly estado: (typeof ESTADOS_DE_LOS_CARGADOS)[number];
  readonly cuales: (typeof CUALES_DE_BE)[number];
  readonly origen: OrigenDeAlimentoDeBe | null;
  readonly grupo: GrupoDeAlimento | null;
}
const siNoEs = <V extends string>(valor: V, elDeSiempre: V): V | null => (valor === elDeSiempre ? null : valor);
export const EN_ALIMENTOS: EnLaDireccion<FiltrosDeAlimentos> = {
  parametro: ABIERTO,
  leer: (p) => ({
    ver: unoDe(VISTAS_DE_ALIMENTOS, p.get('ver')) ?? 'cargados',
    estado: unoDe(ESTADOS_DE_LOS_CARGADOS, p.get('estado')) ?? 'sin-revisar',
    cuales: unoDe(CUALES_DE_BE, p.get('cuales')) ?? 'disponibles',
    origen: unoDe(ORIGENES_DE_ALIMENTO_DE_BE, p.get('origen')),
    grupo: unoDe(GRUPOS_DE_ALIMENTO, p.get('grupo')),
  }),
  href: (f, abierto) =>
    hrefDe(ALIMENTOS, {
      ver: siNoEs(f.ver, 'cargados'),
      ...(f.ver === 'cargados' ? { estado: siNoEs(f.estado, 'sin-revisar') } : f.ver === 'de-be' ? { cuales: siNoEs(f.cuales, 'disponibles'), origen: f.origen, grupo: f.grupo } : {}),
      abierto,
    }),
};

export const VISTAS_DE_RECETAS = ['propuestas', 'de-be'] as const;
export const ESTADOS_DE_LAS_PROPUESTAS = ['esperan', 'sumadas', 'no-sumadas'] as const;
export interface FiltrosDeRecetas {
  readonly ver: (typeof VISTAS_DE_RECETAS)[number];
  readonly estado: (typeof ESTADOS_DE_LAS_PROPUESTAS)[number];
  readonly cuales: (typeof CUALES_DE_BE)[number];
}
export const EN_RECETAS: EnLaDireccion<FiltrosDeRecetas> = {
  parametro: ABIERTO,
  leer: (p) => ({ ver: unoDe(VISTAS_DE_RECETAS, p.get('ver')) ?? 'propuestas', estado: unoDe(ESTADOS_DE_LAS_PROPUESTAS, p.get('estado')) ?? 'esperan', cuales: unoDe(CUALES_DE_BE, p.get('cuales')) ?? 'disponibles' }),
  href: (f, abierto) => hrefDe(RECETAS, { ver: siNoEs(f.ver, 'propuestas'), ...(f.ver === 'propuestas' ? { estado: siNoEs(f.estado, 'esperan') } : { cuales: siNoEs(f.cuales, 'disponibles') }), abierto }),
};

export interface FiltrosDeEjercicios {
  readonly cuales: (typeof CUALES_DE_BE)[number];
  /** Solo los que no tienen esto cargado. */
  readonly falta: LoQueFalta | null;
}
export const EN_EJERCICIOS: EnLaDireccion<FiltrosDeEjercicios> = {
  parametro: ABIERTO,
  leer: (p) => ({ cuales: unoDe(CUALES_DE_BE, p.get('cuales')) ?? 'disponibles', falta: unoDe(LO_QUE_FALTA, p.get('falta')) }),
  href: (f, abierto) => hrefDe(EJERCICIOS, { cuales: siNoEs(f.cuales, 'disponibles'), falta: f.falta, abierto }),
};

export const CUALES_PLANTILLAS = ['ofrecidas', 'retiradas', 'todas'] as const;
export interface FiltrosDePlantillas {
  readonly cuales: (typeof CUALES_PLANTILLAS)[number];
}
export const EN_PLANTILLAS: EnLaDireccion<FiltrosDePlantillas> = {
  parametro: ABIERTO,
  leer: (p) => ({ cuales: unoDe(CUALES_PLANTILLAS, p.get('cuales')) ?? 'ofrecidas' }),
  href: (f, abierto) => hrefDe(PLANTILLAS, { cuales: siNoEs(f.cuales, 'ofrecidas'), abierto }),
};
