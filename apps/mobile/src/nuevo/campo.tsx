/**
 * Lo que se escribe y lo que se prende, en la versión nueva:
 *
 * - **`Campo`**: un renglón para escribir, con su nombre siempre a la vista arriba (no adentro, donde desaparece al
 *   escribir) y el error abajo, dicho con palabras.
 * - **`Interruptor`**: un ajuste que está prendido o apagado. Se toca toda la fila, y el lector dice cómo está.
 */
import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { estadoParaElLector } from '../para-el-lector';
import { CLASES } from './texto';
import { COLOR, ESPACIO, estilosPorTema, RADIO, TOQUE } from './tema';
import { Texto } from './texto';

export function Campo({ etiqueta, ayuda, error, multiline, style, ...resto }: { readonly etiqueta: string; readonly ayuda?: string | null; readonly error?: string | null } & TextInputProps) {
  const [enFoco, setEnFoco] = useState(false);
  return (
    <View style={estilos.campo}>
      <Texto clase="notaFuerte" color="tenue">
        {etiqueta}
      </Texto>
      <TextInput
        {...resto}
        multiline={multiline}
        accessibilityLabel={etiqueta}
        accessibilityHint={ayuda ?? undefined}
        onFocus={(e) => {
          setEnFoco(true);
          resto.onFocus?.(e);
        }}
        onBlur={(e) => {
          setEnFoco(false);
          resto.onBlur?.(e);
        }}
        placeholderTextColor={COLOR.tenue}
        selectionColor={COLOR.accion}
        underlineColorAndroid="transparent"
        style={[CLASES.lectura, estilos.entrada, multiline ? estilos.variosRenglones : null, enFoco && estilos.enFoco, error ? estilos.conError : null, style]}
      />
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {error}
        </Texto>
      ) : ayuda ? (
        <Texto clase="nota" color="tenue">
          {ayuda}
        </Texto>
      ) : null}
    </View>
  );
}

export function Interruptor({ texto, detalle, prendido, alCambiar }: { readonly texto: string; readonly detalle?: string | null; readonly prendido: boolean; readonly alCambiar: (prendido: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={texto}
      accessibilityHint={detalle ?? undefined}
      {...estadoParaElLector({ checked: prendido })}
      onPress={() => alCambiar(!prendido)}
      style={({ pressed }) => [estilos.ajuste, pressed && estilos.apretado]}
    >
      <View style={estilos.textos}>
        <Texto clase="nombre">{texto}</Texto>
        {detalle ? (
          <Texto clase="nota" color="tenue">
            {detalle}
          </Texto>
        ) : null}
      </View>
      <View style={[estilos.llave, prendido && estilos.llavePrendida]}>
        <View style={[estilos.perilla, prendido && estilos.perillaPrendida]} />
      </View>
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  campo: { gap: 6 },
  entrada: { minHeight: 52, paddingHorizontal: ESPACIO.normal, paddingVertical: 12, borderRadius: RADIO.control, borderWidth: 1, borderColor: C.bordeControl, backgroundColor: C.fondo, color: C.tinta },
  variosRenglones: { minHeight: 96, textAlignVertical: 'top' },
  enFoco: { borderColor: C.accion },
  conError: { borderColor: C.error },
  ajuste: { minHeight: Math.max(TOQUE, 56), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico },
  textos: { flex: 1, gap: 2 },
  // Prendido se ve por el lugar de la perilla y por el relleno, no solo por el color.
  llave: { width: 50, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: C.bordeControl, padding: 3, justifyContent: 'center' },
  llavePrendida: { backgroundColor: C.accion, borderColor: C.accion },
  perilla: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.tenue },
  perillaPrendida: { alignSelf: 'flex-end', backgroundColor: C.sobreAccion },
  apretado: { opacity: 0.6 },
}));
