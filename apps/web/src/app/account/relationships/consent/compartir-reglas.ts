/**
 * Website · la pantalla única de los permisos del vínculo (DL-176, DL-239). Las reglas de la pantalla (lo que viene
 * marcado, lo que depende de qué, lo que se dice de cada cosa, el aviso de que el profesional todavía no puede trabajar)
 * son las mismas que en la APK y viven en el dominio (`permisos-del-vinculo.ts`). Acá queda lo propio del website: la
 * dirección de la pantalla y el rechazo, leído de un `Resultado` del cliente.
 */
import { rechazoAlCompartir, type RechazoAlCompartir, type Resultado } from '@be/domain';

/** La dirección de la pantalla, desde el vínculo (`recien=1`: se llegó aceptándolo, y arriba lo dice). */
export const direccionDeLaPantalla = (vinculoId: string, recienAceptado = false): string => `/account/relationships/consent?id=${encodeURIComponent(vinculoId)}${recienAceptado ? '&recien=1' : ''}`;

/** Lo que dice un rechazo del toque (API-CMP-02), y qué se ofrece después. */
export function rechazoDelToque(r: Resultado<unknown>): RechazoAlCompartir {
  if (r.ok) return rechazoAlCompartir({ codigo: 'DESCONOCIDO' });
  if (r.tipo !== 'API') return rechazoAlCompartir({ sinRespuesta: true });
  return rechazoAlCompartir({ codigo: r.codigo });
}
