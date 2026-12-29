/**
 * El escenario de la sesión: el ejercicio en el centro, con su luz, y alrededor el aro. El aro dice en qué serie va la
 * persona, sin porcentajes: un arco por serie, con la que toca saliendo de la marca de arriba. En el descanso es un reloj:
 * sus marcas se apagan a medida que pasa el tiempo recomendado.
 *
 * El alto se lo da la pantalla (crece con lo que sobra) y el aro toma la medida que entra. Al cambiar de serie gira; con
 * «reducir movimiento», cambia de lugar sin girar.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { useMovimientoReducido } from '../../movimiento-reducido';
import type { FilaDeLaTabla } from '../../series-de-la-sesion';
import { punto, radioDeLaMarca, trazoDelArco } from '../aro/geometria';
import { estadoParaElLector } from '../../para-el-lector';
import { CuerpoEnMovimiento } from '../cuerpo/en-movimiento';
import { prenderLosMusculos, useMusculosPrendidos } from '../cuerpo/musculos-prendidos';
import { COLOR, estilosPorTema, partido, TIEMPO, TOQUE } from '../tema';
import { useEsCompu } from '../usar-compu';
import { arcosDeLasSeries, giroDeLasSeries, radioDelEscenario, MARCAS_DEL_DESCANSO, type EstadoDelArco } from './escena';
import type { LoQueCarga } from './barra';
import { Texto } from '../texto';
import { FotoEnElEscenario } from './foto';
import { DosCuerpos, type MusculosDelEjercicio } from './musculos';

/** Lo que se ve en el centro: el cuerpo haciendo el ejercicio, su foto, o los músculos. */
export type VistaDeLaEscena = 'movimiento' | 'foto' | 'musculos';

const COLOR_DEL_ARCO: Readonly<Record<EstadoDelArco, 'entrenamiento2' | 'accion' | 'aro'>> = { hecha: 'entrenamiento2', actual: 'accion', falta: 'aro' };

export function Escenario({
  filas,
  activa,
  marcas,
  mediaId,
  nombre,
  musculos,
  vista,
  token,
  sesionPerdida,
  apagado = false,
  carga = null,
  sobre,
  enLaEsquina,
  seLlenan = false,
}: {
  readonly filas: readonly FilaDeLaTabla[];
  readonly activa: number | null;
  /** Con un reloj corriendo, cuántas de las 60 marcas van prendidas; `null` muestra las series. */
  readonly marcas: number | null;
  /** Las marcas se prenden con lo que se lleva hecho (sostener una plancha), en vez de apagarse con lo que falta (descansar). */
  readonly seLlenan?: boolean;
  readonly mediaId: string | null;
  readonly nombre: string;
  readonly musculos: MusculosDelEjercicio | null;
  readonly vista: VistaDeLaEscena;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** En pausa: la escena baja la luz. */
  readonly apagado?: boolean;
  /** Los kilos de la serie, en la barra o en las mancuernas del cuerpo. */
  readonly carga?: LoQueCarga | null;
  /** Lo que va apoyado abajo, sobre la escena: una acción del momento. */
  readonly sobre?: ReactNode;
  /** Lo que va arriba, a los costados de la marca: el tiempo del ejercicio. */
  readonly enLaEsquina?: ReactNode;
}) {
  const compu = useEsCompu();
  const [medida, setMedida] = useState<{ readonly ancho: number; readonly alto: number } | null>(null);
  const medir = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const nueva = { ancho: Math.round(width), alto: Math.round(height) };
    setMedida((antes) => (antes && antes.ancho === nueva.ancho && antes.alto === nueva.alto ? antes : nueva));
  };
  return (
    <View style={[estilos.escena, compu && estilos.enSuColumna]} onLayout={medir}>
      {medida && medida.alto > 0 ? (
        <Dibujo
          {...medida}
          filas={filas}
          activa={activa}
          marcas={marcas}
          seLlenan={seLlenan}
          apagado={apagado}
          cuerpo={
            vista === 'movimiento'
              ? (R, cy, centro) => (
                  <CuerpoEnMovimiento
                    token={token}
                    sesionPerdida={sesionPerdida}
                    ejercicio={nombre}
                    musculos={musculos}
                    aire={{ costado: 6, arriba: cy - R + 12, abajo: medida.alto - cy - R + 12, radio: R }}
                    enPausa={apagado}
                    descansa={marcas !== null}
                    carga={carga}
                    seGira
                  >
                    {centro}
                  </CuerpoEnMovimiento>
                )
              : null
          }
        >
          {(lado) =>
            vista === 'musculos' && musculos ? (
              <DosCuerpos musculos={musculos} alto={Math.round(lado * 0.86)} separacion={Math.round(lado * 0.05)} token={token} sesionPerdida={sesionPerdida} />
            ) : (
              <FotoEnElEscenario token={token} mediaId={mediaId} sesionPerdida={sesionPerdida} diametro={lado} rotulo={mediaId ? nombre : null} />
            )
          }
        </Dibujo>
      ) : null}
      {vista === 'movimiento' && musculos ? <LosMusculos /> : null}
      {enLaEsquina ? (
        <View style={estilos.esquina} pointerEvents="box-none">
          {enLaEsquina}
        </View>
      ) : null}
      {sobre ? (
        <View style={estilos.sobre} pointerEvents="box-none">
          {sobre}
        </View>
      ) : null}
    </View>
  );
}

