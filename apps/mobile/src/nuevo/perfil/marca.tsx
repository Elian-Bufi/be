/**
 * El círculo que dice si un profesional ve algo tuyo. Es el mismo en la tarjeta de Perfil, en la tabla de «Quién ve qué» y
 * en su referencia:
 *
 * - **lleno, en el color del área:** lo ve;
 * - **con borde, y el motivo adentro:** está compartido y hoy no se ve (en pausa, o falta un permiso);
 * - **punteado:** no lo ve. Punteado es, en todo BE, lo que no está.
 *
 * El color nunca va solo: el relleno, el borde y el punteado se distinguen sin él, y el lector de pantalla lo dice con
 * palabras desde el control que lo contiene.
 */
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { COLOR, estilosPorTema, type PaletaNueva } from '../tema';
import { iconoDeLaFila, type FilaDeDatos, type LoQueVe } from './quien-ve';

export type EstadoDeLaMarca = 'lo-ve' | 'compartido' | 'no';
export const estadoDeLaMarca = (c: Pick<LoQueVe, 'loVe' | 'compartido'>): EstadoDeLaMarca => (c.loVe ? 'lo-ve' : c.compartido ? 'compartido' : 'no');

/** El color de lo que se comparte: el de su área; lo que no es de un área va en tinta. */
export function colorDeLaFila(fila: FilaDeDatos): keyof PaletaNueva {
  if (fila.endsWith(':NUTRICION')) return 'nutricion2';
  if (fila.endsWith(':ENTRENAMIENTO')) return 'entrenamiento2';
  if (fila.endsWith(':ANTROPOMETRIA')) return 'antropometria2';
  return 'tinta';
}

export function Marca({
  fila,
  estado,
  diametro,
  enPausa = false,
  sePuede = false,
  queDice,
}: {
  readonly fila: FilaDeDatos;
  readonly estado: EstadoDeLaMarca;
  readonly diametro: number;
  readonly enPausa?: boolean;
  /** Se puede compartir tocándola: lo dice un «más» adentro del punteado. */
  readonly sePuede?: boolean;
  /** Lo que lleva adentro: qué dato es (en la tarjeta) o si lo ve (en la tabla, donde la fila ya dice qué dato es). */
  readonly queDice: 'dato' | 'si-lo-ve';
}) {
  const forma = { width: diametro, height: diametro, borderRadius: diametro / 2 };
  const tamano = Math.round(diametro * 0.54);
  const motivo: NombreDeIconoNuevo = enPausa ? 'pausa' : 'candado';
  const icono = queDice === 'dato' ? iconoDeLaFila(fila) : estado === 'lo-ve' ? 'ver' : estado === 'compartido' ? motivo : sePuede ? 'mas' : null;
  return (
    <View style={[estilos.marca, forma, estado === 'lo-ve' && { backgroundColor: COLOR[colorDeLaFila(fila)] }, estado === 'compartido' && estilos.conBorde]} pointerEvents="none">
      {estado === 'no' ? (
        <Svg width={diametro} height={diametro} style={estilos.punteado}>
          <Circle cx={diametro / 2} cy={diametro / 2} r={diametro / 2 - 1} fill="none" stroke={COLOR.bordeBoton} strokeWidth={1.5} strokeDasharray="1.5 4.5" strokeLinecap="round" />
        </Svg>
      ) : null}
      {icono ? <Icono nombre={icono} tamano={tamano} color={estado === 'lo-ve' ? 'fondo' : 'tenue'} /> : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  marca: { alignItems: 'center', justifyContent: 'center' },
  conBorde: { borderWidth: 1.5, borderColor: C.bordeBoton },
  punteado: { position: 'absolute', left: 0, top: 0 },
}));
