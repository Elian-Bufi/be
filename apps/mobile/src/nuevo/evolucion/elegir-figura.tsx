/**
 * Con qué figura se ven las medidas de quien contestó «Prefiero no decirlo» (OK de Elián del 2026-12-29). Las medidas van
 * escritas sobre un cuerpo, y BE no lo deduce: lo elige la persona, y lo puede cambiar. Para los demás, la regla de DL-208.
 */
import type { SexoDeLaLamina, SexoParaLosCalculos } from '@be/domain';
import { useMemo } from 'react';
import { View } from 'react-native';
import { elegirLaFigura, useFiguraElegida } from '../../figura-elegida-en-el-telefono';
import { Boton } from '../boton';
import { Texto } from '../texto';
import { ESPACIO, estilosPorTema } from '../tema';
import { figuraDeLasMedidas, type FiguraDeLasMedidas } from './figura-de-las-medidas';

export function useFiguraDeLasMedidas(delPerfil: SexoParaLosCalculos | null | undefined, deLaToma: SexoDeLaLamina | null): FiguraDeLasMedidas {
  const elegida = useFiguraElegida();
  return useMemo(() => figuraDeLasMedidas(delPerfil, deLaToma, elegida), [delPerfil, deLaToma, elegida]);
}

export function ElegirLaFigura() {
  return (
    <View style={estilos.elegir}>
      <Texto clase="nombre">¿Con qué figura querés ver tus medidas?</Texto>
      <Texto clase="nota" color="tenue">
        Es solo el dibujo: no cambia ninguna cuenta y tus profesionales no lo ven. También se usa en Entrenamiento.
      </Texto>
      <View style={estilos.botones}>
        <Boton texto="De mujer" etiqueta="Ver mis medidas en una figura de mujer" alTocar={() => elegirLaFigura('MUJER')} style={estilos.mitad} />
        <Boton texto="De varón" etiqueta="Ver mis medidas en una figura de varón" alTocar={() => elegirLaFigura('HOMBRE')} style={estilos.mitad} />
      </View>
    </View>
  );
}

export const CambiarLaFigura = () => <Boton texto="Cambiar la figura" alto="chico" alTocar={() => elegirLaFigura(null)} style={estilos.suelto} />;

const estilos = estilosPorTema(() => ({
  elegir: { gap: ESPACIO.medio },
  botones: { flexDirection: 'row', gap: ESPACIO.chico },
  mitad: { flex: 1 },
  suelto: { alignSelf: 'flex-start' },
}));
