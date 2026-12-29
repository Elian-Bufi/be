/**
 * La sesión en un aro que se lee en minutos: cada ejercicio es un arco, con el largo de lo que lleva, y en el centro va su
 * foto. El que se mira queda arriba, en la marca, que dice en qué minuto empieza. Afuera, el minuto en que empieza cada uno
 * de los otros. Se elige tocando su arco; los mismos ejercicios están abajo, uno por uno, como botones: el aro solo acompaña
 * y el lector de pantalla lo escucha una vez, entero.
 *
 * Los minutos son los de la duración estimada (`dia.ts`). Sin nada con qué estimar, todos los arcos miden lo mismo y no hay
 * minutos. La primera vez se dibuja quieto, y con «reducir movimiento» también lo demás.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { useSinCuerpo } from '../cuerpo/cual-cuerpo';
import { CuerpoEnMovimiento, useSeMueve } from '../cuerpo/en-movimiento';
import { fraccion, giroMasCorto, largoDeLaRaya, punto, radioDeLaMarca, tramosDeAsoma, trazoDelArco, vueltaDelPunto } from '../aro/geometria';
import { FotoEnElEscenario } from '../sesion/foto';
import type { MusculosDelEjercicio } from '../sesion/musculos';
import { COLOR, estilosPorTema, partido, TIEMPO } from '../tema';
import { Texto } from '../texto';
import { arcoConAire, numerosDelAro, rayasDeLosMinutos, repartoDelAro, textoDeLaMarca, type MinutosDeLaSesion } from './dia';

/** El giro va de una vuelta y media para atrás a una para adelante: con eso alcanza el camino más corto entre dos lugares. */
const GIROS = { desde: -2, hasta: 1 } as const;
/** El número de un minuto se apaga antes de tocar lo que dice la marca, que va escrito arriba. En vueltas, desde arriba. */
const CORTES = { apagado: 0.062, entero: 0.082 } as const;
/** Cuánto adentro y cuánto afuera de la línea responde al dedo. */
const BANDA = { adentro: 24, afuera: 34 } as const;
const ARRIBA = 38;
const ABAJO = 24;

/** Lo que mide el aro en un ancho dado, y el alto que ocupa con la marca arriba y los minutos alrededor. */
export function medidasDelAro(ancho: number, tope: number): { readonly R: number; readonly alto: number; readonly cx: number; readonly cy: number } {
  const R = Math.round(Math.min(tope, Math.max(90, (ancho - 56) / 2)));
  return { R, alto: 2 * R + ARRIBA + ABAJO, cx: ancho / 2, cy: R + ARRIBA };
}

const enReposo = (giro: number): number => fraccion(giro) - 1;

export interface EjercicioDelAro {
  readonly prescriptionId: string;
  readonly nombre: string;
  readonly mediaId: string | null;
  readonly musculos: MusculosDelEjercicio | null;
}

export function AroDeLaSesion({
  ejercicios,
  minutos,
  elegido,
  alElegir,
  paraLeer,
  token,
  sesionPerdida,
  tope,
}: {
  readonly ejercicios: readonly EjercicioDelAro[];
  readonly minutos: MinutosDeLaSesion | null;
  readonly elegido: number;
  readonly alElegir: (indice: number) => void;
  /** La sesión entera, dicha de corrido. */
  readonly paraLeer: string;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly tope: number;
}) {
  const [ancho, setAncho] = useState<number | null>(null);
  return (
    <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={ancho === null ? { height: 2 * tope + ARRIBA + ABAJO } : null}>
      {ancho !== null && ancho > 0 ? (
        <Dibujo ancho={ancho} tope={tope} ejercicios={ejercicios} minutos={minutos} elegido={elegido} alElegir={alElegir} paraLeer={paraLeer} token={token} sesionPerdida={sesionPerdida} />
      ) : null}
    </View>
  );
}

