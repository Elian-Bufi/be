/**
 * Lo que se escribe y lo que se prende, en la versión nueva:
 *
 * - **`Campo`**: un renglón para escribir, con su nombre siempre a la vista arriba (no adentro, donde desaparece al
 *   escribir) y el error abajo, dicho con palabras.
 * - **`CampoConUnidad`**: una cantidad corta, con su unidad adentro. Su nombre es el texto que ya está arriba, y el lector lo
 *   dice con la unidad.
 * - **`Interruptor`**: un ajuste que está prendido o apagado. Se toca toda la fila, y el lector dice cómo está.
 */
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { estadoParaElLector } from '../para-el-lector';
import { BotonRedondo } from './boton';
import { CLASES } from './texto';
import { COLOR, ESPACIO, estilosPorTema, RADIO, TOQUE } from './tema';
import { Texto } from './texto';

export function Campo({
  etiqueta,
  conEtiqueta = true,
  ayuda,
  error,
  marcado = false,
  multiline,
  style,
  accessibilityLabel,
  accessibilityHint,
  secureTextEntry = false,
  ...resto
}: {
  readonly etiqueta: string;
  /** Sin ella a la vista: la pregunta que ya está arriba lo nombra, y el lector lo dice igual. */
  readonly conEtiqueta?: boolean;
  readonly ayuda?: string | null;
  readonly error?: string | null;
  /** Con el borde de error, si el error lo dice otro renglón. */
  readonly marcado?: boolean;
} & TextInputProps) {
  const [enFoco, setEnFoco] = useState(false);
  // Una contraseña empieza oculta y se puede mirar antes de mandarla.
  const [aLaVista, setALaVista] = useState(false);
  return (
    <View style={estilos.campo}>
      {conEtiqueta ? (
        <Texto clase="notaFuerte" color="tenue">
          {etiqueta}
        </Texto>
      ) : null}
      <View>
      <TextInput
        {...resto}
        secureTextEntry={secureTextEntry && !aLaVista}
        multiline={multiline}
        accessibilityLabel={accessibilityLabel ?? etiqueta}
        accessibilityHint={accessibilityHint ?? ayuda ?? undefined}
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
        style={[CLASES.lectura, estilos.entrada, multiline ? estilos.variosRenglones : null, enFoco && estilos.enFoco, error || marcado ? estilos.conError : null, secureTextEntry && estilos.conOjo, style]}
      />
      {secureTextEntry ? <BotonRedondo icono={aLaVista ? 'oculto' : 'ver'} etiqueta={aLaVista ? 'Ocultar la contraseña' : 'Mostrar la contraseña'} borde={false} alTocar={() => setALaVista((v) => !v)} style={estilos.ojo} /> : null}
      </View>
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

export function CampoConUnidad({ etiqueta, unidad, conError, editable, ...resto }: { readonly etiqueta: string; readonly unidad: string; readonly conError: boolean } & Omit<TextInputProps, 'style'>) {
  const [enFoco, setEnFoco] = useState(false);
  return (
    <View style={[estilos.entrada, estilos.conUnidad, enFoco && estilos.enFoco, conError && estilos.conError]}>
      <TextInput
        {...resto}
        editable={editable}
        accessibilityLabel={`${etiqueta}, ${unidad}`}
        onFocus={() => setEnFoco(true)}
        onBlur={() => setEnFoco(false)}
        placeholderTextColor={COLOR.tenue}
        selectionColor={COLOR.accion}
        underlineColorAndroid="transparent"
        style={[CLASES.lectura, estilos.numero]}
      />
      <Texto clase="nota" color="tenue" accessibilityElementsHidden importantForAccessibility="no">
        {unidad}
      </Texto>
    </View>
  );
}

export function Interruptor({
  texto,
  detalle,
  etiqueta,
  prendido,
  deshabilitado = false,
  antes,
  alCambiar,
}: {
  readonly texto: string;
  readonly detalle?: string | null;
  /** Lo que dice el lector, si el texto se repite en la pantalla: «No lo comí: Arroz». */
  readonly etiqueta?: string;
  readonly prendido: boolean;
  /** No se puede cambiar ahora: el detalle dice por qué. */
  readonly deshabilitado?: boolean;
  /** Lo que va a la izquierda: un ícono. */
  readonly antes?: ReactNode;
  readonly alCambiar: (prendido: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={etiqueta ?? texto}
      accessibilityHint={detalle ?? undefined}
      {...estadoParaElLector({ checked: prendido, disabled: deshabilitado })}
      disabled={deshabilitado}
      onPress={() => alCambiar(!prendido)}
      style={({ pressed }) => [estilos.ajuste, pressed && estilos.apretado]}
    >
      {antes}
      <View style={estilos.textos}>
        <Texto clase="nombre">{texto}</Texto>
        {detalle ? (
          <Texto clase="nota" color="tenue">
            {detalle}
          </Texto>
        ) : null}
      </View>
      <View style={[estilos.llave, prendido && estilos.llavePrendida, deshabilitado && estilos.llaveQuieta]}>
        <View style={[estilos.perilla, prendido && estilos.perillaPrendida]} />
      </View>
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  campo: { gap: 6 },
  // En la web, el borde de foco es el nuestro: el del navegador, encima, lo tapaba. Con ancho cero no alcanza: el suyo es
  // «auto», que lo ignora; dicho «solid», cero es ninguno.
  entrada: { outlineStyle: 'solid', outlineWidth: 0, minHeight: 52, paddingHorizontal: ESPACIO.normal, paddingVertical: 12, borderRadius: RADIO.control, borderWidth: 1, borderColor: C.bordeControl, backgroundColor: C.fondo, color: C.tinta },
  variosRenglones: { minHeight: 96, textAlignVertical: 'top' },
  // El campo ocupa toda la caja: tocar en cualquier lado escribe, y el borde del navegador no aparece adentro del nuestro.
  conUnidad: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.minimo, minHeight: 48, paddingVertical: 0, paddingLeft: 0 },
  numero: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, alignSelf: 'stretch', paddingLeft: ESPACIO.normal, paddingVertical: 8, color: C.tinta, outlineStyle: 'solid', outlineWidth: 0 },
  enFoco: { borderColor: C.accion },
  conError: { borderColor: C.error },
  conOjo: { paddingRight: TOQUE + ESPACIO.medio },
  ojo: { position: 'absolute', right: 4, top: 4 },
  ajuste: { minHeight: Math.max(TOQUE, 56), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico },
  textos: { flex: 1, gap: 2 },
  // Prendido se ve por el lugar de la perilla y por el relleno, no solo por el color.
  llave: { width: 50, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: C.bordeControl, padding: 3, justifyContent: 'center' },
  llaveQuieta: { opacity: 0.55 },
  llavePrendida: { backgroundColor: C.accion, borderColor: C.accion },
  perilla: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.tenue },
  perillaPrendida: { alignSelf: 'flex-end', backgroundColor: C.sobreAccion },
  apretado: { opacity: 0.6 },
}));
