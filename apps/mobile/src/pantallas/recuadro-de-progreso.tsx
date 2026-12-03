/**
 * APK · «Mi evolución» → Progreso, arriba: UN recuadro con un selector (maqueta de la app aprobada por Dirección el
 * 2026-12-03, sección 6). Reemplaza las cuatro tarjetas largas de «Varias medidas en el mismo tiempo».
 *
 * - **El selector** (Peso · Cintura · Pliegues · % grasa) cambia el gráfico; solo aparecen las medidas con datos en el
 *   período, con las mismas filas de `medidasEnElMismoTiempo`. La elección se recuerda mientras dure la sesión.
 * - **El valor de la última toma**, grande, y su cambio desde la primera, con su fecha. Un % lleva su base («de la masa
 *   corporal») y su cambio se dice en puntos.
 * - **El gráfico, compacto:** la mitad de renglones de guía que el grande, las tomas sobre sus fechas reales y el valor
 *   escrito solo en la última. La línea une solo tomas seguidas con la medida: donde falta, se corta, y una nota lo dice.
 * - Nada califica (TEST-PRJ-009): la flecha dice para dónde, del mismo color para subir y para bajar. TalkBack lee el
 *   recuadro entero en una frase (`lecturaDeLaFila`); el gráfico no se recorre.
 */
import { numero, UNIDAD_ADIMENSIONAL, type EvolucionResponse } from '@be/domain';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Text as TextoSvg } from 'react-native-svg';
import { anchoEstimado } from '../composicion-de-la-figura';
import { fechaCorta, valorConUnDecimal } from '../formato';
import { marcasVerticales } from '../grafico-de-evolucion';
import { Icono } from '../icono';
import { useSeleccionRecordada } from '../lecturas';
import {
  baseDelPorcentaje,
  dibujarLaFila,
  fechasQueEntran,
  lecturaDeLaFila,
  medidasEnElMismoTiempo,
  nombreEnElSelector,
  notaDeLosHuecos,
  rotuloDeLaFila,
  textoDesdeLaPrimera,
  type FilaDelMismoTiempo,
  type MedidasEnElMismoTiempo,
} from '../medidas-en-el-mismo-tiempo';
import { COLOR, estilosPorTema, Segmentos } from '../ui';
import { sombraDeVidrio } from '../vidrio';

type Datos = EvolucionResponse['data'];

/** El alto del gráfico, en dp: la mitad del grande, para que entre con el selector. */
const ALTO_DEL_GRAFICO = 112;
const LETRA = 11;

export function RecuadroDeProgreso({ datos, token }: { datos: Datos; token: string }) {
  const m = useMemo(() => medidasEnElMismoTiempo(datos), [datos]);
  const [pedida, setPedida] = useSeleccionRecordada<string | null>(token, 'mi-evolucion:recuadro', null);
  if (m.filas.length === 0) return null;
  const fila = m.filas.find((f) => f.metrica === pedida) ?? m.filas[0]!;
  const unidad = fila.unidad === UNIDAD_ADIMENSIONAL ? '' : fila.unidad;
  const base = baseDelPorcentaje(fila.unidad);
  const rotulo = rotuloDeLaFila(fila);
  const flecha = fila.desdeLaPrimera === null || fila.desdeLaPrimera === 0 ? null : fila.desdeLaPrimera > 0 ? 'sube' : 'baja';
  const nota = notaDeLosHuecos(fila, m.tomas);
  return (
    <View style={estilos.recuadro}>
      {m.filas.length > 1 ? (
        <Segmentos compactos etiqueta="Qué medida ver en el gráfico" opciones={m.filas.map((f) => ({ valor: f.metrica, texto: nombreEnElSelector(f.metrica) }))} valor={fila.metrica} alElegir={setPedida} />
      ) : null}
      <View accessible accessibilityLabel={`${lecturaDeLaFila(fila, m.tomas)}${base ? ` El porcentaje es ${base}.` : ''}`} style={estilos.contenido}>
        <Text style={estilos.nombre}>{rotulo.nombre}</Text>
        <View style={estilos.cifra}>
          <Text style={estilos.valor}>
            {fila.medida ? valorConUnDecimal(fila.ultima.valor) : numero(fila.ultima.valor)}
            {unidad ? <Text style={estilos.unidad}>{` ${unidad}`}</Text> : null}
            {base ? <Text style={estilos.unidad}>{` ${base}`}</Text> : null}
          </Text>
          <View style={estilos.cambio}>
            {flecha ? <Icono nombre={flecha} tamano={18} tono="acento" /> : null}
            <Text style={estilos.textoDelCambio}>{textoDesdeLaPrimera(fila)}</Text>
          </View>
        </View>
        <GraficoDelRecuadro fila={fila} m={m} />
        {rotulo.detalle ? <Text style={estilos.nota}>{rotulo.detalle}</Text> : null}
        {nota ? <Text style={estilos.nota}>{nota}</Text> : null}
      </View>
    </View>
  );
}

