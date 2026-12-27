/**
 * Con quién se comparten las fotos de chequeo, desde su propia pantalla: un renglón por profesional, con lo que ve hoy y su
 * botón. Al tocarlo se abre la misma hoja que en «Quién ve qué» (`../perfil/una-cosa.tsx`): qué, para quién, para qué, y el
 * texto completo plegado. Nunca viene elegido.
 *
 * Mientras se lee, o si no se puede, dice quiénes las ven con lo que ya trajo la lectura de las fotos.
 */
import { COPY_FOTOS_DE_CHEQUEO as C } from '@be/domain';
import { View } from 'react-native';
import { dia } from '../../formato';
import type { Ir } from '../../navegacion';
import { Boton } from '../boton';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Avatar } from '../perfil/avatar';
import { quienVe } from '../perfil/quien-ve';
import { useUnaCosa } from '../perfil/una-cosa';
import { useQuienVe } from '../perfil/usar-quien-ve';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';

export function QuienVeLasFotos({ token, sesionPerdida, alCambiar, mientras, ir }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion; /** Las fotos dicen quién las ve: se vuelven a leer. */ readonly alCambiar: () => void; readonly mientras: string; readonly ir: Ir }) {
  const foto = useQuienVe(token, sesionPerdida);
  const datos = foto.r?.ok ? foto.r.datos : null;
  const cosas = useUnaCosa({
    token,
    propuesta: datos?.propuesta ?? null,
    sesionPerdida,
    actualizar: () => {
      void foto.cargar();
      alCambiar();
    },
    ir,
  });
  const filas = datos ? quienVe(datos, dia).flatMap((p) => p.cosas.filter((c) => c.fila === 'CHEQUEO').map((c) => ({ p, c }))) : [];
  if (filas.length === 0) return <Texto clase="lectura">{mientras}</Texto>;
  return (
    <View>
      {filas.map(({ p, c }) => (
        <View key={p.id} style={estilos.fila}>
          <Avatar token={token} identidad={p.id} nombre={p.nombre} diametro={44} />
          <View style={estilos.texto}>
            <Texto clase="nombre">{p.nombre}</Texto>
            <Texto clase="nota" color="tenue">
              {c.porQueNo ?? c.estado}
            </Texto>
          </View>
          {c.accion ? (
            <Boton
              texto={c.accion === 'dar' ? 'Compartir' : 'Dejar de compartir'}
              etiqueta={`${c.accion === 'dar' ? 'Compartir' : 'Dejar de compartir'} ${C.interruptor.toLowerCase()} con ${p.nombre}`}
              alto="chico"
              alTocar={() => cosas.abrir(c, p, c.accion === 'dar' ? 'dar' : 'retirar')}
            />
          ) : null}
        </View>
      ))}
      {cosas.hoja}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  // Con la letra grande o un nombre largo, el botón baja entero al renglón de abajo.
  fila: { minHeight: 64, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio, borderTopWidth: 1, borderTopColor: K.suave },
  texto: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 0 },
}));
