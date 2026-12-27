/**
 * Lo que se mira en Entrenamiento, en la dirección (`test/nuevo-entrenamiento-lectura.test.mjs`): la vista, el día que muestra el
 * cuerpo, los filtros de Registros y lo que está abierto, que es una cosa a la vez: un día (`dia`) o un ejercicio (`ejercicio`). Se
 * pasa de uno al otro y «atrás» vuelve. Un valor inventado se ignora.
 */
import type { EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { hrefDeFicha } from '../rutas';

/** Qué sesiones trae Registros, por lo que tienen. */
export const QUE_TIENEN = ['diferencias', 'no-pudo', 'sin-registrar', 'nota'] as const;
export type QueTienen = (typeof QUE_TIENEN)[number];

export interface LosFiltros {
  readonly desde: string | null;
  readonly hasta: string | null;
  /** La versión del plan que rigió. */
  readonly version: string | null;
  /** Con ese ejercicio (su clave). */
  readonly con: string | null;
  readonly que: QueTienen | null;
}
export interface LoQueSeMira extends LosFiltros {
  readonly id: string;
  readonly vista: string | null;
  /** El cuerpo muestra ese día, y no el año. */
  readonly cuerpo: string | null;
  /** Del plan, la fase y qué sesión de su semana: no se pierden al abrir un ejercicio. */
  readonly fase: string | null;
  readonly sesion: string | null;
}
export const SIN_FILTROS: LosFiltros = { desde: null, hasta: null, version: null, con: null, que: null };
export const cuantosFiltros = (f: LosFiltros): number => [f.desde || f.hasta, f.version, f.con, f.que].filter(Boolean).length;

type Parametros = { readonly get: (nombre: string) => string | null };
const conValor = (v: string | null): string | null => v?.trim() || null;
/** Un día que existe: `2026-02-30` no es ninguno. */
export function unDia(v: string | null): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

export function leerLaDireccion(p: Parametros): LoQueSeMira {
  const que = p.get('que');
  return {
    id: p.get('id') ?? '',
    vista: conValor(p.get('vista')),
    cuerpo: unDia(p.get('cuerpo')),
    fase: conValor(p.get('fase')),
    sesion: conValor(p.get('sesion')),
    desde: unDia(p.get('desde')),
    hasta: unDia(p.get('hasta')),
    version: conValor(p.get('version')),
    con: conValor(p.get('con')),
    que: QUE_TIENEN.find((q) => q === que) ?? null,
  };
}

const hrefDe = ({ id, vista, ...lo }: LoQueSeMira, abierto: Readonly<Record<string, string>>): string =>
  hrefDeFicha(id, 'entrenamiento', vista, { ...Object.fromEntries(Object.entries(lo).filter((x): x is [string, string] => typeof x[1] === 'string')), ...abierto });

export const EL_DIA: EnLaDireccion<LoQueSeMira> = { parametro: 'dia', leer: leerLaDireccion, href: (lo, dia) => hrefDe(lo, dia ? { dia } : {}) };
export const EL_EJERCICIO: EnLaDireccion<LoQueSeMira> = { parametro: 'ejercicio', leer: leerLaDireccion, href: (lo, ejercicio) => hrefDe(lo, ejercicio ? { ejercicio } : {}) };
