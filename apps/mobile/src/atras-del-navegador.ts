/**
 * El «atrás» del navegador (app web, PLAN-APP-WEB §2.2). En el teléfono no hace nada: el botón atrás de Android llega por
 * `BackHandler` (App.tsx). La versión del navegador está en `atras-del-navegador.web.ts`, que Metro elige solo en la web.
 *
 * `atras` es el mismo del botón de Android: vuelve si hay adónde (y lo consume) o devuelve `false` y decide el sistema.
 * Devuelve cómo dejar de escuchar.
 */
export function escucharAtrasDelNavegador(atras: () => boolean): () => void {
  void atras;
  return () => {};
}
