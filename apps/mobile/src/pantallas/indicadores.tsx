/**
 * APK · «Mi evolución» → Indicadores (DL-117; DL-118, Dirección 2026-10-05): «¿qué datos y resultados tengo
 * disponibles?». Lo que no tiene un sitio en la figura, en cuatro bloques (`bloquesDeIndicadores`):
 * - **Mediciones:** peso y talla.
 * - **Resultados de las fórmulas:** cada uno marcado como estimación, con el método en su nombre. Dos métodos nunca se
 *   comparan ni se elige uno «mejor»: cada resultado es su propia tarjeta.
 * - **Datos de la toma:** la edad al momento de la toma. Es un dato de la evaluación, no un progreso: va sin gráfico ni
 *   diferencia.
 * - **Más datos de esta toma:** los diámetros y lo que BE no clasifica, plegados.
 *
 * Cada tarjeta lleva el valor con su unidad, el cambio respecto de la anterior comparable con su fecha y, con dos
 * observaciones comparables o más, sus puntos sobre las fechas reales. Con una sola, solo el valor. Elegida, ocupa todo
 * el ancho y abre su detalle: el gráfico grande, la procedencia y la lista (`ProgresoDeUnaMedida`). Las tarjetas son de
 * vidrio: una superficie mate, un filo finísimo y la sombra, sin borde fuerte ni brillo interno (WP-ENTRENAMIENTO-SERIES
 * §7.7); la elegida lleva el borde de acento.
 *
 * Nada califica (TEST-PRJ-009) y nada se inventa: no hay umbrales, diagnósticos ni totales, y no se recalcula nada en el
 * teléfono.
 */
