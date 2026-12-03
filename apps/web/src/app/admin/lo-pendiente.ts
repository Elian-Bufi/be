/**
 * Lo que espera una acción de Administración, arriba de la lista de profesionales (Dirección, 30/11): cuántos pedidos de
 * derechos, incidencias, profesionales, pedidos para ser profesional (DL-210), alimentos y propuestas esperan, cada uno con
 * el enlace a su sección. Sin React, para
 * probar la cuenta sin dibujar nada; las tarjetas están en `lo-pendiente-en-pantalla.tsx`.
 *
 * - **Sale de las consultas que ya existen** (`apiAdministrativa.*`), con el mismo filtro que la pantalla a la que lleva
 *   abre por omisión, así el número es el que se ve al llegar. Ninguna operación nueva.
 * - **Una lectura que falla nunca es 0:** la tarjeta dice «No se pudo leer» y ofrece «Reintentar». Mientras se lee, «—».
 * - **Si hay más de lo que se lee** (cuatro páginas de 50), dice «200+»: lo leído, y que hay más.
 */
import { COPY_PEDIDOS_PARA_SER_PROFESIONAL, numero, type ResultadoAdministrativo } from '@be/domain';
import type { ClaveDeSeccion } from './secciones';

/** De a cuántos se lee, y cuántas páginas como mucho: 200 de cada cosa alcanzan para decir cuántos esperan. */
export const DE_A = 50;
export const PAGINAS_PARA_CONTAR = 4;

export type CuentaDeLoPendiente =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'falla' }
  | { readonly tipo: 'lista'; readonly n: number; readonly completa: boolean };

/** Una página de una lista administrativa: sus filas y si hay más. */
export interface PaginaParaContar {
  readonly data: readonly unknown[];
  readonly page: { readonly nextCursor: string | null; readonly hasMore: boolean };
}

/**
 * Cuenta las filas de una lista de a páginas, hasta `paginas`. Si una lectura falla, devuelve la falla (con la respuesta,
 * para que la pantalla vea si la sesión se cerró), nunca una cuenta parcial: un número a medias se leería como el total.
 */
export async function contarDeAPaginas(
  pedir: (cursor: string | undefined) => Promise<ResultadoAdministrativo<PaginaParaContar>>,
  paginas: number = PAGINAS_PARA_CONTAR,
): Promise<{ readonly tipo: 'lista'; readonly n: number; readonly completa: boolean } | { readonly tipo: 'falla'; readonly respuesta: ResultadoAdministrativo<unknown> }> {
  let n = 0;
  let cursor: string | undefined;
  for (let leidas = 0; leidas < paginas; leidas++) {
    const r = await pedir(cursor);
    if (!r.ok) return { tipo: 'falla', respuesta: r };
    n += r.datos.data.length;
    if (!r.datos.page.hasMore || !r.datos.page.nextCursor) return { tipo: 'lista', n, completa: true };
    cursor = r.datos.page.nextCursor;
  }
  return { tipo: 'lista', n, completa: false };
}

/** La cifra de una tarjeta: el número leído, con «+» si hay más; «—» mientras se lee o si falló. Nunca 0 sin lectura. */
export function cifraDeLoPendiente(c: CuentaDeLoPendiente): string {
  if (c.tipo !== 'lista') return '—';
  return c.completa ? numero(c.n) : `${numero(c.n)}+`;
}

export type ClaveDePendiente = 'pedidos' | 'incidencias' | 'profesionales' | 'pedidos-profesionales' | 'alimentos' | 'recetario';

export interface PendienteDelInicio {
  readonly clave: ClaveDePendiente;
  /** La sección a la que lleva la tarjeta (su dirección sale de `secciones.ts`). */
  readonly seccion: ClaveDeSeccion;
  readonly nombre: string;
  /** Qué se cuenta, en una línea. */
  readonly detalle: string;
  /** La vista de la sección, si tiene más de una: las propuestas son una vista de «Recetario de BE» (ABM, 2026-12-01). */
  readonly consulta?: string;
}

export const COPY_LO_PENDIENTE = {
  titulo: 'Lo que espera una acción',
  noSePudo: 'No se pudo leer',
  reintentar: 'Reintentar',
  leyendo: 'Leyendo…',
  /** Lo que oye el lector de pantalla en una tarjeta que no se pudo leer. */
  sinCuenta: (nombre: string): string => `${nombre}: no se pudo leer cuántos hay`,
} as const;

/**
 * Las seis tarjetas, en el orden de la navegación: personas y acceso, profesionales, catálogo. DL-210 sumó «Pedidos para ser
 * profesional»: las cuentas que lo pidieron desde su cuenta.
 */
export const PENDIENTES_DEL_INICIO: readonly PendienteDelInicio[] = [
  { clave: 'pedidos', seccion: 'pedidos', nombre: 'Pedidos de derechos sin resolver', detalle: 'Acceso, rectificación y supresión, con su plazo' },
  { clave: 'incidencias', seccion: 'incidencias', nombre: 'Incidencias pendientes', detalle: 'Abiertas o en curso' },
  { clave: 'profesionales', seccion: 'profesionales', nombre: 'Profesionales esperando una decisión', detalle: 'Con un área pendiente de revisión' },
  { clave: 'pedidos-profesionales', seccion: 'pedidos-profesionales', nombre: COPY_PEDIDOS_PARA_SER_PROFESIONAL.titulo, detalle: COPY_PEDIDOS_PARA_SER_PROFESIONAL.tarjeta },
  { clave: 'alimentos', seccion: 'alimentos', nombre: 'Alimentos sin revisar', detalle: 'Cargados a mano por los profesionales' },
  { clave: 'recetario', seccion: 'recetario', nombre: 'Propuestas al Recetario', detalle: 'Esperan que se sumen o no', consulta: '?vista=propuestas' },
];
