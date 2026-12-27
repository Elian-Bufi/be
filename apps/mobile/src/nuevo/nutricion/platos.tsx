/**
 * El plato grande con las opciones de la comida a los costados. Se cambia con las flechas, tocando el que asoma o
 * arrastrando hacia el costado. Cambiar de opción no registra nada.
 *
 * Alrededor del plato va la porción: un aro entero es una porción, medio aro es media, y de una en más se suma otro aro.
 * Se lee con la porción escrita abajo: el dibujo la acompaña, no la reemplaza.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useId, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { BotonRedondo } from '../boton';
import type { NombreDeIconoNuevo } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { COLOR, estilosPorTema, MARGEN, TIEMPO, TOQUE } from '../tema';

/** Lo que mide el plato de al lado contra el del centro. */
const AL_COSTADO = 0.62;
const ENTRE_PLATOS = 26;
/** Lo que ocupan los aros de la porción alrededor del plato. */
export const AIRE_DEL_PLATO = 14;

export interface PlatoDeUnaOpcion {
  readonly clave: string;
  readonly mediaId: string | null;
  readonly icono?: NombreDeIconoNuevo;
}

function AroDeLaPorcion({ diametro, porcion }: { readonly diametro: number; readonly porcion: number }) {
  const aros = Math.max(1, Math.ceil(porcion - 1e-9));
  const lado = diametro + AIRE_DEL_PLATO * 2 + (aros > 2 ? 12 : 0);
  return (
    <Svg width={lado} height={lado} style={{ position: 'absolute', left: (diametro - lado) / 2, top: (diametro - lado) / 2 }} pointerEvents="none">
      {Array.from({ length: aros }, (_, i) => {
        const r = diametro / 2 + 5 + i * 6;
        const vuelta = 2 * Math.PI * r;
        const parte = Math.min(1, porcion - i);
        return [
          <Circle key={`pista-${i}`} cx={lado / 2} cy={lado / 2} r={r} fill="none" stroke={COLOR.linea} strokeWidth={1.5} />,
          <Circle
            key={`parte-${i}`}
            cx={lado / 2}
            cy={lado / 2}
            r={r}
            fill="none"
            stroke={COLOR.nutricion1}
            strokeWidth={3}
            strokeLinecap={parte < 1 ? 'round' : 'butt'}
            strokeDasharray={parte < 1 ? `${vuelta * parte} ${vuelta}` : undefined}
            transform={`rotate(-90 ${lado / 2} ${lado / 2})`}
          />,
        ];
      })}
    </Svg>
  );
}

/** Lo que tarda en apagarse el plato que asoma, si su lugar no llega al borde de la pantalla. */
const DESVANECIDO = 72;

/** El costado se apaga en el fondo: el plato que asoma se cortaba en el aire, con un borde recto. */
function CostadoQueSeApaga({ lado, alto }: { readonly lado: 'left' | 'right'; readonly alto: number }) {
  const id = `costado-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [desde, hasta] = lado === 'left' ? ['0', '1'] : ['1', '0'];
  return (
    <Svg width={DESVANECIDO} height={alto} style={[estilos.costado, lado === 'left' ? { left: 0 } : { right: 0 }]} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1={desde} y1="0" x2={hasta} y2="0">
          <Stop offset="0" stopColor={COLOR.fondo} stopOpacity={1} />
          <Stop offset="1" stopColor={COLOR.fondo} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={DESVANECIDO} height={alto} fill={`url(#${id})`} />
    </Svg>
  );
}

