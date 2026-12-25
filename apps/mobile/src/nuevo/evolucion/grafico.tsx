/**
 * El año de una medida: cada toma en su fecha, con su valor. Se toca o se recorre con el dedo para leer una toma.
 *
 * - La línea une solo dos tomas seguidas que tienen la medida, con el mismo protocolo, método y unidad. Si a una le falta,
 *   se corta (INV-06-176/177).
 * - El eje va a escala: dos tomas separadas por tres meses quedan lejos. No arranca en cero, porque no son barras.
 * - Con número, la que se mira, y las marcas de los costados; los demás valores están en «Toma por toma».
 */
import { numero, type Observacion } from '@be/domain';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { anchoEstimado } from '../../composicion-de-la-figura';
import { fechaCorta } from '../../formato';
import { componerGrafico } from '../../grafico-de-evolucion';
import { COLOR, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { mesCorto, mesesDelEje } from './vuelta';

const LETRA_MAXIMA = 1.4;

export function GraficoDeLaMedida({
  observaciones,
  tramos,
  periodo,
  zonaHoraria,
  elegida,
  alElegir,
  paraLeer,
  escrito,
  alto: altoPedido = 176,
}: {
  readonly observaciones: readonly Observacion[];
  readonly tramos: readonly (readonly [number, number])[];
  readonly periodo: { readonly start: string; readonly end: string };
  readonly zonaHoraria: string;
  /** El lugar de la que se mira en `observaciones`, o `null` si la toma que se mira no tiene la medida. */
  readonly elegida: number | null;
  readonly alElegir: (indice: number) => void;
  readonly paraLeer: string;
  /** Cómo se escribe un valor: «78,0 cm». */
  readonly escrito: (valor: number) => string;
  readonly alto?: number;
}) {
  const letra = Math.min(LETRA_MAXIMA, Math.max(1, useWindowDimensions().fontScale || 1));
  const [ancho, setAncho] = useState(0);
  const alto = Math.round(altoPedido + 30 * (letra - 1));
  const grafico = useMemo(
    () =>
      ancho > 0
        ? componerGrafico({ observaciones, periodo, zonaHoraria, ancho, alto, escalaDeLetra: letra, anchoDelTexto: anchoEstimado, formatoDelValor: (v) => numero(v), formatoDeLaFecha: fechaCorta })
        : null,
    [observaciones, periodo, zonaHoraria, ancho, alto, letra],
  );
  const p = grafico && elegida !== null ? (grafico.puntos[elegida] ?? null) : null;
  const tocar = (x: number) => {
    if (!grafico || grafico.puntos.length === 0) return;
    const cerca = grafico.puntos.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
    if (cerca.indice !== elegida) alElegir(cerca.indice);
  };
  const etiqueta = p ? escrito(p.observacion.punto.value) : '';
  const anchoDeLaEtiqueta = Math.round(anchoEstimado(etiqueta, 14 * letra, true) + 20);
  return (
    <View style={{ height: alto }} onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>
      {grafico ? (
        <View accessible accessibilityRole="image" accessibilityLabel={paraLeer} style={estilos.capa}>
          <Svg width={ancho} height={alto}>
            {grafico.marcasY.map((m) => (
              <Line key={m.valor} x1={grafico.area.izquierda} x2={grafico.area.derecha} y1={m.y} y2={m.y} stroke={COLOR.suave} strokeWidth={1} />
            ))}
            {p ? <Line x1={p.x} x2={p.x} y1={grafico.area.arriba - 6} y2={grafico.area.abajo} stroke={COLOR.accion} strokeWidth={1.2} opacity={0.7} /> : null}
            {tramos.map(([a, b]) => {
              const desde = grafico.puntos[a];
              const hasta = grafico.puntos[b];
              return desde && hasta ? <Line key={a} x1={desde.x} y1={desde.y} x2={hasta.x} y2={hasta.y} stroke={COLOR.antropometria2} strokeWidth={2} strokeLinecap="round" /> : null;
            })}
            {grafico.puntos.map((q) =>
              q.indice === elegida ? (
                <Circle key={q.observacion.punto.sourceId} cx={q.x} cy={q.y} r={6} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2.4} />
              ) : (
                <Circle key={q.observacion.punto.sourceId} cx={q.x} cy={q.y} r={4} fill={COLOR.antropometria2} stroke={COLOR.fondo} strokeWidth={2} />
              ),
            )}
          </Svg>
          {grafico.marcasY.map((m) => (
            <Texto key={m.valor} clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA} style={[estilos.marca, { top: m.y - 8 * letra, width: Math.max(0, grafico.area.izquierda - 6) }]}>
              {numero(m.valor)}
            </Texto>
          ))}
          {mesesDelEje(periodo, grafico.area.derecha - grafico.area.izquierda, 42 * letra).map((m) => (
            <Texto key={m.fecha} clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA} style={[estilos.fecha, { top: grafico.area.abajo + 6, left: grafico.area.izquierda + m.x - 36 }]}>
              {mesCorto(m.fecha)}
            </Texto>
          ))}
          {p ? (
            <View style={[estilos.etiqueta, { width: anchoDeLaEtiqueta, left: Math.max(0, Math.min(ancho - anchoDeLaEtiqueta, p.x - anchoDeLaEtiqueta / 2)) }]}>
              <Texto clase="notaFuerte" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA}>
                {etiqueta}
              </Texto>
            </View>
          ) : null}
        </View>
      ) : null}
      {/* La capa que se toca ocupa el gráfico entero: elige la toma más cercana hacia los costados. */}
      <View
        style={estilos.capa}
        importantForAccessibility="no"
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => tocar(e.nativeEvent.locationX)}
        onResponderMove={(e) => tocar(e.nativeEvent.locationX)}
        onResponderTerminationRequest={() => true}
      />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  capa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  marca: { position: 'absolute', left: 0, textAlign: 'right' },
  fecha: { position: 'absolute', width: 72, textAlign: 'center' },
  etiqueta: { position: 'absolute', top: 0, alignItems: 'center', paddingVertical: 2, borderRadius: RADIO.pildora, borderWidth: 1, borderColor: C.lineaFuerte, backgroundColor: C.superficieAlta },
}));
