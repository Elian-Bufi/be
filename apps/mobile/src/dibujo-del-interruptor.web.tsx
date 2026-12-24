/**
 * App web: el dibujo de un interruptor, con los colores de la app (ver `dibujo-del-interruptor.tsx`). Es solo un dibujo: `aria-hidden`
 * lo saca del lector y no hay nada adentro que se recorra con el teclado. El control es la fila que lo contiene.
 *
 * Prendido y apagado se distinguen sin el color: la perilla cambia de lado y de tamaño. Apagado, el contorno usa el borde
 * de los controles, que llega a 3:1 en los dos temas.
 */
import { View } from 'react-native';
import { estilosPorTema } from './ui';

/** El navegador acompaña el cambio; React Native no conoce estas propiedades, por eso no están en su tipo. */
const SUAVE = { transitionProperty: 'background-color, border-color, transform, width, height', transitionDuration: '140ms' } as object;

export function DibujoDelInterruptor({ prendido, deshabilitado }: { prendido: boolean; deshabilitado?: boolean }) {
  return (
    <View aria-hidden pointerEvents="none" style={[estilos.pista, SUAVE, prendido && estilos.pistaPrendida, deshabilitado && estilos.deshabilitado]}>
      <View style={[estilos.perilla, SUAVE, prendido && estilos.perillaPrendida]} />
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  pista: { width: 44, height: 26, borderRadius: 13, borderWidth: 2, borderColor: COLOR.bordeControl, backgroundColor: COLOR.superficieElevada, justifyContent: 'center', paddingHorizontal: 3 },
  pistaPrendida: { borderColor: COLOR.acento, backgroundColor: COLOR.acento },
  perilla: { width: 14, height: 14, borderRadius: 9, backgroundColor: COLOR.bordeControl },
  // Ancho útil: 44 menos los dos bordes de 2 y los dos rellenos de 3; la perilla de 18 llega justo al otro lado.
  perillaPrendida: { width: 18, height: 18, backgroundColor: COLOR.botonTexto, transform: [{ translateX: 16 }] },
  deshabilitado: { opacity: 0.5 },
}));
