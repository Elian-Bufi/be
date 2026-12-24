/**
 * Los degradés de la receta de vidrio (`experimental_background*` de React Native), para la plataforma donde corre la app.
 *
 * En la APK van tal cual: los dibuja Android. En la web esas propiedades no existen y react-native-web las descarta sin
 * avisar; `fondo-dibujado.web.ts`, que Metro elige solo en la web, las pasa a CSS. Sin eso faltaban el fondo con sus luces,
 * el brillo de las tarjetas, el degradé del botón principal y el desvanecido de la cabecera, y en Claro quedaba la letra
 * oscura sobre la página oscura.
 *
 * Toda vista que lleve uno de esos degradés pasa su estilo por acá (`fondo-dibujado.test.ts` lo revisa).
 */
export const fondoDibujado = <T extends object>(estilo: T): T => estilo;

/** El color de la página que sostiene a la app (web). En la APK, el de la ventana lo pone `app.config.ts`. */
export function pintarLaPagina(color: string): void {
  void color;
}
