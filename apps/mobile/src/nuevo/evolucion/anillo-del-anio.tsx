/**
 * El aro del año: cada toma, un punto en su fecha, y arriba la que se mira. En el centro va el número de la medida elegida,
 * y nunca un cuerpo. Es el mismo aro de Inicio con otro tiempo: acá una vuelta es un año (la cuenta, en `vuelta.ts`).
 *
 * - **Gira entero**, por el camino más corto, hasta que la toma elegida queda arriba. Los meses se enderezan y se apagan al
 *   pasar por arriba, donde va la fecha.
 * - **Se elige tocando** cerca de una toma, **arrastrando** la banda hacia los costados o con las flechas de abajo, que son
 *   las que recorre el lector de pantalla. El punto celeste de la línea es hoy.
 * - Con «reducir movimiento» cambia de posición sin animar.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from 'react-native-svg';
import { fechaCorta } from '../../formato';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { fraccion, giroMasCorto, punto, tramosDeAsoma, vueltaDelPunto } from '../aro/geometria';
import { COLOR, estilosPorTema, partido, TIEMPO } from '../tema';
import { Texto } from '../texto';
import { mesesDeLaVuelta, semanasDeLaVuelta, tomaMasCercana, vueltaDeLaFecha, type PeriodoDeLaVuelta, mesCorto } from './vuelta';

const DESDE = -3;
const HASTA = 2;
const enReposo = (giro: number): number => fraccion(giro) - 1;
const LETRA_MAXIMA = 1.3;
/** Cuánto adentro y cuánto afuera de la línea responde al dedo. */
const BANDA = { adentro: 30, afuera: 40 } as const;

/** El nombre de un mes se apaga antes de tocar la fecha, que va escrita arriba. En vueltas, desde arriba. */
const CORTES_DEL_MES = { apagado: 0.054, entero: 0.066 } as const;

const RADIO_EN_EL_TELEFONO = 156;

/** Lo que mide el aro en un ancho dado: el radio y el alto que ocupa, con la fecha arriba y los meses alrededor. */
export function medidasDelAnillo(ancho: number, tope = RADIO_EN_EL_TELEFONO): { readonly R: number; readonly alto: number; readonly cx: number; readonly cy: number } {
  const R = Math.round(Math.min(tope, Math.max(96, ancho * 0.355)));
  return { R, alto: 2 * R + 40 + 34, cx: ancho / 2, cy: R + 40 };
}

