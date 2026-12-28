/**
 * Una hoja que sube desde abajo, para una decisión corta que no merece una pantalla: «¿Cuándo fue?», «Otra sesión».
 *
 * - Se cierra con su botón, tocando afuera o con «atrás» del teléfono. Nunca escribe nada al cerrarse.
 * - No pasa del 80 % del alto: si lo de adentro es más largo, se desplaza adentro de la hoja.
 * - Con `pie`, los botones quedan fijos abajo, a la vista desde que se abre (DL-246): un texto largo nunca los deja al fondo.
 * - Abajo deja el lugar de la barra del sistema (Android dibuja de borde a borde).
 * - Con el teclado abierto se corre hacia arriba: se ve lo que se escribe.
 * - Con «reducir movimiento», aparece sin deslizarse.
 * - Recién abierta no recibe toques: el botón que la abrió suele estar abajo, donde queda el último de la hoja, y un doble
 *   toque elegía ese sin que la persona llegara a verlo.
 * - **En una computadora** es una ventana en el centro: no sube desde abajo ni cruza la pantalla.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMovimientoReducido } from '../movimiento-reducido';
import { BotonRedondo } from './boton';
import { esCompu } from './compu';
import { ESPACIO, estilosPorTema, MARGEN, RADIO } from './tema';
import { Texto } from './texto';

/** Lo que dura un doble toque, con margen. */
const SIN_TOQUES_AL_ABRIR = 400;

export function Hoja({
  visible,
  titulo,
  nota,
  alCerrar,
  textoDeCerrar = 'Cerrar',
  paraLeer,
  pie,
  children,
}: {
  readonly visible: boolean;
  readonly titulo: string;
  /** Una línea debajo del título: para qué sirve. */
  readonly nota?: string;
  readonly alCerrar: () => void;
  /** Lo que dice el lector de pantalla en el botón de cerrar. */
  readonly textoDeCerrar?: string;
  /** Si la hoja aparece sin que la persona la haya pedido (una pregunta): lo que se anuncia al abrirse. */
  readonly paraLeer?: string;
  /** Los botones de la decisión, fijos al pie. Sin él, los botones van al final de lo que se desplaza. */
  readonly pie?: ReactNode;
  readonly children: ReactNode;
}) {
  const reducido = useMovimientoReducido();
  const { height, width } = useWindowDimensions();
  const compu = esCompu(width);
  const { bottom } = useSafeAreaInsets();
  const [recibeToques, setRecibeToques] = useState(false);
  useEffect(() => {
    if (!visible) return setRecibeToques(false);
    const id = setTimeout(() => setRecibeToques(true), SIN_TOQUES_AL_ABRIR);
    return () => clearTimeout(id);
  }, [visible]);
  return (
    <Modal visible={visible} transparent animationType={reducido ? 'none' : compu ? 'fade' : 'slide'} onRequestClose={alCerrar} onShow={() => (paraLeer ? AccessibilityInfo.announceForAccessibility(paraLeer) : undefined)} accessibilityLabel={paraLeer ?? titulo} statusBarTranslucent>
      <KeyboardAvoidingView style={[estilos.fondo, compu && estilos.alCentro]} behavior="padding" pointerEvents={recibeToques ? 'auto' : 'none'}>
        <Pressable style={compu ? estilos.detras : estilos.afuera} onPress={alCerrar} accessible={false} importantForAccessibility="no" aria-hidden tabIndex={-1} />
        <View style={[estilos.hoja, compu && estilos.ventana, { maxHeight: Math.round(height * (compu ? 0.9 : 0.8)) }]} accessibilityViewIsModal>
          {/* Fija: en una hoja larga, el título y la cruz siguen a mano al bajar. */}
          <View style={estilos.cabeza}>
            <Texto clase="pantalla" accessibilityRole="header" style={estilos.titulo}>
              {titulo}
            </Texto>
            <BotonRedondo icono="cerrar" etiqueta={textoDeCerrar} alTocar={alCerrar} />
          </View>
          <ScrollView style={estilos.lista} contentContainerStyle={[estilos.contenido, { paddingBottom: pie ? ESPACIO.normal : compu ? ESPACIO.grande : bottom + 32 }]} keyboardShouldPersistTaps="handled">
            {nota ? (
              <Texto clase="nota" color="tenue">
                {nota}
              </Texto>
            ) : null}
            {children}
          </ScrollView>
          {pie ? <View style={[estilos.pie, { paddingBottom: bottom + ESPACIO.normal }]}>{pie}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = estilosPorTema((C) => ({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: C.cortina },
  afuera: { flex: 1 },
  hoja: { overflow: 'hidden', backgroundColor: C.superficie, borderTopLeftRadius: RADIO.tarjeta, borderTopRightRadius: RADIO.tarjeta, borderTopWidth: 1, borderColor: C.linea },
  alCentro: { justifyContent: 'center', alignItems: 'center' },
  detras: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  ventana: { width: '92%', maxWidth: 580, borderWidth: 1, borderRadius: RADIO.tarjeta },
  // `flexGrow: 0`: una lista que se desplaza crece por defecto y la hoja quedaría más alta que lo que lleva adentro.
  lista: { flexGrow: 0, flexShrink: 1 },
  pie: { gap: ESPACIO.chico, paddingHorizontal: MARGEN, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  contenido: { paddingHorizontal: MARGEN, gap: ESPACIO.medio },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.chico, paddingHorizontal: MARGEN, paddingTop: MARGEN, paddingBottom: ESPACIO.medio },
  titulo: { flex: 1 },
}));
