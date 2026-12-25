/**
 * El texto de la versión nueva, con las clases del kit: cada una fija la letra, el tamaño, el alto del renglón y el ajuste
 * entre letras. Una pantalla elige la clase por lo que el texto es (una cifra, una nota, una hora), no por su tamaño.
 *
 * Crece con la letra que la persona eligió en su teléfono, sin tope, salvo lo que va en un lugar fijo (la cabecera, la
 * barra y la frase del aro), que lo declara con `maxFontSizeMultiplier`. `android_hyphenationFrequency="normal"`: si una
 * palabra no entra, Android la corta con guion (0.36 · C, la misma regla de `../ui.tsx`).
 */
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { LETRA } from './letra';
import { COLOR, type PaletaNueva } from './tema';

const clase = (fontFamily: string, fontSize: number, lineHeight: number, juntas = 0): TextStyle => ({
  fontFamily,
  fontSize,
  lineHeight,
  // En el kit va en `em`; en el teléfono, en puntos.
  ...(juntas === 0 ? {} : { letterSpacing: Math.round(juntas * fontSize * 100) / 100 }),
  // Android le suma a cada texto el aire que trae el archivo de la letra: con los altos de renglón del kit, sobra.
  includeFontPadding: false,
});

export const CLASES = StyleSheet.create({
  /** La frase que dice qué toca ahora: «Ahora, almuerzo». */
  frase: clase(LETRA.tituloFino, 34, 40, -0.035),
  /** La palabra de la frase que importa, en cursiva. */
  realce: clase(LETRA.realce, 39, 40, -0.02),
  /** Las mismas dos, en una computadora: la frase es lo primero que se lee desde lejos. */
  fraseGrande: clase(LETRA.tituloFino, 62, 66, -0.035),
  realceGrande: clase(LETRA.realce, 70, 70, -0.02),
  /** Las mismas, si el nombre es largo. */
  fraseMediana: clase(LETRA.tituloFino, 42, 46, -0.03),
  realceMediana: clase(LETRA.realce, 47, 48, -0.02),
  pantalla: clase(LETRA.titulo, 24, 30, -0.02),
  seccion: clase(LETRA.titulo, 17, 24, -0.01),
  cifra: clase(LETRA.titulo, 24, 26, -0.04),
  cifraGrande: clase(LETRA.titulo, 34, 38, -0.04),
  nombre: clase(LETRA.textoFuerte, 17, 24, -0.011),
  lectura: clase(LETRA.texto, 17, 24, -0.011),
  boton: clase(LETRA.textoFuerte, 17, 22, -0.011),
  botonChico: clase(LETRA.textoFuerte, 14, 18, -0.006),
  nota: clase(LETRA.texto, 14, 20, -0.006),
  notaFuerte: clase(LETRA.textoFuerte, 14, 20, -0.006),
  /** Las etiquetas de la barra de abajo. */
  zona: clase(LETRA.textoFuerte, 12, 16, -0.015),
  /** Una hora, una unidad o un número de una tabla. */
  dato: clase(LETRA.dato, 14, 18),
  datoChico: clase(LETRA.dato, 12, 16),
});
export type ClaseDeTexto = keyof typeof CLASES;

export interface PropsDeTexto extends TextProps {
  readonly clase?: ClaseDeTexto;
  /** Un color del tema; si no se dice, `tinta`. */
  readonly color?: keyof PaletaNueva;
}

export function Texto({ clase: cual = 'lectura', color = 'tinta', style, ...resto }: PropsDeTexto) {
  return <Text android_hyphenationFrequency="normal" {...resto} style={[CLASES[cual], { color: COLOR[color] }, style]} />;
}
