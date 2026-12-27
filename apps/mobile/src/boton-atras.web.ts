/**
 * En el navegador no hay botón de Android. El de react-native-web tampoco hace nada, pero escribe un error en la consola en
 * cada carga. El «atrás» del navegador está en `atras-del-navegador.web.ts`.
 */
export const BackHandler = {
  addEventListener: (_evento: 'hardwareBackPress', _atras: () => boolean | null | undefined): { remove(): void } => ({ remove() {} }),
  exitApp(): void {},
};
