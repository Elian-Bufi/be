/**
 * El dibujo de un interruptor: no se toca ni lo recorre el lector. La fila entera que lo contiene es el control (con su
 * papel, su etiqueta y su estado, `para-el-lector.ts`); esto solo muestra cómo está.
 *
 * En la web lo dibuja `dibujo-del-interruptor.web.tsx`: el de react-native-web es una casilla del navegador que se recorre aparte con
 * el teclado, y pone la perilla de un verde que no es de la app.
 */
import { Switch, View } from 'react-native';
import { COLOR } from './ui';

export function DibujoDelInterruptor({ prendido, deshabilitado }: { prendido: boolean; deshabilitado?: boolean }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Switch value={prendido} disabled={deshabilitado} trackColor={{ false: COLOR.borde, true: COLOR.acento }} />
    </View>
  );
}
