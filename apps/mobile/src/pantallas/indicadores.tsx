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
import { cantidad, COPY_ANTROPOMETRIA, type EvolucionResponse, type MedidaDeLaToma, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { anchoDelValorEstimado, bloquesDeIndicadores, columnasDeIndicadores, RELLENO_DE_INDICADOR, SEPARACION_DE_INDICADORES } from '../disposicion-de-la-toma';
import { indiceDeLaToma, serieDeLaMedida } from '../serie-de-la-medida';
import { letraDelRotulo } from '../composicion-de-la-figura';
import { COLOR, Desplegable, estilosPorTema, Rotulo } from '../ui';
import { accesibilidadDelDesplegable } from '../desplegable';
import { sombraDeVidrio } from '../vidrio';
import { ComposicionEnElTiempo } from './medidas-en-el-mismo-tiempo';
import { fraseDeLaSerie, GraficoCompacto, ProgresoDeUnaMedida, textoDeLaClase, textoDelCambio, ValorYCambio } from './progreso-de-una-medida';

type Datos = EvolucionResponse['data'];

/** El tamaño del valor en la tarjeta, en sp antes de la escala de la persona. */
const LETRA_DEL_VALOR = 22;
/** Desde este ancho de tarjeta, el cambio va al costado del valor; en una tarjeta más angosta, debajo. */
const ANCHO_DE_LA_CABECERA_AL_COSTADO = 260;

export function Indicadores({
  datos,
  toma,
  elegida,
  alElegir,
  sexoDelPerfil,
}: {
  datos: Datos;
  toma: UltimaToma;
  elegida: string | null;
  alElegir: (metrica: string | null) => void;
  /** DL-208: el sexo del perfil, para decir si las ecuaciones de la composición son «por tu perfil». */
  sexoDelPerfil: SexoParaLosCalculos | null | undefined;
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
 * Una tarjeta, con la forma del ejemplo de Dirección (2026-10-05): el nombre; el valor grande, con el cambio respecto de
 * la anterior comparable y su fecha a la derecha, o debajo si no entra; su marca; y sus puntos sobre fechas reales, con la
 * toma de cada uno y los valores en fila. Elegida, ocupa todo el ancho y suma el detalle. Toda la tarjeta es el objetivo
 * del toque.
 */
function Indicador({
  datos,
  medida,
  evaluacionId,
  ancho,
  elegida,
  alTocar,
  marca,
}: {
  datos: Datos;
  medida: MedidaDeLaToma;
  evaluacionId: string;
  ancho: number;
  elegida: boolean;
  alTocar: () => void;
  marca: string | null;
}) {
  const grupo = medida.actual.punto.comparabilityGroup;
  const serie = useMemo(() => serieDeLaMedida(datos, medida.metrica, grupo), [datos, medida.metrica, grupo]);
  const indice = indiceDeLaToma(serie.observaciones, evaluacionId);
  const valor = cantidad(medida.actual.punto.value, medida.actual.punto.unit);
  const cambio = textoDelCambio(medida);
  const frase = [medida.nombre, valor, cambio, marca, fraseDeLaSerie(serie.observaciones, indice)].filter(Boolean).join('. ');
  return (
    <View style={[estilos.tarjeta, elegida && estilos.tarjetaElegida, { width: ancho }]}>
      <Pressable onPress={alTocar} {...accesibilidadDelDesplegable(elegida, frase, elegida)} style={({ pressed }) => [estilos.toque, pressed && estilos.presionado]}>
        <Text style={[estilos.nombre, elegida && estilos.nombreElegido]} android_hyphenationFrequency="normal">
          {medida.nombre}
        </Text>
        {/* 0.36 · C: con el gráfico a la vista, sin «Sin una toma anterior comparable…»: el gráfico ya lo dice. */}
        <ValorYCambio medida={medida} tamano={LETRA_DEL_VALOR} angosta={ancho < ANCHO_DE_LA_CABECERA_AL_COSTADO} sinMotivo={!elegida && serie.observaciones.length >= 2} />
        {marca ? (
          <Text style={estilos.marca} android_hyphenationFrequency="normal">
            {marca}
          </Text>
        ) : null}
        {elegida ? null : <GraficoCompacto observaciones={serie.observaciones} tomas={serie.tomas} tramos={serie.tramos} periodo={datos.period} zonaHoraria={datos.period.timeZone} elegida={indice} />}
      </Pressable>
      {elegida ? <ProgresoDeUnaMedida datos={datos} metrica={medida.metrica} grupoInicial={grupo} evaluacionId={evaluacionId} nombre={medida.nombre} /> : null}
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
  marca: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: COLOR.tenue, marginTop: 2 },
  contexto: { fontSize: 15, lineHeight: 22, color: COLOR.tenue, marginBottom: 8 },
  valorDeContexto: { fontWeight: '800', color: COLOR.texto },
}));
