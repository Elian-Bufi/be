/**
 * Un número grande de la serie (la carga, las repeticiones), con sus botones − y +. El número también se toca y se escribe:
 * abre el teclado de números con lo que había elegido, así escribir lo reemplaza. Todo lo que se escribe queda en la fila en
 * el momento; no hay que confirmarlo.
 *
 * Es un campo de texto y se ve como tal: lleva una línea fina abajo, que se enciende al escribir y se pone roja si hay un
 * error. El lector lo nombra entero: «Carga, en kilos: 67,5».
 */
import { useState } from 'react';
import { Pressable, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { estadoParaElLector } from '../../para-el-lector';
import { Icono } from '../icono';
import { LETRA } from '../letra';
import { COLOR, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { anchoDelNumero, JUNTOS, letraDelNumero } from './escena';

/** La letra de los números grandes crece poco con la del teléfono: ya es la más grande de la pantalla. */
const LETRA_MAXIMA = 1.2;
/** El alto del campo según su letra. El renglón mide siempre lo de la más grande: la carga y las repeticiones quedan parejas. */
const ALTO_DE_LA_LETRA = 1.12;

export function NumeroGrande({
  texto,
  escrito,
  unidad,
  etiqueta,
  nota,
  error,
  ancho,
  teclado = 'decimal-pad',
  alEscribir,
  maximo = 68,
}: {
  /** Lo que se ve: «67,5», «6 a 8» o «—». */
  readonly texto: string;
  /** Lo que aparece para editar: el número, o nada si todavía no hay uno. */
  readonly escrito: string;
  readonly unidad: string;
  /** «Carga de la serie 3, en kilos». */
  readonly etiqueta: string;
  readonly nota?: string | null;
  readonly error?: string | null;
  readonly ancho: number;
  readonly teclado?: KeyboardTypeOptions;
  readonly alEscribir: (texto: string) => void;
  readonly maximo?: number | undefined;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const aLaVista = borrador ?? texto;
  const lugar = Math.max(60, ancho - unidad.length * 8 - 10);
  const letra = letraDelNumero(aLaVista === '' ? '0' : aLaVista, lugar, maximo);
  const enFoco = borrador !== null;
  return (
    <View style={estilos.numero}>
      <View style={[estilos.renglon, { minHeight: Math.round(maximo * ALTO_DE_LA_LETRA) }]}>
        <TextInput
          value={aLaVista}
          onChangeText={(t) => {
            setBorrador(t);
            alEscribir(t);
          }}
          onFocus={() => setBorrador(escrito)}
          onBlur={() => setBorrador(null)}
          selectTextOnFocus
          keyboardType={teclado}
          returnKeyType="done"
          maxLength={8}
          accessibilityLabel={`${etiqueta}: ${texto}`}
          accessibilityHint="Tocá para escribirlo"
          maxFontSizeMultiplier={LETRA_MAXIMA}
          underlineColorAndroid="transparent"
          selectionColor={COLOR.accion}
          style={[
            estilos.campo,
            { fontSize: letra, letterSpacing: -JUNTOS * letra, height: Math.round(letra * ALTO_DE_LA_LETRA), width: Math.min(lugar, Math.ceil(anchoDelNumero(aLaVista === '' ? '00' : aLaVista, letra)) + 8) },
            enFoco && estilos.enFoco,
            error ? estilos.conError : null,
          ]}
        />
        <Texto clase="nota" color="tenue" maxFontSizeMultiplier={LETRA_MAXIMA} style={estilos.unidad} importantForAccessibility="no" accessibilityElementsHidden>
          {unidad}
        </Texto>
      </View>
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {error}
        </Texto>
      ) : nota ? (
        <Texto clase="nota" color="tenue" numberOfLines={3}>
          {nota}
        </Texto>
      ) : null}
    </View>
  );
}

/** El − y el +: dos botones anchos, para tocarlos con la mano transpirada. */
export function MenosYMas({ que, menos, mas, angosto = false }: { readonly que: string; readonly menos: (() => void) | null; readonly mas: (() => void) | null; readonly angosto?: boolean }) {
  return (
    <View style={estilos.pasos}>
      {(
        [
          ['menos', menos, `Menos ${que}`],
          ['mas', mas, `Más ${que}`],
        ] as const
      ).map(([cual, accion, etiqueta]) => (
        <Pressable
          key={cual}
          accessibilityRole="button"
          accessibilityLabel={etiqueta}
          {...estadoParaElLector({ disabled: accion === null }, 'button')}
          disabled={accion === null}
          onPress={() => accion?.()}
          style={({ pressed }) => [estilos.paso, angosto ? estilos.pasoAngosto : estilos.pasoAncho, accion === null && estilos.quieto, pressed && estilos.apretado]}
        >
          <Icono nombre={cual === 'menos' ? 'guion' : 'mas'} tamano={22} />
        </Pressable>
      ))}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  numero: { gap: 2 },
  renglon: { flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  // Sin interlínea: en Android corta los números altos dentro de un campo. El alto lo da la letra.
  // Y sin el recuadro del navegador: el foco lo dice la línea de abajo.
  campo: { outlineStyle: 'solid', outlineWidth: 0, padding: 0, margin: 0, color: C.tinta, fontFamily: LETRA.tituloFino, fontVariant: ['tabular-nums'], includeFontPadding: false, textAlignVertical: 'center', borderBottomWidth: 1, borderBottomColor: C.linea },
  enFoco: { borderBottomColor: C.accion },
  conError: { borderBottomColor: C.error },
  unidad: { paddingBottom: 9 },
  pasos: { flexDirection: 'row', gap: 8 },
  paso: { minHeight: 50, borderRadius: 999, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton, alignItems: 'center', justifyContent: 'center' },
  pasoAncho: { flex: 1 },
  pasoAngosto: { width: 58 },
  quieto: { opacity: 0.45 },
  apretado: { transform: [{ scale: 0.96 }], opacity: 0.9 },
}));