import { cantidad, COPY_ANTROPOMETRIA, type EvolucionResponse, type MedidaDeLaToma, type Observacion, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import Svg, { Circle, Line } from 'react-native-svg';
import { fechaCorta } from '../formato';
import { Icono } from '../icono';
import { cambioContraLaPrimera, flechaDelCambio, textoCortoDelCambio, textoLargoDelCambio, type PrimeraToma } from '../mapa-en-carrusel';
import { baseDelPorcentaje } from '../medidas-en-el-mismo-tiempo';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { anchoDelValorEstimado, bloquesDeIndicadores, columnasDeIndicadores, RELLENO_DE_INDICADOR, SEPARACION_DE_INDICADORES } from '../disposicion-de-la-toma';
import { indiceDeLaToma, serieDeLaMedida } from '../serie-de-la-medida';
import { letraDelRotulo } from '../composicion-de-la-figura';
import { COLOR, Desplegable, estilosPorTema, Rotulo } from '../ui';
import { accesibilidadDelDesplegable } from '../desplegable';
import { sombraDeVidrio } from '../vidrio';
import { ComposicionEnElTiempo } from './medidas-en-el-mismo-tiempo';
import { fraseDeLaSerie, partesDelValor, ProgresoDeUnaMedida, textoDeLaClase } from './progreso-de-una-medida';

type Datos = EvolucionResponse['data'];

/** El tamaño del valor en la tarjeta, en sp antes de la escala de la persona. */
const LETRA_DEL_VALOR = 22;

export function Indicadores({
  datos,
  toma,
  elegida,
  alElegir,
  sexoDelPerfil,
  primera,
}: {
  datos: Datos;
  toma: UltimaToma;
  elegida: string | null;
  alElegir: (metrica: string | null) => void;
  /** DL-208: el sexo del perfil, para decir si las ecuaciones de la composición son «por tu perfil». */
  sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  /** La primera toma del período: el cambio de cada tarjeta es desde ella (maqueta del 2026-12-03). */
  primera: PrimeraToma;
}) {
  const { fontScale } = useWindowDimensions();
  const [ancho, setAncho] = useState(0);
  const bloques = bloquesDeIndicadores(toma);
  const conTarjeta = [...bloques.mediciones, ...bloques.resultados, ...bloques.masDatos];
  const escala = Math.max(1, fontScale);
  const anchoDelValorMasLargo = Math.max(0, ...conTarjeta.map((m) => anchoDelValorEstimado(cantidad(m.actual.punto.value, m.actual.punto.unit), LETRA_DEL_VALOR * escala)));
  const columnas = ancho > 0 ? columnasDeIndicadores({ ancho, escalaDeLetra: fontScale, anchoDelValorMasLargo }) : 1;
  const anchoDeTarjeta = columnas === 2 ? Math.floor((ancho - SEPARACION_DE_INDICADORES) / 2) : ancho;
  // 0.36 · C (Dirección, 2026-12-03): una palabra de la tarjeta que no entra entera en media pantalla no se parte: la
  // tarjeta usa todo el ancho (la misma cuenta que los nombres del mapa, `letraDelRotulo`).
  const noEntraEnLaMitad = (m: MedidaDeLaToma, marca: string | null): boolean =>
    columnas === 2 && [m.nombre, marca ?? ''].some((texto) => letraDelRotulo(texto, anchoDeTarjeta - 2 * RELLENO_DE_INDICADOR, fontScale, 14) < 14);
  const grilla = (lista: readonly MedidaDeLaToma[], marca: (m: MedidaDeLaToma) => string | null, enUnaColumna = false) => (
    <View style={estilos.grilla}>
      {lista.map((m) => (
        <Indicador
          key={`${m.metrica}-${m.actual.punto.comparabilityGroup}`}
          datos={datos}
          medida={m}
          evaluacionId={toma.evaluacionId}
          primera={primera}
          ancho={m.metrica === elegida || enUnaColumna || noEntraEnLaMitad(m, marca(m)) ? ancho : anchoDeTarjeta}
          elegida={m.metrica === elegida}
          alTocar={() => alElegir(m.metrica === elegida ? null : m.metrica)}
          marca={marca(m)}
        />
      ))}
    </View>
  );
  return (
    <View onLayout={(e) => setAncho(Math.floor(e.nativeEvent.layout.width))}>
      {ancho > 0 ? (
        <>
          {/* Propuesta del 2026-12-02 (A4): la composición de la toma y sus masas en el tiempo, arriba de las tarjetas. */}
          <ComposicionEnElTiempo datos={datos} toma={toma} sexoDelPerfil={sexoDelPerfil} />
          {bloques.mediciones.length > 0 ? (
            <>
              <Rotulo>Mediciones</Rotulo>
              {grilla(bloques.mediciones, (m) => textoDeLaClase(m))}
            </>
          ) : null}
          {bloques.resultados.length > 0 ? (
            <>
              <Rotulo>{COPY_ANTROPOMETRIA.resultadosDeLasFormulas}</Rotulo>
              {/* Un resultado es una estimación: la marca lo dice, y si se corrigió, también. */}
              {grilla(bloques.resultados, (m) => ['Estimación', m.actual.punto.correctionState === 'CORRECTED' ? COPY_ANTROPOMETRIA.corregida : null].filter(Boolean).join(' · '))}
            </>
          ) : null}
          {bloques.contexto.length > 0 ? (
            <>
              <Rotulo>Datos de la toma</Rotulo>
              {bloques.contexto.map((m) => (
                <Text key={m.metrica} style={estilos.contexto}>
                  {`${m.nombre}: `}
                  <Text style={estilos.valorDeContexto}>{cantidad(m.actual.punto.value, m.actual.punto.unit)}</Text>
                </Text>
              ))}
            </>
          ) : null}
          {bloques.masDatos.length > 0 ? (
            <Desplegable titulo="Más datos de esta toma" detalle={bloques.masDatos.length === 1 ? '1 medida' : `${bloques.masDatos.length} medidas`}>
              {grilla(bloques.masDatos, (m) => textoDeLaClase(m), true)}
            </Desplegable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/**
 * Una tarjeta, con la forma de la maqueta aprobada el 2026-12-03 (sección 7): el nombre; el número arriba y, debajo, a
 * todo el ancho, su cambio desde la primera toma (con una sola toma, «Una sola toma · 30 jun»); la base de un % («de la
 * masa corporal»); la marca «Estimación» si sale de una fórmula; y una línea chica con sus tomas. Elegida, ocupa todo el
 * ancho y suma el detalle. Toda la tarjeta es el objetivo del toque.
 */
function Indicador({
  datos,
  medida,
  evaluacionId,
  primera,
  ancho,
  elegida,
  alTocar,
  marca,
}: {
  datos: Datos;
  medida: MedidaDeLaToma;
  evaluacionId: string;
  primera: PrimeraToma;
  ancho: number;
  elegida: boolean;
  alTocar: () => void;
  marca: string | null;
}) {
  const grupo = medida.actual.punto.comparabilityGroup;
  const serie = useMemo(() => serieDeLaMedida(datos, medida.metrica, grupo), [datos, medida.metrica, grupo]);
  const indice = indiceDeLaToma(serie.observaciones, evaluacionId);
  const valor = cantidad(medida.actual.punto.value, medida.actual.punto.unit);
  const partes = partesDelValor(medida.actual.punto);
  const base = baseDelPorcentaje(medida.actual.punto.unit);
  // Con una sola toma comparable, no hay cambio que decir: la fecha de esa toma.
  const unaSola = serie.observaciones.length < 2;
  const cambio = cambioContraLaPrimera(medida, evaluacionId, primera);
  const flecha = flechaDelCambio(cambio);
  const textoDelCambio = unaSola ? `Una sola toma · ${fechaCorta(medida.actual.fecha)}` : cambio.tipo === 'CAMBIO' ? `${textoCortoDelCambio(cambio)} desde el ${fechaCorta(cambio.fecha)}` : textoCortoDelCambio(cambio);
  const frase = [medida.nombre, `${valor}${base ? ` ${base}` : ''}`, unaSola ? textoDelCambio : textoLargoDelCambio(cambio), marca, fraseDeLaSerie(serie.observaciones, indice)].filter(Boolean).join('. ');
  return (
    <View style={[estilos.tarjeta, elegida && estilos.tarjetaElegida, { width: ancho }]}>
      <Pressable onPress={alTocar} {...accesibilidadDelDesplegable(elegida, frase, elegida)} style={({ pressed }) => [estilos.toque, pressed && estilos.presionado]}>
        <Text style={[estilos.nombre, elegida && estilos.nombreElegido]} android_hyphenationFrequency="normal">
          {medida.nombre}
        </Text>
        <Text style={estilos.valor}>
          {partes.numero}
          {partes.unidad ? <Text style={estilos.unidad}>{` ${partes.unidad}`}</Text> : null}
        </Text>
        <View style={estilos.cambio}>
          {flecha && !unaSola ? <Icono nombre={flecha} tamano={15} tono="acento" /> : null}
          <Text style={estilos.textoDelCambio} android_hyphenationFrequency="normal">
            {textoDelCambio}
          </Text>
        </View>
        {base ? <Text style={estilos.base}>{base}</Text> : null}
        {elegida || unaSola ? null : <Chispa observaciones={serie.observaciones} tramos={serie.tramos} elegida={indice} />}
        {marca ? (
          <View style={estilos.marca}>
            <Text style={estilos.textoDeLaMarca} android_hyphenationFrequency="normal">
              {marca}
            </Text>
          </View>
        ) : null}
      </Pressable>
      {elegida ? <ProgresoDeUnaMedida datos={datos} metrica={medida.metrica} grupoInicial={grupo} evaluacionId={evaluacionId} nombre={medida.nombre} /> : null}
    </View>
  );
}

/** El alto de la línea chica de una tarjeta, en dp. */
const ALTO_DE_LA_CHISPA = 30;

/**
 * La línea chica de una tarjeta (maqueta del 2026-12-03): las tomas sobre sus fechas reales, la línea solo entre tomas
 * seguidas (una toma sin la medida la corta) y la de la toma elegida más grande. Sin ejes: el detalle tiene el gráfico
 * con todo. No se lee: la tarjeta entera dice lo mismo en su frase.
 */
function Chispa({ observaciones, tramos, elegida }: { observaciones: readonly Observacion[]; tramos: readonly (readonly [number, number])[]; elegida: number | null }) {
  const [ancho, setAncho] = useState(0);
  const valores = observaciones.map((o) => o.punto.value);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const desde = observaciones[0]?.instante ?? 0;
  const hasta = observaciones[observaciones.length - 1]?.instante ?? 1;
  const x = (o: Observacion) => 5 + ((o.instante - desde) / Math.max(1, hasta - desde)) * Math.max(1, ancho - 10);
  const y = (v: number) => 4 + (1 - (v - min) / Math.max(Number.EPSILON, max - min)) * (ALTO_DE_LA_CHISPA - 8);
  return (
    <View style={estilos.chispa} onLayout={(e) => setAncho(Math.floor(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ancho > 0 ? (
        <Svg width={ancho} height={ALTO_DE_LA_CHISPA}>
          {tramos.map(([a, b]) => (
            <Line key={`l-${a}`} x1={x(observaciones[a]!)} y1={y(valores[a]!)} x2={x(observaciones[b]!)} y2={y(valores[b]!)} stroke={COLOR.acento} strokeWidth={2} strokeLinecap="round" />
          ))}
          {observaciones.map((o, i) => (
            <Circle key={o.punto.sourceId} cx={x(o)} cy={y(o.punto.value)} r={i === elegida ? 3.6 : 2.3} fill={COLOR.acento} />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
const estilos = estilosPorTema((COLOR) => ({
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: SEPARACION_DE_INDICADORES, marginBottom: 8 },
  // Vidrio: la superficie mate, un filo finísimo y la sombra, sin brillo interno (§7.7). La elegida lleva el borde de acento.
  tarjeta: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLOR.vidrioFilo,
    backgroundColor: COLOR.superficie,
    padding: RELLENO_DE_INDICADOR - 1,
    ...sombraDeVidrio(COLOR.sombra),
  },
  tarjetaElegida: { borderColor: COLOR.acento, borderWidth: 2, padding: RELLENO_DE_INDICADOR - 2 },
  toque: { minHeight: 48 },
  presionado: { opacity: 0.8 },
  nombre: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: COLOR.texto },
  nombreElegido: { fontWeight: '800', color: COLOR.texto },
  // El número arriba y el texto debajo, a todo el ancho: así ya no queda una columna angosta que parta palabras.
  valor: { fontSize: LETRA_DEL_VALOR, lineHeight: Math.round(LETRA_DEL_VALOR * 1.25), fontWeight: '800', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  unidad: { fontSize: 13, fontWeight: '600', color: COLOR.tenue },
  cambio: { flexDirection: 'row', alignItems: 'flex-start', gap: 3 },
  textoDelCambio: { flexShrink: 1, fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  base: { fontSize: 12, lineHeight: 16, color: COLOR.tenue },
  chispa: { height: ALTO_DE_LA_CHISPA, marginTop: 4 },
  marca: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1, marginTop: 4, backgroundColor: COLOR.superficieElevada },
  textoDeLaMarca: { fontSize: 11.5, lineHeight: 16, fontWeight: '600', color: COLOR.tenue },
  contexto: { fontSize: 15, lineHeight: 22, color: COLOR.tenue, marginBottom: 8 },
  valorDeContexto: { fontWeight: '800', color: COLOR.texto },
}));