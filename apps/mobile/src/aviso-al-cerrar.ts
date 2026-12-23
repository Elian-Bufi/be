/**
 * Recargar o cerrar la pestaña con algo escrito sin guardar (app web; DL-117, sin pérdidas silenciosas). En el teléfono no
 * hace nada: no hay pestaña, y las salidas de la app ya preguntan (`cambios-sin-guardar.tsx`). La versión del navegador
 * está en `aviso-al-cerrar.web.ts`, que Metro elige solo en la web.
 *
 * `hayAlgo` se consulta recién al cerrar. Devuelve cómo dejar de escuchar. Quien llama escucha solo mientras hay cambios
 * (`useCambiosSinGuardar`, vía `aviso-mientras-hay-cambios.ts`, y `useSePierdeAlRecargar`).
 */
export function avisarAlCerrarLaPestana(hayAlgo: () => boolean): () => void {
  void hayAlgo;
  return () => {};
}
