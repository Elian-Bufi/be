/**
 * Cuándo una pantalla del website muestra un ejemplo y con qué datos (DL-211), sin React: lo prueban
 * `test/ejemplos-en-los-vacios.test.mjs` y las pantallas lo usan tal cual.
 * - **Solo ante un vacío confirmado:** la lectura llegó, no trajo nada y la última vez no falló. Mientras carga, con una
 *   falla (también la de un «Actualizar» que dejó a la vista lo anterior) o sin acceso, nunca.
 * - **En el escritorio, solo si no acompañás a nadie:** con una persona real, el ejemplo desaparece de todas las tarjetas,
 *   aunque alguna siga vacía. Lo real y lo inventado nunca se mezclan en la misma pantalla.
 * - **Las cifras nunca son de ejemplo:** el encabezado del Espacio sigue diciendo 0.
 * Los datos salen del dominio (`ejemplos.ts`), con la forma de las respuestas, y se arman acá como las listas leídas.
 */
import { carteraDeEjemplo, vinculosDeEjemplo, type PendienteDeCartera, type Vinculo } from '@be/domain';

/** Una lista como la tienen las pantallas (`EstadoDeListaCompleta`, `EstadoDeLista` o una lectura propia). */
interface LecturaDeLista {
  readonly tipo: string;
  readonly items?: readonly unknown[];
  readonly fallaAlActualizar?: unknown;
  /** `false` si quedan páginas sin leer: entonces no se sabe que no hay nadie. */
  readonly completa?: boolean;
}

/** La lectura llegó, sin nada, y la última vez no falló. */
export function vacioConfirmado(lectura: LecturaDeLista): boolean {
  return lectura.tipo === 'listo' && Array.isArray(lectura.items) && lectura.items.length === 0 && !lectura.fallaAlActualizar;
}

/**
 * El escritorio de un profesional que todavía no acompaña a nadie: los vínculos se leyeron y no hay ninguna persona en el
 * directorio (`personas`, ya separadas de los vínculos donde la cuenta es la asesorada), y la cartera se leyó vacía.
 */
export function escritorioSinNadie({ cartera, vinculos, personas }: { cartera: LecturaDeLista; vinculos: LecturaDeLista; personas: number | null }): boolean {
  return vacioConfirmado(cartera) && cartera.completa !== false && vinculos.tipo === 'listo' && !vinculos.fallaAlActualizar && vinculos.completa !== false && personas === 0;
}

/** Una lista leída entera y estable, como la arma `useListaCompleta`: el ejemplo se dibuja con las mismas piezas. */
function leida<P extends { readonly data: readonly unknown[] }>(primera: P) {
  return { tipo: 'listo', items: primera.data as P['data'], primera, completa: true, consultado: new Date(0), actualizando: false, fallaAlActualizar: null } as const;
}

/** La cartera de ejemplo, como la lee el Espacio (`PaginaDeCartera`): los pendientes y lo que la respuesta dice además. */
export function carteraLeidaDeEjemplo(hoy: string) {
  const { data, page } = carteraDeEjemplo(hoy);
  const { items, ...meta } = data;
  return leida({ data: items as readonly PendienteDeCartera[], page, meta });
}

/** Las personas de ejemplo, como las lee el directorio. `profesional` es la cuenta que mira. */
export function vinculosLeidosDeEjemplo(profesional: { identityId: string; displayName: string }, hoy: string) {
  return leida(vinculosDeEjemplo(profesional, hoy) as { data: readonly Vinculo[]; page: { limit: number; nextCursor: string | null; hasMore: boolean } });
}
