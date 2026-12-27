/**
 * Con qué se dibujan las pantallas de antes de entrar: Iniciar sesión, Crear cuenta, Recuperar el acceso, «Antes de seguir»
 * y los pasos de Google. Sus reglas (qué se valida, qué se manda y qué se dice con cada respuesta) están una sola vez, en
 * `pantallas/`; el aspecto lo ponen estas piezas.
 *
 * Sin nadie que las cambie son las de siempre (`ui.tsx`). La versión nueva de la app entrega las suyas con el mismo
 * contrato (`nuevo/acceso/piezas.tsx`), así una regla del alta no puede quedar distinta entre las dos.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { estadoParaElLector } from './para-el-lector';
import { CierreDeCuenta } from './pantallas/cuenta';
import { PantallaDeRecuperacion } from './pantallas/recuperacion';
import { TextoVersionado } from './texto-versionado';
import { Aviso, Boton, Campo, Casilla, COLOR, estilos as ui, estilosPorTema, Parrafo, Seccion, Subtitulo, Titulo } from './ui';

/** La «G» de Google en sus colores, que piden sus pautas: es la misma en las dos versiones. */
export function DibujoDeGoogle() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48" accessible={false}>
      <Path fill={COLOR.googleRojo} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill={COLOR.googleAzul} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill={COLOR.googleAmarillo} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill={COLOR.googleVerde} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

function BotonDeGoogle({ texto, ocupado, onPress }: { texto: string; ocupado: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      {...estadoParaElLector({ disabled: ocupado, busy: ocupado })}
      disabled={ocupado}
      onPress={onPress}
      style={({ pressed }) => [ui.boton, ui.boton_secundario, estilos.botonDeGoogle, ocupado && ui.deshabilitado, pressed && ui.presionado]}
    >
      <DibujoDeGoogle />
      <Text style={[ui.textoBoton, estilos.textoDeGoogle]}>{texto}</Text>
    </Pressable>
  );
}

/** «o», entre Google y el correo. */
function Separador({ texto }: { texto: string }) {
  return (
    <View style={estilos.separador} accessible accessibilityLabel={texto}>
      <View style={estilos.raya} />
      <Text style={ui.tenue}>{texto}</Text>
      <View style={estilos.raya} />
    </View>
  );
}

/** El título de un grupo de casillas. */
function TituloDelGrupo({ children }: { children: string }) {
  return (
    <Text style={[ui.etiqueta, { marginTop: 12 }]} accessibilityRole="header">
      {children}
    </Text>
  );
}

function NotaTenue({ children }: { children: ReactNode }) {
  return <Text style={ui.tenue}>{children}</Text>;
}

export const PIEZAS_DE_SIEMPRE = { Aviso, Boton, BotonDeGoogle, Campo, Casilla, CierreDeCuenta, Espera: PantallaDeRecuperacion, NotaTenue, Parrafo, Seccion, Separador, Subtitulo, TextoVersionado, Titulo, TituloDelGrupo };

/** Lo que tiene que entregar cada versión: las mismas piezas, que reciben lo mismo. */
export type PiezasDelAcceso = typeof PIEZAS_DE_SIEMPRE;

const Contexto = createContext<PiezasDelAcceso>(PIEZAS_DE_SIEMPRE);
export const ProveedorDePiezasDelAcceso = Contexto.Provider;
export const usePiezasDelAcceso = (): PiezasDelAcceso => useContext(Contexto);

const estilos = estilosPorTema((COLOR) => ({
  botonDeGoogle: { flexDirection: 'row', gap: 12 },
  textoDeGoogle: { color: COLOR.texto },
  separador: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  raya: { flex: 1, height: 1, backgroundColor: COLOR.borde },
}));
