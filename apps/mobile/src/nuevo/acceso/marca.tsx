/**
 * Cómo se presenta BE antes de entrar: la esfera adentro del aro, con las tres áreas como tramos de una misma vuelta, y la
 * frase de lo que es para la persona. Es el mismo aro que después se ve en Inicio; acá no dice ninguna hora ni ningún dato.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { TEXTOS_DE_LA_PRESENTACION as T } from '../../presentacion';
import { punto } from '../aro/geometria';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { COLOR, ESPACIO, estilosPorTema, partido, type PaletaNueva } from '../tema';
import { Texto } from '../texto';

const ISOTIPO = require('../../../assets/isotipo.png');

const AREAS: readonly { readonly nombre: string; readonly icono: NombreDeIconoNuevo; readonly color: keyof PaletaNueva }[] = [
  { nombre: 'Nutrición', icono: 'nutricion', color: 'nutricion2' },
  { nombre: 'Entrenamiento', icono: 'entrenamiento', color: 'entrenamiento2' },
  { nombre: 'Evolución', icono: 'evolucion', color: 'antropometria2' },
];

/** Lo que ocupa cada área en la vuelta, con aire entre una y otra. */
const TRAMO = 0.27;

function arco(c: number, r: number, desde: number, hasta: number): string {
  const a = punto(c, c, r, desde);
  const b = punto(c, c, r, hasta);
  return `M${a.x} ${a.y}A${r} ${r} 0 ${hasta - desde > 0.5 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

/** La esfera de BE en su aro. Con `girando`, un solo tramo da vueltas: la app está preguntando algo. */
export function AroDeBE({ lado, girando = false }: { readonly lado: number; readonly girando?: boolean }) {
  const reducido = useMovimientoReducido();
  const giro = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!girando || reducido) return;
    giro.setValue(0);
    const vuelta = Animated.loop(Animated.timing(giro, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }));
    vuelta.start();
    return () => vuelta.stop();
  }, [girando, reducido, giro]);
  const c = lado / 2;
  const R = lado * 0.41;
  const grosor = Math.max(2.5, lado * 0.0125);
  const luz = partido(COLOR.luz);
  // La esfera del dibujo ocupa 455 de los 512 de su imagen; el resto es su brillo.
  const esfera = Math.round(lado * 0.56);
  const oculto = { accessible: false, importantForAccessibility: 'no-hide-descendants' as const };
  return (
    <View style={[estilos.aro, { width: lado, height: lado }]} accessible accessibilityLabel="BE">
      <Svg width={lado} height={lado} style={estilos.encima} {...oculto}>
        <Defs>
          <RadialGradient id="luz-del-acceso" gradientUnits="userSpaceOnUse" cx={c} cy={c} r={c}>
            <Stop offset="0.3" stopColor={luz.color} stopOpacity={luz.opacidad} />
            <Stop offset="1" stopColor={luz.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={c} cy={c} r={c} fill="url(#luz-del-acceso)" />
        <Circle cx={c} cy={c} r={R} stroke={COLOR.linea} strokeWidth={1} fill="none" />
        {Array.from({ length: 24 }, (_, h) => {
          const a = punto(c, c, R * 0.94, h / 24);
          const b = punto(c, c, R * (h % 6 === 0 ? 0.88 : 0.91), h / 24);
          return <Line key={h} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={h % 6 === 0 ? COLOR.aroRayaMayor : COLOR.aroRaya} strokeWidth={1} strokeLinecap="round" />;
        })}
        {girando
          ? null
          : AREAS.map((area, i) => (
              <Path key={area.nombre} d={arco(c, R, (i - 0.5) / 3 + (1 / 3 - TRAMO) / 2, (i - 0.5) / 3 + (1 / 3 - TRAMO) / 2 + TRAMO)} stroke={COLOR[area.color]} strokeWidth={grosor} strokeLinecap="round" fill="none" />
            ))}
      </Svg>
      {girando ? (
        <Animated.View style={[estilos.encima, { transform: [{ rotate: giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>
          <Svg width={lado} height={lado} {...oculto}>
            <Path d={arco(c, R, 0, 0.22)} stroke={COLOR.accion} strokeWidth={grosor} strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
      ) : null}
      <Image source={ISOTIPO} style={{ width: esfera, height: esfera }} accessible={false} />
    </View>
  );
}

/** «Tu seguimiento, con tus profesionales»: la segunda mitad, en la cursiva de las frases de la app. */
export function FraseDeBE({ grande = false }: { readonly grande?: boolean }) {
  const corte = T.bienvenida.indexOf(', ') + 1;
  return (
    <Texto clase={grande ? 'fraseMediana' : 'frase'} style={estilos.alMedio} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
      {`${T.bienvenida.slice(0, corte)}\n`}
      <Texto clase={grande ? 'realceMediana' : 'realce'} color="enlace" maxFontSizeMultiplier={1.4}>
        {T.bienvenida.slice(corte + 1)}
      </Texto>
    </Texto>
  );
}

/** Lo que hay adentro, con los colores de los tramos del aro. */
export function LasAreas() {
  return (
    <View style={estilos.areas} accessible accessibilityLabel={AREAS.map((a) => a.nombre).join(', ')}>
      {AREAS.map((a) => (
        <View key={a.nombre} style={estilos.area}>
          <Icono nombre={a.icono} tamano={20} color={a.color} />
          <Texto clase="notaFuerte">{a.nombre}</Texto>
        </View>
      ))}
    </View>
  );
}

/** La esfera sola, para el principio de un formulario en el teléfono. */
export function EsferaDeBE() {
  return (
    <View accessible accessibilityLabel="BE" style={estilos.esfera}>
      <Image source={ISOTIPO} style={estilos.dibujoDeLaEsfera} accessible={false} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  aro: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  encima: { position: 'absolute', left: 0, top: 0 },
  alMedio: { textAlign: 'center' },
  areas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: ESPACIO.normal, rowGap: ESPACIO.chico },
  area: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  esfera: { width: 52, height: 52, marginLeft: -3 },
  dibujoDeLaEsfera: { width: 52, height: 52 },
}));
