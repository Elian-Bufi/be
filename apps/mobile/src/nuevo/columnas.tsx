/**
 * Dos bloques de una pantalla: en el teléfono, uno debajo del otro; en una computadora, uno al lado del otro. Es siempre el
 * mismo armado con otra dirección, así que achicar la ventana no vuelve a montar nada.
 *
 * El primero es lo que se mira o se decide; el segundo, lo que se recorre. El orden del teclado y del lector es el mismo en
 * los dos lugares.
 */
import type { ReactNode } from 'react';
import { View, type DimensionValue } from 'react-native';
import { ESPACIO, estilosPorTema } from './tema';
import { useEsCompu } from './usar-compu';

export function Columnas({
  primera,
  segunda,
  parte = '46%',
  tope,
  separacion = ESPACIO.medio,
}: {
  readonly primera: ReactNode;
  readonly segunda: ReactNode;
  /** Qué parte del ancho toma la primera en la computadora, y hasta cuánto; la segunda ocupa el resto. */
  readonly parte?: DimensionValue;
  readonly tope?: number;
  /** El aire entre los dos bloques en el teléfono, y entre las piezas de cada uno. */
  readonly separacion?: number;
}) {
  const compu = useEsCompu();
  return (
    <View style={compu ? estilos.fila : { gap: separacion }}>
      <View style={[{ gap: separacion }, compu && { width: parte, maxWidth: tope }]}>{primera}</View>
      <View style={[{ gap: separacion }, compu && estilos.resto]}>{segunda}</View>
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.enorme },
  resto: { flex: 1, minWidth: 0 },
}));
