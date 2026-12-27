/**
 * Lo que la persona registró en los últimos catorce días (API-ING-04), en una sola lectura para todo Inicio: de ahí salen
 * la hora en que suele hacer cada comida, los puntos de la semana y lo que se ve al mirar otro día.
 *
 * La lista de la API viene de a páginas de hasta 50 (`LIMITE_MAXIMO` en la API): se leen todas, con un tope. Si el tope
 * corta la lectura, se dice (`completo: false`) y quien la usa no afirma nada sobre lo que no llegó a leer.
 */
import type { RegistroDeComida, Resultado } from '@be/domain';

/** Cuántos días mira Inicio hacia atrás, con hoy adentro. */
export const DIAS_DEL_HISTORIAL = 14;
/** Lo máximo que acepta la API por página. */
const POR_PAGINA = '50';
/** Seis páginas son 300 registros: más de veinte por día. Con más, se corta y se dice. */
export const PAGINAS_COMO_MUCHO = 6;

export interface ApiDelHistorial {
  listarMisRegistrosDeComida(
    token: string,
    filtro?: { from?: string; to?: string; cursor?: string; limit?: string },
  ): Promise<Resultado<{ readonly data: readonly RegistroDeComida[]; readonly page: { readonly nextCursor: string | null; readonly hasMore: boolean } }>>;
}

export interface HistorialDeComidas {
  readonly desde: string;
  readonly hasta: string;
  /** Todos los registros del período, también los deshechos, como los trae la API. */
  readonly registros: readonly RegistroDeComida[];
  /** `false` si quedaron páginas sin leer. */
  readonly completo: boolean;
}

/** Lee todas las páginas del período. Una falla en cualquiera se devuelve tal cual: media lista no se presenta como entera. */
export async function leerHistorialDeComidas(api: ApiDelHistorial, token: string, desde: string, hasta: string, paginas = PAGINAS_COMO_MUCHO): Promise<Resultado<HistorialDeComidas>> {
  const registros: RegistroDeComida[] = [];
  let cursor: string | undefined;
  for (let pagina = 0; pagina < paginas; pagina++) {
    const r = await api.listarMisRegistrosDeComida(token, { from: desde, to: hasta, limit: POR_PAGINA, ...(cursor ? { cursor } : {}) });
    if (!r.ok) return r;
    registros.push(...r.datos.data);
    if (!r.datos.page.hasMore || !r.datos.page.nextCursor) return { ok: true, datos: { desde, hasta, registros, completo: true } };
    cursor = r.datos.page.nextCursor;
  }
  return { ok: true, datos: { desde, hasta, registros, completo: false } };
}

/** Los registros de un día civil, sin los deshechos. */
export const registrosDelDia = (registros: readonly RegistroDeComida[], fecha: string): RegistroDeComida[] => registros.filter((r) => r.localDate === fecha && r.annulment === null);

/**
 * El historial con lo de hoy al día: los registros de hoy salen de «Hoy» (API-ING-01), que se vuelve a leer con cada
 * registro; los de los otros días, del historial. Así un registro recién hecho ya cuenta en la semana.
 */
export function conLoDeHoy(historial: readonly RegistroDeComida[], hoy: string, registrosDeHoy: readonly RegistroDeComida[] | null): RegistroDeComida[] {
  if (registrosDeHoy === null) return [...historial];
  return [...historial.filter((r) => r.localDate !== hoy), ...registrosDeHoy];
}
