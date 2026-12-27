/** Mientras se trae una sesión, si no se pudo traer o si ya no está al alcance de la persona. */
import { COPY_ENTRENAMIENTO_POR_SERIE } from '@be/domain';
import { View } from 'react-native';
import type { EsperaDeLaSesion } from '../../dibujo-de-la-sesion';
import { estadoParaElLector } from '../../para-el-lector';
import { Boton } from '../boton';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { TEXTO_SIN_PLAN } from './hojas';

export function EsperaDeLaSesionNueva({ tipo, reintentar }: EsperaDeLaSesion) {
  if (tipo === 'retirada') return <Aviso titulo={TEXTO_SIN_PLAN} icono="info" />;
  if (tipo === 'error') {
    return (
      <Aviso titulo="No pudimos traer la sesión" texto="Puede ser la conexión. Lo que ya registraste no se pierde." icono="sin-conexion">
        <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.reintentar} alTocar={reintentar} />
      </Aviso>
    );
  }
  return (
    <View style={estilos.espera} accessible accessibilityLabel="Trayendo tu sesión" {...estadoParaElLector({ busy: true })}>
      <View style={estilos.disco} />
      <View style={[estilos.linea, { width: '62%' }]} />
      <View style={[estilos.linea, { width: '40%' }]} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  espera: { alignItems: 'center', gap: ESPACIO.normal, paddingTop: 70 },
  disco: { width: 250, height: 250, borderRadius: 125, backgroundColor: C.superficie },
  linea: { height: 16, borderRadius: 8, backgroundColor: C.superficie },
}));
