/**
 * Recargar o cerrar la pestaña con algo escrito sin guardar: pregunta el navegador, con su propio aviso, igual que en el
 * website (`apps/web/src/components/salida-segura.tsx`). El texto es el del navegador y no se puede cambiar.
 *
 * Límite: en los teléfonos el navegador no siempre avisa (por ejemplo, si la persona cambia de app y la cierra desde el
 * administrador de tareas). Por eso no reemplaza a las preguntas de la app ni a los borradores guardados.
 */
interface EventoDeCierre {
  preventDefault(): void;
  returnValue: unknown;
}
interface Ventana {
  addEventListener(tipo: 'beforeunload', f: (evento: EventoDeCierre) => void): void;
  removeEventListener(tipo: 'beforeunload', f: (evento: EventoDeCierre) => void): void;
}

export function avisarAlCerrarLaPestana(hayAlgo: () => boolean): () => void {
  const ventana = (globalThis as { window?: Ventana }).window;
  if (!ventana) return () => {};
  const alCerrar = (evento: EventoDeCierre) => {
    if (!hayAlgo()) return;
    evento.preventDefault();
    // Los navegadores viejos miran este valor en lugar de `preventDefault`.
    evento.returnValue = true;
  };
  ventana.addEventListener('beforeunload', alCerrar);
  return () => ventana.removeEventListener('beforeunload', alCerrar);
}
