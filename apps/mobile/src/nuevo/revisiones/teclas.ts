/**
 * Pasar de parte con las flechas del teclado. En el teléfono no hace nada: se pasa con los botones de abajo. La versión del
 * navegador está en `teclas.web.ts`, que Metro elige solo en la web.
 */
export function escucharLasFlechas(alTocar: (hacia: 'atras' | 'adelante') => void): () => void {
  void alTocar;
  return () => {};
}
