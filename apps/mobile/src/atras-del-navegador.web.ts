/**
 * El «atrás» del navegador en la app web (PLAN-APP-WEB §2.2): el botón de Android en Chrome, el gesto del iPhone y la
 * flecha de la PC. Sin esto, salen de la app: la navegación de BE vive en la memoria, no en la URL.
 *
 * Se deja una entrada de más en el historial. Al volver, si la app tiene adónde ir, va (con el mismo cuidado que el
 * botón de Android: pregunta si hay algo escrito sin guardar) y vuelve a dejar la entrada. Si no tiene adónde (Inicio,
 * Bienvenida), sigue hacia atrás y decide el navegador, como en Android decide el sistema.
 */
interface Historial {
  pushState(estado: unknown, titulo: string): void;
  back(): void;
}
interface Ventana {
  readonly history: Historial;
  addEventListener(tipo: 'popstate', f: () => void): void;
  removeEventListener(tipo: 'popstate', f: () => void): void;
}

const MARCA = { be: 'atras' } as const;
let armada = false;

export function escucharAtrasDelNavegador(atras: () => boolean): () => void {
  const ventana = (globalThis as { window?: Ventana }).window;
  if (!ventana) return () => {};
  // Una sola entrada de más, aunque la raíz vuelva a suscribirse.
  if (!armada) {
    ventana.history.pushState(MARCA, '');
    armada = true;
  }
  const alVolver = () => {
    if (atras()) {
      ventana.history.pushState(MARCA, '');
      return;
    }
    armada = false;
    ventana.history.back();
  };
  ventana.addEventListener('popstate', alVolver);
  return () => ventana.removeEventListener('popstate', alVolver);
}
