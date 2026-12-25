/**
 * Lo que leen las pantallas de Perfil, en una sola foto: quiénes acompañan a la persona, qué autorizó, qué comparte y quién
 * lo miró. Perfil, «Quién ve qué» y la pantalla de cada profesional usan la misma lectura (y la misma memoria): pasar de una
 * a otra no espera, y después de un cambio se vuelve a leer todo junto, sin una pantalla que diga una cosa y otra que diga
 * otra.
 *
 * - **Son las operaciones de siempre** (API-CMP-01, REL-04, CON-03, HIA-01 y RES-02), sin ninguna nueva.
 * - **Se leen todas las páginas.** La lista de vínculos viene de a veinte: con más, los que faltaban no se verían.
 * - **Si falta lo que decide, falla la lectura.** La historia anterior y quién miró solo suman: si fallan, no se muestran.
 * - **Solo los vínculos donde esta cuenta es la persona acompañada.** Un profesional que además usa la app no se ve a sí
 *   mismo como su propio profesional.
 */
import type { ConsentimientoPropio, Resultado, SolicitudDeVinculo, Vinculo } from '@be/domain';
import type { api } from '../../api';
import type { Propuesta } from '../../compartir-en-el-telefono';
import type { MiHistoriaAnterior } from '../../historia-anterior-en-el-telefono';
import type { LoCompartido } from '../../quien-miro';

export interface FotoDePerfil {
  /** El código con que un profesional pide el vínculo. */
  readonly identidad: string;
  readonly propuesta: Propuesta;
  readonly vinculos: readonly Vinculo[];
  /** Solo los que rigen hoy. */
  readonly consentimientos: readonly ConsentimientoPropio[];
  readonly historia: MiHistoriaAnterior | null;
  readonly compartido: LoCompartido | null;
}

export type ApiDePerfil = Pick<typeof api, 'consultarCuenta' | 'loQueSePuedeCompartir' | 'consultarVinculos' | 'consultarConsentimientos' | 'miHistoriaAnterior' | 'misResumenesCompartidos'>;

/** Las claves con que se recuerdan (`lecturas.ts`). */
export const CLAVE_DE_LA_FOTO = 'perfil:quien-ve';
export const CLAVE_DE_LAS_SOLICITUDES = 'perfil:solicitudes-recibidas';
/** La misma de «Quién ve qué» de siempre. */
export const CLAVE_DE_LOS_PEDIDOS_DE_PLAN = 'quien-ve-que-pedidos-de-plan';

interface Pagina<T> {
  readonly data: readonly T[];
  readonly page: { readonly hasMore: boolean; readonly nextCursor: string | null };
}

/** Un tope para no quedar pidiendo sin fin si el cursor no avanzara. */
const PAGINAS_COMO_MUCHO = 20;

export async function leerTodas<T>(pedir: (cursor: string | undefined) => Promise<Resultado<Pagina<T>>>): Promise<Resultado<readonly T[]>> {
  const todo: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < PAGINAS_COMO_MUCHO; i++) {
    const r = await pedir(cursor);
    if (!r.ok) return r;
    todo.push(...r.datos.data);
    if (!r.datos.page.hasMore || !r.datos.page.nextCursor) break;
    cursor = r.datos.page.nextCursor;
  }
  return { ok: true, datos: todo };
}

/** El permiso de datos de salud (A3) que falta: la API contesta esto en todo lo que lo necesita. */
export const faltaElA3 = (r: Resultado<unknown>): boolean => !r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN';

/**
 * Lo leído, o `sinPermiso` si la API no lo da porque falta el permiso de datos de salud: ahí no hay nada para responder, y
 * eso se sabe. `undefined`: todavía no se sabe, o la lectura falló.
 */
export function loLeido<T, S>(r: Resultado<{ readonly data: T }> | null, sinPermiso: S): T | S | undefined {
  if (r === null) return undefined;
  if (r.ok) return r.datos.data;
  return faltaElA3(r) ? sinPermiso : undefined;
}

export async function leerQuienVe(cliente: ApiDePerfil, token: string): Promise<Resultado<FotoDePerfil>> {
  const [cuenta, propuesta, vinculos, consentimientos, historia, compartido] = await Promise.all([
    cliente.consultarCuenta(token),
    cliente.loQueSePuedeCompartir(token),
    leerTodas((cursor) => cliente.consultarVinculos(token, { cursor })),
    leerTodas((cursor) => cliente.consultarConsentimientos(token, { state: 'ACTIVE', cursor })),
    cliente.miHistoriaAnterior(token),
    cliente.misResumenesCompartidos(token),
  ]);
  if (!cuenta.ok) return cuenta;
  if (!propuesta.ok) return propuesta;
  if (!vinculos.ok) return vinculos;
  if (!consentimientos.ok) return consentimientos;
  const identidad = cuenta.datos.data.identityId;
  return {
    ok: true,
    datos: {
      identidad,
      propuesta: propuesta.datos.data,
      vinculos: vinculos.datos.filter((v) => v.advisee.identityId === identidad),
      consentimientos: consentimientos.datos,
      historia: historia.ok ? historia.datos.data : null,
      compartido: compartido.ok ? compartido.datos.data : null,
    },
  };
}

/** Los pedidos de vínculo que esperan una respuesta de la persona: los que inició un profesional y siguen pendientes. */
export async function leerSolicitudesRecibidas(cliente: Pick<typeof api, 'consultarSolicitudes'>, token: string): Promise<Resultado<readonly SolicitudDeVinculo[]>> {
  const r = await leerTodas((cursor) => cliente.consultarSolicitudes(token, { state: 'PENDIENTE', cursor }));
  return r.ok ? { ok: true, datos: r.datos.filter((s) => s.initiatedBy === 'PROFESSIONAL') } : r;
}
