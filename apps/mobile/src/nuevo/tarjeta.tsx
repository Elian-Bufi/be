/**
 * Las tres cajas de una pantalla de la versión nueva:
 *
 * - **`Seccion`**: un tramo de la pantalla, con su título. Se separa del anterior con una línea suave, no con una caja.
 * - **`Aviso`**: algo que la persona tiene que saber o resolver, con sus botones. Va en una tarjeta; con `senal`, en ámbar,
 *   que queda solo para lo que pide otra persona o para una advertencia.
 * - **`Renglon`**: una fila que se toca entera y lleva a otro lado, con su flecha.
 */
import { Children, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ConPuntero } from './boton';
import { Icono, type NombreDeIconoNuevo } from './icono';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from './tema';
import { Texto } from './texto';

export function Seccion({ titulo, alLado, primera = false, children, style }: { readonly titulo?: string; readonly alLado?: ReactNode; readonly primera?: boolean; readonly children: ReactNode; readonly style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[estilos.seccion, primera && estilos.primera, style]}>
      {titulo ? (
        <View style={estilos.cabeza}>
          <Texto clase="seccion" accessibilityRole="header" style={estilos.titulo}>
            {titulo}
          </Texto>
          {alLado}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Aviso({ titulo, texto, icono, senal = false, children }: { readonly titulo: string; readonly texto?: string | null; readonly icono?: NombreDeIconoNuevo; readonly senal?: boolean; readonly children?: ReactNode }) {
  return (
    <View style={[estilos.aviso, senal && estilos.avisoConSenal]}>
      <View style={estilos.cabeza}>
        {icono ? <Icono nombre={icono} tamano={20} color={senal ? 'senal' : 'tenue'} /> : null}
        <Texto clase="nombre" accessibilityRole="header" style={estilos.titulo}>
          {titulo}
        </Texto>
      </View>
      {texto ? (
        <Texto clase="nota" color="tenue">
          {texto}
        </Texto>
      ) : null}
      {Children.toArray(children).length > 0 ? <View style={estilos.botones}>{children}</View> : null}
    </View>
  );
}

export function Renglon({
  titulo,
  detalle,
  alTocar,
  etiqueta,
  antes,
  despues,
  conFlecha = true,
}: {
  readonly titulo: string;
  readonly detalle?: string | null;
  readonly alTocar?: () => void;
  /** Lo que dice el lector de pantalla, si el título y el detalle no alcanzan. */
  readonly etiqueta?: string;
  /** Lo que va a la izquierda: un ícono o una imagen. */
  readonly antes?: ReactNode;
  /** Lo que va a la derecha, en lugar de la flecha: una cifra. */
  readonly despues?: ReactNode;
  readonly conFlecha?: boolean;
}) {
  const adentro = (
    <>
      {antes}
      <View style={estilos.textoDelRenglon}>
        <Texto clase="nombre" numberOfLines={2}>
          {titulo}
        </Texto>
        {detalle ? (
          <Texto clase="nota" color="tenue">
            {detalle}
          </Texto>
        ) : null}
      </View>
      {despues ? <View style={estilos.despues}>{despues}</View> : null}
      {alTocar && conFlecha ? <Icono nombre="derecha" tamano={18} color="tenue" /> : null}
    </>
  );
  if (!alTocar) return <View style={estilos.renglon}>{adentro}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta ?? [titulo, detalle].filter(Boolean).join('. ')} onPress={alTocar} style={({ pressed, hovered }: ConPuntero) => [estilos.renglon, hovered && estilos.encima, pressed && estilos.apretado]}>
      {adentro}
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  seccion: { gap: 14, paddingTop: 22, borderTopWidth: 1, borderTopColor: C.suave },
  primera: { paddingTop: 0, borderTopWidth: 0 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  titulo: { flex: 1 },
  aviso: { gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  avisoConSenal: { borderColor: C.senalBorde, backgroundColor: C.senalVelo },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico, marginTop: ESPACIO.minimo },
  renglon: { minHeight: Math.max(TOQUE, 64), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  textoDelRenglon: { flex: 1, minWidth: 0, gap: 2 },
  // Nunca le saca el lugar al nombre: lo largo baja de renglón adentro de su parte.
  despues: { flexShrink: 1, maxWidth: '42%' },
  apretado: { opacity: 0.6 },
  encima: { backgroundColor: C.velo },
}));
