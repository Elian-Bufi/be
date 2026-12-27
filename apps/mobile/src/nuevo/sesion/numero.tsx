/**
 * Un número de la serie (la carga, las repeticiones), entre su − y su +. El número también se toca y se escribe: abre el
 * teclado de números con lo que había elegido, así escribir lo reemplaza. Todo lo que se escribe queda en la fila en el
 * momento; no hay que confirmarlo.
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
import { JUNTOS, letraDelNumero } from './escena';

/** La letra de los números crece poco con la del teléfono: el campo tiene su lugar contado, entre los dos botones. */
const LETRA_MAXIMA = 1.2;
const ALTO_DE_LA_LETRA = 1.12;
/** El − y el + a los costados, y lo que los separa del número. */
const LADO = 48;
const AIRE = 6;

export function NumeroConPasos({
  que,
  texto,
  escrito,
  sinElegir,
  rotulo,
  etiqueta,
  error,
  ancho,
  teclado = 'decimal-pad',
  alEscribir,
  menos,
  mas,
  maximo,
}: {
  /** «carga», «repeticiones»: para los botones. */
  readonly que: string;
  /** Lo que se ve: «67,5», «6 a 8» o «—». */
  readonly texto: string;
  /** Lo que aparece para editar: el número, o nada si todavía no hay uno. */
  readonly escrito: string;
  /** Todavía no es un número que vaya a quedar: un rango sin elegir, o nada. Va en gris. */
  readonly sinElegir: boolean;
  /** «kg por mancuerna». */
  readonly rotulo: string;
  /** «Carga de la serie 3, en kilos». */
  readonly etiqueta: string;
  readonly error?: string | null;
  readonly ancho: number;
  readonly teclado?: KeyboardTypeOptions;
  readonly alEscribir: (texto: string) => void;
  readonly menos: (() => void) | null;
  readonly mas: (() => void) | null;
  readonly maximo: number;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const aLaVista = borrador ?? texto;
  const lugar = Math.max(40, ancho - 2 * (LADO + AIRE));
  const letra = letraDelNumero(aLaVista === '' ? '0' : aLaVista, lugar - 4, maximo, 16);
  const enFoco = borrador !== null;
  return (
    <View style={estilos.numero}>
      <Texto clase="nota" color="tenue" numberOfLines={1} importantForAccessibility="no" accessibilityElementsHidden>
        {rotulo}
      </Texto>
      <View style={estilos.renglon}>
        <Paso cual="menos" que={que} accion={menos} />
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
            { fontSize: letra, letterSpacing: -JUNTOS * letra, height: Math.max(LADO, Math.round(maximo * ALTO_DE_LA_LETRA)) },
            sinElegir && !enFoco && estilos.sinElegir,
            enFoco && estilos.enFoco,
            error ? estilos.conError : null,
          ]}
        />
        <Paso cual="mas" que={que} accion={mas} />
      </View>
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
    </View>
  );
}

function Paso({ cual, que, accion, ancho = LADO }: { readonly cual: 'menos' | 'mas'; readonly que: string; readonly accion: (() => void) | null; readonly ancho?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${cual === 'menos' ? 'Menos' : 'Más'} ${que}`}
      {...estadoParaElLector({ disabled: accion === null }, 'button')}
      disabled={accion === null}
      onPress={() => accion?.()}
      style={({ pressed }) => [estilos.paso, { width: ancho }, accion === null && estilos.quieto, pressed && estilos.apretado]}
    >
      <Icono nombre={cual === 'menos' ? 'guion' : 'mas'} tamano={22} />
    </Pressable>
  );
}

/** El − y el + juntos, para la carga de la serie que sigue. */
export function MenosYMas({ que, menos, mas }: { readonly que: string; readonly menos: (() => void) | null; readonly mas: (() => void) | null }) {
  return (
    <View style={estilos.pasos}>
      <Paso cual="menos" que={que} accion={menos} ancho={58} />
      <Paso cual="mas" que={que} accion={mas} ancho={58} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  numero: { gap: 4 },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: AIRE },
  // Sin interlínea: en Android corta los números altos dentro de un campo. El alto lo da la letra.
  // Y sin el recuadro del navegador: el foco lo dice la línea de abajo.
  campo: { flex: 1, minWidth: 0, textAlign: 'center', outlineStyle: 'solid', outlineWidth: 0, padding: 0, margin: 0, color: C.tinta, fontFamily: LETRA.titulo, fontVariant: ['tabular-nums'], includeFontPadding: false, textAlignVertical: 'center', borderBottomWidth: 1, borderBottomColor: C.linea },
  sinElegir: { color: C.tenue },
  enFoco: { borderBottomColor: C.accion },
  conError: { borderBottomColor: C.error },
  pasos: { flexDirection: 'row', gap: 8 },
  paso: { minHeight: 48, borderRadius: 999, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton, alignItems: 'center', justifyContent: 'center' },
  quieto: { opacity: 0.45 },
  apretado: { transform: [{ scale: 0.96 }], opacity: 0.9 },
}));
