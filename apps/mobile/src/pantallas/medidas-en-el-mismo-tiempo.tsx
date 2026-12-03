/**
 * APK · «Mi evolución»: la segunda parte de la propuesta de Antropometría del 2026-12-02 (aprobada en su dirección).
 * - **Progreso** (A3): «varias medidas en el mismo tiempo». Cuatro gráficos chicos apilados, con el mismo eje desde la
 *   primera toma del período: el peso de la toma, la cintura, una suma de pliegues y un % de grasa. Cada uno con su
 *   escala, su primer valor escrito al lado del primer punto, el último grande y la resta desde el primero.
 * - **Indicadores** (A4): «la composición, como un todo y en el tiempo». La barra de las cinco masas de Kerr de la toma
 *   en tres partes, con su línea de origen, y la adiposa y la muscular en el tiempo, cada una con su escala (no columnas
 *   de 0 a 68 kg, donde un cambio de 2 kg no se ve).
 * La lógica vive en `medidas-en-el-mismo-tiempo.ts` y `composicion-en-el-telefono.ts`. La línea une solo tomas
 * comparables seguidas y se corta donde falta la medida; nada califica (TEST-PRJ-009): sin colores de «mejor» o
 * «peor», sin rangos ni categorías. Cada gráfico es una imagen con su lectura en texto para TalkBack.
 */
import { cantidad, numero, UNIDAD_ADIMENSIONAL, type EvolucionResponse, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as TextoSvg } from 'react-native-svg';
import { anchoEstimado } from '../composicion-de-la-figura';
import { composicionDeLaToma, fraseDelTotal, lecturaDeLaComposicion, lineaDeOrigen, type ParteDeLaComposicion } from '../composicion-en-el-telefono';
import { fechaCorta, valorConUnDecimal } from '../formato';
import { dibujarLaFila, fraseDeLasTomas, lecturaDeLaFila, masasEnElTiempo, medidasEnElMismoTiempo, textoDesdeLaPrimera, tomasSinLaMedida, type FilaDelMismoTiempo, type MedidasEnElMismoTiempo } from '../medidas-en-el-mismo-tiempo';
import { COLOR, estilosPorTema } from '../ui';
import { sombraDeVidrio } from '../vidrio';

type Datos = EvolucionResponse['data'];

/** El ancho del gráfico chico de cada fila, a la derecha de su valor. */
const ANCHO_DEL_GRAFICO = 140;
/** El radio del último punto (más grande y lleno) y el de los demás. */
const RADIO_ULTIMO = 4.5;
const RADIO = 3;

/** El color de cada parte de la composición: los de las métricas, como la composición del website (TB-24). */
const COLOR_DE_LA_PARTE: Readonly<Record<ParteDeLaComposicion, 'metrica3' | 'metrica1' | 'metrica2'>> = { ADIPOSA: 'metrica3', MUSCULAR: 'metrica1', RESTO: 'metrica2' };

/**
 * El gráfico chico de una fila: los puntos de las tomas con valor sobre el eje común, la línea solo en los tramos, el
 * primer valor escrito al lado del primer punto y el último, lleno y más grande. No recibe toques ni se lee: la fila
 * entera lleva la lectura.
 */
