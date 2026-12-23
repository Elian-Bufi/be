/**
 * App web: lo «guardado en el teléfono» no sobrevive a recargar ni a cerrar la pestaña. Se guarda cifrado, y en la web la
 * clave que lo descifra vive en la memoria de la pestaña (`almacen-seguro.web.ts`). Mientras haya un formulario escrito sin
 * enviar, o algo del entrenamiento que la API todavía no tiene, el navegador pregunta antes.
 *
 * - **Se mira en los almacenes, no en cada pantalla:** lo escrito sigue ahí al ir a Inicio, y recargar desde Inicio también
 *   lo pierde.
 * - **La pregunta de la app al salir no cambia:** dentro de la misma pestaña, lo guardado vuelve.
 * - **En la APK no cambia nada:** la clave está en el almacenamiento seguro y lo guardado sobrevive. Ahí el aviso de la
 *   pestaña no existe (`aviso-al-cerrar.ts`).
 *
 * Es un componente que no dibuja nada, y no un hook de la raíz: así un cambio acá no vuelve a dibujar toda la app.
 */
import { useSyncExternalStore } from 'react';
import { tieneAlgoSinEnviar } from './almacen-de-entrenamiento';
import { useSePierdeAlRecargar } from './cambios-sin-guardar';
import { entrenamientoLocal } from './entrenamiento-en-curso';
import { borradoresDeFormularios } from './formularios-en-el-telefono';

export function LoQueSePierdeAlRecargar(): null {
  useSePierdeAlRecargar(useSyncExternalStore(borradoresDeFormularios.suscribir, borradoresDeFormularios.hayEscritos));
  useSePierdeAlRecargar(useSyncExternalStore(entrenamientoLocal.suscribir, () => entrenamientoLocal.sesiones().some(tieneAlgoSinEnviar)));
  return null;
}
