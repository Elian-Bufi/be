/**
 * La línea chica de una medida: todas las tomas del año en su fecha, con la que se mira marcada en celeste. No tiene ejes ni
 * se toca: acompaña al número, y el gráfico entero está a un toque. Una toma sin la medida corta la línea; no se une lo que
 * no se midió.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { dibujarLaFila, posicionesDeLasTomas, type FilaDelMismoTiempo } from '../../medidas-en-el-mismo-tiempo';
import { COLOR, type PaletaNueva } from '../tema';

export function LineaChica({
  fila,
  tomas,
  elegida,
  ancho,
  alto,
  color = 'antropometria2',
}: {
  readonly fila: Pick<FilaDelMismoTiempo, 'valores' | 'tramos'>;
  readonly tomas: readonly { readonly instante: number }[];
  /** El lugar de la toma que se mira, entre las del año; -1 si no está. */
  readonly elegida: number;
  readonly ancho: number;
  readonly alto: number;
  readonly color?: keyof PaletaNueva;
}) {
  const posiciones = useMemo(() => posicionesDeLasTomas(tomas), [tomas]);
  if (ancho <= 0 || fila.valores.filter((v) => v !== null).length < 2) return <View style={{ height: alto }} />;
  const { puntos, lineas } = dibujarLaFila(fila, posiciones, { ancho, alto, izquierda: 4, derecha: 4, arriba: 5, abajo: 5 });
  return (
    <View style={{ height: alto }} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={ancho} height={alto}>
        {lineas.map((l) => (
          <Line key={`${l.x1}-${l.y1}`} {...l} stroke={COLOR[color]} strokeWidth={1.6} strokeLinecap="round" />
        ))}
        {puntos.map((p) =>
          p.indice === elegida ? (
            <Circle key={p.indice} cx={p.x} cy={p.y} r={3.6} fill={COLOR.superficie} stroke={COLOR.accion} strokeWidth={1.8} />
          ) : (
            <Circle key={p.indice} cx={p.x} cy={p.y} r={1.7} fill={COLOR[color]} />
          ),
        )}
      </Svg>
    </View>
  );
}
