/**
 * Los controles con los que se responde: una opción en su renglón, las opciones cortas en fichas, y el botón que suma o
 * resta. Los usan los nueve tipos de pregunta (`pregunta.tsx`) y los datos de adentro de una lista.
 *
 * - **Lo elegido va en `tinta`**, con el círculo o la casilla llenos: el color no es la única señal.
 * - **Nada viene elegido.** Una opción única no se suelta tocándola de nuevo (como cualquier botón de opción: para eso está
 *   «Quitar respuesta»); una casilla y una ficha, sí.
 * - Para el lector, cada una es `radio` o `checkbox` con su estado, y el error de la pregunta va en el nombre de la primera.
 */
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { estadoParaElLector } from '../../para-el-lector';
import { Icono } from '../icono';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';

/** El nombre del primer control de una pregunta lleva su error: el lector lo dice al llegar. */
export const conSuError = (texto: string, error?: string | null): string => (error ? `${texto}. Revisá este campo: ${error}` : texto);

export function LineaDeError({ texto }: { readonly texto: string }) {
  return (
    <View style={estilos.error} accessible accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={texto}>
      <Icono nombre="aviso" tamano={18} color="error" />
      <Texto clase="nota" color="error" style={estilos.crece}>
        {texto}
      </Texto>
    </View>
  );
}

export function Opcion({
  texto,
  etiqueta,
  elegida,
  rol,
  deshabilitada = false,
  grande = false,
  alTocar,
  style,
}: {
  readonly texto: string;
  readonly etiqueta?: string;
  readonly elegida: boolean;
  readonly rol: 'radio' | 'checkbox';
  readonly deshabilitada?: boolean;
  /** «Sí» y «No»: dos botones altos, uno al lado del otro. */
  readonly grande?: boolean;
  readonly alTocar: () => void;
  readonly style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole={rol}
      {...estadoParaElLector({ checked: elegida, disabled: deshabilitada })}
      accessibilityLabel={etiqueta ?? texto}
      disabled={deshabilitada}
      onPress={alTocar}
      style={({ pressed }) => [estilos.opcion, grande && estilos.grande, elegida && estilos.opcionElegida, deshabilitada && estilos.quieta, pressed && estilos.apretada, style]}
    >
      <View style={[estilos.marca, rol === 'radio' && estilos.marcaRedonda, elegida && estilos.marcaLlena]}>{elegida ? <Icono nombre="tilde" tamano={16} color="fondo" marcado /> : null}</View>
      <Texto clase={elegida ? 'nombre' : 'lectura'} style={estilos.textoDeOpcion}>
        {texto}
      </Texto>
    </Pressable>
  );
}

export interface OpcionDeFicha {
  readonly codigo: string;
  readonly texto: string;
  readonly etiqueta?: string;
  readonly elegida: boolean;
  readonly deshabilitada?: boolean;
}

/** Varias opciones cortas por renglón. */
export function Fichas({ nombre, rol, opciones, alTocar }: { readonly nombre: string; readonly rol: 'radio' | 'checkbox'; readonly opciones: readonly OpcionDeFicha[]; readonly alTocar: (codigo: string) => void }) {
  return (
    <View style={estilos.fichas} accessibilityRole={rol === 'radio' ? 'radiogroup' : undefined} accessibilityLabel={nombre}>
      {opciones.map((o) => (
        <Pressable
          key={o.codigo}
          accessibilityRole={rol}
          {...estadoParaElLector({ checked: o.elegida, disabled: o.deshabilitada ?? false })}
          accessibilityLabel={o.etiqueta ?? o.texto}
          disabled={o.deshabilitada}
          onPress={() => alTocar(o.codigo)}
          style={({ pressed }) => [estilos.ficha, o.elegida && estilos.fichaElegida, o.deshabilitada && estilos.quieta, pressed && estilos.apretada]}
        >
          <Texto clase="botonChico" color={o.elegida ? 'fondo' : 'tinta'}>
            {o.texto}
          </Texto>
        </Pressable>
      ))}
    </View>
  );
}

/** Pocos números posibles, para tocar: en un renglón hasta siete; si son más, en dos. */
export function Numeros({ nombre, numeros, elegido, tope, error, alTocar }: { readonly nombre: string; readonly numeros: readonly number[]; readonly elegido: number | null; readonly tope: number | null; readonly error?: string | null; readonly alTocar: (n: number) => void }) {
  const porRenglon = numeros.length <= 7 ? numeros.length : Math.ceil(numeros.length / 2);
  const renglones = [numeros.slice(0, porRenglon), numeros.slice(porRenglon)].filter((r) => r.length > 0);
  return (
    <View style={estilos.numeros} accessibilityRole="radiogroup" accessibilityLabel={nombre}>
      {renglones.map((renglon, i) => (
        <View key={i} style={estilos.renglonDeNumeros}>
          {renglon.map((n) => {
            const es = n === elegido;
            const pasa = tope !== null && n > tope && !es;
            return (
              <Pressable
                key={n}
                accessibilityRole="radio"
                {...estadoParaElLector({ checked: es, disabled: pasa })}
                accessibilityLabel={n === numeros[0] ? conSuError(String(n), error) : String(n)}
                disabled={pasa}
                onPress={() => alTocar(n)}
                style={({ pressed }) => [estilos.numero, es && estilos.fichaElegida, pasa && estilos.quieta, pressed && estilos.apretada]}
              >
                <Texto clase="nombre" color={es ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.4}>
                  {n}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** «Menos» y «más», a los lados de lo que se escribe. */
export function BotonDePaso({ sentido, etiqueta, alTocar }: { readonly sentido: 1 | -1; readonly etiqueta: string; readonly alTocar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={alTocar} hitSlop={4} style={({ pressed }) => [estilos.paso, pressed && estilos.apretada]}>
      <Icono nombre={sentido === 1 ? 'mas' : 'guion'} tamano={22} />
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  crece: { flex: 1 },
  error: { flexDirection: 'row', gap: ESPACIO.chico, alignItems: 'flex-start' },
  opcion: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingHorizontal: ESPACIO.normal, paddingVertical: ESPACIO.medio, borderRadius: RADIO.control, borderWidth: 1.5, borderColor: C.bordeBoton },
  grande: { minHeight: 72, flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 120 },
  opcionElegida: { borderColor: C.tinta, backgroundColor: C.superficieAlta },
  textoDeOpcion: { flex: 1 },
  marca: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: C.bordeControl, alignItems: 'center', justifyContent: 'center' },
  marcaRedonda: { borderRadius: 12 },
  marcaLlena: { backgroundColor: C.tinta, borderColor: C.tinta },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  ficha: { minHeight: TOQUE, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: 15, paddingVertical: ESPACIO.chico, borderRadius: RADIO.pildora, borderWidth: 1.5, borderColor: C.bordeBoton },
  fichaElegida: { backgroundColor: C.tinta, borderColor: C.tinta },
  numeros: { gap: ESPACIO.chico },
  renglonDeNumeros: { flexDirection: 'row', gap: 4 },
  numero: { flexGrow: 1, flexShrink: 1, flexBasis: 0, maxWidth: 64, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: RADIO.control, borderWidth: 1.5, borderColor: C.bordeBoton },
  paso: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: C.bordeBoton, alignItems: 'center', justifyContent: 'center' },
  quieta: { opacity: 0.45 },
  apretada: { opacity: 0.6 },
}));
