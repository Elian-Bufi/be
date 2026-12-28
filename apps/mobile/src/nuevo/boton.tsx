/**
 * Los botones de la versión nueva. Una acción siempre se ve como un botón (Dirección, 2026-12-14: nunca texto suelto): el
 * principal va lleno, y los demás con un borde que llega a 3:1 sobre el fondo. Todos miden 44 dp de alto o más y crecen con
 * la letra; el principal de una pantalla, 56.
 *
 * El lector de pantalla dice qué hace, si está elegido, ocupado o deshabilitado (`estadoParaElLector`, que en la web pasa
 * esos estados a los atributos del navegador).
 */
import { Pressable, View, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';
import { estadoParaElLector } from '../para-el-lector';
import { Icono, type NombreDeIconoNuevo } from './icono';
import { estilosPorTema, TOQUE, type PaletaNueva } from './tema';
import { Texto } from './texto';

export type TipoDeBoton = 'principal' | 'secundario' | 'entrenamiento' | 'senal' | 'peligro';
export type AltoDeBoton = 'grande' | 'normal' | 'chico';

/** El estado de lo que se toca. En la web, además, si el puntero está encima; en el teléfono no hay puntero y no llega. */
export type ConPuntero = PressableStateCallbackType & { readonly hovered?: boolean };

const COLOR_DEL_TEXTO: Readonly<Record<TipoDeBoton, keyof PaletaNueva>> = { principal: 'sobreAccion', secundario: 'tinta', entrenamiento: 'tinta', senal: 'senal', peligro: 'error' };

export function Boton({
  texto,
  alTocar,
  tipo = 'secundario',
  alto = 'normal',
  icono,
  iconoAlFinal = false,
  etiqueta,
  pista,
  elegido,
  ocupado = false,
  deshabilitado = false,
  style,
}: {
  readonly texto: string;
  readonly alTocar: () => void;
  readonly tipo?: TipoDeBoton;
  readonly alto?: AltoDeBoton;
  readonly icono?: NombreDeIconoNuevo;
  readonly iconoAlFinal?: boolean;
  /** El nombre para el lector, si el texto solo no alcanza: «Empezar» se lee «Empezar Día 2». */
  readonly etiqueta?: string;
  readonly pista?: string;
  /** Una opción de un grupo: elegida va en `tinta` llena, no en un color. */
  readonly elegido?: boolean;
  readonly ocupado?: boolean;
  readonly deshabilitado?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}) {
  const quieto = ocupado || deshabilitado;
  const color = elegido ? 'fondo' : COLOR_DEL_TEXTO[tipo];
  const dibujo = icono ? <Icono nombre={icono} tamano={alto === 'chico' ? 18 : 20} color={color} /> : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityHint={pista}
      {...estadoParaElLector({ disabled: quieto, busy: ocupado, ...(elegido === undefined ? {} : { selected: elegido }) }, 'button')}
      disabled={quieto}
      onPress={alTocar}
      style={({ pressed, hovered }: ConPuntero) => [
        estilos.boton,
        estilos[`alto_${alto}`],
        tipo === 'principal' ? estilos.principal : estilos[`borde_${tipo}`],
        hovered && !quieto && (tipo === 'principal' ? estilos.principalEncima : estilos.encima),
        elegido && estilos.elegido,
        quieto && estilos.quieto,
        pressed && estilos.apretado,
        style,
      ]}
    >
      {iconoAlFinal ? null : dibujo}
      <Texto clase={alto === 'chico' ? 'botonChico' : 'boton'} color={color} style={estilos.texto}>
        {texto}
      </Texto>
      {iconoAlFinal ? dibujo : null}
    </Pressable>
  );
}

/** Un botón redondo que es solo un ícono: el nombre dice lo que hace («La comida anterior»), no lo que se ve. */
export function BotonRedondo({
  icono,
  etiqueta,
  alTocar,
  borde = true,
  deshabilitado = false,
  style,
}: {
  readonly icono: NombreDeIconoNuevo;
  readonly etiqueta: string;
  readonly alTocar: () => void;
  readonly borde?: boolean;
  readonly deshabilitado?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      {...estadoParaElLector({ disabled: deshabilitado }, 'button')}
      disabled={deshabilitado}
      onPress={alTocar}
      hitSlop={4}
      style={({ pressed, hovered }: ConPuntero) => [estilos.redondo, borde && estilos.redondoConBorde, hovered && !deshabilitado && estilos.encima, deshabilitado && estilos.quieto, pressed && estilos.apretado, style]}
    >
      <View pointerEvents="none">
        <Icono nombre={icono} tamano={22} />
      </View>
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  // `maxWidth`: en una fila que baja de renglón, uno más ancho que ella se saldría; así su texto pasa a dos renglones.
  boton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, borderWidth: 1, maxWidth: '100%' },
  alto_grande: { minHeight: 56, paddingHorizontal: 18, paddingVertical: 8 },
  alto_normal: { minHeight: TOQUE, paddingHorizontal: 18, paddingVertical: 6 },
  alto_chico: { minHeight: TOQUE, paddingHorizontal: 14, paddingVertical: 6 },
  principal: { backgroundColor: C.accion, borderColor: C.accion },
  borde_secundario: { backgroundColor: C.boton, borderColor: C.bordeBoton },
  borde_entrenamiento: { backgroundColor: C.boton, borderColor: C.entrenamiento2 },
  borde_senal: { borderColor: C.senal },
  borde_peligro: { backgroundColor: C.boton, borderColor: C.error },
  elegido: { backgroundColor: C.tinta, borderColor: C.tinta },
  // Con el puntero encima: se nota que se puede tocar, sin moverse de lugar.
  principalEncima: { backgroundColor: C.accionActiva, borderColor: C.accionActiva },
  encima: { backgroundColor: C.velo },
  quieto: { opacity: 0.55 },
  apretado: { transform: [{ scale: 0.97 }], opacity: 0.92 },
  // El texto puede ocupar dos renglones con la letra grande: el botón crece, no lo corta.
  texto: { flexShrink: 1, textAlign: 'center' },
  redondo: { width: TOQUE, height: TOQUE, borderRadius: TOQUE / 2, alignItems: 'center', justifyContent: 'center' },
  redondoConBorde: { borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton },
}));
