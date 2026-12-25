/**
 * La frase que abre una pantalla: qué toca ahora, con lo que importa en cursiva. En la computadora crece hasta donde entra
 * en su columna; en el teléfono va en dos renglones como mucho y achica la letra antes que cortarse.
 */
import { entraLaFraseGrande } from './compu';
import { Texto } from './texto';

export function LaFrase({ frase, anchoDeLaCompu }: { readonly frase: { readonly antes: string; readonly realce: string }; readonly anchoDeLaCompu: number | null }) {
  if (anchoDeLaCompu !== null) {
    const grande = entraLaFraseGrande({ antes: frase.antes, realce: frase.realce, ancho: anchoDeLaCompu });
    return (
      <Texto clase={grande ? 'fraseGrande' : 'fraseMediana'} accessibilityRole="header" accessibilityLiveRegion="polite">
        {`${frase.antes}\n`}
        <Texto clase={grande ? 'realceGrande' : 'realceMediana'} color="enlace">
          {frase.realce}
        </Texto>
      </Texto>
    );
  }
  return (
    <Texto clase="frase" maxFontSizeMultiplier={1.3} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header" accessibilityLiveRegion="polite">
      {`${frase.antes} `}
      <Texto clase="realce" color="enlace" maxFontSizeMultiplier={1.3}>
        {frase.realce}
      </Texto>
    </Texto>
  );
}
