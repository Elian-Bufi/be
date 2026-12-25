/**
 * El aro de BE, dibujado (la geometría, en `geometria.ts`). Arriba está el momento que se mira y el aro es el tiempo: en
 * Inicio, un día de 24 horas con cada comida en su hora. Nunca es un porcentaje.
 *
 * - **Gira entero.** La línea, las rayas de las horas y los platos van en una sola capa que rota (transformación y
 *   opacidad, con el motor nativo); cada plato se endereza girando al revés, y al llegar arriba se achica y se apaga,
 *   porque pasa al centro.
 * - **La marca de arriba no se mueve.** Llena si lo que está arriba ya quedó registrado; si no, hueca con un punto.
 * - **Se gira de tres maneras:** tocando un plato, con las flechas de la pantalla (que cambian `horaDeArriba`), o
 *   arrastrando la banda del aro hacia los costados. Al soltar, se acomoda en el plato más cercano. Arrastrar hacia arriba
 *   o hacia abajo sigue desplazando la pantalla.
 * - **Lo que no tiene hora, no la lleva escrita.** La hora de cada plato va al lado, quieta, y se esconde mientras gira.
 *   Ninguna pisa a otra, a un plato ni a las flechas: busca un lugar libre, y si no lo hay no se escribe.
 * - **Con «reducir movimiento»,** el aro cambia de posición sin animar.
 * - **El lector de pantalla** recorre cada plato como un botón, con su nombre, si está registrado y su hora.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { Icono } from '../icono';
import { COLOR, estilosPorTema, TIEMPO, TOQUE } from '../tema';
import { Texto } from '../texto';
import {
  arcosEntre,
  asoma,
  cuadroDeInicio,
  diametroDelPlato,
  enLaBanda,
  enLaLinea,
  escalaSegunAsoma,
  fraccion,
  frenado,
  giroDeLaHora,
  giroMasCorto,
  horaDeArriba as horaQueQuedaArriba,
  huecoDeLaHora,
  largoDeLaRaya,
  lejosDeArriba,
  lugaresDeLasHoras,
  paradaMasCercana,
  punto,
  radioDeLaMarca,
  rayas,
  separacionMinima,
  separar,
  tramosDeAsoma,
  trazoDelArco,
  vueltaDelPunto,
  type Caja,
  type Cuadro,
  type Hueco,
} from './geometria';

export type AreaDelPlato = 'nutricion' | 'entrenamiento';

export interface PlatoDelAro {
  readonly clave: string;
  /** La hora en la que va, de 0 a 24. */
  readonly hora: number;
  /** La hora escrita al lado, o `null` si no tiene una de verdad. */
  readonly horaEscrita: string | null;
  readonly registrado: boolean;
  readonly area: AreaDelPlato;
  /** El tamaño respecto de un plato: la sesión va más chica. */
  readonly escala?: number;
  /** Lo que va adentro, en un círculo de ese diámetro: la foto del plato o un ícono. */
  readonly dibujar: (diametro: number) => ReactNode;
  /** Lo que dice el lector de pantalla. */
  readonly paraLeer: string;
}

export interface MarcaDelAro {
  /** Lo que se escribe arriba de la marca: la hora, «sin hora» o «en curso». `null`, nada. */
  readonly texto: string | null;
  /** Llena si lo que está arriba ya quedó registrado. */
  readonly llena: boolean;
  readonly area: AreaDelPlato;
}

/** Entre qué vueltas se mueve el giro: en reposo queda entre -1 y 0, y un arrastre largo no se sale de acá. */
const DESDE = -4;
const HASTA = 3;
/** Cuánto hay que mover el dedo, en puntos, para que sea un arrastre y no un toque. */
const UMBRAL_DE_ARRASTRE = 8;
/** Hasta cuánto acompaña la letra de las horas a la que la persona eligió en el teléfono. */
const LETRA_MAXIMA = 1.3;
/** Lo que mide cada letra de una hora: es de ancho fijo. */
const ANCHO_DE_UNA_LETRA = 8.4;
const SIN_ESTORBOS: readonly Caja[] = [];

const COLOR_DEL_AREA = { nutricion: 'nutricion2', entrenamiento: 'entrenamiento2' } as const;

