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
 */
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMovimientoReducido } from '../movimiento-reducido';
import { BotonRedondo } from './boton';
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
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [recibeToques, setRecibeToques] = useState(false);
  useEffect(() => {
    if (!visible) return setRecibeToques(false);
    const id = setTimeout(() => setRecibeToques(true), SIN_TOQUES_AL_ABRIR);
    return () => clearTimeout(id);
  }, [visible]);
  return (
    <Modal visible={visible} transparent animationType={reducido ? 'none' : 'slide'} onRequestClose={alCerrar} onShow={() => (paraLeer ? AccessibilityInfo.announceForAccessibility(paraLeer) : undefined)} accessibilityLabel={paraLeer ?? titulo} statusBarTranslucent>
      <KeyboardAvoidingView style={estilos.fondo} behavior="padding" pointerEvents={recibeToques ? 'auto' : 'none'}>
        <Pressable style={estilos.afuera} onPress={alCerrar} accessible={false} importantForAccessibility="no" aria-hidden tabIndex={-1} />
        <View style={[estilos.hoja, { maxHeight: Math.round(height * 0.8) }]} accessibilityViewIsModal>
          <ScrollView style={estilos.lista} contentContainerStyle={[estilos.contenido, { paddingBottom: pie ? ESPACIO.normal : bottom + 32 }]} keyboardShouldPersistTaps="handled">
            <View style={estilos.cabeza}>
              <Texto clase="pantalla" accessibilityRole="header" style={estilos.titulo}>
                {titulo}
              </Texto>
              <BotonRedondo icono="cerrar" etiqueta={textoDeCerrar} alTocar={alCerrar} />
            </View>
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
  // `flexGrow: 0`: una lista que se desplaza crece por defecto y la hoja quedaría más alta que lo que lleva adentro.
  lista: { flexGrow: 0, flexShrink: 1 },
  pie: { gap: ESPACIO.chico, paddingHorizontal: MARGEN, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  contenido: { padding: MARGEN, gap: ESPACIO.medio },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.chico },
  titulo: { flex: 1 },
}));
