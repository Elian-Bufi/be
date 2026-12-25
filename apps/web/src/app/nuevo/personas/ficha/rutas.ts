/**
 * Las direcciones de la ficha: una página por pestaña (`/nuevo/personas/ficha/nutricion?id=…`) y, adentro, lo que se mira
 * (`&vista=plan`). El identificador y la vista van con los nombres que ya conoce el retorno después de entrar (`lib/copy.ts`).
 */
import type { Area } from '../lectura';

export const RUTA_DE_LA_FICHA = '/nuevo/personas/ficha';

/** Lo que se mira adentro de una pestaña. La primera no va en la dirección. */
export interface VistaDeLaPestana {
  readonly clave: string;
  readonly texto: string;
}
export type ClaveDePestana = 'general' | Area | 'revisiones';
export interface PestanaDeLaFicha {
  readonly clave: ClaveDePestana;
  readonly texto: string;
  /** Con un área, la pestaña está solo si se la puede ver. */
  readonly area: Area | null;
  readonly vistas: readonly VistaDeLaPestana[];
}

export const PESTANAS: readonly PestanaDeLaFicha[] = [
  { clave: 'general', texto: 'General', area: null, vistas: [] },
  {
    clave: 'nutricion',
    texto: 'Nutrición',
    area: 'nutricion',
    vistas: [
      { clave: 'como-viene', texto: 'Cómo viene' },
      { clave: 'plan', texto: 'Plan' },
      { clave: 'registros', texto: 'Registros' },
    ],
  },
  {
    clave: 'entrenamiento',
    texto: 'Entrenamiento',
    area: 'entrenamiento',
    vistas: [
      { clave: 'como-viene', texto: 'Cómo viene' },
      { clave: 'trabajo', texto: 'Trabajo y esfuerzo' },
      { clave: 'plan', texto: 'Plan' },
      { clave: 'registros', texto: 'Registros' },
    ],
  },
  {
    clave: 'antropometria',
    texto: 'Antropometría',
    area: 'antropometria',
    vistas: [
      { clave: 'como-viene', texto: 'Cómo viene' },
      { clave: 'tomas', texto: 'Tomas y medidas' },
      { clave: 'calculos', texto: 'Cálculos' },
      { clave: 'fotos', texto: 'Fotos' },
    ],
  },
  {
    clave: 'revisiones',
    texto: 'Revisiones',
    area: null,
    vistas: [
      { clave: 'revisiones', texto: 'Revisiones' },
      { clave: 'bitacora', texto: 'Bitácora' },
    ],
  },
];

const rutaDe = (clave: ClaveDePestana): string => (clave === 'general' ? RUTA_DE_LA_FICHA : `${RUTA_DE_LA_FICHA}/${clave}`);

/** Qué pestaña es una página: la de una dirección que no es de ninguna, General. */
export function pestanaDe(ruta: string): PestanaDeLaFicha {
  const limpia = ruta.replace(/\/+$/, '');
  return PESTANAS.find((p) => rutaDe(p.clave) === limpia) ?? PESTANAS[0]!;
}

/** Qué vista de una pestaña pide la dirección: una que no existe es la primera. `null`, la pestaña no tiene. */
export const vistaDe = ({ vistas }: PestanaDeLaFicha, pedida: string | null): string | null => (vistas.find((v) => v.clave === pedida) ?? vistas[0])?.clave ?? null;

/** Una página de la ficha de alguien. `mas`, lo que esa vista guarda en la dirección (un día abierto, una versión). */
export function hrefDeFicha(personaId: string, clave: ClaveDePestana = 'general', vista: string | null = null, mas: Readonly<Record<string, string>> = {}): string {
  const primera = PESTANAS.find((p) => p.clave === clave)?.vistas[0]?.clave;
  const p = new URLSearchParams({ id: personaId, ...(vista && vista !== primera ? { vista } : {}), ...mas });
  return `${rutaDe(clave)}?${p.toString()}`;
}

// ─── Lo que se abre adentro de una pestaña: se enlaza desde cualquier lado con estas ──────────

/** Un día de sus registros, abierto (`2026-12-20`). */
export const hrefDelDia = (personaId: string, area: 'nutricion' | 'entrenamiento', dia: string): string => hrefDeFicha(personaId, area, 'registros', { dia });
/** Un ejercicio de su plan, con todo lo que hizo. La clave es la del catálogo (`exerciseKey`). */
export const hrefDelEjercicio = (personaId: string, ejercicio: string): string => hrefDeFicha(personaId, 'entrenamiento', null, { ejercicio });
export const hrefDeLaToma = (personaId: string, tomaId: string): string => hrefDeFicha(personaId, 'antropometria', 'tomas', { toma: tomaId });
export const hrefDeLaRevision = (personaId: string, revisionId: string): string => hrefDeFicha(personaId, 'revisiones', null, { revision: revisionId });
/** Preparar la revisión de un área, desde cero o siguiendo la que quedó a medio hacer. */
export const hrefDePrepararRevision = (personaId: string, area: 'nutricion' | 'entrenamiento'): string => hrefDeFicha(personaId, 'revisiones', null, { preparar: area });
