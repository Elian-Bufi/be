/**
 * Qué toma se mira: su fecha, cuál es entre las del año y las flechas (`QueToma`). `RielDeTomas` le suma un riel con cada
 * toma en su lugar. Las distancias son de verdad: dos tomas separadas por dos meses quedan más lejos que dos de un mes. El
 * riel se toca o se recorre con el dedo.
 */
import type { TomaDelPeriodo } from '@be/domain';
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { fechaCivil } from '../../formato';
import { posicionesDeLasTomas } from '../../medidas-en-el-mismo-tiempo';
import { BotonRedondo } from '../boton';
import { COLOR, ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';

/** Una toma del año, nombrada por su fecha. */
export type TomaDelRiel = TomaDelPeriodo;

const ALTO_DEL_RIEL = 28;
const BORDE = 12;

/** «Toma 5 de 13», «La última de 13»: corto, para que entre entre las dos flechas. */
export function cualEsLaToma(indice: number, cuantas: number): string {
  if (cuantas === 1) return 'La única toma';
  return indice === cuantas - 1 ? `La última de ${cuantas}` : indice === 0 ? `La primera de ${cuantas}` : `Toma ${indice + 1} de ${cuantas}`;
}

export function QueToma({
  tomas,
  indice,
  alElegir,
  titulo = fechaCivil(tomas[indice]!.fecha),
  detalle = null,
  children,
}: {
  readonly tomas: readonly TomaDelRiel[];
  readonly indice: number;
  readonly alElegir: (evaluacionId: string) => void;
  /** Lo que va entre las flechas: la fecha, si la pantalla no la dice ya en otro lado. */
  readonly titulo?: string;
  readonly detalle?: string | null;
  readonly children?: ReactNode;
}) {
  return (
    <View style={estilos.fila}>
      <BotonRedondo icono="izquierda" etiqueta="La toma anterior" alTocar={() => alElegir(tomas[indice - 1]!.evaluacionId)} deshabilitado={indice <= 0} />
      <View style={estilos.medio}>
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${fechaCivil(tomas[indice]!.fecha)}. ${cualEsLaToma(indice, tomas.length)}`} style={estilos.texto}>
          <Texto clase={detalle ? 'seccion' : 'nombre'} numberOfLines={1} maxFontSizeMultiplier={1.6}>
            {titulo}
          </Texto>
          {detalle ? (
            <Texto clase="nota" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1.6}>
              {detalle}
            </Texto>
          ) : null}
        </View>
        {children}
      </View>
      <BotonRedondo icono="derecha" etiqueta="La toma siguiente" alTocar={() => alElegir(tomas[indice + 1]!.evaluacionId)} deshabilitado={indice >= tomas.length - 1} />
    </View>
  );
}

export function RielDeTomas({ tomas, indice, alElegir }: { readonly tomas: readonly TomaDelRiel[]; readonly indice: number; readonly alElegir: (evaluacionId: string) => void }) {
  const [ancho, setAncho] = useState(0);
  const posiciones = useMemo(() => posicionesDeLasTomas(tomas), [tomas]);
  const x = (i: number): number => BORDE + posiciones[i]! * Math.max(0, ancho - 2 * BORDE);
  const tocar = (donde: number) => {
    let mejor = 0;
    tomas.forEach((_t, i) => {
      if (Math.abs(x(i) - donde) < Math.abs(x(mejor) - donde)) mejor = i;
    });
    if (mejor !== indice) alElegir(tomas[mejor]!.evaluacionId);
  };
  return (
    <QueToma tomas={tomas} indice={indice} alElegir={alElegir} detalle={cualEsLaToma(indice, tomas.length)}>
      {tomas.length > 1 ? (
          <View style={estilos.riel} onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} importantForAccessibility="no-hide-descendants">
            {ancho > 0 ? (
              <Svg width={ancho} height={ALTO_DEL_RIEL} pointerEvents="none">
                <Line x1={BORDE} x2={ancho - BORDE} y1={ALTO_DEL_RIEL / 2} y2={ALTO_DEL_RIEL / 2} stroke={COLOR.lineaFuerte} strokeWidth={1.2} />
                {tomas.map((t, i) =>
                  i === indice ? null : <Circle key={t.evaluacionId} cx={x(i)} cy={ALTO_DEL_RIEL / 2} r={3.6} fill={COLOR.fondo} stroke={COLOR.antropometria2} strokeWidth={1.5} />,
                )}
                <Circle cx={x(indice)} cy={ALTO_DEL_RIEL / 2} r={8} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2} />
                <Circle cx={x(indice)} cy={ALTO_DEL_RIEL / 2} r={3} fill={COLOR.accion} />
              </Svg>
            ) : null}
            <View
              style={estilos.capa}
              onStartShouldSetResponder={() => true}
              onResponderGrant={(e) => tocar(e.nativeEvent.locationX)}
              onResponderMove={(e) => tocar(e.nativeEvent.locationX)}
              onResponderTerminationRequest={() => true}
            />
          </View>
      ) : null}
    </QueToma>
  );
}

const estilos = estilosPorTema(() => ({
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  medio: { flex: 1 },
  texto: { alignItems: 'center' },
  riel: { height: ALTO_DEL_RIEL },
  // La capa que se toca es más alta que el riel: el dedo no tiene que acertarle a la línea.
  capa: { position: 'absolute', left: 0, right: 0, top: -4, bottom: -6 },
}));