/** Un color con transparencia (`#RRGGBBAA`) partido en color y opacidad, como los pide un degradé de SVG. */
function partido(color: string): { readonly color: string; readonly opacidad: number } {
  if (color.length !== 9) return { color, opacidad: 1 };
  return { color: color.slice(0, 7), opacidad: parseInt(color.slice(7), 16) / 255 };
}

/** El giro en reposo: la misma posición, llevada a entre -1 y 0. */
const enReposo = (giro: number): number => fraccion(giro) - 1;

export function Aro({
  ancho,
  alto,
  platos,
  centro,
  horaDeArriba,
  ahora,
  marca,
  alElegir,
  alPasar,
  escribirLaHora,
  estorbos = SIN_ESTORBOS,
  children,
}: {
  readonly ancho: number;
  readonly alto: number;
  readonly platos: readonly PlatoDelAro[];
  /** El plato que está arriba (y por eso, en el centro), o `null`. */
  readonly centro: string | null;
  /** La hora que queda arriba, de 0 a 24. */
  readonly horaDeArriba: number;
  /** La hora de ahora, si el día que se mira es hoy. */
  readonly ahora: number | null;
  readonly marca: MarcaDelAro | null;
  /** Al tocar un plato o al soltar el aro sobre uno. */
  readonly alElegir: (clave: string) => void;
  /** Mientras se arrastra, al pasar por otro plato: para ir diciendo cuál es. `null` al volver al reposo. */
  readonly alPasar?: (clave: string | null) => void;
  readonly escribirLaHora: (hora: number) => string;
  /** Lo que la pantalla dibuja sobre la escena (las flechas): las horas no lo pisan. */
  readonly estorbos?: readonly Caja[];
  /** Lo que va en el centro del aro. */
  readonly children?: ReactNode;
}) {
  const reducido = useMovimientoReducido();
  const cuadro = useMemo(() => cuadroDeInicio(ancho, alto), [ancho, alto]);
  const { cx, cy, R } = cuadro;
  const objetivo = enReposo(giroDeLaHora(horaDeArriba));

  // El giro, en vueltas. `actual` lleva la cuenta de este lado: el motor nativo no avisa cada paso.
  const giro = useRef(new Animated.Value(objetivo)).current;
  const actual = useRef(objetivo);
  const quieto = useRef(new Animated.Value(1)).current;
  // La hora que se va leyendo arriba mientras se arrastra: la escribe una pieza chica, sin volver a dibujar el aro.
  const escribirArriba = useRef<(texto: string | null) => void>(() => {});
  const setHoraViva = (texto: string | null) => escribirArriba.current(texto);

  // Dónde va cada plato: a su hora, corrido lo justo si otro le queda encima. El del centro no se mueve.
  const diametro = diametroDelPlato(R);
  const montados = useMemo(
    () =>
      separar(
        platos.map((p) => ({ clave: p.clave, vuelta: p.hora / 24 })),
        centro,
        separacionMinima(R),
      ),
    [platos, centro, R],
  );
  const vueltaDe = (clave: string): number => montados.find((m) => m.clave === clave)?.vuelta ?? 0;

  const lado = 2 * (R + diametro);
  const medio = lado / 2;
  const q = radioDeLaMarca(R);
  const letra = Math.min(LETRA_MAXIMA, Math.max(1, useWindowDimensions().fontScale || 1));
  // La hora de cada plato que se ve, en su lugar de reposo. Si la línea le pasa por atrás, la línea se abre ahí.
  const aLaVista = platos.flatMap((p) => {
    const enPantalla = vueltaDe(p.clave) + objetivo;
    return asoma(enPantalla) < 0.5 ? [] : [{ plato: p, enPantalla, radio: (diametro * (p.escala ?? 1)) / 2 }];
  });
  const mitadDeArriba = marca?.texto ? (marca.texto.length * ANCHO_DE_UNA_LETRA * letra) / 2 + 2 : 0;
  const lugares = lugaresDeLasHoras({
    platos: aLaVista.map((v) => ({ clave: v.plato.clave, vuelta: v.enPantalla, radio: v.radio, conHora: v.plato.horaEscrita !== null })),
    cuadro,
    ancho,
    alto,
    letra,
    estorbos: [
      ...(marca ? [{ x: cx - q, y: cy - R - q, ancho: 2 * q, alto: 2 * q }] : []),
      ...(mitadDeArriba > 0 ? [{ x: cx - mitadDeArriba, y: cy - R - q - 24, ancho: 2 * mitadDeArriba, alto: 18 * letra }] : []),
      ...estorbos,
    ],
  });
  const horas = aLaVista.flatMap(({ plato: p, enPantalla }) => {
    const hora = lugares.get(p.clave);
    if (!hora) return [];
    const hueco = huecoDeLaHora({ vuelta: enPantalla, lugar: hora, cuadro, letra });
    // El hueco se anota en el marco del aro, que es el que gira.
    return [{ plato: p, lugar: punto(cx, cy, R, enPantalla), hora, hueco: hueco ? { vuelta: hueco.vuelta - objetivo, radio: hueco.radio } : null }];
  });
  const huecos: Hueco[] = [...platos.map((p) => ({ vuelta: vueltaDe(p.clave), radio: (diametro * (p.escala ?? 1)) / 2 + 5 })), ...horas.flatMap((h) => (h.hueco ? [h.hueco] : []))];
  const arcos = arcosEntre(huecos, R);

  // Llegar a la hora de arriba por el camino más corto. La primera vez, y con «reducir movimiento», sin animar.
  const primera = useRef(true);
  useEffect(() => {
    const hasta = giroMasCorto(actual.current, objetivo);
    const alLlegar = () => {
      actual.current = enReposo(hasta);
      giro.setValue(actual.current);
      quieto.setValue(1);
      setHoraViva(null);
    };
    if (primera.current || reducido || Math.abs(hasta - actual.current) < 0.0005) {
      primera.current = false;
      alLlegar();
      return;
    }
    Animated.timing(quieto, { toValue: 0, duration: 90, useNativeDriver: true }).start();
    const animacion = Animated.timing(giro, { toValue: hasta, duration: TIEMPO.aro, easing: Easing.out(Easing.poly(3.2)), useNativeDriver: true });
    animacion.start(({ finished }) => {
      if (!finished) return;
      alLlegar();
      Animated.timing(quieto, { toValue: 1, duration: TIEMPO.normal, useNativeDriver: true }).start();
    });
    return () => animacion.stop();
    // `giro` y `quieto` no cambian nunca; lo que importa es adónde hay que llegar.
  }, [objetivo, reducido, giro, quieto]);

  // ─── Arrastrar ──────────────────────────────────────────────────────────────────────────────
  const contenedor = useRef<View>(null);
  const origen = useRef({ x: 0, y: 0 });
  const medir = () => contenedor.current?.measureInWindow((x, y) => (origen.current = { x, y }));
  // Lo que cambia entre dibujos y el arrastre necesita al día, sin volver a armar el `PanResponder`.
  const vigente = useRef({ cuadro, montados, platos, alElegir, alPasar, escribirLaHora, reducido });
  vigente.current = { cuadro, montados, platos, alElegir, alPasar, escribirLaHora, reducido };
  const arrastre = useRef({ base: 0, corrido: 0, anterior: 0, sobre: null as string | null });

  const pan = useMemo(() => {
    const enElAro = (pageX: number, pageY: number) => ({ x: pageX - origen.current.x, y: pageY - origen.current.y });
    const soltar = () => {
      const v = vigente.current;
      const paradas = v.montados.map((m) => m.vuelta);
      const i = paradas.length > 0 ? paradaMasCercana(paradas, actual.current) : -1;
      const hasta = i < 0 ? actual.current : giroMasCorto(actual.current, -paradas[i]);
      const alLlegar = () => {
        actual.current = enReposo(hasta);
        giro.setValue(actual.current);
        setHoraViva(null);
        v.alPasar?.(null);
        Animated.timing(quieto, { toValue: 1, duration: TIEMPO.normal, useNativeDriver: true }).start();
        if (i >= 0) v.alElegir(v.montados[i].clave);
      };
      if (v.reducido) return alLlegar();
      Animated.timing(giro, { toValue: hasta, duration: TIEMPO.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) alLlegar();
      });
    };
    return PanResponder.create({
      // Solo la banda del aro, y solo si el dedo va hacia los costados: hacia arriba o abajo, la pantalla se desplaza.
      onMoveShouldSetPanResponder: (_e, g) => {
        // Dónde apoyó el dedo: lo que lleva movido, hacia atrás. (`x0` e `y0` recién se anotan al tomar el gesto: acá
        // todavía valen cero.)
        const p = enElAro(g.moveX - g.dx, g.moveY - g.dy);
        return vigente.current.montados.length > 0 && enLaBanda(p.x, p.y, vigente.current.cuadro) && Math.abs(g.dx) > UMBRAL_DE_ARRASTRE && Math.abs(g.dx) > Math.abs(g.dy) * 1.2;
      },
      onPanResponderGrant: (_e, g) => {
        giro.stopAnimation((donde) => {
          // El motor nativo avisa después dónde quedó: lo corrido hasta acá se le suma a eso.
          arrastre.current.base = donde;
          actual.current = donde + arrastre.current.corrido;
        });
        const c = vigente.current.cuadro;
        const p = enElAro(g.moveX || g.x0, g.moveY || g.y0);
        arrastre.current = { base: actual.current, corrido: 0, anterior: vueltaDelPunto(p.x, p.y, c.cx, c.cy), sobre: null };
        Animated.timing(quieto, { toValue: 0, duration: 90, useNativeDriver: true }).start();
      },
      onPanResponderMove: (_e, g) => {
        const v = vigente.current;
        const p = enElAro(g.moveX, g.moveY);
        const a = vueltaDelPunto(p.x, p.y, v.cuadro.cx, v.cuadro.cy);
        let paso = a - arrastre.current.anterior;
        paso -= Math.round(paso);
        arrastre.current.anterior = a;
        arrastre.current.corrido += paso;
        let nuevo = arrastre.current.base + arrastre.current.corrido;
        // Una vuelta entera de más o de menos es la misma posición: el giro no se sale de lo que se sabe animar.
        if (nuevo > HASTA - 0.75) arrastre.current.base -= 1;
        if (nuevo < DESDE + 0.75) arrastre.current.base += 1;
        nuevo = arrastre.current.base + arrastre.current.corrido;
        actual.current = nuevo;
        giro.setValue(nuevo);
        // De a cinco minutos: alcanza para leerla y no pide un dibujo por cada punto que se mueve el dedo.
        setHoraViva(v.escribirLaHora(Math.round(horaQueQuedaArriba(nuevo) * 12) / 12));
        const paradas = v.montados.map((m) => m.vuelta);
        const sobre = paradas.length > 0 ? v.montados[paradaMasCercana(paradas, nuevo)].clave : null;
        if (sobre !== arrastre.current.sobre) {
          arrastre.current.sobre = sobre;
          v.alPasar?.(sobre);
        }
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: soltar,
      onPanResponderTerminate: soltar,
    });
  }, [giro, quieto]);

  const rotacion = giro.interpolate({ inputRange: [DESDE, HASTA], outputRange: [`${DESDE * 360}deg`, `${HASTA * 360}deg`] });
  const alReves = giro.interpolate({ inputRange: [DESDE, HASTA], outputRange: [`${-DESDE * 360}deg`, `${-HASTA * 360}deg`] });

  const luz = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  const conAhora = ahora !== null && Math.abs(ahora - horaDeArriba) > 0.3;
  const ladoDelCentro = Math.max(0, 2 * (R - 20));

  return (
    <View ref={contenedor} onLayout={medir} onTouchStart={medir} style={{ width: ancho, height: alto }} {...pan.panHandlers}>
      {/* La luz detrás de lo que está en el centro. */}
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id="luz-del-aro" cx={cx} cy={cy} r={R * 1.08} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={luz[0].color} stopOpacity={luz[0].opacidad} />
            <Stop offset={0.46} stopColor={luz[1].color} stopOpacity={luz[1].opacidad} />
            <Stop offset={1} stopColor={luz[2].color} stopOpacity={luz[2].opacidad} />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={R * 1.08} fill="url(#luz-del-aro)" />
      </Svg>

      {/* Lo que gira: la línea, las rayas, el punto de ahora y los platos. */}
      {/* `box-none`: es un cuadrado más grande que el aro y, girado, sus esquinas quedan sobre lo de arriba y lo de abajo
          (la semana, los botones). Solo los platos reciben el toque; lo vacío lo deja pasar. */}
      <Animated.View collapsable={false} pointerEvents="box-none" style={[estilos.capa, { left: cx - medio, top: cy - medio, width: lado, height: lado, transform: [{ rotate: rotacion }] }]}>
        <Svg width={lado} height={lado} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
          {arcos.map((arco) => (
            <Path key={`${arco.desde}`} d={trazoDelArco(medio, medio, R, arco)} stroke={COLOR.aro} strokeWidth={1.2} fill="none" />
          ))}
          {rayas().map((raya) => {
            if (!enLaLinea(raya.vuelta, arcos)) return null;
            const largo = largoDeLaRaya(R, raya.mayor);
            const a = punto(medio, medio, R - largo, raya.vuelta);
            const b = punto(medio, medio, R + largo, raya.vuelta);
            return <Line key={raya.vuelta} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={raya.mayor ? COLOR.aroRayaMayor : COLOR.aroRaya} strokeWidth={raya.mayor ? 1.4 : 1} strokeLinecap="round" />;
          })}
          {conAhora && ahora !== null && enLaLinea(ahora / 24, arcos) ? <Circle cx={punto(medio, medio, R, ahora / 24).x} cy={punto(medio, medio, R, ahora / 24).y} r={3.4} fill={COLOR.accion} /> : null}
        </Svg>
        {platos.map((p) => {
          const vuelta = vueltaDe(p.clave);
          const d = diametro * (p.escala ?? 1);
          const lugar = punto(medio, medio, R, vuelta);
          const tramos = tramosDeAsoma(vuelta, DESDE, HASTA);
          const opacidad = giro.interpolate({ inputRange: tramos.giros, outputRange: tramos.valores, extrapolate: 'clamp' });
          const escala = giro.interpolate({ inputRange: tramos.giros, outputRange: tramos.valores.map(escalaSegunAsoma), extrapolate: 'clamp' });
          const margen = Math.max(0, (TOQUE - d) / 2);
          const enElCentro = p.clave === centro;
          return (
            <Animated.View
              key={p.clave}
              collapsable={false}
              pointerEvents={enElCentro ? 'none' : 'auto'}
              importantForAccessibility={enElCentro ? 'no-hide-descendants' : 'auto'}
              accessibilityElementsHidden={enElCentro}
              style={[estilos.capa, { left: lugar.x - d / 2, top: lugar.y - d / 2, width: d, height: d, opacity: opacidad, transform: [{ rotate: alReves }, { scale: escala }] }]}
            >
              <Pressable accessibilityRole="button" accessibilityLabel={p.paraLeer} hitSlop={margen} onPress={() => alElegir(p.clave)} style={({ pressed }) => [estilos.plato, { width: d, height: d, borderRadius: d / 2 }, pressed && estilos.apretado]}>
                <Plato diametro={d} registrado={p.registrado} area={p.area}>
                  {p.dibujar(d - 8)}
                </Plato>
              </Pressable>
            </Animated.View>
          );
        })}
      </Animated.View>

      {/* Lo que está quieto: la marca de arriba con su hora, y la hora de cada plato. */}
      {marca ? (
        <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
          <Circle cx={cx} cy={cy - R} r={q} fill={marca.llena ? COLOR[COLOR_DEL_AREA[marca.area]] : COLOR.fondo} stroke={COLOR.accion} strokeWidth={2.4} />
          {marca.llena ? null : <Circle cx={cx} cy={cy - R} r={q * 0.34} fill={COLOR.accion} />}
        </Svg>
      ) : null}
      <HoraDeArriba arriba={cy - R - q - 24} texto={marca?.texto ?? null} alRegistrar={(escribir) => (escribirArriba.current = escribir)} />
      <Animated.View pointerEvents="none" style={[estilos.capa, estilos.todo, { opacity: quieto }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {horas.map(({ plato: p, lugar, hora }) => (
          <View key={p.clave} style={[estilos.horaDelPlato, { left: lugar.x + hora.dx - ANCHO_DE_LA_HORA / 2, top: lugar.y + hora.dy - 9 * letra }]}>
            <Texto clase="dato" color={p.registrado ? 'tinta' : 'tenue'} maxFontSizeMultiplier={LETRA_MAXIMA}>
              {p.horaEscrita}
            </Texto>
          </View>
        ))}
      </Animated.View>

      {/* El centro: lo que se mira, grande. No tapa los toques de la banda. */}
      <View pointerEvents="box-none" style={[estilos.capa, estilos.centro, { left: cx - ladoDelCentro / 2, top: cy - ladoDelCentro / 2, width: ladoDelCentro, height: ladoDelCentro }]}>
        {children}
      </View>
    </View>
  );
}

/** La caja en la que se centra cada hora: entra también con la letra más grande. */
const ANCHO_DE_LA_HORA = 84;

/** Lo que se lee arriba de la marca: la hora de lo que está arriba o, mientras se arrastra, la que va pasando. */
function HoraDeArriba({ arriba, texto, alRegistrar }: { arriba: number; texto: string | null; alRegistrar: (escribir: (texto: string | null) => void) => void }) {
  const [viva, setViva] = useState<string | null>(null);
  useEffect(() => {
    alRegistrar((nueva) => setViva((antes) => (antes === nueva ? antes : nueva)));
    return () => alRegistrar(() => {});
    // `alRegistrar` guarda la función en una referencia del aro: no hace falta volver a registrarla.
  }, []);
  const escrito = viva ?? texto;
  if (!escrito) return null;
  return (
    <View pointerEvents="none" style={[estilos.capa, estilos.horaDeArriba, { top: arriba }]}>
      <Texto clase="dato" color="accion" maxFontSizeMultiplier={LETRA_MAXIMA} importantForAccessibility="no" accessibilityElementsHidden>
        {escrito}
      </Texto>
    </View>
  );
}

/** Un plato del aro: su borde (entero si está registrado, punteado si no), lo de adentro y la tilde. */
function Plato({ diametro, registrado, area, children }: { diametro: number; registrado: boolean; area: AreaDelPlato; children: ReactNode }) {
  const color = COLOR[COLOR_DEL_AREA[area]];
  const tilde = Math.min(22, Math.max(17, diametro * 0.26));
  return (
    <View style={[estilos.adentro, { width: diametro, height: diametro, borderRadius: diametro / 2 }]}>
      {children}
      <Svg width={diametro} height={diametro} style={estilos.capa} pointerEvents="none">
        <Circle cx={diametro / 2} cy={diametro / 2} r={diametro / 2 - 1.4} fill="none" stroke={color} strokeWidth={registrado ? 2 : 1.8} strokeDasharray={registrado ? undefined : '1 4.6'} strokeLinecap="round" />
      </Svg>
      {registrado ? (
        <View style={[estilos.tilde, { width: tilde, height: tilde, borderRadius: tilde / 2, backgroundColor: color, right: -3, bottom: -3 }]}>
          <Icono nombre="tilde" tamano={11} color="sobreAccion" marcado />
        </View>
      ) : null}
    </View>
  );
}

/** El lugar del centro del aro para lo que una pantalla quiera poner: su diámetro útil con ese ancho y ese alto. */
export const diametroDelCentro = (cuadro: Cuadro): number => Math.max(0, 1.6 * (cuadro.R - 22));

/** Si un plato queda arriba con esa hora: lo usa la pantalla para no repetir en el centro lo que ya está al lado. */
export const estaArriba = (horaDelPlato: number, horaDeArriba: number): boolean => lejosDeArriba((horaDelPlato - horaDeArriba) / 24) < 0.01;

export { frenado };

const estilos = estilosPorTema((C) => ({
  capa: { position: 'absolute' },
  todo: { left: 0, top: 0, right: 0, bottom: 0 },
  plato: { alignItems: 'center', justifyContent: 'center' },
  apretado: { opacity: 0.7 },
  adentro: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.fondo },
  tilde: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: C.fondo },
  horaDeArriba: { left: 0, right: 0, alignItems: 'center' },
  horaDelPlato: { position: 'absolute', width: ANCHO_DE_LA_HORA, alignItems: 'center' },
  // Debajo del plato, la hora pisa la línea del aro: lleva el fondo de la app para que se lea.
  centro: { alignItems: 'center', justifyContent: 'center' },
}));
