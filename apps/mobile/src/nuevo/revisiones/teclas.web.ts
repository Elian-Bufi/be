/** Pasar de parte con las flechas del teclado, en la computadora. Con algo escrito a mano en foco, las flechas son de eso. */
interface TeclaDelNavegador {
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly target: { readonly tagName?: string; readonly isContentEditable?: boolean } | null;
}
interface VentanaDelNavegador {
  addEventListener(tipo: 'keydown', f: (evento: TeclaDelNavegador) => void): void;
  removeEventListener(tipo: 'keydown', f: (evento: TeclaDelNavegador) => void): void;
}

export function escucharLasFlechas(alTocar: (hacia: 'atras' | 'adelante') => void): () => void {
  const ventana = globalThis as unknown as VentanaDelNavegador;
  const escuchar = (e: TeclaDelNavegador) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    if (e.key === 'ArrowRight') alTocar('adelante');
    else if (e.key === 'ArrowLeft') alTocar('atras');
  };
  ventana.addEventListener('keydown', escuchar);
  return () => ventana.removeEventListener('keydown', escuchar);
}
