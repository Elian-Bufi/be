/**
 * La guía para sacarse la foto: cómo pararse de frente, de perfil o de espalda, con el cuerpo de BE.
 *
 * - **Sola o de referencia:** la figura, de mujer o de hombre según el perfil. Sin ese dato, el contorno neutro.
 * - **Encima de una foto:** solo el contorno, con un borde del color del fondo por debajo: se ve sobre cualquier foto y no la tapa.
 * - **De espalda,** el contorno lleva la línea de la columna: sin ella es igual al de frente.
 */
import { Image, type ImageSourcePropType } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { PoseDeChequeo } from '@be/domain';
import { CONTORNO_DE_LA_POSE } from './contornos-de-la-pose';
import { OPACIDAD_DE_LA_GUIA, tamanoDeLaFigura, type FiguraDeLaGuia, type GuiaDeLaPose, type ModoDeLaGuia } from './fotos-de-chequeo-en-el-telefono';

export const IMAGEN_DE_LA_GUIA: Readonly<Record<FiguraDeLaGuia, ImageSourcePropType>> = {
  MUJER_FRENTE: require('../assets/figura/guia-mujer-frente.webp') as ImageSourcePropType,
  MUJER_PERFIL: require('../assets/figura/guia-mujer-perfil.webp') as ImageSourcePropType,
  MUJER_ESPALDA: require('../assets/figura/guia-mujer-espalda.webp') as ImageSourcePropType,
  HOMBRE_FRENTE: require('../assets/figura/guia-hombre-frente.webp') as ImageSourcePropType,
  HOMBRE_PERFIL: require('../assets/figura/guia-hombre-perfil.webp') as ImageSourcePropType,
  HOMBRE_ESPALDA: require('../assets/figura/guia-hombre-espalda.webp') as ImageSourcePropType,
};

/** De quién son las obras de las que salen la figura y su contorno: se dice donde se la muestra (`assets/figura/LICENCIAS-de-la-guia.txt`). */
export const CREDITO_DE_LA_GUIA =
  'La figura: MakeHuman (CC0) y Human Base Meshes, Blender Studio (CC0), modificados. Músculos: BodyParts3D, © The Database Center for Life Science, licencia CC Attribution 4.0 International, modificados.';

const LA_COLUMNA = 'M50 30V81';
const OCULTA = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

const quienEs = (guia: GuiaDeLaPose): 'MUJER' | 'HOMBRE' | 'NEUTRA' => (guia.tipo === 'FIGURA' ? guia.sexo : 'NEUTRA');

/** La guía entera. `alto` es lo que mide el cuerpo, en dp. */
export function SiluetaDeLaPose({ pose, guia, modo, alto, color, borde }: { readonly pose: PoseDeChequeo; readonly guia: GuiaDeLaPose; readonly modo: Exclude<ModoDeLaGuia, 'OCULTA'>; readonly alto: number; readonly color: string; readonly borde: string }) {
  const t = tamanoDeLaFigura(alto);
  if (guia.tipo === 'FIGURA' && modo !== 'ENCIMA') return <Image source={IMAGEN_DE_LA_GUIA[guia.figura]} style={{ width: t.ancho, height: t.alto, opacity: OPACIDAD_DE_LA_GUIA[modo] }} resizeMode="contain" {...OCULTA} />;
  const d = CONTORNO_DE_LA_POSE[quienEs(guia)][pose];
  const encima = modo === 'ENCIMA';
  // El trazo mide lo mismo en la pantalla sea cual sea el tamaño del dibujo.
  const dp = 150 / t.alto;
  return (
    <Svg width={t.ancho} height={t.alto} viewBox="0 0 100 150" opacity={OPACIDAD_DE_LA_GUIA[modo]} {...OCULTA}>
      {encima ? <Path d={d} fill="none" stroke={borde} strokeWidth={4.6 * dp} strokeOpacity={0.5} strokeLinejoin="round" /> : null}
      <Path d={d} fill={encima ? 'none' : color} fillOpacity={0.12} fillRule="evenodd" stroke={color} strokeWidth={1.8 * dp} strokeLinejoin="round" />
      {pose === 'BACK' ? <Path d={LA_COLUMNA} fill="none" stroke={color} strokeWidth={1.4 * dp} strokeOpacity={0.7} strokeLinecap="round" strokeDasharray={`${5 * dp} ${5 * dp}`} /> : null}
    </Svg>
  );
}

/** La pose en chico, donde todavía no hay foto. */
export function PoseEnChico({ pose, guia, alto, color }: { readonly pose: PoseDeChequeo; readonly guia: GuiaDeLaPose; readonly alto: number; readonly color: string }) {
  const dp = 150 / alto;
  return (
    <Svg width={(alto * 100) / 150} height={alto} viewBox="0 0 100 150" {...OCULTA}>
      <Path d={CONTORNO_DE_LA_POSE[quienEs(guia)][pose]} fill={color} fillOpacity={0.2} fillRule="evenodd" stroke={color} strokeWidth={1.1 * dp} strokeLinejoin="round" />
      {pose === 'BACK' ? <Path d={LA_COLUMNA} fill="none" stroke={color} strokeWidth={dp} strokeLinecap="round" /> : null}
    </Svg>
  );
}