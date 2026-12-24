/**
 * DL-231 · «¿Cuántas hiciste?»: el diálogo chico y centrado que aparece al tildar una serie cuyas repeticiones del plan son
 * un rango (`repeticiones-en-rango.ts`).
 * - Con 10 valores o menos, un botón grande por valor: un toque y la serie queda registrada con ese número. «Otra cantidad»
 *   abre el campo numérico, por si hizo menos o más que el rango. Con más de 10 valores, va directamente el campo.
 * - «Cancelar» (y el botón «atrás» de Android) deja la serie sin tildar.
 * - «No preguntar más» registra esta serie con el número menor y, la primera vez, avisa qué va a pasar desde ahora.
 *
 * **Lectores de pantalla (TalkBack).** El diálogo es modal: el foco no sale de él. Al abrirse, el foco va a la pregunta y
 * se anuncia con el rango. Cada botón dice su número con la palabra «repeticiones»; todos miden al menos 48 dp.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSePierdeAlRecargar } from './cambios-sin-guardar';
import { TEXTOS_DEL_RANGO as T, type RangoDeRepeticiones } from './repeticiones-en-rango';
import { estilosPorTema } from './tema';
import { Boton, Campo, estilos as ui } from './ui';

export type EstadoDelDialogoDeRepeticiones =
  /** Pregunta por esta serie: el rango y, si son pocos, sus valores. */
  | { readonly tipo: 'pregunta'; readonly rango: RangoDeRepeticiones; readonly opciones: readonly number[] | null; readonly serie: string }
  /** Después de «No preguntar más», el aviso de una sola vez. */
  | { readonly tipo: 'aviso' };

export function DialogoDeRepeticiones({
  estado,
  onElegir,
  onEscribir,
  onCancelar,
  onNoPreguntarMas,
  onEntendido,
}: {
  estado: EstadoDelDialogoDeRepeticiones | null;
  onElegir: (repeticiones: number) => void;
  /** Lo escrito en el campo; devuelve el error para mostrar, o `null` si se registró. */
  onEscribir: (texto: string) => string | null;
  onCancelar: () => void;
  onNoPreguntarMas: () => void;
  onEntendido: () => void;
}) {
  const [conCampo, setConCampo] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  useSePierdeAlRecargar(texto !== '');
  const titulo = useRef<Text>(null);
  const clave = estado?.tipo === 'pregunta' ? `${estado.serie}:${estado.rango.min}:${estado.rango.max}` : (estado?.tipo ?? '');

  // Cada pregunta nueva empieza limpia: sin el campo (salvo que el rango no entre en botones), sin texto y sin error.
  useEffect(() => {
    setConCampo(estado?.tipo === 'pregunta' && estado.opciones === null);
    setTexto('');
    setError(null);
    // Solo con otra pregunta: `estado` cambia de objeto en cada dibujo de la sesión.
  }, [clave]);

  const alMostrar = () => {
    // El foco del lector va a la pregunta; el aviso se lee entero.
    if (titulo.current) {
      try {
        AccessibilityInfo.sendAccessibilityEvent(titulo.current as never, 'focus');
      } catch {
        // Sin el evento, Android igual lleva el foco a la ventana modal.
      }
    }
    if (estado?.tipo === 'pregunta') AccessibilityInfo.announceForAccessibility(`${T.pregunta} ${T.delPlan(estado.rango)}`);
    if (estado?.tipo === 'aviso') AccessibilityInfo.announceForAccessibility(T.avisoNoPreguntarMas);
  };

  const anotar = () => {
    if (texto.trim() === '') return setError(T.faltaElNumero);
    setError(onEscribir(texto));
  };

  return (
    <Modal visible={estado !== null} transparent animationType="fade" onRequestClose={estado?.tipo === 'aviso' ? onEntendido : onCancelar} onShow={alMostrar} statusBarTranslucent>
      <View style={estilos.fondo}>
        <ScrollView contentContainerStyle={estilos.centrado} keyboardShouldPersistTaps="handled">
          <View style={estilos.dialogo} accessibilityViewIsModal>
            {estado?.tipo === 'aviso' ? (
              <>
                <Text ref={titulo} style={estilos.aviso} accessibilityRole="header">
                  {T.avisoNoPreguntarMas}
                </Text>
                <Boton texto={T.entendido} onPress={onEntendido} />
              </>
            ) : null}
            {estado?.tipo === 'pregunta' ? (
              <>
                <Text ref={titulo} style={ui.tituloDeSeccion} accessibilityRole="header">
                  {T.pregunta}
                </Text>
                <Text style={estilos.detalle}>{`${estado.serie} · ${T.delPlan(estado.rango)}`}</Text>
                {estado.opciones && !conCampo ? (
                  <View style={estilos.opciones}>
                    {estado.opciones.map((n) => (
                      <Pressable key={n} accessibilityRole="button" accessibilityLabel={T.opcion(n)} onPress={() => onElegir(n)} style={({ pressed }) => [estilos.opcion, pressed && ui.presionado]}>
                        <Text style={estilos.numero}>{n}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {estado.opciones && !conCampo ? <Boton texto={T.otraCantidad} tipo="secundario" onPress={() => setConCampo(true)} /> : null}
                {conCampo ? (
                  <>
                    <Campo
                      etiqueta={T.campo}
                      value={texto}
                      onChangeText={(t) => {
                        setTexto(t);
                        if (error) setError(null);
                      }}
                      keyboardType="number-pad"
                      autoFocus
                      maxLength={4}
                      error={error}
                      onSubmitEditing={anotar}
                      returnKeyType="done"
                    />
                    <Boton texto={T.anotar} onPress={anotar} />
                  </>
                ) : null}
                <Boton texto={T.noPreguntarMas} tipo="secundario" onPress={onNoPreguntarMas} />
                <Boton texto={T.cancelar} tipo="secundario" onPress={onCancelar} />
              </>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  fondo: { flex: 1, backgroundColor: COLOR.velo },
  centrado: { flexGrow: 1, justifyContent: 'center', padding: 16 },
  dialogo: { backgroundColor: COLOR.superficie, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: COLOR.borde, maxWidth: 440, width: '100%', alignSelf: 'center' },
  detalle: { fontSize: 15, lineHeight: 21, color: COLOR.tenue, marginBottom: 8 },
  aviso: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: COLOR.texto, marginBottom: 12 },
  // Botones grandes: con letra normal entran cinco por fila; cada uno mide al menos 56 dp de alto y 48 de ancho.
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 12 },
  opcion: { flexGrow: 1, flexBasis: 56, minWidth: 48, minHeight: 56, borderRadius: 12, borderWidth: 1, borderColor: COLOR.bordeControl, backgroundColor: COLOR.fondo, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  numero: { fontSize: 22, fontWeight: '800', color: COLOR.texto, textAlign: 'center' },
}));