export function PlatosDeLaComida({
  token,
  sesionPerdida,
  opciones,
  indice,
  alElegir,
  alTocarElCentro,
  diametro,
  ancho,
  porcion,
  textoDeAntes,
  textoDeDespues,
}: {
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly opciones: readonly PlatoDeUnaOpcion[];
  readonly indice: number;
  readonly alElegir: (indice: number) => void;
  /** Tocar el plato del centro abre la receta, igual que su botón. */
  readonly alTocarElCentro?: () => void;
  readonly diametro: number;
  /** El ancho de su lugar. Sin él ocupa la pantalla de borde a borde, como en el teléfono. */
  readonly ancho?: number;
  /** La porción que se dibuja alrededor, o `null` si no se puede contar así. */
  readonly porcion: number | null;
  readonly textoDeAntes: string;
  readonly textoDeDespues: string;
}) {
  const ventana = useWindowDimensions().width;
  const width = ancho ?? ventana;
  const alBorde = ancho === undefined ? MARGEN : 0;
  const reducido = useMovimientoReducido();
  const total = opciones.length;
  const paso = diametro / 2 + (diametro * AL_COSTADO) / 2 + ENTRE_PLATOS;
  const donde = useRef(new Animated.Value(indice)).current;
  const vigente = useRef({ indice, total, paso, alElegir, reducido });
  vigente.current = { indice, total, paso, alElegir, reducido };

  const llevarA = useRef((i: number) => {
    if (vigente.current.reducido) donde.setValue(i);
    else Animated.timing(donde, { toValue: i, duration: TIEMPO.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }).current;
  useEffect(() => llevarA(indice), [indice, llevarA]);

  const pan = useMemo(() => {
    const soltar = (dx: number, vx: number) => {
      const v = vigente.current;
      const corridas = -(dx + vx * 140) / v.paso;
      const destino = Math.min(v.total - 1, Math.max(0, v.indice + Math.max(-1, Math.min(1, Math.round(corridas)))));
      llevarA(destino);
      if (destino !== v.indice) v.alElegir(destino);
    };
    return PanResponder.create({
      // Solo si el dedo va hacia los costados: hacia arriba o abajo, la pantalla se desplaza.
      onMoveShouldSetPanResponder: (_e, g) => vigente.current.total > 1 && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onPanResponderMove: (_e, g) => {
        const v = vigente.current;
        const crudo = v.indice - g.dx / v.paso;
        // En las puntas se resiste: se nota que no hay más.
        const tope = Math.min(v.total - 1, Math.max(0, crudo));
        donde.setValue(tope + (crudo - tope) * 0.25);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_e, g) => soltar(g.dx, g.vx),
      onPanResponderTerminate: () => soltar(0, 0),
    });
  }, [donde, llevarA]);

  const alto = diametro + AIRE_DEL_PLATO * 2;
  return (
    <View style={[estilos.escena, ancho === undefined && estilos.hastaElBorde, { height: alto }]} {...pan.panHandlers}>
      {opciones.map((o, i) => {
        // Solo los que se ven: el del centro y los dos que asoman. Cada foto que se pide queda anotada en la API.
        if (Math.abs(i - indice) > 1) return null;
        const tramo = [i - 1, i, i + 1];
        const enElCentro = i === indice;
        return (
          <Animated.View
            key={o.clave}
            style={[
              estilos.plato,
              { left: width / 2 - diametro / 2, top: AIRE_DEL_PLATO, width: diametro, height: diametro, zIndex: enElCentro ? 2 : 1 },
              {
                opacity: donde.interpolate({ inputRange: tramo, outputRange: [0.5, 1, 0.5], extrapolate: 'clamp' }),
                transform: [{ translateX: donde.interpolate({ inputRange: tramo, outputRange: [paso, 0, -paso] }) }, { scale: donde.interpolate({ inputRange: tramo, outputRange: [AL_COSTADO, 1, AL_COSTADO], extrapolate: 'clamp' }) }],
              },
            ]}
          >
            {/* El lector usa los botones, que dicen a qué opción llevan. */}
            <Pressable onPress={() => (enElCentro ? alTocarElCentro?.() : alElegir(i))} disabled={enElCentro && !alTocarElCentro} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden tabIndex={-1}>
              <ImagenRedonda token={token} mediaId={o.mediaId} sesionPerdida={sesionPerdida} diametro={diametro} icono={o.icono ?? 'comida'} punteado={porcion === null || !enElCentro} />
            </Pressable>
            {enElCentro && porcion !== null ? <AroDeLaPorcion diametro={diametro} porcion={porcion} /> : null}
          </Animated.View>
        );
      })}
      {total > 1 && ancho !== undefined ? (
        <>
          <CostadoQueSeApaga lado="left" alto={alto} />
          <CostadoQueSeApaga lado="right" alto={alto} />
        </>
      ) : null}
      {total > 1 ? (
        <>
          <BotonRedondo icono="izquierda" etiqueta={textoDeAntes} alTocar={() => alElegir(indice - 1)} deshabilitado={indice === 0} style={[estilos.flecha, { left: alBorde, top: alto / 2 - TOQUE / 2 }]} />
          <BotonRedondo icono="derecha" etiqueta={textoDeDespues} alTocar={() => alElegir(indice + 1)} deshabilitado={indice === total - 1} style={[estilos.flecha, { right: alBorde, top: alto / 2 - TOQUE / 2 }]} />
        </>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  escena: { overflow: 'hidden' },
  // De borde a borde: el plato que asoma se corta en el borde de la pantalla.
  hastaElBorde: { marginHorizontal: -MARGEN },
  plato: { position: 'absolute' },
  costado: { position: 'absolute', top: 0, zIndex: 2 },
  flecha: { position: 'absolute', zIndex: 3 },
}));
