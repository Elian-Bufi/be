/**
 * Una fila que se abre y muestra lo que hay adentro: para el detalle que no todos vienen a leer. Nunca lleva plegado lo que
 * hace falta para decidir, ni el estado, la fecha o quién (TEST-AVR-001).
 */
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { accesibilidadDelDesplegable } from '../desplegable';
import { Icono, type NombreDeIconoNuevo } from './icono';
import { ESPACIO, estilosPorTema, TOQUE } from './tema';
import { Texto } from './texto';

export function Plegable({ titulo, icono, children }: { readonly titulo: string; readonly icono?: NombreDeIconoNuevo; /** Se monta recién al abrirla: si lee algo, lo pide ahí. */ readonly children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={estilos.caja}>
      <Pressable {...accesibilidadDelDesplegable(abierto, titulo)} onPress={() => setAbierto((a) => !a)} style={({ pressed }) => [estilos.cabeza, pressed && estilos.apretada]}>
        {icono ? <Icono nombre={icono} tamano={22} color="tenue" /> : null}
        <Texto clase="nombre" style={estilos.titulo}>
          {titulo}
        </Texto>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={20} color="tenue" />
      </Pressable>
      {abierto ? <View style={estilos.adentro}>{children}</View> : null}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  caja: { borderTopWidth: 1, borderTopColor: K.suave },
  cabeza: { minHeight: Math.max(TOQUE, 56), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico },
  titulo: { flex: 1 },
  apretada: { opacity: 0.6 },
  adentro: { gap: ESPACIO.medio, paddingBottom: ESPACIO.normal },
}));
