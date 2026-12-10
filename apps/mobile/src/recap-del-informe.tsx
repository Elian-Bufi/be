/**
 * DL-237 · el recap del informe en la app (RD-05, tablero 11 «Recap» del lienzo): las imágenes que configuró el
 * profesional, generadas en el teléfono al tamaño real (historia 1080 × 1920 o carrusel 1080 × 1350) y compartidas con el
 * menú del sistema, que también ofrece guardarlas. Fondo navy con resplandores, tarjetas de vidrio, letra grande y una
 * idea por pantalla; en las historias nada importante en los 250 px de arriba ni de abajo. Sin fotos ni medidas del
 * cuerpo: el recap de la app no las lleva (las marca el profesional en el website).
 */
import type { InformeParaLasSalidas } from '@be/domain';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { PixelRatio, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, RadialGradient, Rect, Stop, Text as TextoSvg } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { pantallasDelRecap, TAMANO_DEL_RECAP, type PantallaDelRecap, type RenglonDelCambio } from './informe-en-la-app';
import { COLORES_DEL_RECAP } from './tema';
import { Aviso, Boton, Parrafo, estilosPorTema } from './ui';

const { navy: NAVY, cian: CIAN, azul: AZUL, violeta: VIOLETA, ambar: AMBAR, blanco: BLANCO, vidrio: VIDRIO, vidrioBorde: VIDRIO_BORDE, textoSuave: TEXTO_SUAVE, linea: LINEA } = COLORES_DEL_RECAP;

/** Los resplandores, distintos en cada pantalla, y un grano sutil. */
function Fondo({ ancho, alto, semilla }: { ancho: number; alto: number; semilla: number }) {
  const puntos = Array.from({ length: 120 }, (_, i) => ({ x: ((i * 97 + semilla * 31) % 100) / 100, y: ((i * 53 + semilla * 17) % 100) / 100 }));
  const g = (id: string, color: string) => (
    <RadialGradient id={id} cx="50%" cy="50%" r="50%">
      <Stop offset="0" stopColor={color} stopOpacity={0.45} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <Svg width={ancho} height={alto} style={{ position: 'absolute' }}>
      <Defs>
        {g('cian', CIAN)}
        {g('azul', AZUL)}
        {g('violeta', VIOLETA)}
      </Defs>
      <Rect width={ancho} height={alto} fill={NAVY} />
      <Circle cx={ancho * (0.15 + (semilla % 3) * 0.3)} cy={alto * 0.18} r={ancho * 0.7} fill="url(#cian)" />
      <Circle cx={ancho * 0.9} cy={alto * (0.55 + (semilla % 2) * 0.15)} r={ancho * 0.65} fill="url(#azul)" />
      <Circle cx={ancho * 0.2} cy={alto * 0.92} r={ancho * 0.55} fill="url(#violeta)" />
      {puntos.map((p, i) => (
        <Circle key={i} cx={p.x * ancho} cy={p.y * alto} r={0.6} fill={BLANCO} opacity={0.12} />
      ))}
    </Svg>
  );
}

/** El número enorme con su degradado (cian a azul), como en la web: «−1,2 kg». */
function NumeroEnorme({ texto, ancho, tamano }: { texto: string; ancho: number; tamano: number }) {
  return (
    <Svg width={ancho} height={tamano * 1.15}>
      <Defs>
        <LinearGradient id="degradado" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={CIAN} />
          <Stop offset="1" stopColor={AZUL} />
        </LinearGradient>
      </Defs>
      <TextoSvg x={0} y={tamano * 0.95} fontSize={tamano} fontWeight="700" fill="url(#degradado)">
        {texto}
      </TextoSvg>
    </Svg>
  );
}

