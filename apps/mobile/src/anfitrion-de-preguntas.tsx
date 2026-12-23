/**
 * Dibuja las preguntas de la app (`preguntas.ts`), igual en la APK y en la web. La raíz (App.tsx) lo monta una sola vez,
 * dentro del tema y del vidrio.
 *
 * - Los botones van fijos al pie, a la vista desde que se abre, como en `DialogoDeConfirmacion`: primero la salida segura
 *   y después lo que hace algo. Un detalle largo se desplaza solo.
 * - «Atrás» (Android), Escape (web) y tocar afuera contestan la salida segura.
 * - Al abrirse, el foco del lector va a la pregunta, y se anuncia con su detalle. En la web no hay cómo anunciar: la
 *   ventana lleva la pregunta como nombre, y el navegador la lee al entrar.
 *
 * El `Modal` se monta con cada pregunta y se va con ella. En la web el último que se monta queda arriba: si esperara
 * montado desde el principio, la pregunta saldría detrás de una hoja ya abierta («¿Quitamos tu foto?», sobre «Tu foto»).
 */
import { useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Modal, ScrollView, Text, View } from 'react-native';
import { preguntas, type PreguntaAbierta } from './preguntas';
import { Boton, estilos as ui, estilosPorTema, Parrafo } from './ui';

export function AnfitrionDePreguntas() {
  const abierta = useSyncExternalStore(preguntas.suscribir, preguntas.abierta, preguntas.abierta);
  return abierta ? <VentanaDePregunta key={abierta.id} pregunta={abierta} /> : null;
}

function VentanaDePregunta({ pregunta }: { pregunta: PreguntaAbierta }) {
  const titulo = useRef<Text>(null);
  const todo = `${pregunta.titulo} ${pregunta.detalle}`;
  const cancelar = () => preguntas.contestar(pregunta.id, pregunta.cancelar.valor);
  const alMostrar = () => {
    if (titulo.current) {
      try {
        AccessibilityInfo.sendAccessibilityEvent(titulo.current as never, 'focus');
      } catch {
        // Sin el evento, Android igual lleva el foco a la ventana modal.
      }
    }
    AccessibilityInfo.announceForAccessibility(todo);
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancelar} onShow={alMostrar} statusBarTranslucent accessibilityLabel={todo}>
      <View style={estilos.fondo}>
        {/* Una `View`, no un `Pressable`: en la web un `Pressable` recibe el teclado, y el foco inicial caería en esta capa
            invisible en lugar de ir a la salida segura. */}
        <View style={estilos.capaQueCierra} onStartShouldSetResponder={() => true} onResponderRelease={cancelar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View style={estilos.dialogo} accessibilityViewIsModal>
          <ScrollView style={estilos.contenido} contentContainerStyle={estilos.contenidoAdentro}>
            <Text ref={titulo} style={ui.tituloDeSeccion} accessibilityRole="header">
              {pregunta.titulo}
            </Text>
            <Parrafo>{pregunta.detalle}</Parrafo>
          </ScrollView>
          <View style={estilos.pie}>
            <Boton texto={pregunta.cancelar.texto} tipo="secundario" onPress={cancelar} />
            {pregunta.opciones.map((o) => (
              <Boton key={o.texto} texto={o.texto} tipo={o.tipo ?? 'primario'} onPress={() => preguntas.contestar(pregunta.id, o.valor)} />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  fondo: { flex: 1, backgroundColor: COLOR.velo, justifyContent: 'center', padding: 16 },
  capaQueCierra: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  // Crece con lo que tiene hasta el alto de la pantalla; pasado eso, se desplaza el contenido y el pie queda. En una
  // tableta o en la compu no se estira a lo ancho.
  dialogo: { maxHeight: '100%', width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: COLOR.superficie, borderRadius: 16, borderWidth: 1, borderColor: COLOR.borde, overflow: 'hidden' },
  contenido: { flexGrow: 0, flexShrink: 1 },
  contenidoAdentro: { padding: 20, paddingBottom: 8 },
  pie: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16, borderTopWidth: 1, borderTopColor: COLOR.borde },
}));