/**
 * El gráfico del recuadro: dos o tres renglones de guía con su valor, las tomas sobre sus fechas reales, la línea solo
 * entre tomas seguidas con la medida, el último punto más grande con su valor escrito encima y las fechas debajo.
 */
function GraficoDelRecuadro({ fila, m }: { fila: FilaDelMismoTiempo; m: MedidasEnElMismoTiempo }) {
  const [ancho, setAncho] = useState(0);
  const conValor = fila.valores.filter((v): v is number => v !== null);
  // El lugar de la izquierda: el renglón de guía más largo escrito.
  const borrador = ancho > 0 ? dibujarLaFila(fila, m.posiciones, { ancho, alto: ALTO_DEL_GRAFICO, izquierda: 0, derecha: 0, arriba: 0, abajo: 0 }) : null;
  const marcas = borrador ? marcasVerticales(borrador.dominio.desde, borrador.dominio.hasta, 2) : [];
  const izquierda = Math.ceil(Math.max(16, ...marcas.map((v) => anchoEstimado(numero(v), LETRA))) + 8);
  const caja = { ancho, alto: ALTO_DEL_GRAFICO, izquierda, derecha: 18, arriba: 22, abajo: 20 };
  const dibujo = ancho > 0 ? dibujarLaFila(fila, m.posiciones, caja) : null;
  const utilY = ALTO_DEL_GRAFICO - caja.arriba - caja.abajo;
  const y = (v: number) => (dibujo ? caja.arriba + utilY - ((v - dibujo.dominio.desde) / Math.max(Number.EPSILON, dibujo.dominio.hasta - dibujo.dominio.desde)) * utilY : 0);
  const xs = m.tomas.map((_, i) => caja.izquierda + (m.posiciones[i] ?? 0.5) * Math.max(1, ancho - caja.izquierda - caja.derecha));
  const conFecha = fechasQueEntran(xs, anchoEstimado('30 sept', LETRA) + 8);
  const ultimo = dibujo?.puntos.find((p) => p.indice === fila.ultima.indice) ?? null;
  return (
    <View style={{ height: ALTO_DEL_GRAFICO }} onLayout={(e) => setAncho(Math.floor(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {dibujo && conValor.length > 0 ? (
        <Svg width={ancho} height={ALTO_DEL_GRAFICO}>
          {marcas.map((v) => (
            <G key={`m-${v}`}>
              <Line x1={caja.izquierda} x2={ancho - 4} y1={y(v)} y2={y(v)} stroke={COLOR.borde} strokeWidth={1} />
              <TextoSvg x={caja.izquierda - 7} y={y(v) + LETRA * 0.35} fontSize={LETRA} fill={COLOR.tenue} textAnchor="end">
                {numero(v)}
              </TextoSvg>
            </G>
          ))}
          {dibujo.lineas.map((l, i) => (
            <Line key={`l-${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={COLOR.acento} strokeWidth={2} strokeLinecap="round" />
          ))}
          {dibujo.puntos.map((p) => (
            <Circle key={`p-${p.indice}`} cx={p.x} cy={p.y} r={p.indice === fila.ultima.indice ? 5 : 4} fill={COLOR.acento} stroke={COLOR.superficie} strokeWidth={2} />
          ))}
          {ultimo ? (
            <TextoSvg x={ultimo.x} y={Math.max(LETRA, ultimo.y - 10)} fontSize={11.5} fontWeight="700" fill={COLOR.texto} textAnchor="middle">
              {fila.medida ? valorConUnDecimal(fila.ultima.valor) : numero(fila.ultima.valor)}
            </TextoSvg>
          ) : null}
          {conFecha.map((i) => (
            <TextoSvg key={`f-${i}`} x={xs[i]!} y={ALTO_DEL_GRAFICO - 4} fontSize={LETRA} fill={COLOR.tenue} textAnchor={i === 0 && conFecha.length > 1 ? 'start' : i === m.tomas.length - 1 && m.tomas.length > 1 ? 'end' : 'middle'}>
              {fechaCorta(m.tomas[i]!.fecha)}
            </TextoSvg>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  recuadro: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLOR.vidrioFilo,
    backgroundColor: COLOR.superficie,
    padding: 12,
    gap: 8,
    marginTop: 10,
    marginBottom: 10,
    ...sombraDeVidrio(COLOR.sombra),
  },
  contenido: { gap: 2 },
  nombre: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: COLOR.texto },
  cifra: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  valor: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  unidad: { fontSize: 15, fontWeight: '600', color: COLOR.tenue },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  textoDelCambio: { fontSize: 13.5, lineHeight: 19, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  nota: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue },
}));