/** Los renglones de antes → después con su cambio, en una tarjeta de vidrio. */
function Renglones({ renglones, e, estilo }: { renglones: readonly RenglonDelCambio[]; e: number; estilo: object }) {
  return (
    <View style={estilo}>
      {renglones.map((r) => (
        <View key={r.nombre} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 12 * e, gap: 16 * e }}>
          <Text style={{ color: BLANCO, fontSize: 36 * e, flexShrink: 1 }}>{r.nombre}</Text>
          <Text style={{ color: TEXTO_SUAVE, fontSize: 32 * e }}>{r.antesYDespues}</Text>
          {r.cambio ? <Text style={{ color: CIAN, fontSize: 36 * e, fontWeight: '700' }}>{r.cambio}</Text> : null}
        </View>
      ))}
    </View>
  );
}
/** Una pantalla del recap, dibujada a `ancho` puntos de ancho (se captura al tamaño real). */
function Pantalla({ p, ancho, alto, historia, profesional, semilla }: { p: PantallaDelRecap; ancho: number; alto: number; historia: boolean; profesional: string; semilla: number }) {
  const e = ancho / 1080;
  const margen = historia ? 250 * e : 90 * e;
  const vidrio = { backgroundColor: VIDRIO, borderColor: VIDRIO_BORDE, borderWidth: Math.max(1, 2 * e), borderRadius: 28 * e, padding: 48 * e };
  const grande = { color: BLANCO, fontSize: 92 * e, fontWeight: '600' as const, lineHeight: 104 * e };
  const media = { color: BLANCO, fontSize: 52 * e, fontWeight: '600' as const, lineHeight: 64 * e };
  const chica = { color: TEXTO_SUAVE, fontSize: 34 * e, lineHeight: 44 * e };
  return (
    <View style={{ width: ancho, height: alto, overflow: 'hidden' }}>
      <Fondo ancho={ancho} alto={alto} semilla={semilla} />
      <View style={{ flex: 1, paddingTop: margen, paddingBottom: margen, paddingHorizontal: 80 * e, justifyContent: 'space-between' }}>
        <View style={{ gap: 32 * e }}>
          {p.tipo === 'portada' ? (
            <>
              <Text style={chica}>{`Tu revisión de ${p.area}`}</Text>
              <Text style={grande}>{p.decision}</Text>
              <Text style={chica}>{p.periodo}</Text>
            </>
          ) : null}
          {p.tipo === 'hallazgo' ? (
            <>
              <Text style={[grande, { fontSize: 200 * e, lineHeight: 210 * e, color: CIAN }]}>{String(p.numero)}</Text>
              <Text style={media}>{p.frase}</Text>
              {p.marcas.length > 0 ? (
              <View style={vidrio}>
                <Svg width={ancho - 256 * e} height={140 * e}>
                  <Line x1={0} y1={110 * e} x2={ancho - 256 * e} y2={110 * e} stroke={LINEA} strokeWidth={4 * e} />
                  {p.marcas.map((m, i) => {
                    const w = ancho - 256 * e;
                    const x = m.desde * w;
                    return (
                      <G key={i}>
                        {m.tipo === 'tramo' ? (
                          <>
                            <Rect x={x} y={20 * e} width={Math.max(12 * e, (m.hasta - m.desde) * w)} height={90 * e} rx={14 * e} fill={AMBAR} opacity={0.22} />
                            <Rect x={x} y={20 * e} width={Math.max(12 * e, (m.hasta - m.desde) * w)} height={90 * e} rx={14 * e} fill="none" stroke={AMBAR} strokeWidth={4 * e} />
                          </>
                        ) : (
                          <>
                            <Circle cx={x} cy={110 * e} r={26 * e} fill={AMBAR} opacity={0.25} />
                            <Circle cx={x} cy={110 * e} r={12 * e} fill={AMBAR} />
                          </>
                        )}
                        <TextoSvg x={x + 14 * e} y={60 * e} fontSize={40 * e} fontWeight="700" fill={BLANCO}>
                          {m.letra}
                        </TextoSvg>
                      </G>
                    );
                  })}
                </Svg>
              </View>
              ) : null}
            </>
          ) : null}
          {p.tipo === 'hallazgo' && p.cambioPrincipal ? (
            <View>
              <NumeroEnorme texto={p.cambioPrincipal.cambio} ancho={ancho - 160 * e} tamano={170 * e} />
              <Text style={chica}>{`${p.cambioPrincipal.medida} · ${p.cambioPrincipal.base}`}</Text>
            </View>
          ) : null}
          {p.tipo === 'hallazgo' && p.medidas.length > 0 ? <Renglones renglones={p.medidas.slice(0, 4)} e={e} estilo={vidrio} /> : null}
          {p.tipo === 'fisico' ? (
            <>
              <Text style={chica}>TU PROGRESO · LO FÍSICO</Text>
              <NumeroEnorme texto={p.cambio} ancho={ancho - 160 * e} tamano={200 * e} />
              <Text style={chica}>{`${p.medida} · ${p.base}`}</Text>
              <Text style={media}>Vas en la dirección de tu objetivo</Text>
              <Renglones renglones={p.renglones} e={e} estilo={vidrio} />
              <Text style={[chica, { fontSize: 28 * e }]}>Solo lo que va hacia lo que buscás.</Text>
            </>
          ) : null}
          {p.tipo === 'fuerza' ? (
            <>
              <Text style={chica}>TU PROGRESO · LA FUERZA</Text>
              <Text style={grande}>Moviste más que al empezar</Text>
              <Renglones renglones={p.renglones} e={e} estilo={vidrio} />
              <Text style={[chica, { fontSize: 28 * e }]}>{p.nota}</Text>
            </>
          ) : null}
          {p.tipo === 'constancia' ? (
            <>
              <Text style={chica}>TU PROGRESO · LA CONSTANCIA</Text>
              <NumeroEnorme texto={`${p.cuenta}/${p.base}`} ancho={ancho - 160 * e} tamano={260 * e} />
              <Text style={media}>{p.texto}</Text>
              {p.antes ? <Text style={chica}>{p.antes}</Text> : null}
            </>
          ) : null}
          {p.tipo === 'lo-que-sigue' ? (
            <>
              <Text style={chica}>Lo que sigue</Text>
              {p.fecha ? <Text style={[grande, { fontSize: 150 * e, lineHeight: 160 * e, color: CIAN }]}>{p.fecha}</Text> : null}
              {p.texto.trim() ? (
                <View style={vidrio}>
                  <Text style={media}>{p.texto}</Text>
                </View>
              ) : null}
            </>
          ) : null}
        </View>
        <Text style={[chica, { fontSize: 28 * e }]}>{`hecho con BE · ${profesional}`}</Text>
      </View>
    </View>
  );
}

