/**
 * Mientras la app comprueba la sesión guardada, y cuando no pudo. Dice lo mismo que la de siempre
 * (`../../pantallas/recuperacion.tsx`), con el aro de BE: un tramo da vueltas mientras se espera, sin barras ni porcentajes.
 * Con «reducir movimiento» queda quieto.
 */
import { View } from 'react-native';
import { TEXTO_DE_LA_CAUSA, TEXTOS_DE_LA_RECUPERACION as T, type FaseDeLaRecuperacion } from '../../pantallas/recuperacion';
import { Boton } from '../boton';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { AroDeBE } from './marca';

export function EsperaNueva({ fase, reintentar, iniciarDeNuevo }: { fase: FaseDeLaRecuperacion; reintentar: () => void; iniciarDeNuevo: () => void }) {
  if (fase.tipo === 'comprobando') {
    return (
      <View style={estilos.centro}>
        <AroDeBE lado={200} girando />
        {/* Una sola región con los dos textos: el lector los dice juntos, una vez. */}
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${T.preparando}. ${T.comprobando}`} style={estilos.textos}>
          <Texto clase="pantalla" style={estilos.alMedio}>
            {T.preparando}
          </Texto>
          <Texto clase="nota" color="tenue" style={estilos.alMedio}>
            {T.comprobando}
          </Texto>
        </View>
      </View>
    );
  }
  return (
    <View style={estilos.centro} accessibilityLiveRegion="polite">
      <AroDeBE lado={200} girando={fase.tipo === 'tardando'} />
      <View style={estilos.textos}>
        <Texto clase="pantalla" accessibilityRole="header" style={estilos.alMedio}>
          {fase.tipo === 'tardando' ? T.tardando : T.noPudimos}
        </Texto>
        <Texto clase="lectura" style={estilos.alMedio}>
          {fase.tipo === 'sin-verificar' ? TEXTO_DE_LA_CAUSA[fase.causa] : T.todaviaNo}
        </Texto>
        <Texto clase="nota" color="tenue" style={estilos.alMedio}>
          {fase.tipo === 'tardando' ? T.seguimosEsperando : `${fase.sinSaber ? T.podesReintentar : T.sigueGuardada} ${T.siContinua}`}
        </Texto>
      </View>
      {fase.tipo === 'tardando' ? null : (
        <View style={estilos.botones}>
          <Boton texto={T.reintentar} tipo="principal" alto="grande" alTocar={reintentar} />
          <Boton texto={T.iniciarDeNuevo} alTocar={iniciarDeNuevo} />
        </View>
      )}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  centro: { width: '100%', maxWidth: 420, alignItems: 'center', gap: ESPACIO.grande },
  textos: { gap: ESPACIO.chico, alignItems: 'center' },
  alMedio: { textAlign: 'center' },
  botones: { alignSelf: 'stretch', gap: ESPACIO.medio },
}));
