/** El título de una parte: la frase grande si está sola en la pantalla; en «Todo junto», un título de sección. */
import { useState } from 'react';
import { View } from 'react-native';
import { LaFrase } from '../frase';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import type { Frase } from './relato';

export function TituloDeLaParte({ frase, junto = false }: { readonly frase: Frase; readonly junto?: boolean }) {
  const [ancho, setAncho] = useState(0);
  const compu = useEsCompu();
  if (junto) {
    return (
      <Texto clase="pantalla" accessibilityRole="header">
        {`${frase.antes} ${frase.realce}`}
      </Texto>
    );
  }
  return <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>{compu && ancho === 0 ? null : <LaFrase frase={frase} anchoDeLaCompu={compu ? ancho : null} />}</View>;
}
