/** «− 1 porción +»: cuánto se comió, de a un cuarto. El número manda; el nombre lo acompaña. */
import { View } from 'react-native';
import { BotonRedondo } from '../boton';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { moverLaPorcion, PORCION_MAXIMA, PORCION_MINIMA, porcionEscrita, porcionParaLeer } from './porcion';

export function ElegirPorcion({ porcion, alCambiar, deshabilitado = false }: { readonly porcion: number; readonly alCambiar: (porcion: number) => void; readonly deshabilitado?: boolean }) {
  const { numero, nombre } = porcionEscrita(porcion);
  return (
    <View style={estilos.fila}>
      <BotonRedondo icono="guion" borde={false} etiqueta="Un cuarto de porción menos" alTocar={() => alCambiar(moverLaPorcion(porcion, -1))} deshabilitado={deshabilitado || porcion <= PORCION_MINIMA} />
      <View style={estilos.cuanto} accessible accessibilityLiveRegion="polite" accessibilityLabel={porcionParaLeer(porcion)}>
        <Texto clase="nombre" maxFontSizeMultiplier={1.5}>
          {numero}
        </Texto>
        <Texto clase="nota" color="tenue" maxFontSizeMultiplier={1.5}>
          {nombre}
        </Texto>
      </View>
      <BotonRedondo icono="mas" borde={false} etiqueta="Un cuarto de porción más" alTocar={() => alCambiar(moverLaPorcion(porcion, 1))} deshabilitado={deshabilitado || porcion >= PORCION_MAXIMA} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  fila: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.bordeBoton, borderRadius: RADIO.pildora, backgroundColor: C.boton },
  // Ancho fijo: el botón de más no se corre bajo el dedo cuando «1 porción» pasa a «1 ¼ porciones».
  cuanto: { minWidth: 104, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: ESPACIO.minimo + 1 },
}));
