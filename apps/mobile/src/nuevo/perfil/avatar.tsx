/**
 * La cara de una persona: su foto redonda si la puso y quien mira la puede ver; si no, sus iniciales. La lectura es la de
 * siempre (`../../foto-de-perfil.tsx`), con su misma memoria.
 */
import { Image, View } from 'react-native';
import { useFotoDePerfil } from '../../foto-de-perfil';
import { estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { iniciales } from './quien-ve';

export function Avatar({ token, identidad, nombre, diametro }: { readonly token: string; readonly identidad: string | null; readonly nombre: string; readonly diametro: number }) {
  const foto = useFotoDePerfil(token, identidad);
  const forma = { width: diametro, height: diametro, borderRadius: diametro / 2 };
  // Siempre va al lado del nombre: el lector no la recorre.
  if (foto.tipo === 'lista') return <Image source={{ uri: diametro > 64 ? foto.urlGrande : foto.url }} style={[estilos.foto, forma]} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
  return (
    <View style={[estilos.foto, estilos.sinFoto, forma]} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Texto clase={diametro > 56 ? 'pantalla' : diametro > 36 ? 'nombre' : 'notaFuerte'} color="tenue" maxFontSizeMultiplier={1}>
        {iniciales(nombre)}
      </Texto>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  foto: { backgroundColor: C.superficieAlta },
  sinFoto: { alignItems: 'center', justifyContent: 'center' },
}));
