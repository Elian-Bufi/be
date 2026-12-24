/**
 * DL-237 · el informe de la revisión en la app de la persona (RF-INF-18, tablero 10 «App» del lienzo): «En resumen», los
 * hallazgos deslizables (cada uno con su gráfico compacto, sus señales con letra y su explicación), la figura con sus
 * medidas, las fotos (o «foto retirada»), «Lo que decidimos» y la próxima revisión. Las cuentas son de
 * `informe-en-la-app.ts`; el recap, de `recap-del-informe.tsx`.
 */
import { ETIQUETA_DE_RESULTADO, type HallazgoLeido, type InformeParaLasSalidas } from '@be/domain';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as TextoSvg } from 'react-native-svg';
import { dia } from './formato';
import { descripcionDeLaCinta, lineasDeLaEvidencia, marcasDeLaCinta, periodoDelHallazgo, textoDeLaSenal, type MarcaDeLaCinta } from './informe-en-la-app';
import { COLOR } from './tema';
import { Boton, Dato, Parrafo, Seccion, estilosPorTema } from './ui';
import { estadoParaElLector } from './para-el-lector';

/** La cinta del período con sus marcas. Tocar una letra resalta su tramo. */
export function CintaDelPeriodo({ marcas, activa, ancho, alto = 56, descripcion }: { marcas: readonly MarcaDeLaCinta[]; activa: string | null; ancho: number; alto?: number; descripcion: string }) {
  const y = alto - 16;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={descripcion}>
      <Svg width={ancho} height={alto}>
        <Line x1={0} y1={y} x2={ancho} y2={y} stroke={COLOR.borde} strokeWidth={2} />
        {marcas.map((m, i) => {
          const resaltada = activa === null || activa === m.letra;
          const x = m.desde * ancho;
          if (m.tipo === 'tramo') {
            const w = Math.max(6, (m.hasta - m.desde) * ancho);
            return (
              <G key={`${m.letra}-${i}`}>
                <Rect x={x} y={8} width={w} height={y - 8} rx={6} fill={COLOR.acento} opacity={resaltada ? 0.28 : 0.08} />
                <TextoSvg x={x + 6} y={22} fontSize={14} fontWeight="700" fill={COLOR.texto} opacity={resaltada ? 1 : 0.4}>
                  {m.letra}
                </TextoSvg>
              </G>
            );
          }
          return (
            <G key={`${m.letra}-${i}`}>
              <Circle cx={x} cy={y} r={resaltada ? 7 : 5} fill={COLOR.acento} opacity={resaltada ? 1 : 0.4} />
              <TextoSvg x={x} y={y - 12} fontSize={14} fontWeight="700" textAnchor="middle" fill={COLOR.texto} opacity={resaltada ? 1 : 0.4}>
                {m.letra}
              </TextoSvg>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

function Hallazgo({ h, informe, total, ancho }: { h: HallazgoLeido; informe: InformeParaLasSalidas; total: number; ancho: number }) {
  const [activa, setActiva] = useState<string | null>(null);
  const [comoTabla, setComoTabla] = useState(false);
  const periodo = periodoDelHallazgo(h, informe);
  const conCinta = h.evidence.kind === 'CHARTS';
  // Una letra sin marca en la cinta (una sesión, una toma) no atenúa las demás.
  const marcas = marcasDeLaCinta(periodo, h.signals);
  return (
    <View style={[estilos.hallazgo, { width: ancho }]}>
      <Text style={estilos.tenue}>{`Lo que vio tu profesional · ${h.number} de ${total}`}</Text>
      <Text style={estilos.tituloDelHallazgo} accessibilityRole="header">
        {h.title}
      </Text>
      {conCinta && !comoTabla ? <CintaDelPeriodo marcas={marcas} activa={marcas.some((m) => m.letra === activa) ? activa : null} ancho={ancho - 28} descripcion={descripcionDeLaCinta(periodo, h.signals)} /> : null}
      {comoTabla || !conCinta ? lineasDeLaEvidencia(h.evidence).map((l) => <Text key={l} style={estilos.linea}>{l}</Text>) : null}
      {conCinta ? (
        <Pressable onPress={() => setComoTabla((v) => !v)} style={estilos.objetivo} accessibilityRole="button">
          <Text style={estilos.enlace}>{comoTabla ? 'Ver el gráfico' : 'Ver como tabla'}</Text>
        </Pressable>
      ) : null}
      {h.signals.length > 0 ? (
        <View style={estilos.senales}>
          {h.signals.map((s) => (
            <Pressable
              key={s.letter}
              onPress={() => setActiva((a) => (a === s.letter ? null : s.letter))}
              style={[estilos.senal, activa === s.letter && estilos.senalActiva]}
              accessibilityRole="button"
              {...estadoParaElLector({ selected: activa === s.letter }, 'button')}
              accessibilityLabel={`Resaltar ${textoDeLaSenal(s)}`}
            >
              <Text style={estilos.textoDeLaSenal}>{textoDeLaSenal(s)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {h.explanation.trim() ? <Parrafo lectura>{h.explanation}</Parrafo> : null}
    </View>
  );
}

/**
 * El informe registrado, en la revisión de la persona. `enResumen` es la interpretación de la revisión. Los textos para
 * leer van sin guiones que corten palabras (`Parrafo lectura`; crítica de Elián del 15/12).
 */
export function InformeDeLaRevision({ informe, enResumen, queSignifica, alCompartir }: { informe: InformeParaLasSalidas; enResumen: string; queSignifica: string; alCompartir: (() => void) | null }) {
  const { width } = useWindowDimensions();
  const ancho = Math.max(260, width - 48);
  const d = informe.decision;
  return (
    <>
      <Seccion titulo="En resumen">
        <Parrafo lectura>{enResumen}</Parrafo>
      </Seccion>
      <Seccion titulo="Lo que vio tu profesional">
        <ScrollView horizontal pagingEnabled snapToInterval={ancho + 12} decelerationRate="fast" showsHorizontalScrollIndicator={false} accessibilityHint="Deslizá para ver cada hallazgo">
          {informe.findings.map((h) => (
            <Hallazgo key={h.number} h={h} informe={informe} total={informe.findings.length} ancho={ancho} />
          ))}
        </ScrollView>
      </Seccion>
      <Seccion titulo="Lo que decidimos">
        <Text style={estilos.decision}>{ETIQUETA_DE_RESULTADO[d.result]}</Text>
        {/* Qué significa ese resultado para tu plan, como en la revisión sin informe. */}
        <Parrafo tenue lectura>{queSignifica}</Parrafo>
        <Parrafo lectura>{d.rationale}</Parrafo>
        {d.nextAction.description.trim() ? <Parrafo lectura>{d.nextAction.description}</Parrafo> : null}
        {d.nextAction.nextReviewAt ? <Dato etiqueta="Próxima revisión" valor={dia(`${d.nextAction.nextReviewAt}T12:00:00Z`)} /> : null}
      </Seccion>
      {alCompartir ? <Boton texto="Guardar o compartir las imágenes" tipo="secundario" onPress={alCompartir} /> : null}
    </>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  hallazgo: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 16, padding: 14, marginRight: 12 },
  tenue: { fontSize: 13, color: COLOR.tenue },
  tituloDelHallazgo: { fontSize: 18, fontWeight: '700', color: COLOR.texto, marginVertical: 8 },
  linea: { fontSize: 15, color: COLOR.texto, marginVertical: 2 },
  objetivo: { minHeight: 48, justifyContent: 'center' },
  enlace: { fontSize: 15, fontWeight: '600', color: COLOR.acento },
  senales: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  senal: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 24, borderWidth: 1, borderColor: COLOR.borde },
  senalActiva: { borderColor: COLOR.acento, backgroundColor: COLOR.superficieElevada },
  textoDeLaSenal: { fontSize: 14, color: COLOR.texto },
  decision: { fontSize: 20, fontWeight: '700', color: COLOR.texto, marginBottom: 6 },
}));