function Dibujo({
  ancho,
  tope,
  ejercicios,
  minutos,
  elegido,
  alElegir,
  paraLeer,
  token,
  sesionPerdida,
}: {
  readonly ancho: number;
  readonly tope: number;
  readonly ejercicios: readonly EjercicioDelAro[];
  readonly minutos: MinutosDeLaSesion | null;
  readonly elegido: number;
  readonly alElegir: (indice: number) => void;
  readonly paraLeer: string;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}) {
  const reducido = useMovimientoReducido();
  const { R, alto, cx, cy } = medidasDelAro(ancho, tope);
  const cuantos = ejercicios.length;
  const reparto = useMemo(() => repartoDelAro(minutos, cuantos), [minutos, cuantos]);
  const lasRayas = useMemo(() => rayasDeLosMinutos(minutos, reparto), [minutos, reparto]);
  const numeros = useMemo(() => numerosDelAro(minutos, reparto, elegido), [minutos, reparto, elegido]);
  const objetivo = enReposo(-(reparto[elegido]?.desde ?? 0));

  const giro = useRef(new Animated.Value(objetivo)).current;
  const actual = useRef(objetivo);
  const primera = useRef(true);
  useEffect(() => {
    const hasta = giroMasCorto(actual.current, objetivo);
    const alLlegar = () => {
      actual.current = enReposo(hasta);
      giro.setValue(actual.current);
    };
    if (primera.current || reducido || Math.abs(hasta - actual.current) < 0.0005) {
      primera.current = false;
      alLlegar();
      return;
    }
    const animacion = Animated.timing(giro, { toValue: hasta, duration: TIEMPO.aro, easing: Easing.out(Easing.poly(3.2)), useNativeDriver: true });
    animacion.start(({ finished }) => {
      if (finished) alLlegar();
    });
    return () => {
      // Se toma desde donde quedó: tocar otro arco a mitad de camino no salta.
      giro.stopAnimation((v) => {
        actual.current = v;
      });
    };
  }, [objetivo, reducido, giro]);

  const rotacion = giro.interpolate({ inputRange: [GIROS.desde, GIROS.hasta], outputRange: [`${GIROS.desde * 360}deg`, `${GIROS.hasta * 360}deg`] });
  const alReves = giro.interpolate({ inputRange: [GIROS.desde, GIROS.hasta], outputRange: [`${-GIROS.desde * 360}deg`, `${-GIROS.hasta * 360}deg`] });
  const lado = 2 * (R + 30);
  const medio = lado / 2;
  const q = radioDeLaMarca(R);
  const luz = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  const foto = Math.round(2 * (R - 20));
  const mirado = ejercicios[elegido];
  const sinCuerpo = useSinCuerpo(token, sesionPerdida);
  const seMueve = useSeMueve(mirado?.nombre ?? null) && !sinCuerpo;
  const laFoto = (
    <View style={[estilos.capa, { left: cx - foto / 2, top: cy - foto / 2, width: foto, height: foto }]} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <FotoEnElEscenario token={token} mediaId={mirado?.mediaId ?? null} sesionPerdida={sesionPerdida} diametro={foto} />
    </View>
  );

  const alTocar = (x: number, y: number) => {
    const lejos = Math.hypot(x - cx, y - cy);
    if (lejos < R - BANDA.adentro || lejos > R + BANDA.afuera) return;
    // Lo que se ve arriba es el comienzo del elegido: la vuelta tocada se cuenta desde ahí.
    const vuelta = fraccion(vueltaDelPunto(x, y, cx, cy) - objetivo);
    const i = reparto.findIndex((a) => vuelta >= a.desde && vuelta < a.hasta);
    if (i >= 0 && i !== elegido) alElegir(i);
  };

  return (
    <View style={{ width: ancho, height: alto }}>
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id={`luz-del-entrenamiento-${ancho}`} cx={cx} cy={cy} r={R * 1.15} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={luz[0].color} stopOpacity={luz[0].opacidad} />
            <Stop offset={0.5} stopColor={luz[1].color} stopOpacity={luz[1].opacidad} />
            <Stop offset={1} stopColor={luz[2].color} stopOpacity={luz[2].opacidad} />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={R * 1.15} fill={`url(#luz-del-entrenamiento-${ancho})`} />
      </Svg>

      {mirado && seMueve ? null : laFoto}

      <Animated.View
        collapsable={false}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[estilos.capa, { left: cx - medio, top: cy - medio, width: lado, height: lado, transform: [{ rotate: rotacion }] }]}
      >
        <Svg width={lado} height={lado} accessible={false}>
          {lasRayas.map((r) => {
            const largo = largoDeLaRaya(R, r.mayor);
            const a = punto(medio, medio, R + 7, r.vuelta);
            const b = punto(medio, medio, R + 7 + largo, r.vuelta);
            return <Line key={r.vuelta} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={r.mayor ? COLOR.aroRayaMayor : COLOR.aroRaya} strokeWidth={r.mayor ? 1.6 : 1.1} strokeLinecap="round" />;
          })}
          {reparto.map((a, i) => {
            const esEl = i === elegido;
            const sinTiempo = minutos !== null && (minutos.tramos[i]?.minutos ?? 0) <= 0;
            return (
              <Path
                key={ejercicios[i]!.prescriptionId}
                d={trazoDelArco(medio, medio, R, arcoConAire(a, R, esEl))}
                stroke={esEl ? COLOR.accion : COLOR.entrenamiento2}
                strokeWidth={esEl ? 5 : 3}
                strokeDasharray={sinTiempo ? '1.5 6' : undefined}
                strokeLinecap="round"
                fill="none"
              />
            );
          })}
        </Svg>
        {numeros.map((n) => {
          const p = punto(medio, medio, R + 21, n.vuelta);
          const { giros, valores } = tramosDeAsoma(n.vuelta, GIROS.desde, GIROS.hasta, CORTES);
          return (
            <Animated.View
              key={`${n.texto}-${n.vuelta}`}
              style={[estilos.capa, estilos.numero, { left: p.x - 16, top: p.y - 9, opacity: giro.interpolate({ inputRange: giros, outputRange: valores, extrapolate: 'clamp' }), transform: [{ rotate: alReves }] }]}
            >
              <Texto clase="datoChico" color="tenue" maxFontSizeMultiplier={1.2}>
                {n.texto}
              </Texto>
            </Animated.View>
          );
        })}
      </Animated.View>

      {/* El cuerpo que se mueve pasa por delante de los arcos; la marca de arriba y lo que dice, por delante de él. */}
      {mirado && seMueve ? (
        <CuerpoEnMovimiento token={token} sesionPerdida={sesionPerdida} ejercicio={mirado.nombre} musculos={mirado.musculos} aire={{ costado: 26, arriba: cy - R + 12, abajo: alto - cy - R + 12, radio: R }}>
          {laFoto}
        </CuerpoEnMovimiento>
      ) : null}

      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Circle cx={cx} cy={cy - R} r={q} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2.4} />
        <Circle cx={cx} cy={cy - R} r={q * 0.34} fill={COLOR.accion} />
      </Svg>
      <View style={[estilos.capa, estilos.marca, { width: ancho, top: cy - R - ARRIBA + 4 }]} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Texto clase="dato" color="enlace" maxFontSizeMultiplier={1.2}>
          {textoDeLaMarca(minutos, elegido, cuantos)}
        </Texto>
      </View>

      <View
        style={[estilos.capa, { width: ancho, height: alto }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={paraLeer}
        onStartShouldSetResponder={() => true}
        // Al desplazar la pantalla con el dedo sobre el aro, manda la pantalla.
        onResponderTerminationRequest={() => true}
        onResponderRelease={(e) => alTocar(e.nativeEvent.locationX, e.nativeEvent.locationY)}
      />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  capa: { position: 'absolute', left: 0, top: 0 },
  numero: { width: 32, height: 18, alignItems: 'center', justifyContent: 'center' },
  marca: { alignItems: 'center' },
}));