export function AnilloDelAnio({
  ancho,
  tope,
  periodo,
  tomas,
  indice,
  alElegir,
  paraLeer,
  children,
}: {
  readonly ancho: number;
  /** El radio más grande: en la computadora tiene más lugar. */
  readonly tope?: number;
  readonly periodo: PeriodoDeLaVuelta;
  readonly tomas: readonly { readonly evaluacionId: string; readonly fecha: string }[];
  readonly indice: number;
  readonly alElegir: (evaluacionId: string) => void;
  readonly paraLeer: string;
  readonly children: ReactNode;
}) {
  const reducido = useMovimientoReducido();
  const { R, alto, cx, cy } = medidasDelAnillo(ancho, tope);
  const vueltas = useMemo(() => tomas.map((t) => vueltaDeLaFecha(t.fecha, periodo)), [tomas, periodo]);
  const meses = useMemo(() => mesesDeLaVuelta(periodo), [periodo]);
  const semanas = useMemo(() => semanasDeLaVuelta(periodo, meses), [periodo, meses]);
  const objetivo = enReposo(-(vueltas[indice] ?? 0));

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
    animacion.start(({ finished }) => finished && alLlegar());
    return () => animacion.stop();
  }, [objetivo, reducido, giro]);

  const contenedor = useRef<View>(null);
  const origen = useRef({ x: 0, y: 0 });
  const medir = () => contenedor.current?.measureInWindow((x, y) => (origen.current = { x, y }));
  const vigente = useRef({ vueltas, tomas, indice, alElegir, reducido, cx, cy, R });
  vigente.current = { vueltas, tomas, indice, alElegir, reducido, cx, cy, R };
  const enLaBandaDelAnio = (x: number, y: number): boolean => {
    const v = vigente.current;
    const lejos = Math.hypot(x - v.cx, y - v.cy);
    return lejos >= v.R - BANDA.adentro && lejos <= v.R + BANDA.afuera;
  };
  const tocar = (x: number, y: number) => {
    const v = vigente.current;
    if (!enLaBandaDelAnio(x, y)) return;
    const i = tomaMasCercana(v.vueltas, vueltaDelPunto(x, y, v.cx, v.cy), actual.current);
    if (i !== null && i !== v.indice) v.alElegir(v.tomas[i]!.evaluacionId);
  };
  const arrastre = useRef({ base: 0, corrido: 0, anterior: 0 });
  const pan = useMemo(() => {
    const aca = (pageX: number, pageY: number) => ({ x: pageX - origen.current.x, y: pageY - origen.current.y });
    const soltar = () => {
      const v = vigente.current;
      const i = tomaMasCercana(v.vueltas, 0, actual.current) ?? v.indice;
      const hasta = giroMasCorto(actual.current, enReposo(-v.vueltas[i]!));
      const alLlegar = () => {
        actual.current = enReposo(hasta);
        giro.setValue(actual.current);
        if (i !== v.indice) v.alElegir(v.tomas[i]!.evaluacionId);
      };
      if (v.reducido) return alLlegar();
      Animated.timing(giro, { toValue: hasta, duration: TIEMPO.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && alLlegar());
    };
    return PanResponder.create({
      // Solo la banda, y solo hacia los costados: hacia arriba o abajo, la pantalla se desplaza.
      onMoveShouldSetPanResponder: (_e, g) => {
        const p = aca(g.moveX - g.dx, g.moveY - g.dy);
        return vigente.current.tomas.length > 1 && enLaBandaDelAnio(p.x, p.y) && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2;
      },
      onPanResponderGrant: (_e, g) => {
        giro.stopAnimation((donde) => {
          arrastre.current.base = donde;
          actual.current = donde + arrastre.current.corrido;
        });
        const p = aca(g.moveX || g.x0, g.moveY || g.y0);
        arrastre.current = { base: actual.current, corrido: 0, anterior: vueltaDelPunto(p.x, p.y, vigente.current.cx, vigente.current.cy) };
      },
      onPanResponderMove: (_e, g) => {
        const p = aca(g.moveX, g.moveY);
        const a = vueltaDelPunto(p.x, p.y, vigente.current.cx, vigente.current.cy);
        let paso = a - arrastre.current.anterior;
        paso -= Math.round(paso);
        arrastre.current.anterior = a;
        arrastre.current.corrido += paso;
        let nuevo = arrastre.current.base + arrastre.current.corrido;
        if (nuevo > HASTA - 0.75) arrastre.current.base -= 1;
        if (nuevo < DESDE + 0.75) arrastre.current.base += 1;
        nuevo = arrastre.current.base + arrastre.current.corrido;
        actual.current = nuevo;
        giro.setValue(nuevo);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: soltar,
      onPanResponderTerminate: soltar,
    });
    // Lo que cambia entre dibujos se lee de `vigente`.
  }, [giro]);

  const rotacion = giro.interpolate({ inputRange: [DESDE, HASTA], outputRange: [`${DESDE * 360}deg`, `${HASTA * 360}deg`] });
  const alReves = giro.interpolate({ inputRange: [DESDE, HASTA], outputRange: [`${-DESDE * 360}deg`, `${-HASTA * 360}deg`] });
  const luz = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  const medio = R + 40;
  const hoy = punto(medio, medio, R, vueltaDeLaFecha(periodo.end, periodo));
  const ladoDelCentro = 2 * (R - 26);
  return (
    <View ref={contenedor} onLayout={medir} onTouchStart={medir} style={{ width: ancho, height: alto }} {...pan.panHandlers}>
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id="luz-del-anio" cx={cx} cy={cy} r={R * 1.05} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={luz[0]!.color} stopOpacity={luz[0]!.opacidad} />
            <Stop offset={0.46} stopColor={luz[1]!.color} stopOpacity={luz[1]!.opacidad} />
            <Stop offset={1} stopColor={luz[2]!.color} stopOpacity={luz[2]!.opacidad} />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={R * 1.05} fill="url(#luz-del-anio)" />
      </Svg>
      <Animated.View collapsable={false} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[estilos.capa, { left: cx - medio, top: cy - medio, width: 2 * medio, height: 2 * medio, transform: [{ rotate: rotacion }] }]}>
        <Svg width={2 * medio} height={2 * medio} style={estilos.capa}>
          <Circle cx={medio} cy={medio} r={R} fill="none" stroke={COLOR.aro} strokeWidth={1.2} />
          {semanas.map((v) => (
            <Raya key={v} medio={medio} R={R} vuelta={v} largo={2} color={COLOR.aroRaya} grosor={1} />
          ))}
          {meses.map((m) => (
            <Raya key={m.fecha} medio={medio} R={R} vuelta={m.vuelta} largo={5} color={COLOR.aroRayaMayor} grosor={1.4} />
          ))}
          <Circle cx={hoy.x} cy={hoy.y} r={3.4} fill={COLOR.accion} />
          {vueltas.map((v, i) => (i === indice ? null : <Toma key={tomas[i]!.evaluacionId} {...punto(medio, medio, R, v)} />))}
        </Svg>
        {meses.map((m) => {
          const lugar = punto(medio, medio, R + 21, m.vuelta);
          const tramos = tramosDeAsoma(m.vuelta, DESDE, HASTA, CORTES_DEL_MES);
          return (
            <Animated.View
              key={m.fecha}
              collapsable={false}
              style={[estilos.mes, { left: lugar.x - 20, top: lugar.y - 9, opacity: giro.interpolate({ inputRange: tramos.giros, outputRange: tramos.valores, extrapolate: 'clamp' }), transform: [{ rotate: alReves }] }]}
            >
              <Texto clase="datoChico" color="tenue" maxFontSizeMultiplier={LETRA_MAXIMA}>
                {mesCorto(m.fecha)}
              </Texto>
            </Animated.View>
          );
        })}
      </Animated.View>
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Circle cx={cx} cy={cy - R} r={9} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2.4} />
        <Circle cx={cx} cy={cy - R} r={3} fill={COLOR.accion} />
      </Svg>
      <View pointerEvents="none" style={[estilos.capa, estilos.fecha, { top: cy - R - 34 }]} importantForAccessibility="no-hide-descendants">
        <Texto clase="dato" color="accion" maxFontSizeMultiplier={LETRA_MAXIMA}>
          {fechaCorta(tomas[indice]!.fecha)}
        </Texto>
      </View>
      {/* La capa que se toca: el aro entero. Lo que hay adentro no es un botón. */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={paraLeer}
        style={[estilos.capa, estilos.todo]}
        onStartShouldSetResponder={() => true}
        onResponderRelease={(e) => tocar(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        onResponderTerminationRequest={() => true}
      />
      <View pointerEvents="none" style={[estilos.capa, estilos.centro, { left: cx - ladoDelCentro / 2, top: cy - ladoDelCentro / 2, width: ladoDelCentro, height: ladoDelCentro }]}>
        {children}
      </View>
    </View>
  );
}

function Raya({ medio, R, vuelta, largo, color, grosor }: { medio: number; R: number; vuelta: number; largo: number; color: string; grosor: number }) {
  const a = punto(medio, medio, R - largo, vuelta);
  const b = punto(medio, medio, R + largo, vuelta);
  return <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={grosor} strokeLinecap="round" />;
}

/** Una toma, con el fondo alrededor para que la línea no la toque. */
const Toma = ({ x, y }: { x: number; y: number }) => <Circle cx={x} cy={y} r={6.5} fill={COLOR.antropometria2} stroke={COLOR.fondo} strokeWidth={4} />;

const estilos = estilosPorTema(() => ({
  capa: { position: 'absolute' },
  todo: { left: 0, right: 0, top: 0, bottom: 0 },
  mes: { position: 'absolute', width: 40, alignItems: 'center' },
  fecha: { left: 0, right: 0, alignItems: 'center' },
  centro: { alignItems: 'center', justifyContent: 'center' },
}));
