/**
 * El «atrás» del navegador en la app web (PLAN-APP-WEB §2.2): el botón de Android en Chrome, el gesto del iPhone y la
 * flecha de la PC. Sin esto, salen de la app: la navegación de BE vive en la memoria, no en la URL.
 *
 * Se deja una entrada de más en el historial. Al volver, si la app tiene adónde ir, va (con el mismo cuidado que el
 * botón de Android: pregunta si hay algo escrito sin guardar) y vuelve a dejar la entrada. Si no tiene adónde (Inicio,
 * Bienvenida), sigue hacia atrás y decide el navegador, como en Android decide el sistema.
 *
 * Con una ventana abierta (una hoja, un menú, una pregunta), «atrás» la cierra a ella y no toca la pantalla, como en
 * Android. Allá el sistema se lo dice al `Modal`; acá react-native-web solo escucha Escape, así que se le manda eso. Una
 * ventana que en ese momento no se puede cerrar (está enviando algo) se queda, y «atrás» no hace nada más.
 */
interface Historial {
  pushState(estado: unknown, titulo: string): void;
  back(): void;
}
interface Documento {
  querySelector(selector: string): unknown;
  dispatchEvent(evento: unknown): boolean;
}
interface Ventana {
  readonly history: Historial;
  readonly document: Documento;
  readonly KeyboardEvent: new (tipo: 'keyup', datos: { readonly key: string }) => unknown;
  addEventListener(tipo: 'popstate', f: () => void): void;
  removeEventListener(tipo: 'popstate', f: () => void): void;
}

const MARCA = { be: 'atras' } as const;
/** El `Modal` de arriba, como lo escribe react-native-web. */
const VENTANA_ABIERTA = '[role="dialog"][aria-modal="true"]';
let armada = false;

function cerrarLaVentanaAbierta(ventana: Ventana): boolean {
  if (!ventana.document.querySelector(VENTANA_ABIERTA)) return false;
  ventana.document.dispatchEvent(new ventana.KeyboardEvent('keyup', { key: 'Escape' }));
  return true;
}

export function escucharAtrasDelNavegador(atras: () => boolean): () => void {
  const ventana = (globalThis as { window?: Ventana }).window;
  if (!ventana) return () => {};
  // Una sola entrada de más, aunque la raíz vuelva a suscribirse.
  if (!armada) {
    ventana.history.pushState(MARCA, '');
    armada = true;
  }
  const alVolver = () => {
    if (cerrarLaVentanaAbierta(ventana) || atras()) {
      ventana.history.pushState(MARCA, '');
      return;
    }
    armada = false;
    ventana.history.back();
  };
  ventana.addEventListener('popstate', alVolver);
  return () => ventana.removeEventListener('popstate', alVolver);
}
