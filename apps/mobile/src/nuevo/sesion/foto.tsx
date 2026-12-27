/**
 * La foto de un ejercicio en el escenario. Las fotos del catálogo vienen recortadas sobre blanco: puestas tal cual, en Azul
 * noche queda un disco blanco. Acá la foto se mezcla con la luz de atrás, y ese blanco pasa a ser el fondo iluminado; la
 * persona de la foto no cambia. Sin foto, queda el ícono: el ejercicio se hace igual.
 */
import type { Resultado } from '@be/domain';
import { View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { ImagenRedonda } from '../imagen-redonda';
import { COLOR, estilosPorTema } from '../tema';

export function FotoEnElEscenario({
  token,
  mediaId,
  sesionPerdida,
  diametro,
  rotulo = null,
}: {
  readonly token: string;
  readonly mediaId: string | null;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly diametro: number;
  readonly rotulo?: string | null;
}) {
  const r = diametro / 2;
  // Cada tamaño lleva su degradé: el nombre lo distingue, porque en la web todos comparten la misma página.
  const luz = `luz-de-la-foto-${Math.round(diametro)}`;
  return (
    <View style={[estilos.marco, { width: diametro, height: diametro, borderRadius: r }]}>
      <Svg width={diametro} height={diametro} style={estilos.luz} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id={luz} cx={r} cy={r * 0.82} r={r * 1.12} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={mediaId ? COLOR.fotoLuz : COLOR.superficieAlta} />
            <Stop offset={0.56} stopColor={mediaId ? COLOR.fotoMedia : COLOR.superficieAlta} />
            <Stop offset={1} stopColor={mediaId ? COLOR.fotoFin : COLOR.superficie} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${luz})`} />
      </Svg>
      <ImagenRedonda key={mediaId ?? 'sin'} token={token} mediaId={mediaId} sesionPerdida={sesionPerdida} diametro={diametro} rotulo={rotulo} icono="entrenamiento" punteado={false} mezclada />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  // `isolate`: la foto se mezcla con su luz y con nada más de lo que haya detrás.
  marco: { overflow: 'hidden', isolation: 'isolate' },
  luz: { position: 'absolute', left: 0, top: 0 },
}));
