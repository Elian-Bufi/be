/**
 * Una columna de un gráfico, en «Punta» (Dirección, 2026-12-23): el cuerpo suave, que se apaga hacia la base, y una raya donde
 * termina. Sin borde ni brillo. Es la misma receta que la web (`.be-en-punta`). El ancho lo da quien la usa.
 */
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const RAYA = 2;

export function ColumnaEnPunta({ alto, color }: { readonly alto: number; readonly color: string }) {
  const id = `punta${useId().replace(/[^\w-]/g, '')}`;
  return (
    <View style={[estilos.columna, { height: alto }]}>
      <Svg width="100%" height={alto}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={color} stopOpacity={0.3} />
            <Stop offset={1} stopColor={color} stopOpacity={0.12} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={alto} fill={`url(#${id})`} />
      </Svg>
      <View style={[estilos.raya, { backgroundColor: color }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  columna: { width: '100%', overflow: 'hidden', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  raya: { position: 'absolute', left: 0, right: 0, top: 0, height: RAYA },
});