/** El recap: cada imagen con su botón para guardarla o compartirla (el menú del teléfono ofrece las dos). */
export function RecapDelInforme({ informe, alCerrar }: { informe: InformeParaLasSalidas; alCerrar: () => void }) {
  const { width } = useWindowDimensions();
  const tamano = TAMANO_DEL_RECAP[informe.recap.format];
  const historia = informe.recap.format === 'STORY_9_16';
  const ancho = Math.min(width - 48, 360);
  const alto = (ancho * tamano.alto) / tamano.ancho;
  const pantallas = pantallasDelRecap(informe);
  const refs = useRef<(View | null)[]>([]);
  const [problema, setProblema] = useState<string | null>(null);
  const compartir = async (i: number) => {
    setProblema(null);
    try {
      const vista = refs.current[i];
      if (!vista || !(await Sharing.isAvailableAsync())) throw new Error('sin compartir');
      const uri = await captureRef(vista, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Guardar o compartir la imagen' });
    } catch {
      setProblema('No se pudo preparar la imagen. Probá de nuevo.');
    }
  };
  return (
    <View style={estilos.contenedor}>
      <Parrafo>{`${pantallas.length} imágenes de ${tamano.ancho} × ${tamano.alto}. Tocá una para guardarla o compartirla.`}</Parrafo>
      {problema ? <Aviso tipo="error" titulo={problema} /> : null}
      {pantallas.map((p, i) => (
        <View key={i} style={estilos.imagen}>
          <View accessible accessibilityRole="image" accessibilityLabel={descripcion(p)}>
            <Pantalla p={p} ancho={ancho} alto={alto} historia={historia} profesional={informe.author.name} semilla={i} />
          </View>
          {/* Lo que se captura: la misma pantalla dibujada fuera de la vista a 1080 px de verdad (1080 / densidad, en dp),
              así no sale estirada en un teléfono de densidad baja. */}
          <View
            ref={(v) => {
              refs.current[i] = v;
            }}
            collapsable={false}
            style={estilos.fueraDeLaVista}
            importantForAccessibility="no-hide-descendants"
          >
            <Pantalla p={p} ancho={tamano.ancho / PixelRatio.get()} alto={tamano.alto / PixelRatio.get()} historia={historia} profesional={informe.author.name} semilla={i} />
          </View>
          <Boton texto={`Guardar o compartir la imagen ${i + 1}`} tipo="secundario" onPress={() => void compartir(i)} />
        </View>
      ))}
      <Boton texto="Volver al informe" tipo="secundario" onPress={alCerrar} />
    </View>
  );
}

function descripcion(p: PantallaDelRecap): string {
  if (p.tipo === 'portada') return `Portada: tu revisión de ${p.area}, ${p.decision}, ${p.periodo}.`;
  if (p.tipo === 'hallazgo') return `Hallazgo ${p.numero}: ${p.frase}.${p.letras.length ? ` Señales ${p.letras.join(', ')}.` : ''}`;
  if (p.tipo === 'fisico') return `Tu progreso físico: ${p.medida}, ${p.cambio}, ${p.base}.`;
  if (p.tipo === 'fuerza') return `Tu progreso en fuerza: ${p.renglones.map((r) => `{r.nombre}, ${'$'}{r.antesYDespues}`).join('; ')}.`;
  if (p.tipo === 'constancia') return `Tu constancia: ${p.texto}.`;
  return `Lo que sigue${p.fecha ? `: próxima revisión el ${p.fecha}` : ''}. ${p.texto}`;
}

const estilos = estilosPorTema(() => ({
  contenedor: { gap: 16 },
  imagen: { gap: 8, alignItems: 'center' },
  fueraDeLaVista: { position: 'absolute', left: -100000, top: 0 },
}));