/** Prende o apaga los músculos en el cuerpo. Es discreto: la serie manda. */
function LosMusculos() {
  const prendidos = useMusculosPrendidos();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel="Músculos prendidos en el cuerpo"
      {...estadoParaElLector({ checked: prendidos })}
      onPress={() => prenderLosMusculos(!prendidos)}
      style={({ pressed }) => [estilos.musculos, prendidos && estilos.musculosPrendidos, pressed && estilos.apretado]}
    >
      <Texto clase="nota" color={prendidos ? 'enlace' : 'tenue'} maxFontSizeMultiplier={1.2}>
        Músculos
      </Texto>
    </Pressable>
  );
}

function Dibujo({
  ancho,
  alto,
  filas,
  activa,
  marcas,
  seLlenan,
  apagado,
  cuerpo,
  children,
}: {
  readonly ancho: number;
  readonly alto: number;
  readonly filas: readonly FilaDeLaTabla[];
  readonly activa: number | null;
  readonly marcas: number | null;
  readonly seLlenan: boolean;
  readonly apagado: boolean;
  /** El cuerpo que se mueve: ocupa toda la escena, con el fondo transparente, y pasa por delante del aro. Recibe lo del centro, para mostrarlo mientras llega. */
  readonly cuerpo: ((R: number, cy: number, centro: ReactNode) => ReactNode) | null;
  readonly children: (lado: number) => ReactNode;
}) {
  const reducido = useMovimientoReducido();
  const R = radioDelEscenario(ancho, alto);
  const cx = ancho / 2;
  // Si sobra alto, el aro queda en el medio; arriba hace falta un poco más, por la marca.
  const cy = alto / 2 + 3;
  const q = radioDeLaMarca(R);
  // La marca de arriba sale del aro: el dibujo tiene que tener ese lugar.
  const margen = Math.max(12, Math.ceil(q) + 2);
  const lado = Math.ceil(2 * (R + margen));
  const medio = lado / 2;

  const destino = giroDeLasSeries(filas, activa);
  const giro = useRef(new Animated.Value(destino)).current;
  useEffect(() => {
    if (reducido) giro.setValue(destino);
    else Animated.timing(giro, { toValue: destino, duration: TIEMPO.aro, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [destino, reducido, giro]);

  const luz = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  const arcos = arcosDeLasSeries(filas, activa, R);
  const foto = Math.round(2 * (R - 17));
  const centro = <View style={[estilos.capa, estilos.centro, { left: cx - foto / 2, top: cy - foto / 2, width: foto, height: foto }]}>{children(foto)}</View>;
  return (
    // Fuera del flujo: si contara para el alto, el escenario ya no podría achicarse cuando el panel necesita más lugar.
    <View style={[estilos.capa, { width: ancho, height: alto }]}>
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id="luz-de-la-sesion" cx={cx} cy={cy} r={R * 1.2} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={luz[0].color} stopOpacity={luz[0].opacidad} />
            <Stop offset={0.5} stopColor={luz[1].color} stopOpacity={luz[1].opacidad} />
            <Stop offset={1} stopColor={luz[2].color} stopOpacity={luz[2].opacidad} />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={R * 1.2} fill="url(#luz-de-la-sesion)" />
      </Svg>

      {cuerpo ? null : <View style={[estilos.capa, { width: ancho, height: alto }, apagado && estilos.apagado]}>{centro}</View>}

      {marcas === null ? (
        <Animated.View
          collapsable={false}
          pointerEvents="none"
          style={[estilos.capa, { left: cx - medio, top: cy - medio, width: lado, height: lado, transform: [{ rotate: giro.interpolate({ inputRange: [-1, 0], outputRange: ['-360deg', '0deg'] }) }] }]}
        >
          <Svg width={lado} height={lado} accessible={false} importantForAccessibility="no-hide-descendants">
            {arcos.map((a) => (
              <Path
                key={a.setIndex}
                d={trazoDelArco(medio, medio, R, a)}
                stroke={COLOR[COLOR_DEL_ARCO[a.estado]]}
                strokeWidth={a.estado === 'falta' ? 1.6 : a.calentamiento ? 3.4 : 5}
                strokeDasharray={a.estado === 'falta' ? '1.5 6' : undefined}
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </Svg>
        </Animated.View>
      ) : (
        <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
          {Array.from({ length: MARCAS_DEL_DESCANSO }, (_, i) => {
            // Desde arriba hacia la derecha, como un reloj: en el descanso se apagan y quedan las del tiempo que falta; en una serie por tiempo se prenden.
            const prendida = seLlenan ? i < marcas : i >= MARCAS_DEL_DESCANSO - marcas;
            const mayor = i % 5 === 0;
            const a = punto(cx, cy, R - (mayor ? 8 : 5), i / MARCAS_DEL_DESCANSO);
            const b = punto(cx, cy, R + (mayor ? 5 : 3), i / MARCAS_DEL_DESCANSO);
            return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={prendida ? COLOR.accion : COLOR.aroRaya} strokeWidth={prendida ? 2.6 : 1.4} strokeLinecap="round" />;
          })}
        </Svg>
      )}

      {cuerpo ? <View style={[estilos.capa, { width: ancho, height: alto }, apagado && estilos.apagado]}>{cuerpo(R, cy, centro)}</View> : null}

      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Circle cx={cx} cy={cy - R} r={q} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2.4} />
        <Circle cx={cx} cy={cy - R} r={q * 0.34} fill={COLOR.accion} />
      </Svg>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  // Crece con lo que sobra de la primera vista. En un teléfono bajo se achica hasta acá: el esfuerzo, que se anota en cada
  // serie, tiene que verse sin desplazar.
  escena: { flexGrow: 1, flexShrink: 0, minHeight: 124, maxHeight: 380 },
  enSuColumna: { maxHeight: 640 },
  capa: { position: 'absolute', left: 0, top: 0 },
  centro: { alignItems: 'center', justifyContent: 'center' },
  apagado: { opacity: 0.45 },
  musculos: { position: 'absolute', left: 0, bottom: 2, minHeight: TOQUE, paddingHorizontal: 12, borderRadius: TOQUE / 2, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton, alignItems: 'center', justifyContent: 'center' },
  musculosPrendidos: { borderColor: C.accion },
  apretado: { opacity: 0.7 },
  sobre: { position: 'absolute', left: 0, right: 0, bottom: 2, alignItems: 'center' },
  esquina: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
}));
