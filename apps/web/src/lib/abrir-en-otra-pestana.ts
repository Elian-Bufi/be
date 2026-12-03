'use client';

/**
 * DL-218 · abrir un archivo privado (el certificado de un pedido para ser profesional) en una pestaña nueva. La ruta de
 * lectura firmada llega después de pedir el acceso, y un `window.open` que llega tarde lo bloquea el navegador: la pestaña
 * se abre en el clic, vacía, y recibe la dirección cuando llega. Si el acceso falla, se cierra. La pestaña nueva no
 * conserva una referencia a esta (`opener`).
 */
export async function abrirEnOtraPestana(pedirLaRuta: () => Promise<string | null>): Promise<boolean> {
  const ventana = typeof window === 'undefined' ? null : window.open('', '_blank');
  const url = await pedirLaRuta();
  if (!url) {
    ventana?.close();
    return false;
  }
  if (!ventana) {
    // Sin la pestaña en blanco (un navegador que no la deja abrir), se intenta directo.
    return window.open(url, '_blank', 'noopener') !== null;
  }
  ventana.opener = null;
  ventana.location.href = url;
  return true;
}
