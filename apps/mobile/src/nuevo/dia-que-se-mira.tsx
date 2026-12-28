/**
 * «‹ Jue 24 ›»: el día que se mira. La flecha de la derecha se apaga en hoy: lo que viene no se registra. En el teléfono va
 * al lado de las pestañas; en una computadora, en la cabecera, con ellas: en un renglón propio empujaba el contenido.
 */
import { View } from 'react-native';
import { BotonRedondo } from './boton';
import type { DiaPublicado } from './pestanas-en-la-cabecera';
import { ESPACIO, estilosPorTema } from './tema';
import { Texto } from './texto';

export function DiaQueSeMira({ dia, mover }: { readonly dia: DiaPublicado; readonly mover: (dias: -1 | 1) => void }) {
  return (
    <View style={estilos.dia}>
      <BotonRedondo icono="izquierda" borde={false} etiqueta="El día anterior" alTocar={() => mover(-1)} deshabilitado={!dia.hayAnterior} />
      <Texto clase="notaFuerte" style={estilos.nombre} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.5}>
        {dia.texto}
      </Texto>
      <BotonRedondo icono="derecha" borde={false} etiqueta="El día siguiente" alTocar={() => mover(1)} deshabilitado={!dia.haySiguiente} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  dia: { flexDirection: 'row', alignItems: 'center', marginRight: -ESPACIO.medio },
  // Ancho fijo: las flechas no se corren bajo el dedo al pasar de «Hoy» a «Mié 24».
  nombre: { minWidth: 48, textAlign: 'center' },
}));
