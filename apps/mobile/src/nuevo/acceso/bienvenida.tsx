/**
 * La bienvenida: qué es BE para la persona y las dos puertas. En el teléfono entra entera, con los botones abajo, donde llega
 * el pulgar; en la computadora lo de BE ya está a la izquierda (`marco-del-acceso.tsx`) y acá quedan solo las puertas.
 */
import { AVISOS_DE_PRUEBA } from '@be/domain';
import { useWindowDimensions, View } from 'react-native';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../../ambiente';
import { usePiezasDelAcceso } from '../../piezas-del-acceso';
import { Boton } from '../boton';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { AroDeBE, FraseDeBE, LasAreas } from './marca';

export function BienvenidaNueva({ aviso, crearCuenta, iniciarSesion, identidad }: { readonly aviso?: string; readonly crearCuenta: () => void; readonly iniciarSesion: () => void; readonly identidad: string }) {
  const { Aviso, Titulo } = usePiezasDelAcceso();
  const compu = useEsCompu();
  const { width, height } = useWindowDimensions();
  return (
    <View style={compu ? estilos.enLaCompu : estilos.pantalla}>
      {compu ? (
        <Titulo>Entrá a tu espacio</Titulo>
      ) : (
        <View style={estilos.be}>
          <AroDeBE lado={Math.round(Math.min(width * 0.72, height * 0.36, 320))} />
          <FraseDeBE />
          <LasAreas />
        </View>
      )}
      <View style={estilos.puertas}>
        {aviso ? <Aviso tipo="info" titulo={aviso} /> : null}
        <Boton texto="Iniciar sesión" tipo="principal" alto="grande" alTocar={iniciarSesion} />
        <Boton texto="Crear cuenta" alto="grande" alTocar={crearCuenta} />
        {AVISOS_DE_PRUEBA_VISIBLES ? (
          <Texto clase="nota" color="tenue" style={estilos.alMedio}>
            {AVISOS_DE_PRUEBA.general}
          </Texto>
        ) : null}
        <Texto clase="datoChico" color="tenue" style={estilos.alMedio}>
          {identidad}
        </Texto>
      </View>
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { flexGrow: 1, gap: ESPACIO.grande },
  be: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: ESPACIO.normal },
  puertas: { gap: ESPACIO.medio },
  enLaCompu: { gap: ESPACIO.normal },
  alMedio: { textAlign: 'center' },
}));