function GraficoDeLaFila({ fila, posiciones, color, alto = 50 }: { fila: FilaDelMismoTiempo; posiciones: readonly number[]; color: string; alto?: number }) {
  const { fontScale } = useWindowDimensions();
  const letra = 11.5 * Math.min(Math.max(1, fontScale), 1.6);
  const primerValor = numero(fila.primera.valor);
  // A la izquierda, lugar para el primer valor escrito; a la derecha, para el punto grande.
  const izquierda = Math.ceil(anchoEstimado(primerValor, letra) + 8);
  const caja = { ancho: ANCHO_DEL_GRAFICO + izquierda, alto, izquierda, derecha: RADIO_ULTIMO + 2, arriba: RADIO_ULTIMO + 2, abajo: RADIO_ULTIMO + 2 };
  const dibujo = useMemo(() => dibujarLaFila(fila, posiciones, caja), [fila, posiciones, caja.ancho, alto]); // eslint-disable-line react-hooks/exhaustive-deps
  const primero = dibujo.puntos[0];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={caja.ancho} height={alto}>
        {dibujo.lineas.map((l, i) => (
          <Line key={`l${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={color} strokeWidth={2} strokeLinecap="round" />
        ))}
        {dibujo.puntos.map((p) =>
          p.indice === fila.ultima.indice ? (
            <Circle key={p.indice} cx={p.x} cy={p.y} r={RADIO_ULTIMO} fill={color} stroke={COLOR.superficie} strokeWidth={1.5} />
          ) : (
            <Circle key={p.indice} cx={p.x} cy={p.y} r={RADIO} fill={COLOR.superficie} stroke={color} strokeWidth={2} />
          ),
        )}
        {primero ? (
          <TextoSvg x={primero.x - RADIO - 4} y={Math.min(Math.max(primero.y + letra * 0.35, letra), alto - 2)} fontSize={letra} fill={COLOR.tenue} textAnchor="end">
            {primerValor}
          </TextoSvg>
        ) : null}
      </Svg>
    </View>
  );
}

/** Las fechas de la primera y la última toma sobre la columna de los gráficos: el eje común, escrito una vez. */
function EjeDeLasTomas({ m }: { m: MedidasEnElMismoTiempo }) {
  const primera = m.tomas[0];
  const ultima = m.tomas[m.tomas.length - 1];
  if (!primera || !ultima || m.tomas.length < 2) return null;
  return (
    <View style={estilos.eje} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={estilos.textoDelEje}>{fechaCorta(primera.fecha)}</Text>
      <Text style={estilos.textoDelEje}>{fechaCorta(ultima.fecha)}</Text>
    </View>
  );
}

/** Una fila de Progreso: el nombre, el último valor grande con su unidad, la resta desde la primera y el gráfico chico. */
function FilaDeLaMedida({ fila, m, color }: { fila: FilaDelMismoTiempo; m: MedidasEnElMismoTiempo; color: string }) {
  const unidad = fila.unidad === UNIDAD_ADIMENSIONAL ? '' : fila.unidad;
  const sin = tomasSinLaMedida(fila, m.tomas);
  return (
    <View style={estilos.fila} accessible accessibilityRole="image" accessibilityLabel={lecturaDeLaFila(fila, m.tomas)}>
      <View style={estilos.columnaDelValor}>
        <Text style={estilos.nombre}>
          {fila.nombre}
          {fila.metodo ? <Text style={estilos.metodo}>{` · ${fila.metodo}`}</Text> : null}
        </Text>
        <Text style={estilos.valor}>
          {fila.medida ? valorConUnDecimal(fila.ultima.valor) : numero(fila.ultima.valor)}
          {unidad ? <Text style={estilos.unidad}>{` ${unidad}`}</Text> : null}
        </Text>
        <Text style={estilos.desde}>{textoDesdeLaPrimera(fila)}</Text>
        {sin.length > 0 ? <Text style={estilos.desde}>{`Sin la medida: ${sin.join(', ')}`}</Text> : null}
      </View>
      <GraficoDeLaFila fila={fila} posiciones={m.posiciones} color={color} />
    </View>
  );
}

/**
 * Progreso, arriba: las medidas que más se miran, sobre el mismo tiempo. Sin al menos una fila, nada (la vista ya tiene
 * sus tarjetas por zona debajo).
 */
export function MedidasEnElMismoTiempo({ datos }: { datos: Datos }) {
  const m = useMemo(() => medidasEnElMismoTiempo(datos), [datos]);
  if (m.filas.length === 0) return null;
  const frase = fraseDeLasTomas(m.tomas);
  return (
    <View style={estilos.bloque}>
      <Text style={estilos.titulo} accessibilityRole="header">
        Varias medidas en el mismo tiempo
      </Text>
      {frase ? <Text style={estilos.frase}>{frase}</Text> : null}
      <EjeDeLasTomas m={m} />
      {m.filas.map((fila) => (
        <FilaDeLaMedida key={fila.metrica} fila={fila} m={m} color={COLOR.acento} />
      ))}
      <Text style={estilos.nota}>La línea une solo tomas comparables seguidas, y se corta donde una toma no tiene la medida. El agua, la hora y el ciclo mueven una medida de una toma a otra: mirá el recorrido, no una diferencia sola.</Text>
    </View>
  );
}

/** La barra de la composición de la toma: las tres partes a escala, separadas por 2 dp de aire además del color. */
function BarraDeLaComposicion({ masas, total }: { masas: readonly { readonly parte: ParteDeLaComposicion; readonly kg: number }[]; total: number }) {
  const [ancho, setAncho] = useState(0);
  const alto = 26;
  let x = 0;
  return (
    <View style={{ height: alto }} onLayout={(e) => setAncho(Math.floor(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ancho > 0 ? (
        <Svg width={ancho} height={alto}>
          {masas.map((p, i) => {
            const w = (p.kg / total) * ancho;
            const rect = <Rect key={p.parte} x={x} y={0} width={Math.max(1, w - (i < masas.length - 1 ? 2 : 0))} height={alto} rx={5} fill={COLOR[COLOR_DE_LA_PARTE[p.parte]]} />;
            x += w;
            return rect;
          })}
        </Svg>
      ) : null}
    </View>
  );
}

/**
 * Indicadores, arriba: la composición de la toma por el método de Kerr y, debajo, la adiposa y la muscular en el tiempo,
 * cada una con su escala. Sin las cinco masas en la toma, nada: las tarjetas de cada masa siguen en «Resultados».
 */
export function ComposicionEnElTiempo({ datos, toma, sexoDelPerfil }: { datos: Datos; toma: UltimaToma; sexoDelPerfil: SexoParaLosCalculos | null | undefined }) {
  const c = useMemo(() => composicionDeLaToma(toma), [toma]);
  const enElTiempo = useMemo(() => masasEnElTiempo(datos), [datos]);
  if (!c) return null;
  const fecha = fechaCorta(c.fecha);
  const origen = lineaDeOrigen(c.ecuaciones, sexoDelPerfil);
  // Las tomas del período sin composición: donde se cortan las líneas.
  const sinComposicion = enElTiempo.filas[0] ? tomasSinLaMedida(enElTiempo.filas[0], enElTiempo.tomas) : [];
  return (
    <>
      <View style={estilos.tarjeta}>
        <View accessible accessibilityLabel={lecturaDeLaComposicion(c, fecha, origen)}>
          <Text style={estilos.rotulo}>{`Composición · ${fecha}`}</Text>
          <Text style={estilos.total}>
            <Text style={estilos.totalCifra}>{cantidad(c.total, 'kg')}</Text>
            {fraseDelTotal(c).replace(cantidad(c.total, 'kg'), '')}
            {origen ? <Text style={estilos.origen}>{` ${origen}`}</Text> : null}
          </Text>
          <BarraDeLaComposicion masas={c.masas} total={c.total} />
          {c.masas.map((p) => (
            <View key={p.parte} style={estilos.leyenda}>
              <View style={[estilos.muestra, { backgroundColor: COLOR[COLOR_DE_LA_PARTE[p.parte]] }]} />
              <Text style={estilos.nombreDeLaParte}>{p.nombre}</Text>
              <Text style={estilos.kg}>
                {cantidad(p.kg, 'kg')}
                <Text style={estilos.porcentaje}>{`  ${numero(p.porcentaje)} %`}</Text>
              </Text>
            </View>
          ))}
        </View>
      </View>
      {enElTiempo.filas.length > 0 && enElTiempo.tomas.length > 1 ? (
        <View style={estilos.tarjeta}>
          <Text style={estilos.rotulo} accessibilityRole="header">
            En el tiempo · kg
          </Text>
          <EjeDeLasTomas m={enElTiempo} />
          {enElTiempo.filas.map((fila) => (
            <FilaDeLaMedida key={fila.metrica} fila={fila} m={enElTiempo} color={COLOR[fila.metrica === 'masa-adiposa-kerr' ? 'metrica3' : 'metrica1']} />
          ))}
          <Text style={estilos.nota}>
            {sinComposicion.length > 0
              ? `Cada línea tiene su escala. ${sinComposicion.length === 1 ? `La toma del ${sinComposicion[0]} no tiene` : `Las tomas del ${sinComposicion.join(', ')} no tienen`} composición: la línea se corta ahí.`
              : 'Cada línea tiene su escala: un cambio de pocos kilos se ve.'}
          </Text>
        </View>
      ) : null}
    </>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  bloque: { marginTop: 10, marginBottom: 12 },
  titulo: { fontSize: 17, lineHeight: 23, fontWeight: '800', color: COLOR.texto },
  frase: { fontSize: 14, lineHeight: 20, color: COLOR.texto, marginTop: 2, marginBottom: 6 },
  eje: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'flex-end', width: ANCHO_DEL_GRAFICO, marginBottom: 4, paddingRight: 4 },
  textoDelEje: { fontSize: 12, lineHeight: 16, color: COLOR.tenue },
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 8,
    rowGap: 4,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLOR.vidrioFilo,
    backgroundColor: COLOR.superficie,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    ...sombraDeVidrio(COLOR.sombra),
  },
  columnaDelValor: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  nombre: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: COLOR.tenue },
  metodo: { fontWeight: '500' },
  valor: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: COLOR.texto },
  unidad: { fontSize: 14, fontWeight: '700', color: COLOR.tenue },
  desde: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  nota: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginTop: 4 },
  tarjeta: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLOR.vidrioFilo,
    backgroundColor: COLOR.superficie,
    padding: 12,
    marginBottom: 10,
    ...sombraDeVidrio(COLOR.sombra),
  },
  rotulo: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', color: COLOR.tenue, marginBottom: 4 },
  total: { fontSize: 14, lineHeight: 20, color: COLOR.texto, marginBottom: 8 },
  totalCifra: { fontWeight: '800' },
  origen: { color: COLOR.tenue },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26, marginTop: 4 },
  muestra: { width: 12, height: 12, borderRadius: 3 },
  nombreDeLaParte: { flex: 1, fontSize: 14, lineHeight: 19, color: COLOR.texto },
  kg: { fontSize: 14, lineHeight: 19, fontWeight: '800', color: COLOR.texto },
  porcentaje: { fontSize: 12, fontWeight: '600', color: COLOR.tenue },
}));
