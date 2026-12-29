/**
 * Las dos versiones de la app (decisión de Dirección del 2026-12-24): la de siempre, que es la que se presentó en la
 * tesis y queda guardada tal como está, y la nueva, que se arma en `src/nuevo/`. Conviven en la misma APK: la persona
 * elige cuál usar en Perfil, y la elección queda en ese teléfono, como los colores de la app (`apariencia.tsx`).
 *
 * - **Comparten todo menos el dibujo:** la sesión, las rutas (`navegacion.ts`), las lecturas y lo guardado en el teléfono.
 *   Cambiar de una a la otra no pide entrar de nuevo ni pierde un entrenamiento en curso.
 * - **Lo de siempre no conoce a lo nuevo:** ninguna pieza de afuera de `src/nuevo/` lo importa, salvo `App.tsx`, que es
 *   donde se elige qué se dibuja. `scripts/version-nueva-de-la-app.test.cjs` lo comprueba. Por eso esta elección vive acá
 *   y no en `nuevo/`: la usan las dos.
 * - **Empieza en la nueva** en esta APK de prueba (OK de Dirección del 2026-12-29); en las demás ramas, en la de siempre. Es el único lugar donde se cambia.
 *
 * Puro: sin React ni el teléfono. Lo prueba `version.test.ts`.
 */
export const VERSIONES = ['tesis', 'nueva'] as const;
export type Version = (typeof VERSIONES)[number];

export const VERSION_PREDETERMINADA: Version = 'nueva';

/** Dónde queda guardada en el teléfono. Es solo de la app: el website lleva la suya. */
export const CLAVE_DE_VERSION = 'be-version';

/** Cómo se llama cada una para quien usa la app: «tesis» es un nombre de adentro. */
export const NOMBRE_DE_LA_VERSION: Readonly<Record<Version, string>> = { tesis: 'La de siempre', nueva: 'La nueva' };

/**
 * En el sitio de prueba de la app nueva (`be-app-nueva`, 2026-12-28) se empieza en la nueva: para eso está. En cualquier otro
 * lugar, y en la APK, que no tiene dirección, en la predeterminada.
 */
export const versionDeEntrada = (sitio: string | undefined): Version => (sitio === 'be-app-nueva.onrender.com' ? 'nueva' : VERSION_PREDETERMINADA);

export const esVersion = (valor: unknown): valor is Version => VERSIONES.includes(valor as Version);

/** Lo guardado en el teléfono, o la de entrada si no hay nada o si es un valor que esta app no conoce. */
export const versionGuardada = (guardado: unknown, deEntrada: Version = VERSION_PREDETERMINADA): Version => (esVersion(guardado) ? guardado : deEntrada);

/**
 * Qué se dibuja. La nueva necesita sus letras: mientras se leen, se sigue viendo la que estaba, así nada cambia de tamaño
 * a la vista. Si no llegaron a tiempo, se dibuja igual, con las del teléfono (`letra.ts`).
 */
export const versionALaVista = (elegida: Version, letrasListas: boolean): Version => (elegida === 'nueva' && !letrasListas ? 'tesis' : elegida);
