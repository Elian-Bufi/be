/**
 * En qué momento está la app, para el marco que rodea a la pantalla. Es lógica pura: la raíz (App.tsx) dice qué sabe y el
 * marco de cada versión decide cómo se ve.
 *
 * - **`app`**: con la sesión abierta y nada pendiente. Lleva los destinos y la campana.
 * - **`acceso`**: la persona hace algo para entrar: la bienvenida, Iniciar sesión, Crear cuenta, Recuperar el acceso,
 *   «Antes de seguir» y la presentación.
 * - **`espera`**: la app pregunta algo y la persona no hace nada. Dura un instante cada vez que se abre, así que no muestra lo
 *   que después no va a estar.
 */
export type MomentoDeLaApp = 'app' | 'acceso' | 'espera';

export function momentoDeLaApp(e: {
  /** Con la sesión verificada, sin nada pendiente y la presentación vista. */
  readonly conSesion: boolean;
  /** Se está comprobando la sesión guardada, o no se pudo. */
  readonly recuperando: boolean;
  /** Con sesión, y todavía sin saber si falta algo para seguir o si ya se vio la presentación. */
  readonly preguntando: boolean;
}): MomentoDeLaApp {
  if (e.conSesion) return 'app';
  return e.recuperando || e.preguntando ? 'espera' : 'acceso';
}
